import type {Data,Row} from '../lib/tutor';
import {isPreparedFile} from '../lib/prepared-documents';
const endpoint='https://tutorspace-prepodallbot-hook.ggun14881488.chatgpt.site/demo-homework';
const networkFetch=window.fetch.bind(window);
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const storageKey=(studentId:string)=>'tutorspace-chat:'+studentId;
const getLink=(id:string)=>JSON.parse(localStorage.getItem(storageKey(id))||'null');
export const connected=(data:Data)=>data.students.filter(s=>getLink(s.id)?.confirmed).map(s=>s.id);
export async function chatAction(data:Data,b:Row,getFile:(id:string)=>Promise<Blob|undefined>){
 const h=b.action==='send'?data.homework.find(h=>h.id===b.id):null;
 if(b.action==='send'&&(!h||h.status==='draft'))throw Error('Сначала выдайте задание.');
 const id=h?.studentId||b.studentId;
 if(!data.students.some(s=>s.id===id))throw Error('Ученик не найден.');
 let link=getLink(id);
 if(b.action==='invite'){
   if(!link){link={secret:hex(crypto.getRandomValues(new Uint8Array(32))),confirmed:false};localStorage.setItem(storageKey(id),JSON.stringify(link));}
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(link.secret));
   return {url:'https://t.me/prepodallbot?start=hw_'+hex(new Uint8Array(digest).slice(0,16))};
 }
 if(!link)throw Error('Откройте карточку ученика и подключите его Telegram.');
 const payload:Row={action:b.action,secret:link.secret};
 if(h){
   Object.assign(payload,{id:h.id,title:h.title,due:h.due,description:h.description,documentId:h.documentId,retryConfirmed:b.retryConfirmed===true});
   const attachment=data.attachments.find(f=>f.homeworkId===h.id);
   const fileId=attachment?.id || (h.documentId&&!isPreparedFile(h.documentId)?h.documentId:null);
   if(fileId){
     const file=await getFile(fileId);if(!file)throw Error('Прикреплённый файл недоступен в этом браузере.');
     const bytes=new Uint8Array(await file.arrayBuffer());let binary='';
     for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
     payload.upload={name:attachment?.name||(file as File).name||h.title+'.docx',bytes:btoa(binary)};
   }
 }
 const response=await networkFetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(30000)});
 const result=await response.json() as Row;
 if(!response.ok)throw Error(result.error||'Бот временно недоступен.');
 if(b.action==='confirm')localStorage.setItem(storageKey(id),JSON.stringify({...link,confirmed:true}));
 if(b.action==='disconnect')localStorage.removeItem(storageKey(id));
 return result;
}
