import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const ORIGIN = 'https://arktrading.co.jp';
const decode = s => s.replace(/&amp;|&#38;|&#x26;/gi, '&');
const locs = xml => [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map(m => decode(m[1].trim()));
const allowed = (url, origin) => {
  const u = new URL(url);
  return u.origin === origin && !u.username && !u.password && !u.search &&
    !/^\/(?:api|admin|auth|_astro|cdn-cgi)(?:\/|$)/i.test(u.pathname) &&
    !/(?:^|\/)(?:logout|signout|unsubscribe|delete|remove|reset-password)(?:\/|$)/i.test(u.pathname) &&
    !/\.[a-z0-9]{2,5}$/i.test(u.pathname);
};

export function extractInternalLinks(html, source, origin = ORIGIN) {
  const found = new Set();
  const visible = html.replace(/<!--[^]*?-->|<(?:script|style)\b[^>]*>[^]*?<\/(?:script|style)>/gi, '');
  for (const m of visible.matchAll(/<a\b[^>]*?\s+href\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)) {
    const raw = decode(m[1] ?? m[2]).trim();
    if (!raw || raw.startsWith('#')) continue;
    try {
      const u = new URL(raw, source);
      u.hash = '';
      if (allowed(u.href, origin)) found.add(u.href);
    } catch { /* malformed href is not requested */ }
  }
  return [...found];
}

export async function auditLinks({ origin = ORIGIN, fetchPage, maxPages = 500, maxExtra = 500, concurrency = 3 } = {}) {
  const get = async url => {
    const u = new URL(url);
    if (u.origin !== origin || u.username || u.password) throw Error('Unexpected origin or credentials');
    return fetchPage(url);
  };
  const root = await get(origin + '/sitemap-index.xml');
  if (root.status !== 200) throw Error('Sitemap index HTTP ' + root.status);
  const children = locs(root.html);
  if (!children.length || children.length > 20) throw Error('Unexpected sitemap child count');
  const urls = new Set();
  for (const child of children) {
    const u = new URL(child);
    if (u.origin !== origin || u.search || u.hash || !u.pathname.endsWith('.xml')) throw Error('Invalid sitemap child');
    const r = await get(child);
    if (r.status !== 200) throw Error('Sitemap child HTTP ' + r.status);
    for (const loc of locs(r.html)) {
      if (!allowed(loc, origin) || new URL(loc).hash) throw Error('Unexpected sitemap page');
      urls.add(loc);
      if (urls.size > maxPages) throw Error('Sitemap page limit exceeded');
    }
  }
  if (!urls.size) throw Error('Empty sitemap');
  const edges = new Map(), responses = new Map(), errors = [];
  const batch = async (items, fn) => {
    for (let i = 0; i < items.length; i += concurrency) await Promise.all(items.slice(i,i+concurrency).map(fn));
  };
  const inspect = async (url, collect) => {
    try {
      const r = await get(url);
      responses.set(url,r.status);
      if (r.status !== 200) return;
      if (collect) for (const target of extractInternalLinks(r.html,url,origin)) {
        if (!edges.has(target)) edges.set(target,new Set());
        edges.get(target).add(url);
      }
    } catch (e) { errors.push({url,error:e.name}); }
  };
  await batch([...urls],u=>inspect(u,true));
  const extra = [...edges.keys()].filter(u=>!urls.has(u));
  if (extra.length > maxExtra) throw Error('Internal target limit exceeded');
  await batch(extra,u=>inspect(u,false));
  const broken=[], redirected=[];
  for (const [url,sources] of edges) {
    const status=responses.get(url);
    const row={url,status,sourceCount:sources.size,examples:[...sources].sort().slice(0,3)};
    if (status >= 400) broken.push(row);
    else if (status >= 300 && status < 400) redirected.push(row);
    else if (status !== undefined && status !== 200) errors.push({url,status});
  }
  const sitemapFailures=[...urls].filter(u=>responses.get(u)!==200).map(url=>({url,status:responses.get(url)??0}));
  const orphaned=[...urls].filter(u=>![...(edges.get(u)??[])].some(source=>source!==u)).sort();
  return {sitemapUrls:urls.size,internalTargets:edges.size,extraTargets:extra.length,broken,redirected,orphaned,errors,sitemapFailures};
}
export const hasIssues = r => ['broken','redirected','orphaned','errors','sitemapFailures'].some(k=>r[k].length>0);

async function main() {
  const output=process.argv[2];
  try {
    const summary=await auditLinks({fetchPage:async url=>{
      const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'User-Agent':'ARKTrading-SEO-Audit/1.0'}});
      return {status:r.status,html:await r.text()};
    }});
    if(output)await writeFile(output,JSON.stringify({observedAt:new Date().toISOString(),scope:'Same-origin public sitemap and static anchor crawl; excludes query URLs, assets and restricted routes; not Google indexing evidence',summary},null,2)+'\n');
    console.log(JSON.stringify(summary,null,2));
    if(hasIssues(summary))process.exitCode=2;
  }catch(e){
    if(output)await writeFile(output,JSON.stringify({observedAt:new Date().toISOString(),error:String(e.message)},null,2)+'\n');
    console.error(e.message);process.exitCode=2;
  }
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)await main();
