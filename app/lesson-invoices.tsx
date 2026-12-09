'use client';
import {CheckCircle2} from 'lucide-react';
import {useEffect,useState} from 'react';
import type {Data,Row} from '../lib/tutor';
import {dateLabel,money} from '../lib/tutor';

async function request(body?:Row){
 const response=await fetch('/api/invoices',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 const value=await response.json() as Row;
 if(!response.ok)throw Error(value.error||'Не удалось загрузить счета');
 return value;
}

export default function LessonInvoices({data}:{data:Data}){
 const [info,setInfo]=useState<Row>({invoices:[]}),[selected,select]=useState(''),[busy,setBusy]=useState(false);
 const [message,setMessage]=useState(''),[error,setError]=useState(''),[code,setCode]=useState('');
 const lessons=data.lessons.filter(l=>l.status==='done'&&l.price>0).sort((a,b)=>b.start.localeCompare(a.start));
 const current=lessons.find(l=>l.id===selected)||lessons[0];
 useEffect(()=>{select(new URLSearchParams(location.search).get('lesson')||'');},[]);
 const invoice=info.invoices.find((i:Row)=>i.lessonId===current?.id);
 const who=(id:string)=>data.students.find(s=>s.id===id)?.name||'Ученик';
 async function reload(){setInfo(await request());}
 useEffect(()=>{
   async function load(){
     try{
       const first=await request();setInfo(first);
       const receipt=new URLSearchParams(location.hash.slice(1)).get('receipt');
       if(first.demo && receipt){
         await request({action:'redeem',receipt});await reload();setMessage('Квитанция подтверждена.');
         history.replaceState(null,'',location.pathname+location.search);
       }
     }catch(e){setError(e instanceof Error?e.message:'Счета недоступны');}
   }
   void load();
   const focus=()=>{void reload().catch(()=>{});};window.addEventListener('focus',focus);
   return()=>window.removeEventListener('focus',focus);
 },[]);
 async function action(kind:'issue'|'redeem'|'refresh'|'complete'){
   setBusy(true);setError('');setMessage('');
   try{
     if(kind==='issue'){await request({action:kind,lessonId:current?.id});setMessage(info.demo?'Ссылка готова. Откройте счёт в Telegram.':'Счёт отправлен ученику в Telegram.');}
     if(kind==='complete'){await request({action:kind,lessonId:current?.id});setMessage('Учебный платёж завершён.');}
     if(kind==='redeem'){await request({action:kind,receipt:code.trim()});setCode('');setMessage('Учебная оплата подтверждена.');}
     await reload();
   }catch(e){setError(e instanceof Error?e.message:'Попробуйте ещё раз');}finally{setBusy(false);}
 }
 return <section className="invoice-panel"><div className="invoice-heading"><div><h2>Учебные счета</h2><p>{info.demo?'Выставьте счёт, подтвердите его в чате и вернитесь с квитанцией.':'Выберите проведённый урок. Для отправки счёта подключите Telegram в карточке ученика.'}</p></div>
 {info.bot&&<a href={'https://t.me/'+info.bot} target="_blank" rel="noreferrer">@{info.bot}</a>}</div>
 <p>Тестовый режим · деньги не списываются.</p>
 <div className="invoice-actions"><label>Проведённое занятие<select disabled={!current||busy} value={current?.id||''} onChange={e=>{select(e.target.value);setMessage('');setError('');}}>
 {!current&&<option value="">Пока нет проведённых занятий</option>}
 {lessons.map(l=><option key={l.id} value={l.id}>{who(l.studentId)} · {dateLabel(l.start)} · {money(l.price)}</option>)}</select></label>
 {invoice?.status==='paid'?<span className="invoice-complete"><CheckCircle2 size={18}/>Платёж завершён</span>:info.demo?<><button className="primary" disabled={!current||busy} onClick={()=>action('complete')}>Завершить учебную оплату</button>{invoice?.url&&<a className="secondary" href={invoice.url} target="_blank" rel="noreferrer">Счёт в Telegram</a>}{!invoice&&<button className="secondary" disabled={!current||busy} onClick={()=>action('issue')}>Выставить счёт в Telegram</button>}</>:invoice?.url?<a className="primary" href={invoice.url} target="_blank" rel="noreferrer">Открыть счёт в Telegram</a>:
 <button className="primary" disabled={!current||busy} onClick={()=>action('issue')}>{invoice?.status==='paid'?'Учебная оплата подтверждена':invoice?'Отправить счёт повторно':'Выставить счёт'}</button>}</div>
 {info.demo&&<details><summary>Ввести квитанцию из Telegram</summary><label>Код из сообщения бота<input value={code} onChange={e=>setCode(e.target.value)} placeholder="v1.…"/></label><button className="secondary" disabled={!code||busy} onClick={()=>action('redeem')}>Проверить квитанцию</button></details>}
 {info.invoices.length>0&&<div className="invoice-history"><button className="secondary" disabled={busy} onClick={()=>action('refresh')}>Обновить статус</button>
 {info.invoices.map((i:Row)=>{const l=data.lessons.find(l=>l.id===i.lessonId);return <p key={i.lessonId}><strong>{l?who(l.studentId):'Занятие'} · {money(i.amount)}</strong><span>{i.status==='paid'?'✓ Подтверждено':'Ожидает подтверждения'}</span></p>})}</div>}
 {message&&<p role="status">{message}</p>}{error&&<p className="form-error" role="alert">{error}</p>}</section>;
}
