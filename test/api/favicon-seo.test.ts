import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
const file=(p:string)=>readFileSync(new URL('../../'+p,import.meta.url));
describe('public Google favicon eligibility',()=>{
 it('declares the same stable crawlable favicon in the shared layout',()=>{
   const layout=file('src/layouts/BaseLayout.astro').toString();
   expect(layout).toContain('<link rel="icon" type="image/png" sizes="728x728" href="/favicon.png" />');
   expect(layout).not.toMatch(/getSiteMediaUrl\('favicon|href="\/api\/upload\/site-favicon/);
 });
 it('serves an actual square PNG with matching declared dimensions',()=>{
   const png=file('public/favicon.png');
   expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
   expect(png.readUInt32BE(16)).toBe(728);
   expect(png.readUInt32BE(20)).toBe(728);
   const ico=file('public/favicon.ico');
   expect(ico.subarray(0,4).toString('hex')).toBe('00000100');
   expect(ico.readUInt16LE(4)).toBeGreaterThan(0);
 });
 it('preserves API and admin crawl blocks without blocking the public icon',()=>{
   const robots=file('public/robots.txt').toString();
   for(const agent of ['Googlebot','Googlebot-Image']){
     const group=robots.split(/\n\s*\n/).find(g=>g.startsWith('User-agent: '+agent+'\n'));
     expect(group).toContain('Disallow: /api/');
     expect(group).toContain('Disallow: /admin/');
     expect(group).toContain('Allow: /');
     expect(group).not.toMatch(/Disallow:\s*\/(?:favicon|\s|$)/m);
   }
 });
});
