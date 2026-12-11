import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import app from '../../src/worker';

export function createInquiryBackend() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys=ON');
  for(const file of ['0003_inquiries.sql','0013_inquiry_mailbox.sql']) {
    sql.exec(readFileSync(new URL('../../migrations/'+file,import.meta.url),'utf8'));
  }
  const prepare=(statement:string, values:SQLInputValue[]=[]):any=>({
    bind:(...next:SQLInputValue[])=>prepare(statement,next),
    run:async()=>{const r=sql.prepare(statement).run(...values);return {success:true,meta:{changes:r.changes}};},
  });
  const db={prepare,batch:async(statements:any[])=>{const result=[];for(const statement of statements)result.push(await statement.run());return result;}};
  let rateLimited=true;
  const session={get:async()=>rateLimited?'5':'0',put:async()=>undefined};
  const providers:string[]=[];
  const notifications:Promise<unknown>[]=[];
  const env={
    DB:db, SESSION:session,
    TURNSTILE_SECRET_KEY:'[REDACTED_SECRET]',
    BREVO_API_KEY:'[REDACTED_SECRET]',
    BREVO_FROM_EMAIL:'fixture@example.test',
    WAIT_UNTIL:(promise:Promise<unknown>)=>notifications.push(promise),
  };
  return {
    allow(){rateLimited=false;},
    async submit(body:unknown) {
      const original=globalThis.fetch;
      globalThis.fetch=async(input)=>{
        const url=String(input);
        if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify'){
          providers.push('turnstile');return Response.json({success:true});
        }
        if(url==='https://api.brevo.com/v3/smtp/email'){
          providers.push('notification');return Response.json({messageId:'fixture'}, {status:201});
        }
        throw new Error('Unexpected external request blocked: '+url);
      };
      try{
        const result=await app.fetch(new Request('http://localhost/api/inquiries',{method:'POST',headers:{'Content-Type':'application/json','Origin':'http://localhost'},body:JSON.stringify(body)}),env as any,{} as any);
        await Promise.all(notifications);
        return {status:result.status,body:await result.text()};
      }finally{globalThis.fetch=original;}
    },
    rows(){return {inquiries:sql.prepare('SELECT id,source,locale,email,message,product FROM inquiries').all(),messages:sql.prepare('SELECT inquiry_id,direction,channel,sender_email,body_text FROM inquiry_messages').all(),providers:[...providers],scheduled:notifications.length};},
    close(){sql.close();},
  };
}
