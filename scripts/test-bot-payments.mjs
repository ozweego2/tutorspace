import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {buildSync} from 'esbuild';

const sql=new DatabaseSync(':memory:');
for(const name of readdirSync('drizzle').filter(name=>name.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+name,'utf8'));
const db={prepare(query){let args=[];return {
 bind(...values){args=values;return this;},
 async first(){return sql.prepare(query).get(...args);},
 async run(){return {meta:{changes:Number(sql.prepare(query).run(...args).changes)}};}
};}};
const module={exports:{}};
new Function('module','exports',buildSync({entryPoints:['lib/bot-payments.ts'],bundle:true,format:'cjs',write:false}).outputFiles[0].text)(module,module.exports);
const {processUpdate,testProvider}=module.exports;
const outgoing=[];
globalThis.fetch=async(url,init)=>{outgoing.push({method:String(url).split('/').pop(),body:JSON.parse(init.body)});return Response.json({ok:true,result:{message_id:5}});};
const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const settings={token:'fixture',signingKey:JSON.stringify(await crypto.subtle.exportKey('jwk',keys.privateKey))};
const msg=(chat,text)=>({update_id:50,message:{chat:{id:chat,type:'private'},from:{id:chat},text}});
const ref='a'.repeat(32);
await processUpdate(db,settings,msg(77,'/start ts_'+ref+'_80000'));
const invoice=outgoing.at(-1).body;
const click=(user)=>({callback_query:{id:'query',from:{id:user},message:{chat:{id:user,type:'private'},message_id:99,caption:invoice.caption},data:invoice.reply_markup.inline_keyboard[0][0].callback_data}});
await processUpdate(db,settings,click(55));assert.equal(sql.prepare('SELECT status FROM bot_invoices').get().status,'open');
await processUpdate(db,settings,click(77));
assert.equal(sql.prepare('SELECT status FROM bot_invoices').get().status,'paid');
const receipt=outgoing.at(-1).body.text.split('\n').at(-1);
const parts=receipt.split('.');
assert.equal(parts[1],ref);assert.equal(parts[2],'80000');
assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},keys.publicKey,Buffer.from(parts[3],'base64url'),Buffer.from(parts.slice(0,3).join('.'))));
const publicFixture=JSON.stringify(await crypto.subtle.exportKey('jwk',keys.publicKey));
const adapterSource=readFileSync('demo/invoices.ts','utf8').replace(/^const publicKey=.+;$/m,'const publicKey='+publicFixture+';');
const adapter={exports:{}};
new Function('module','exports',buildSync({stdin:{contents:adapterSource,loader:'ts'},bundle:true,format:'cjs',write:false}).outputFiles[0].text)(adapter,adapter.exports);
const demo={lessons:[{id:'lesson',status:'done',price:80000}]};
const call=body=>adapter.exports.demoInvoices(demo,'POST',body,()=>{});
await call({action:'issue',lessonId:'lesson'});await call({action:'issue',lessonId:'lesson'});
assert.equal(demo.invoices.length,1);assert.match(demo.invoices[0].url,/^https:\/\/t\.me\/prepodallbot\?start=ts_/);
await assert.rejects(call({action:'redeem',receipt}),/том же браузере/);
demo.invoices[0].reference=ref;
await assert.rejects(call({action:'redeem',receipt:receipt.replace('.80000.','.99999.')}),/Подпись/);
await call({action:'redeem',receipt});await call({action:'redeem',receipt});
assert.equal(demo.invoices[0].status,'paid');
await processUpdate(db,settings,click(77));assert.equal(sql.prepare('SELECT count(*) AS n FROM bot_invoices').get().n,1);
assert.equal(sql.prepare('SELECT count(*) AS n FROM payments').get().n,0);
assert.equal(testProvider('12:LIVE:unsafe'),false);
const provider={...settings,provider:'123:TEST:fixture'};
await processUpdate(db,provider,msg(88,'/pay'));
const apiInvoice=outgoing.at(-1);assert.equal(apiInvoice.method,'sendInvoice');
const checkout={from:{id:88},invoice_payload:apiInvoice.body.payload,currency:'RUB',total_amount:80000,id:'q'};
for(const [alteration,ok] of [[{total_amount:1},false],[{currency:'USD'},false],[{from:{id:99}},false],[{},true]]){
 await processUpdate(db,provider,{pre_checkout_query:{...checkout,...alteration}});assert.equal(outgoing.at(-1).body.ok,ok);
}
const success={message:{from:{id:88},chat:{id:88,type:'private'},successful_payment:{...checkout,telegram_payment_charge_id:'fixture-charge'}}};
await processUpdate(db,provider,success);await processUpdate(db,provider,success);
assert.equal(sql.prepare("SELECT count(*) AS n FROM bot_invoices WHERE charge_id='fixture-charge'").get().n,1);
console.log('Passed: payer, amount, currency, simulation, signed receipt, provider pre-checkout, duplicate delivery, isolated test ledger.');
