import {env} from 'cloudflare:workers';
import {demoAction} from '../../../lib/demo-homework';
export async function POST(request:Request){
 const config=env as Cloudflare.Env & {TUTORSPACE_POLL_KEY?:string;TELEGRAM_BOT_TOKEN?:string};
 if(!config.TUTORSPACE_POLL_KEY || request.headers.get('X-TutorSpace-Key')!==config.TUTORSPACE_POLL_KEY)return new Response(null,{status:403});
 if(!config.TELEGRAM_BOT_TOKEN||!env.DB)return Response.json({error:'Бот недоступен'},{status:503});
 try{return Response.json(await demoAction(env.DB,config.TELEGRAM_BOT_TOKEN,await request.json()));}
 catch(e){return Response.json({error:e instanceof Error?e.message:'Telegram недоступен'},{status:400});}
}
