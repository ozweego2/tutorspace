import {env} from 'cloudflare:workers';
import {processUpdate} from '../../../lib/bot-payments';
import type {Row} from '../../../lib/tutor';
export const dynamic='force-dynamic';

export async function POST(request:Request){
 const settings=env as Cloudflare.Env & {TUTORSPACE_POLL_KEY?:string;TELEGRAM_BOT_TOKEN?:string;TELEGRAM_PAYMENT_PROVIDER_TOKEN?:string};
 if(!settings.TUTORSPACE_POLL_KEY || request.headers.get('X-TutorSpace-Key')!==settings.TUTORSPACE_POLL_KEY)return new Response(null,{status:403});
 if(!settings.TELEGRAM_BOT_TOKEN || !env.DB)return new Response(null,{status:503});
 const update=await request.json() as Row;
 if(!Number.isSafeInteger(update.update_id))return new Response(null,{status:400});
 const db=env.DB,id='hook-'+update.update_id,lease=Date.now()+60000;
 const lock=await db.prepare(`INSERT INTO bot_polling(id,lease) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET lease=excluded.lease
   WHERE bot_polling.offset=0 AND bot_polling.lease<?`).bind(id,lease,Date.now()).run();
 if(!lock.meta.changes){
   const state=await db.prepare('SELECT offset FROM bot_polling WHERE id=?').bind(id).first<Row>();
   return new Response(null,{status:state?.offset===1?204:503});
 }
 try{
   await processUpdate(db,{token:settings.TELEGRAM_BOT_TOKEN,signingKey:(env as any).DEMO_RECEIPT_SIGNING_KEY,provider:settings.TELEGRAM_PAYMENT_PROVIDER_TOKEN},update);
 }catch(error){
   if(!(error instanceof Error && ['tg-400','tg-403'].includes(error.name))){
     await db.prepare('UPDATE bot_polling SET lease=0 WHERE id=? AND lease=?').bind(id,lease).run();
     return new Response(null,{status:503});
   }
 }
 await db.prepare('UPDATE bot_polling SET offset=1 WHERE id=? AND lease=?').bind(id,lease).run();
 if(update.update_id%100===0)await db.prepare("DELETE FROM bot_polling WHERE id LIKE 'hook-%' AND offset=1 AND lease<?").bind(Date.now()-3*86400000).run();
 return new Response(null,{status:204});
}
