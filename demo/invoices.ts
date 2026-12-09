import type {Data,Row} from '../lib/tutor';
const publicKey={"kty":"EC","x":"DtnChzlaIwMldbiXBlv9ZnGkRPTrzfzzE6m02ZyIIIc","y":"MXi1dHkhSPwPlp90tXgNwwmSefEhuEaCVa5iMv5HBQs","crv":"P-256"};
const bot='prepodallbot';
type DemoData=Data & {invoices?:Row[]};

async function verify(receipt:string){
 const parsed=/^(v1\.([a-f0-9]{32})\.(\d{1,9}))\.([\w-]{86})$/.exec(receipt);
 if(!parsed)throw Error('Скопируйте весь код квитанции из чата с ботом.');
 const key=await crypto.subtle.importKey('jwk',publicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 const bytes=Uint8Array.from(atob(parsed[4].replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,bytes,new TextEncoder().encode(parsed[1])))throw Error('Подпись квитанции не прошла проверку.');
 return {reference:parsed[2],amount:Number(parsed[3])};
}

export async function demoInvoices(data:DemoData,method:string,body:Row,save:(d:Data)=>void){
 const invoices=data.invoices??=[];
 if(method==='GET')return Response.json({invoices,bot,demo:true});
 if(method!=='POST')throw Error('Метод недоступен');
 if(body?.action==='issue'||body?.action==='complete'){
   const lesson=data.lessons.find(l=>l.id===body.lessonId && l.status==='done');
   if(!lesson || !Number.isSafeInteger(lesson.price) || lesson.price<=0)throw Error('Выберите проведённый урок с указанной стоимостью.');
   if(body.action==='complete'){
     const existing=invoices.find(i=>i.lessonId===lesson.id);
     if(existing)existing.status='paid';
     else invoices.unshift({lessonId:lesson.id,amount:lesson.price,status:'paid'});
   }else if(!invoices.some(i=>i.lessonId===lesson.id)){
     const reference=crypto.randomUUID().replaceAll('-','');
     invoices.unshift({lessonId:lesson.id,reference,amount:lesson.price,status:'open',url:'https://t.me/'+bot+'?start=ts_'+reference+'_'+lesson.price});
   }
 }else if(body?.action==='redeem'){
   const value=await verify(String(body.receipt||''));
   const invoice=invoices.find(i=>i.reference===value.reference && i.amount===value.amount);
   if(!invoice)throw Error('Откройте квитанцию в том же браузере, где выставили счёт. Можно перенести код из Telegram вручную.');
   invoice.status='paid';
 }else throw Error('Неизвестное действие');
 save(data);
 return Response.json({ok:true});
}
