'use client';
import {useEffect,useRef,useState} from 'react';
import {BookOpen,CalendarDays,Check,Clock,Download,FileText,Send,Wallet} from 'lucide-react';
import {homeworkDefaults,lessonMaterial,startsIn} from '../lib/lesson-material';
import {dateLabel,labels,money,timeLabel,type Data,type Row} from '../lib/tutor';

const fileLink=(id:string)=>'/api/library?file='+encodeURIComponent(id);
export default function LessonFlow({lesson,data,onConduct,onIssue,onPrepare,onReview,onEdit,onPayment,onOpenStudent}:{onOpenStudent:()=>void;lesson:Row;data:Data;onConduct:()=>Promise<void>;onIssue:(row:Row)=>Promise<void>;onPrepare:(draft:Row,existing?:Row)=>void;onReview:(row:Row)=>void;onEdit:()=>void;onPayment:()=>void}){
 const [now,setNow]=useState(Date.now),[pending,setPending]=useState(false),[completed,setCompleted]=useState(false),[error,setError]=useState('');
 const successRef=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{if(completed){successRef.current?.focus({preventScroll:true});successRef.current?.scrollIntoView({block:'nearest'});}},[completed]);
 const pupil=data.students.find(s=>s.id===lesson.studentId);
 const material=lessonMaterial(data,lesson);
 const work=data.homework.filter(h=>h.lessonId===lesson.id);
 const draft=work.find(h=>h.status==='draft');
 const defaults=homeworkDefaults(lesson,material);
 const countdown=startsIn(lesson,now);
 const preparedDraft=draft?.libraryId&&!draft.documentId&&material?.homeworkFile?{...draft,documentId:material.homeworkFile}:draft;
 const ready=preparedDraft||(!work.length&&material?.homeworkFile?defaults:undefined);
 const handle=async(action:()=>Promise<void>)=>{if(pending)return;setPending(true);setError('');try{await action();}catch(e){setError(e instanceof Error?e.message:'Действие не завершилось');}finally{setPending(false);}};
 const issue=()=>ready&&handle(()=>onIssue(ready));
 return <div className="lesson-flow">
   <div className="lesson-flow-title"><div><p><button className="text-button" onClick={onOpenStudent}>{pupil?.name||'Ученик'}</button> · {lesson.subject}</p><h3>{lesson.topic||material?.title||'Занятие'}</h3></div>{lesson.status==='planned'&&<span className={'lesson-countdown '+countdown.tone}><Clock size={15}/>{countdown.text}</span>}</div>
   <div className="lesson-flow-meta"><span><CalendarDays size={16}/>{dateLabel(lesson.start)} · {timeLabel(lesson.start)}</span><span>{lesson.duration} мин</span><span>{money(lesson.price)}</span></div>
   {completed&&<section className="lesson-success" aria-labelledby="lesson-success-heading"><span className="lesson-success-check"><Check size={34} strokeWidth={2.6}/></span><h3 id="lesson-success-heading" ref={successRef} tabIndex={-1}>Занятие проведено</h3><div className="lesson-flow-actions"><button className="secondary" onClick={onPayment}><Wallet size={16}/>Проверить оплату</button>{ready?<button className="primary" disabled={pending} onClick={issue}><Send size={16}/>Выдать домашку</button>:!work.length&&<button className="primary" onClick={()=>onPrepare(defaults)}>Подготовить домашку</button>}</div></section>}
   <section className="lesson-flow-block"><h3><BookOpen size={19}/>Материал занятия</h3>{material?.lessonFile?<a className="attachment" href={fileLink(material.lessonFile)}><FileText size={17}/>Скачать план занятия в Word <Download size={15}/></a>:<p className="muted">Для этой темы нет материала в библиотеке.</p>}{material?.boardLink&&<a href={material.boardLink} target="_blank" rel="noreferrer">Открыть доску</a>}</section>
   {lesson.status==='planned'&&<button className="primary lesson-conduct" disabled={pending} onClick={()=>handle(async()=>{await onConduct();setCompleted(true);})}><Check size={18}/>{pending?'Сохраняем…':'Занятие проведено'}</button>}
   {error&&<p className="form-error" role="alert">{error}</p>}
   <section className="lesson-flow-block lesson-work"><h3><FileText size={19}/>Домашняя работа</h3>
   {ready&&<><strong>{ready.title}</strong><p>Сдать до {dateLabel(ready.due)}</p>{ready.documentId&&<a className="attachment" href={fileLink(ready.documentId)}><Download size={16}/>Скачать домашку в Word</a>}</>}
   {(!ready&&!work.length)&&<p className="muted">Подберите задание из библиотеки или загрузите свой файл.</p>}
   <div className="lesson-flow-actions">
     {ready&&lesson.status==='done'&&!completed&&<button className="primary" disabled={pending} onClick={issue}><Send size={16}/>Выдать в Telegram</button>}
     {(ready||!work.length)&&<button className="secondary" disabled={pending} onClick={()=>onPrepare(ready||defaults,draft)}>{ready?'Настроить или заменить ДЗ':'Подготовить домашку'}</button>}
     {lesson.status==='done'&&!completed&&<button className="secondary" onClick={onPayment}><Wallet size={16}/>Проверить оплату</button>}
   </div>
   {work.filter(h=>h.status!=='draft').map(h=><div className="lesson-issued" key={h.id}><div><strong>{h.title}</strong><p>{h.delivery==='sent'?'Отправлено в Telegram':h.deliveryError||labels[h.status]}</p></div><div className="lesson-flow-actions">
   {h.documentId&&<a className="text-button" href={fileLink(h.documentId)}>Скачать ДЗ</a>}
   <button className="secondary" onClick={()=>onReview(h)}>{h.status==='reviewed'?'Посмотреть оценку':'Поставить оценку'}</button>
   {h.delivery!=='sent'&&<button className="secondary" disabled={pending} onClick={()=>handle(()=>onIssue(h))}>Отправить в Telegram</button>}
   </div></div>)}
   </section>
   <button className="text-button" disabled={pending} onClick={onEdit}>Изменить занятие</button>
 </div>;
}
