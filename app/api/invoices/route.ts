import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {sendLessonInvoice,testProvider} from '../../../lib/bot-payments';
import type {Row} from '../../../lib/tutor';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export async function GET(){
 const user=await getChatGPTUser();
 if(!user)return json({error:'Требуется вход'},401);
 const rows=await env.DB!.prepare('SELECT lesson_id AS lessonId,status,amount FROM bot_invoices WHERE owner=? ORDER BY created DESC').bind(user.userId).all();
 return json({invoices:rows.results,bot:(env as any).TELEGRAM_PUBLIC_USERNAME||'',mode:testProvider((env as any).TELEGRAM_PAYMENT_PROVIDER_TOKEN)?'provider':'simulation'});
}

export async function POST(request:Request){
 const user=await getChatGPTUser();
 if(!user)return json({error:'Требуется вход'},401);
 if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'Запрос отклонён'},403);
 const token=(env as any).TELEGRAM_BOT_TOKEN;
 if(!token)return json({error:'Сначала подключите Telegram-бота'},400);
 try{
   const data=await request.json() as Row;
   await sendLessonInvoice(env.DB!,{token,provider:(env as any).TELEGRAM_PAYMENT_PROVIDER_TOKEN},user.userId,String(data.lessonId));
   return json({ok:true});
 }catch(error){return json({error:error instanceof Error?error.message:'Не удалось выставить счёт'},400);}
}
