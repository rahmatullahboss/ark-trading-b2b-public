import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditLinks,extractInternalLinks,hasIssues} from './seo-internal-link-monitor.mjs';
const origin='https://example.test';
const fixture=(overrides={})=>{
 const routes={'/sitemap-index.xml':{status:200,html:'<loc>'+origin+'/sitemap.xml</loc>'},'/sitemap.xml':{status:200,html:'<loc>'+origin+'/a/</loc><loc>'+origin+'/b/</loc>'},'/a/':{status:200,html:'<a href="/b/">B</a>'},'/b/':{status:200,html:'<a href="/a/">A</a>'},...overrides};
 const visited=[];
 return {visited,fetchPage:async url=>{visited.push(url);const r=routes[new URL(url).pathname];if(!r)throw Error('Missing fixture');return r;}};
};
test('healthy linked pages',async()=>{const r=await auditLinks({origin,...fixture()});assert.equal(r.sitemapUrls,2);assert.equal(hasIssues(r),false);});
test('broken and redirected extra links plus self-only orphan',async()=>{const r=await auditLinks({origin,...fixture({'/a/':{status:200,html:'<a href="/a/">A</a><a href="/missing/">missing</a><a href="/old/">old</a>'},'/b/':{status:200,html:''},'/missing/':{status:404,html:''},'/old/':{status:301,html:''}})});assert.equal(r.broken.length,1);assert.equal(r.redirected.length,1);assert.equal(r.orphaned.length,2);assert.equal(hasIssues(r),true);});
test('exclude query, foreign, credential, unsafe paths, assets, fake script links',()=>{const r=extractInternalLinks('<a href="/b/#x">B</a><a href="/api/x">API</a><a href="/logout/">out</a><a href="/admin/">admin</a><a href="/a/?x=1">Q</a><a href="https://other.test/">foreign</a><a href="https://user@example.test/">credentials</a><a href="/x.pdf">asset</a><script>let x=\'<a href="/fake/">fake</a>\';</script>',origin+'/a/',origin);assert.deepEqual(r,[origin+'/b/']);});
test('foreign sitemap child rejected before request',async()=>{const f=fixture({'/sitemap-index.xml':{status:200,html:'<loc>https://other.test/sitemap.xml</loc>'}});await assert.rejects(auditLinks({origin,...f}),/Invalid sitemap child/);assert.equal(f.visited.length,1);});
test('sitemap failure cannot pass even without incoming links',async()=>{const r=await auditLinks({origin,...fixture({'/b/':{status:503,html:''}})});assert.equal(r.sitemapFailures.length,1);assert.equal(hasIssues(r),true);});
test('extra target budget enforced',async()=>{await assert.rejects(auditLinks({origin,maxExtra:0,...fixture({'/a/':{status:200,html:'<a href="/extra/">extra</a>'}})}),/target limit/);});
