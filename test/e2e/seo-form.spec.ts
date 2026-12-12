import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { createInquiryBackend } from './inquiry-backend-fixture';
const read=(path:string)=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const helper=read('src/lib/inquiryConversion.ts');
for(const source of ['contact','product'] as const)for(const locale of ['ja','en'] as const)for(const integration of [false,true]){
 test('candidate form '+source+' '+locale+(integration?' with local SQLite backend':' with mocked API'),async({page})=>{
  const backend=integration?createInquiryBackend():null;
  try {
  const path=source==='product'?'src/components/InquiryFormCard.astro':locale==='ja'?'src/pages/contact.astro':'src/pages/en/contact.astro';
  const script=read(path).match(/<script>\s*(import \{ reportAcceptedInquiry \}[\s\S]*?)<\/script>/)?.[1];
  if(!script)throw new Error('Missing candidate handler '+path);
  const code=ts.transpileModule(helper+'\n'+script.replace(/import \{ reportAcceptedInquiry \} from '[^']+';/,'')+'\nwindow.dispatchEvent(new Event("fixture-ready"));',{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
  const formAttrs=source==='contact'?'id="contact-form"':`data-inquiry-form data-source="product" data-locale="${locale}" data-submit-label="Send"`;
  const submitAttrs=source==='contact'?'id="submit-btn"':'data-submit-btn';
  const successAttrs=source==='contact'?'id="form-success"':'data-form-success';
  const errorAttrs=source==='contact'?'id="form-error"':'data-form-error';
  const productName = source === 'contact' ? (locale === 'ja' ? '機材: 油圧ショベル | 仕向地: バングラデシュ' : 'Equipment: Excavators | Destination: Bangladesh') : 'QA fixture';
  const productInput = `<input name="product" value="${productName}" readonly>`;
  const html=`<!doctype html><style>.hidden{display:none}</style><script>window.__ready=false;window.__events=[];window.addEventListener('fixture-ready',()=>window.__ready=true);window.addEventListener('ark:accepted-inquiry',e=>window.__events.push(e.detail));</script><form ${formAttrs} data-turnstile-enabled="true"><input name="name" required><input name="email" type="email" required><input name="company"><input name="phone">${productInput}<textarea name="message" required></textarea><input type="hidden" name="website"><input type="hidden" name="cf-turnstile-response"><button type="submit" ${submitAttrs}><span>Send</span></button><div class="hidden" ${successAttrs}>Accepted</div><div class="hidden" ${errorAttrs}></div></form><script type="module">${code}</script>`;
  let outcome='reject';
  const requests:any[]=[];
  await page.route('**/*',async route=>{
   const req=route.request();
   if(req.url()==='https://qa.invalid/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
   if(req.url()==='https://qa.invalid/api/inquiries'&&req.method()==='POST'){
    requests.push(req.postDataJSON());
    if(outcome==='accept')await new Promise(resolve=>setTimeout(resolve,250));
     if(backend){
      const result=await backend.submit(req.postDataJSON());
      return route.fulfill({status:result.status,contentType:'application/json',body:result.body});
     }
    return route.fulfill({status:outcome==='reject'?429:201,contentType:'application/json',body:JSON.stringify(outcome==='reject'?{error:'Rate limited'}:{success:true,leadAccepted:outcome==='accept'})});
   }
   return route.abort();
  });
  const open=async()=>{await page.goto('https://qa.invalid/');await page.waitForFunction(()=>(window as any).__ready===true);await page.locator('[name=name]').fill('Fixture Buyer');await page.locator('[name=email]').fill('fixture@example.test');await page.locator('[name=message]').fill('QA only');};
  const events=()=>page.evaluate(()=>(window as any).__events);
  const button=page.locator('button[type=submit]');
  const error=page.locator(source==='contact'?'#form-error':'[data-form-error]');
  const success=page.locator(source==='contact'?'#form-success':'[data-form-success]');
  const supplyMock=()=>page.locator('[name="cf-turnstile-response"]').evaluate((el:HTMLInputElement)=>el.value='[REDACTED_SECRET]');
  await open();await button.click();
  await expect(error).toBeVisible();await expect(button).toBeEnabled();expect(requests).toHaveLength(0);
  await supplyMock();
  await button.click();await expect(error).toHaveText(integration?'Too many requests. Please try again later.':'Rate limited');await expect(button).toBeEnabled();expect(requests).toHaveLength(1);expect(await events()).toEqual([]);
  outcome='accept';backend?.allow();
  await button.click();await page.locator('form').evaluate(form=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
  await expect(success).toBeVisible();await expect(button).toBeHidden();
  expect(requests).toHaveLength(2);expect(requests[1]).toMatchObject({source,locale,email:'fixture@example.test',product:productName});
  expect(await events()).toEqual([{source,locale}]);
  outcome='spam';await open();await supplyMock();
  await page.locator('[name=website]').evaluate((el:HTMLInputElement)=>el.value='bot');
  await button.click();await expect(success).toBeVisible();expect(requests).toHaveLength(3);expect(requests[2].website).toBe('bot');expect(await events()).toEqual([]);
  if(backend){
   const result=backend.rows();
   expect(result.inquiries).toHaveLength(1);expect(result.messages).toHaveLength(1);
   expect(result.inquiries[0]).toMatchObject({source,locale,email:'fixture@example.test',message:'QA only',product:productName});
   expect(result.messages[0]).toMatchObject({inquiry_id:result.inquiries[0].id,direction:'inbound',channel:'form',sender_email:'fixture@example.test',body_text:'QA only'});
   expect(result.providers).toEqual(['turnstile','notification']);expect(result.scheduled).toBe(1);
  }
  }finally{backend?.close();}
 });
}
