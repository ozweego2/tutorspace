import type {Row} from './tutor';
import {isPreparedFile,fetchPrepared} from './prepared-documents';
import {telegram} from './telegram';

export async function pairingId(secret:string){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret));
 return Array.from(new Uint8Array(hash).slice(0,16),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function acceptDemoChat(db:D1Database,token:string,message:Row){
 const command=String(message.text||''),chat=String(message.chat.id);
 if(command==='/stop'){
   await db.prepare('DELETE FROM demo_chats WHERE chat=?').bind(chat).run();
   await telegram(token,'sendMessage',{chat_id:chat,text:'Получение демонстрационных заданий отключено.'});return true;
 }
 const match=/^\/start hw_([0-9a-f]{32})$/.exec(command);
 if(!match)return false;
 await db.prepare('INSERT OR IGNORE INTO demo_chats(id,chat,name,created) VALUES(?,?,?,?)').bind(match[1],chat,String(message.from.first_name||'Ученик').slice(0,80),Date.now()).run();
 const row=await db.prepare('SELECT chat FROM demo_chats WHERE id=?').bind(match[1]).first<Row>();
 const text=row?.chat===chat?'Вы подключаете этот чат для учебных заданий TutorSpace. Подтвердите получателя в кабинете преподавателя. Отключение — /stop.':'Это приглашение уже использовано. Запросите новое.';
 await telegram(token,'sendMessage',{chat_id:chat,text});return true;
}
export async function demoAction(db:D1Database,token:string,body:Row){
 if(!/^[a-f0-9]{64}$/.test(String(body.secret||'')))throw Error('Создайте приглашение в карточке ученика.');
 const id=await pairingId(body.secret);
 const link=await db.prepare('SELECT * FROM demo_chats WHERE id=?').bind(id).first<Row>();
 if(body.action==='disconnect'){await db.prepare('DELETE FROM demo_chats WHERE id=?').bind(id).run();return {ok:true};}
 if(!link)throw Error('Откройте приглашение в Telegram и нажмите «Старт».');
 if(body.action==='sync')return {name:link.name};
 if(body.action==='confirm'){await db.prepare('UPDATE demo_chats SET confirmed=1 WHERE id=?').bind(id).run();return {ok:true};}
 if(body.action!=='send'||!link.confirmed)throw Error('Подтвердите получателя в карточке ученика.');
 const workId=String(body.id||'');
 if(!/^[\w-]{1,80}$/.test(workId))throw Error('Некорректное задание.');
 const key=id+':'+workId, prior=await db.prepare('SELECT status FROM demo_dispatches WHERE id=?').bind(key).first<Row>();
 if(prior?.status==='sent')return {sent:true};
 if(prior && !body.retryConfirmed)throw Error('Отправка уже началась. Проверьте чат перед повтором.');
 const title=String(body.title||'Домашнее задание').slice(0,120),due=new Date(body.due);
 if(!Number.isFinite(due.getTime()))throw Error('Проверьте срок сдачи.');
 const caption='Домашняя работа · '+title+'\nСдать до '+due.toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'});
 let file:Blob|undefined,name=title+'.docx';
 if(body.upload){
   if(typeof body.upload.bytes!=='string'||body.upload.bytes.length>13981016||!(/\.(docx|pdf)$/i.test(body.upload.name)))throw Error('Прикрепите Word (.docx) или PDF до 10 МБ.');
   const bytes=Uint8Array.from(atob(body.upload.bytes),c=>c.charCodeAt(0));
   const pdf=/\.pdf$/i.test(body.upload.name);
   if(pdf?String.fromCharCode(...bytes.slice(0,5))!=='%PDF-':bytes[0]!==80||bytes[1]!==75)throw Error('Проверьте формат вложения.');
   file=new Blob([bytes],{type:pdf?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});name=String(body.upload.name).slice(-160);
 }else if(isPreparedFile(body.documentId))file=await fetchPrepared(body.documentId);
 const now=Date.now();
 const claimed=await db.prepare('UPDATE demo_chats SET last_send=? WHERE id=? AND confirmed=1 AND last_send<?').bind(now,id,now-3000).run();
 if(!claimed.meta.changes)throw Error('Подождите несколько секунд перед отправкой.');
 if(prior){await db.prepare("DELETE FROM demo_dispatches WHERE id=? AND status='sending' AND created<?").bind(key,now-30000).run();}
 const insert=await db.prepare("INSERT OR IGNORE INTO demo_dispatches(id,status,created) VALUES(?,'sending',?)").bind(key,now).run();
 if(!insert.meta.changes)throw Error('Отправка уже выполняется или завершена.');
 if(file){
   const form=new FormData();form.set('chat_id',link.chat);form.set('caption',caption);form.set('document',file,name);
   const r=await fetch('https://api.telegram.org/bot'+token+'/sendDocument',{method:'POST',body:form,signal:AbortSignal.timeout(20000)});
   const result=await r.json() as Row;
   if(!result.ok){await db.prepare('DELETE FROM demo_dispatches WHERE id=?').bind(key).run();throw Error('Telegram отклонил отправку файла. Проверьте подключение ученика.');}
 }else await telegram(token,'sendMessage',{chat_id:link.chat,text:(caption+'\n\n'+String(body.description||'')).slice(0,4096)});
 await db.prepare("UPDATE demo_dispatches SET status='sent' WHERE id=?").bind(key).run();return {sent:true};
}
