import {acceptDemoChat} from './demo-homework';
import {telegram} from './telegram';
import type {Row} from './tutor';

type Settings = {token:string; provider?:string; signingKey?:string};
const testProvider = (value?:string) => Boolean(value && /^\d+:TEST:.+/i.test(value));
export {testProvider};
const now = () => new Date().toISOString();
const privateChat = (m:Row) => m.chat?.type === 'private' && m.chat.id === m.from?.id;

async function sendReceipt(settings:Settings,row:Row){
 const match=/^(?:sim-)?web-([a-f0-9]{32})$/.exec(row.id);
 if(!match || !settings.signingKey)return;
 const key=await crypto.subtle.importKey('jwk',JSON.parse(settings.signingKey),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const payload='v1.'+match[1]+'.'+row.amount;
 const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(payload));
 const token=payload+'.'+btoa(String.fromCharCode(...new Uint8Array(sig))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
 await telegram(settings.token,'sendMessage',{chat_id:row.chat_id,text:'Квитанция учебного платежа. Откройте ссылку в браузере, где выставили счёт, или вставьте код в разделе «Оплаты».\n\n'+token,
   reply_markup:{inline_keyboard:[[{text:'Вернуться в TutorSpace',url:'https://ozweego2.github.io/tutorspace/finance/#receipt='+token}]]}});
}

export async function sendLessonInvoice(db:D1Database, settings:Settings, owner:string, lessonId:string) {
 const lesson = await db.prepare(`SELECT l.student_id, l.price, l.topic, t.chat_id
   FROM lessons l JOIN telegram_links t ON t.student_id=l.student_id AND t.owner=l.owner
   WHERE l.id=? AND l.owner=? AND l.status='done'`).bind(lessonId,owner).first<Row>();
 if (!lesson?.chat_id) throw Error('Выберите проведённый урок ученика с подключённым Telegram.');
 if (!Number.isSafeInteger(lesson.price) || lesson.price<=0) throw Error('Для урока нужна положительная стоимость.');
 const title = String(lesson.topic || 'Индивидуальное занятие').slice(0,32);
 const id = (testProvider(settings.provider)?'':'sim-')+crypto.randomUUID();
 await db.prepare(`INSERT INTO bot_invoices(id,owner,student_id,lesson_id,chat_id,amount,title,created)
   VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(owner,lesson_id) DO NOTHING`)
   .bind(id,owner,lesson.student_id,lessonId,lesson.chat_id,lesson.price,title,now()).run();
 const row = await db.prepare('SELECT * FROM bot_invoices WHERE owner=? AND lesson_id=?').bind(owner,lessonId).first<Row>();
 if (!row || row.status==='paid') throw Error('Этот тестовый счёт уже закрыт.');
 if (row.chat_id!==lesson.chat_id || row.amount!==lesson.price) throw Error('Получатель или стоимость изменились. Старый счёт больше не подходит.');
 await issue(settings,row);
}

async function issue(settings:Settings, row:Row) {
 if(row.id.startsWith('sim-')){
   const invoiceText='Учебный счёт · '+row.title+'\nК оплате: '+(row.amount/100)+' ₽\nЭто симуляция. Банковская карта не требуется, деньги не списываются.';
   const options={chat_id:row.chat_id,reply_markup:{inline_keyboard:[[{text:'Подтвердить учебную оплату',callback_data:'pay:'+row.id}]]}};
   try{await telegram(settings.token,'sendPhoto',{...options,photo:'https://ozweego2.github.io/tutorspace/bot-art/payment.png',caption:invoiceText});}catch(e){if(!(e instanceof Error && e.name==='tg-400'))throw e;await telegram(settings.token,'sendMessage',{...options,text:invoiceText});}
   return;
 }
 if(!testProvider(settings.provider))throw Error('Для этого счёта требуется тестовый платёжный провайдер.');
 await telegram(settings.token,'sendInvoice',{
   chat_id:row.chat_id,title:row.title,description:'Учебный платёж за очное занятие. Используйте тестовую карту провайдера.',
   payload:row.id,provider_token:settings.provider,currency:'RUB',
   start_parameter:'demo',prices:[{label:'Очное занятие',amount:row.amount}],
 });
}

export async function processUpdate(db:D1Database, settings:Settings, update:Row) {
 const click=update.callback_query;
 if(click){
   const chat=String(click.from.id), id=String(click.data||'').slice(4);
   if(click.message?.chat?.type!=='private'||String(click.message.chat.id)!==chat||!String(click.data).startsWith('pay:sim-'))return;
   const changed=await db.prepare(`UPDATE bot_invoices SET status='paid',charge_id=? WHERE id=? AND chat_id=? AND status='open'
     AND (student_id IS NULL OR EXISTS (SELECT 1 FROM telegram_links t WHERE t.student_id=bot_invoices.student_id
     AND t.owner=bot_invoices.owner AND t.chat_id=bot_invoices.chat_id))`).bind('simulated-'+id,id,chat).run();
   await telegram(settings.token,'answerCallbackQuery',{callback_query_id:click.id,text:changed.meta.changes?'Учебная оплата подтверждена':'Счёт уже закрыт или недоступен'});
   if(changed.meta.changes) {
     await telegram(settings.token,click.message.caption?'editMessageCaption':'editMessageText',{chat_id:chat,message_id:click.message.message_id,[click.message.caption?'caption':'text']:(click.message.caption||click.message.text)+'\n\n✓ Учебная оплата подтверждена.'});
     const row=await db.prepare('SELECT * FROM bot_invoices WHERE id=?').bind(id).first<Row>();
     if(row)await sendReceipt(settings,row);
   }
   return;
 }
 const query=update.pre_checkout_query, msg=update.message, payment=msg?.successful_payment;
 if (query || payment) {
   const detail=query || payment;
   const row=await db.prepare('SELECT * FROM bot_invoices WHERE id=?').bind(String(detail.invoice_payload)).first<Row>();
   const payer=String(query ? query.from.id : msg.from?.id);
   const same=Boolean(row && !row.id.startsWith('sim-') && row.chat_id===payer && row.amount===detail.total_amount && detail.currency==='RUB');
   if(query) {
     const linked=row?.student_id ? await db.prepare('SELECT 1 FROM telegram_links WHERE owner=? AND student_id=? AND chat_id=?').bind(row.owner,row.student_id,payer).first() : true;
     const ok=Boolean(same && linked && row?.status==='open' && testProvider(settings.provider));
     await telegram(settings.token,'answerPreCheckoutQuery',{pre_checkout_query_id:query.id,ok,...(!ok && {error_message:'Счёт устарел или предназначен другому ученику.'})});
   } else if(same && privateChat(msg) && payment.telegram_payment_charge_id) {
     const saved=await db.prepare("UPDATE bot_invoices SET status='paid',charge_id=? WHERE id=? AND status='open'").bind(String(payment.telegram_payment_charge_id),row!.id).run();
     if(saved.meta.changes)await sendReceipt(settings,row!);
   }
   return;
 }
 if (!msg || !privateChat(msg)) return;
 if(await acceptDemoChat(db,settings.token,msg))return;
 const chat=String(msg.chat.id), command=String(msg.text||'').trim();
 const art=(card:string,caption:string)=>telegram(settings.token,'sendPhoto',{chat_id:chat,photo:'https://ozweego2.github.io/tutorspace/bot-art/'+card+'.png',caption}).catch(()=>reply(caption));
 const reply=(text:string)=>telegram(settings.token,'sendMessage',{chat_id:chat,text});
 const code=/^\/start ([a-f0-9]{32})$/.exec(command)?.[1];
 const demo=/^\/start ts_([a-f0-9]{32})_(\d{1,9})$/.exec(command);
 if(demo && Number(demo[2])>0 && Number(demo[2])<=100000000){
   const id=(testProvider(settings.provider)?'':'sim-')+'web-'+demo[1];
   await db.prepare("INSERT OR IGNORE INTO bot_invoices(id,owner,chat_id,amount,title,created) VALUES(?,'demo',?,?,'Очное занятие · демо',?)").bind(id,chat,Number(demo[2]),now()).run();
   const row=await db.prepare('SELECT * FROM bot_invoices WHERE id=?').bind(id).first<Row>();
   if(!row || row.chat_id!==chat || row.amount!==Number(demo[2]))await reply('Этот учебный счёт уже открыт другим получателем.');
   else if(row.status==='paid')await sendReceipt(settings,row);
   else await issue(settings,row);
 }else if(code){
   const result=await db.prepare('UPDATE telegram_links SET pending_chat=?,pending_name=? WHERE invite=? AND expires>? AND (pending_chat IS NULL OR pending_chat=?)')
     .bind(chat,String(msg.from.first_name||'Ученик'),code,now(),chat).run();
   await reply(result.meta.changes?'Приглашение принято. Попросите репетитора подтвердить подключение в TutorSpace.':'Приглашение недействительно. Попросите репетитора создать новое.');
 } else if(command==='/pay'){
   const id=(testProvider(settings.provider)?'demo-':'sim-demo-')+String(update.update_id);
   await db.prepare("INSERT OR IGNORE INTO bot_invoices(id,owner,chat_id,amount,title,created) VALUES(?,'demo',?,80000,'Пробное очное занятие',?)").bind(id,chat,now()).run();
   await issue(settings,{id,chat_id:chat,amount:80000,title:'Пробное очное занятие'});
 } else if(command==='/homework'){
   await art('homework','Пример домашнего задания по алгебре, 8 класс.\n1. Раскройте скобки в выражении 3(2x − 5).\n2. Решите уравнение 4x − 7 = 13.\n\nЛичную домашку репетитор отправляет после занятия.');
 } else if(command==='/status'){
   const paid=await db.prepare("SELECT * FROM bot_invoices WHERE chat_id=? AND status='paid' ORDER BY created DESC LIMIT 1").bind(chat).first<Row>();
   await reply(paid?'Последний подтверждённый тестовый платёж: '+(paid.amount/100)+' ₽.':'Подтверждённых тестовых платежей пока нет.');
   if(paid)await sendReceipt(settings,paid);
 } else if(command.startsWith('/')){
   await art('welcome','TutorSpace · кабинет ученика\n/homework — пример домашнего задания\n/pay — тестовый счёт на 800 ₽\n/status — последняя тестовая оплата\n\nДля личной домашки откройте приглашение от репетитора.');
 }
}

export async function pollBot(db:D1Database, settings:Settings){
 const until=Date.now()+60000;
 await db.prepare("INSERT OR IGNORE INTO bot_polling(id) VALUES('main')").run();
 const lock=await db.prepare("UPDATE bot_polling SET lease=? WHERE id='main' AND lease<?").bind(until,Date.now()).run();
 if(!lock.meta.changes)return;
 try {
   const state=await db.prepare("SELECT offset FROM bot_polling WHERE id='main'").first<Row>();
   const updates=await telegram(settings.token,'getUpdates',{offset:state?.offset||0,limit:10,timeout:0,allowed_updates:['message','pre_checkout_query','callback_query']});
   for(const u of updates) {
     if(Date.now()>until-15000)break;
     try {await processUpdate(db,settings,u);}
     catch(err) {
       // Expired checkout queries or a blocked chat cannot be answered. Keep the queue moving.
       if(!(err instanceof Error && ['tg-400','tg-403'].includes(err.name)))throw err;
     }
     await db.prepare("UPDATE bot_polling SET offset=? WHERE id='main' AND lease=?").bind(u.update_id+1,until).run();
   }
 } finally {await db.prepare("UPDATE bot_polling SET lease=0 WHERE id='main' AND lease=?").bind(until).run();}
}
