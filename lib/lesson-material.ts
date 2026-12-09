import type {Data,Row} from './tutor';

const normalize=(value:unknown)=>String(value??'').toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const topicKey=(value:unknown)=>normalize(value).replace(/^квадратные? кор(ень|ни)$/,'квадратные корни').replace(/^квадратный корень$/,'квадратные корни');
export function lessonMaterial(data:Data,lesson:Row){
 const lib=data.library||[],pupil=data.students.find(s=>s.id===lesson.studentId);
 const linked=data.homework.find(h=>h.lessonId===lesson.id && h.libraryId);
 const exact=lib.find(r=>r.id===linked?.libraryId);
 if(exact)return exact;
 const topic=topicKey(lesson.topic);
 const indexed=lib.find(r=>r.courseKey===lesson.planKey && r.position===lesson.planIndex);
 if(indexed && (!topic||topicKey(indexed.title)===topic))return indexed;
 if(!topic)return undefined;
 const candidates=lib.filter(r=>r.subject===lesson.subject && topicKey(r.title)===topic);
 return candidates.find(r=>pupil?.level && (r.level===pupil.level||r.levels?.includes(pupil.level))) ||
   (candidates.length===1?candidates[0]:undefined);
}
export function homeworkDefaults(lesson:Row, material?:Row){
 return {
   studentId:lesson.studentId,lessonId:lesson.id,title:lesson.topic||material?.title||'Практика после занятия',
   due:new Date(Math.max(Date.parse(lesson.end)||0,Date.now())+48*3600000).toISOString(),
   libraryId:material?.id||null,documentId:material?.homeworkFile||null,description:material?.description||'',status:'draft',
 };
}
export function startsIn(lesson:Row, now=Date.now()){
 const minutes=Math.ceil((Date.parse(lesson.start)-now)/60000);
 if(minutes<=0)return {text:Date.parse(lesson.end)>now?'Урок уже идёт':'Время занятия прошло',tone:'soon'};
 const days=Math.floor(minutes/1440),hours=Math.floor((minutes%1440)/60),rest=minutes%60;
 const interval=days?`${days} дн.${hours?' '+hours+' ч':''}`:hours?`${hours} ч${rest?' '+rest+' мин':''}`:`${minutes} мин`;
 return {text:'Через '+interval,tone:minutes<=120?'soon':minutes<1440?'today':'later'};
}
