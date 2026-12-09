import {createRoot} from 'react-dom/client';
import {useState,type FormEvent} from 'react';
import Workspace from '../app/workspace';
import AboutPage from '../app/about/page';
import {demoStore,installDemo} from './browser-store';
import {demoBase,demoNavigate} from './route';
import '../app/globals.css';
import '../app/product-v2.css';
import '../app/planner.css';
import '../app/product-v3.css';
import '../app/mobile.css';
import '../app/product-v4.css';
import '../app/product-v5.css';
import './demo.css';
installDemo();
try{const mode=JSON.parse(localStorage.getItem('tutorspace-public-demo-v1')||'null')?.preferences?.mode||'dark';document.documentElement.dataset.mode=mode;}catch{}
const dateInMoscow=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date());
const defenseLogin=dateInMoscow==='2026-12-09'||dateInMoscow==='2026-12-10';
const sessionKey='tutorspace-demo-login-'+dateInMoscow;
function SignIn({onEnter}:{onEnter:()=>void}){
 const [login,setLogin]=useState(''),[error,setError]=useState('');
 function submit(event:FormEvent){event.preventDefault();if(login.trim().toLowerCase()!=='user'){setError('Введите имя user.');return;}sessionStorage.setItem(sessionKey,'1');onEnter();}
 return <main className="demo-login"><form onSubmit={submit}><p className="demo-login-brand">TutorSpace ✳</p><h1>Кабинет репетитора</h1><label>Имя пользователя<input autoFocus autoComplete="username" placeholder="user" value={login} onChange={event=>{setLogin(event.target.value);setError('');}} required/></label>{error&&<p role="alert">{error}</p>}<button type="submit">Войти</button></form></main>;
}
const pages=['overview','calendar','students','homework','bank','progress','finance','settings','about'];
function Demo(){const [revision,setRevision]=useState(0),[signedIn,setSignedIn]=useState(()=>sessionStorage.getItem(sessionKey)==='1');if(defenseLogin&&!signedIn)return <SignIn onEnter={()=>setSignedIn(true)}/>;const segment=location.pathname.replace(demoBase,'').replace(/\/+$/,'');const page=pages.includes(segment)?segment:'overview';return <><aside className="demo-ribbon" aria-label="Демонстрационная версия"><span><strong>Учебное демо</strong><span>Вымышленные ученики · записи только в твоём браузере</span></span><div><a href="https://github.com/ozweego2/tutorspace" target="_blank" rel="noopener noreferrer">Код и коммиты</a><button onClick={()=>{if(confirm('Сбросить демонстрационные записи в этом браузере? Личный сайт и другие посетители не изменятся.')){demoStore.reset();setRevision(x=>x+1);demoNavigate('/overview');}}}>Сбросить демо</button>{defenseLogin&&<button onClick={()=>{sessionStorage.removeItem(sessionKey);setSignedIn(false);}}>Выйти</button>}</div></aside><div key={revision} className="demo-content">{page==='about'?<AboutPage/>:<Workspace user={{name:'Преподаватель математики',email:'demo@tutorspace.local'}} initialPage={page}/>}</div></>;}
createRoot(document.getElementById('root')!).render(<Demo/>);
