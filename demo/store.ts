import {isPreparedFile,materialUrl} from '../lib/prepared-documents';
import {preparedLibrary} from '../lib/course-library';
import {demoInvoices} from './invoices';
import {seedDemo} from './seed';
import {recurrenceStarts} from '../lib/lesson-planning';
import type {Data,Row,Kind} from '../lib/tutor';
type Storage={fetchMaterial?:(url:string)=>Promise<Response>;removeFile?:(id:string)=>Promise<void>;chat?:(d:Data,b:Row)=>Promise<Row>;connected?:(d:Data)=>string[];read:()=>Data|null;write:(data:Data)=>void;putFile:(id:string,file:File)=>Promise<void>;getFile:(id:string)=>Promise<Blob|undefined>};
const kinds=['students','lessons','homework','progress','payments'];
const need=(ok:any,message:string)=>{if(!ok)throw Error(message)};
const number=(v:any,min:number,max:number,message:string)=>{const n=Number(v);need(Number.isSafeInteger(n)&&n>=min&&n<=max,message);return n};
const iso=(v:any)=>{need(Number.isFinite(Date.parse(v)),'Укажите корректную дату');return new Date(v).toISOString()};
export function createDemoStore(storage:Storage){
 function read(){const saved=storage.read();if(saved){const present=new Set(saved.library?.map(r=>r.id));const draft=saved.homework.find(h=>h.id==='demo-draft'&&h.status==='draft'&&h.libraryId==='math-8-0');
   if(draft){const lesson=saved.lessons.find(l=>l.id===draft.lessonId),pupil=saved.students.find(p=>p.id===draft.studentId),prepared=preparedLibrary()[0];
     if(lesson&&pupil&&pupil.level==='8 класс'&&pupil.name==='Алексей'){Object.assign(draft,{title:prepared.title,description:prepared.description,libraryId:prepared.id,documentId:prepared.homeworkFile});Object.assign(lesson,{topic:prepared.title,planKey:'prepared-9',planIndex:0});Object.assign(pupil,{level:'9 класс',planKey:'prepared-9'});}
   }
   saved.library=[...preparedLibrary().filter(r=>!present.has(r.id)),...(saved.library||[])];return saved;}const initial=seedDemo();storage.write(initial);return initial;}
 function reset(){const data=seedDemo();storage.write(data);return data;}
 function issue(h:Row){h.status='assigned';h.delivery='';h.deliveryError='';if(Date.parse(h.due)<Date.now())h.due=new Date(Date.now()+48*3600000).toISOString();}
 function content(data:Data,key:string,index:number){return (data.library||[]).filter(l=>l.courseKey===key).sort((a,b)=>a.position-b.position)[index];}
 function draft(data:Data,l:Row,source:Row){if(data.homework.some(h=>h.lessonId===l.id))return;data.homework.push({id:crypto.randomUUID(),studentId:l.studentId,lessonId:l.id,title:source.title,description:source.description||'',due:new Date(Math.max(Date.parse(l.end)+48*3600000,Date.now()+48*3600000)).toISOString(),status:'draft',review:'',link:'',created:new Date().toISOString(),libraryId:source.id,documentId:source.homeworkFile||null});}
 async function deliver(data:Data,h:Row,retryConfirmed=false){
   if(h.delivery==='sent')return {sent:true};
   try{if(!storage.chat)throw Error('Подключите Telegram ученика');const result=await storage.chat(data,{action:'send',id:h.id,retryConfirmed});h.delivery='sent';h.deliveryError='';storage.write(data);return result;}
   catch(e){const error=e instanceof Error?e.message:'Связь с ботом прервалась';h.delivery=/начал|выполняется|[Tt]imeout|[Ff]etch|aborted/i.test(error)?'sending':'failed';h.deliveryError=error;storage.write(data);return {sent:false,error};}
 }
 async function dispatch(path:string,method:string,body?:any):Promise<Response>{try{const url=new URL(path,'https://demo.invalid'),data=read();if(url.pathname==='/api/invoices')return await demoInvoices(data,method,body,storage.write);
 if(url.pathname==='/api/data'){
  if(method==='GET')return Response.json({...data,telegramConfigured:!!storage.chat,telegramStudents:storage.connected?.(data)||[]});
  const b=body||{};
  if(b.action==='preferences'){need(['forest','cobalt','plum'].includes(b.data?.accent),'Выберите акцент');data.preferences={...data.preferences,...b.data,rate:number(b.data.rate,0,100000000,'Укажите ставку')};storage.write(data);return Response.json({ok:true});}
  if(b.action==='purgeStudent'){
    const pupil=data.students.find(s=>s.id===b.id && s.archived);if(!pupil)throw Error('Удалить можно только ученика из архива');
    const homeworkIds=new Set(data.homework.filter(h=>h.studentId===pupil.id).map(h=>h.id));
    const lessonIds=new Set(data.lessons.filter(h=>h.studentId===pupil.id).map(h=>h.id));
    if(storage.chat&&storage.connected?.(data).includes(pupil.id))await storage.chat(data,{action:'disconnect',studentId:pupil.id});
    for(const f of data.attachments.filter(f=>homeworkIds.has(f.homeworkId)))await storage.removeFile?.(f.id);
    data.attachments=data.attachments.filter(f=>!homeworkIds.has(f.homeworkId));
    for(const k of ['lessons','homework','progress','payments'] as const)data[k]=data[k].filter(row=>row.studentId!==pupil.id);
    const extra=data as Data & {invoices?:Row[]};extra.invoices=extra.invoices?.filter(i=>!lessonIds.has(i.lessonId));
    data.students=data.students.filter(s=>s.id!==pupil.id);storage.write(data);return Response.json({ok:true});
  }
  if(b.action==='reviewHomework'){const h=data.homework.find(h=>h.id===b.id);need(h,'Работа не найдена');need(['assigned','completed','reviewed'].includes(h!.status),'Сначала выдайте работу');const v=b.data||{},grade=number(v.grade,2,5,'Оценка от 2 до 5'),total=number(v.total,1,1000,'Укажите число заданий'),mistakes=number(v.mistakes,0,total,'Ошибок больше, чем заданий');Object.assign(h!,{status:'reviewed',grade,total,mistakes,review:String(v.review||'Работа проверена'),reviewed:new Date().toISOString()});const id='review-'+h!.id,result={id,studentId:h!.studentId,date:h!.reviewed,topic:h!.title,type:'Тест',score:Math.round(100*(total-mistakes)/total),notes:`Оценка ${grade} · ошибок ${mistakes} из ${total}. ${h!.review}`,created:h!.reviewed};data.progress=data.progress.filter(p=>p.id!==id).concat(result);storage.write(data);return Response.json({ok:true});}
  if(b.action==='applyPlan'){const pupil=data.students.find(s=>s.id===b.studentId);need(pupil&&!pupil.archived,'Ученик не найден');pupil!.planKey=b.planKey||'';let count=0,prepared=0,index=Math.max(-1,...data.lessons.filter(l=>l.studentId===pupil!.id&&l.planKey===b.planKey&&l.topic).map(l=>Number(l.planIndex)))+1;for(const l of data.lessons.filter(l=>l.studentId===pupil!.id&&l.status==='planned'&&!l.topic&&Date.parse(l.start)>Date.now()).sort((a,b)=>a.start.localeCompare(b.start))){const slot=l.planKey===b.planKey&&l.planIndex!=null?l.planIndex:index,source=content(data,b.planKey,slot);if(!source)continue;Object.assign(l,{topic:source.title,planKey:b.planKey,planIndex:slot});index=Math.max(index,slot+1);count++;if(b.prepareHomework&&!data.homework.some(h=>h.lessonId===l.id)){draft(data,l,source);prepared++;}}storage.write(data);return Response.json({ok:true,count,preparedHomework:prepared});}
  need(kinds.includes(b.kind),'Неизвестный раздел');const kind=b.kind as Kind,rows=data[kind],id=String(b.id||b.requestId||crypto.randomUUID()),old=rows.find(x=>x.id===id);if(b.id)need(old,'Запись не найдена');if(!b.id&&old)return Response.json({ok:true,id,count:1});
  if(b.action==='delete'){need(kind==='homework'||kind==='progress','Используйте архив или отмену занятия');(data[kind] as Row[])=rows.filter(x=>x.id!==id);storage.write(data);return Response.json({ok:true});}need(b.action==='save','Неизвестное действие');const v:Row={...old,...b.data,id,created:old?.created||new Date().toISOString()};
  if(kind==='students'){v.name=String(v.name||'').trim();need(v.name.length>=2&&v.name.length<=120,'Имя — от 2 до 120 символов');v.rate=number(v.rate??80000,0,100000000,'Некорректная ставка');v.archived=v.archived?1:0;v.subject=v.subject||'Математика';v.level=v.level||'';}
  else{const s=data.students.find(s=>s.id===v.studentId);need(s&&(!s.archived||old),'Выберите активного ученика');}
  let batch=[v],prepared=0;
  if(kind==='lessons'){v.start=iso(v.start);v.duration=number(v.duration,5,1440,'Длительность — от 5 до 1440 минут');v.price=old?.status==='done'?old.price:number(v.price,0,100000000,'Проверьте стоимость');need(['planned','done','cancelled'].includes(v.status),'Неизвестный статус');v.end=new Date(Date.parse(v.start)+v.duration*60000).toISOString();if(!old&&b.repeat){const until=iso(b.repeat.until);need(Date.parse(until)-Date.parse(v.start)<=366*86400000,'Повторение — не больше года');const days=b.repeat.days;need(Array.isArray(days)&&days.length&&days.every((n:any)=>Number.isInteger(n)&&n>=0&&n<7),'Выберите дни недели');const starts=recurrenceStarts(v.start,until,days,number(b.repeat.interval??1,1,2,'Выберите частоту'));need(starts.length>0&&starts.length<=110,'Выберите период до 110 занятий');const series=crypto.randomUUID();batch=starts.map((start,i)=>({...v,id:i?crypto.randomUUID():id,start,end:new Date(Date.parse(start)+v.duration*60000).toISOString(),series}));}
   if(old&&old.studentId!==v.studentId){need(!data.homework.some(h=>h.lessonId===id&&h.status!=='draft'),'У занятия уже есть выданная работа');v.planKey=null;v.planIndex=null;for(const h of data.homework.filter(h=>h.lessonId===id&&h.status==='draft'))Object.assign(h,{studentId:v.studentId,description:'',title:v.topic||'Практика',libraryId:null,documentId:null});}
   for(const l of batch)if(l.status!=='cancelled')need(!data.lessons.some(x=>x.id!==id&&x.status!=='cancelled'&&Date.parse(x.start)<Date.parse(l.end)&&Date.parse(x.end)>Date.parse(l.start)),'Занятие пересекается с другой записью');
   if(!old&&b.planning?.planKey){const key=b.planning.planKey;need((data.library||[]).some(r=>r.courseKey===key&&r.subject===v.subject),'Выберите курс по предмету ученика');let index=Math.max(-1,...data.lessons.filter(l=>l.studentId===v.studentId&&l.planKey===key&&l.status!=='cancelled').map(l=>Number(l.planIndex)))+1;for(const l of batch){l.planKey=key;l.planIndex=index++;const source=content(data,key,l.planIndex);l.topic=source?.title||'';if(source&&b.planning.prepareHomework){draft(data,l,source);prepared++;}}data.students.find(s=>s.id===v.studentId)!.planKey=key;}
   if(v.status==='done'&&old?.status!=='done')for(const h of data.homework.filter(h=>h.lessonId===id&&h.status==='draft'&&!isPreparedFile(h.documentId)))issue(h);
  }
  if(kind==='homework'){need(String(v.title||'').trim(),'Введите название');need(['draft','assigned','completed','reviewed'].includes(v.status),'Неизвестный статус');v.due=iso(v.due);need(Date.parse(v.due)>=Date.parse(v.created),'Срок должен быть позже создания');if(v.lessonId)need(data.lessons.some(l=>l.id===v.lessonId&&l.studentId===v.studentId),'Выберите занятие этого ученика');if(v.libraryId){const source=(data.library||[]).find(r=>r.id===v.libraryId);need(source,'Урок не найден');if(!old||old.status==='draft')v.documentId=source!.homeworkFile||null;}if(v.status==='assigned'&&old?.status!=='assigned')issue(v);}
  if(kind==='payments'){v.amount=number(v.amount,1,100000000,'Оплата должна быть больше нуля');v.date=iso(v.date);}
  if(kind==='progress'){need(v.topic,'Введите тему');v.score=number(v.score,0,100,'Балл — от 0 до 100');v.date=iso(v.date);}
  (data[kind] as Row[])=rows.filter(x=>x.id!==id).concat(batch);storage.write(data);const issued=kind==='homework'&&v.status==='assigned'&&old?.status!=='assigned'?[v]:kind==='lessons'&&v.status==='done'&&old?.status!=='done'?data.homework.filter(h=>h.lessonId===id&&h.status==='assigned'&&h.delivery!=='sent'&&!isPreparedFile(h.documentId)):[];let delivery;for(const h of issued)delivery=await deliver(data,h);return Response.json({ok:true,id,count:batch.length,preparedHomework:prepared,delivery});
 }
 if(url.pathname==='/api/library'){
  if(method==='GET'){if(!url.searchParams.has('file'))return Response.json(data.library||[]);return fileResponse(url.searchParams.get('file')!);}
  if(body instanceof FormData)return upload(body,true,data);const d=body as Row,id=d.id||crypto.randomUUID();need(d.title&&d.courseTitle&&d.subject&&d.level,'Заполните тему, курс, предмет и класс');const position=number(d.position,0,500,'Укажите номер урока');for(const k of ['lessonFile','homeworkFile','answersFile'])if(d[k]&&!isPreparedFile(d[k]))need(await storage.getFile(d[k]),'Файл не найден');const course=(data.library||[]).filter(r=>r.courseKey===d.courseKey&&r.id!==id).sort((a,b)=>a.position-b.position);course.splice(Math.min(position,course.length),0,{...d,id,starter:0});data.library=(data.library||[]).filter(r=>r.courseKey!==d.courseKey&&r.id!==id).concat(course.map((r,i)=>({...r,position:i,courseTitle:d.courseTitle,subject:d.subject,level:d.level})));storage.write(data);return Response.json({ok:true,id});
 }
 if(url.pathname==='/api/files'){if(method==='GET')return fileResponse(url.searchParams.get('id')||'');return upload(body,false,data);}
 if(url.pathname==='/api/telegram'&&storage.chat){if(body.action==='send'){const h=data.homework.find(h=>h.id===body.id);if(!h||h.status==='draft')throw Error('Сначала выдайте задание');const v=await deliver(data,h,body.retryConfirmed);return Response.json(v,{status:v.sent?200:400});}return Response.json(await storage.chat(data,body));}
 return Response.json({error:'В демоверсии такого действия нет'},{status:404});
 }catch(e){return Response.json({error:e instanceof Error?e.message:'Не удалось сохранить демо'},{status:400});}}
 async function fileResponse(id:string){if(isPreparedFile(id))return (storage.fetchMaterial||fetch)(materialUrl(id));const file=await storage.getFile(id);if(!file)return Response.json({error:'Файл не найден в этом браузере'},{status:404});return new Response(file,{headers:{'Content-Type':file.type||'application/octet-stream','Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent((file as File).name||'Материал')}`}});}
 async function upload(body:FormData,library:boolean,data:Data){const file=body.get('file');need(file instanceof File&&file.size>0&&file.size<=10*1024*1024,'Выберите файл до 10 МБ');const f=file as File;if(library)need(/\.(docx?|pdf)$/i.test(f.name),'Выберите Word или PDF');const homeworkId=String(body.get('homeworkId')||'');if(!library)need(data.homework.some(h=>h.id===homeworkId),'Домашка не найдена');const id=crypto.randomUUID();await storage.putFile(id,f);if(!library){data.attachments.push({id,homeworkId,name:f.name,size:f.size,mime:f.type,created:new Date().toISOString()});storage.write(data);}return Response.json({ok:true,id,name:f.name});}
 return {dispatch,reset};
}
