import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const site = 'https://arktrading.co.jp';
const analyticsSource = readFileSync(new URL('../../src/components/Analytics.astro', import.meta.url), 'utf8');
const analyticsScript = analyticsSource.match(/<script is:inline define:vars=\{\{ ga4Id, gtmId, hasGtm, shouldLoadDirectGa4 \}\}>([\s\S]*?)<\/script>/)?.[1];
if (!analyticsScript) throw new Error('Candidate analytics script not found');
const helper = ts.transpileModule(readFileSync(new URL('../../src/lib/inquiryConversion.ts', import.meta.url), 'utf8'), {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;

for (const mode of ['gtm', 'ga4'] as const) {
  test('candidate accepted inquiry analytics: '+mode, async ({page})=>{
    // All browser requests fulfilled locally; no real lead or external analytics.
    await page.route('**/*', async route=>{
      if(route.request().url()==='https://qa.invalid/') {
        return route.fulfill({contentType:'text/html',body:`<!doctype html><button id="trigger">Start analytics</button><script>const ga4Id='G-TEST123';const gtmId='GTM-TEST123';const hasGtm=${mode==='gtm'};const shouldLoadDirectGa4=${mode==='ga4'};${analyticsScript}</script><script type="module">${helper}\nwindow.reportAcceptedInquiry=reportAcceptedInquiry;</script>`});
      }
      return route.fulfill({status:200,body:''});
    });
    await page.goto('https://qa.invalid/');
    await page.waitForFunction(()=>typeof (window as any).reportAcceptedInquiry==='function');
    await page.evaluate(()=>{
      const report=(window as any).reportAcceptedInquiry;
      report({success:true,leadAccepted:false},'contact','en');
      report({success:true},'contact','en');
      report({success:true,leadAccepted:true,email:'private@example.test'},'product','ja');
      report({success:true,leadAccepted:true},'invalid','en');
    });
    await page.locator('#trigger').click();
    const events=()=>page.evaluate(()=>((window as any).dataLayer||[]).flatMap((v:any)=>v.event==='generate_lead'?[v]:v[0]==='event'&&v[1]==='generate_lead'?[{event:v[1],...v[2]}]:[]));
    await expect.poll(events).toEqual([{event:'generate_lead',lead_source:'website_product',lead_locale:'ja'}]);
    await page.evaluate(()=>(window as any).reportAcceptedInquiry({success:true,leadAccepted:true},'contact','en'));
    await expect.poll(events).toEqual([{event:'generate_lead',lead_source:'website_product',lead_locale:'ja'},{event:'generate_lead',lead_source:'website_contact',lead_locale:'en'}]);
  });
}

test('fresh public HTML rendered in browser (read-only snapshot)',async({page})=>{
  // Chromium direct external networking is unavailable in this runner.
  // Fetch fresh documents via Node, render those exact HTML bodies in Chromium,
  // and abort every subresource request. This is not live interactive navigation.
  await page.route('**/*',async route=>{
    const r=route.request();
    if(r.resourceType()!=='document' || r.method()!=='GET' || new URL(r.url()).origin!==site) return route.abort();
    const response=await fetch(r.url(),{redirect:'manual',signal:AbortSignal.timeout(20000)});
    return route.fulfill({status:response.status,contentType:'text/html; charset=utf-8',body:await response.text()});
  });
  for(const prefix of ['/en','']){
    const path=prefix+'/inventory/caterpillar-308bcr-excavator-e7176427/';
    const response=await page.goto(site+path,{waitUntil:'domcontentloaded'});
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href',site+path);
    await expect(page.getByText(prefix?'Condition Report':'コンディション',{exact:true})).toBeVisible();
    const guide=prefix+'/machine-guide/caterpillar-e120b-excavator/';
    const guideResponse=await page.goto(site+guide,{waitUntil:'domcontentloaded'});
    expect(guideResponse?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toContainText(/E120B/i);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href',site+guide);
  }
});
