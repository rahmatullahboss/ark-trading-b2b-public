import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const origin = 'https://arktrading.co.jp';
const categorySlugs = new Set(['excavators','mini-excavators','wheel-loaders','forklifts','tractors','trucks','generators','vehicles']);
const isKnownCategory = url => {
  const path = new URL(url).pathname.match(/^\/(?:en\/)?inventory\/([^/]+)\/?$/);
  return Boolean(path && categorySlugs.has(path[1]));
};

// Review indicators only: a matched claim may have legitimate supporting evidence.
export function inspectCategoryClaims(url, html) {
  if (!isKnownCategory(url)) return [];
  const text = clean(html.replace(/<!--[^]*?-->|<(?:script|style|template)\b[^>]*>[^]*?<\/(?:script|style|template)>/gi, '')
    .replace(/&nbsp;|&#160;/gi, ' ').replace(/&dollar;|&#36;|&#x24;/gi, () => '$')
    .replace(/&ndash;|&#8211;/gi, '–').replace(/&mdash;|&#8212;/gi, '—'));
  const patterns = {
    price_range: /(?:\$|\bUSD\s*)\s*\d[\d,]*(?:\.\d+)?\s*(?:-|–|—|to)\s*(?:\$|USD\s*)?\s*\d[\d,]*(?:\.\d+)?|\d[\d,]*万(?:円)?\s*[〜～–-]\s*\d[\d,]*万(?:円)?/gi,
    inspection_claim: /every (?:unit|excavator) (?:is |undergoes |has been )?(?:inspected|rigorously|certified)|fully inspected|certified mechanics|all (?:units|machines) (?:are )?inspected|認定整備士|すべての(?:機材|ショベル)は.{0,50}(?:検査|点検)/gi,
    comparative_claim: /\d+(?:[.-]\d+)?\s*%\s*(?:of|fewer|less|以上|少ない)|world.s (?:#1|largest|leading|second-largest)|世界第[１２12]位|世界最大/gi,
    shipping_claim: /\b\d+\s*[-–]\s*\d+\s*(?:weeks|units)\b|\d+\s*[〜～]\s*\d+\s*(?:週間|台)/gi,
  };
  return Object.entries(patterns).flatMap(([kind, pattern]) => {
    const matches = [...new Set([...text.matchAll(pattern)].map(m=>m[0]))].slice(0,10);
    return matches.length ? [{kind,matches}] : [];
  });
}
const clean = s => s.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const locs = xml => [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map(m => clean(m[1]));
const attr = (tag, name) => tag.match(new RegExp('(?:^|\\s)' + name + '=["\\\']([^"\\\']*)["\\\']', 'i'))?.[1] ?? null;
const tags = (html, name) => [...html.matchAll(new RegExp('<'+name+'\\b[^>]*>', 'gi'))].map(m=>m[0]);

export function inspectPage(url, status, html) {
  const canonical = tags(html, 'link').find(t => attr(t,'rel') === 'canonical');
  const heading = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(m=>clean(m[1]));
  const condition = html.match(/(?:コンディション|Condition(?: Report)?)\s*<\/div>\s*<div\b[^>]*>([\s\S]*?)<\/div>/i);
  const nodes = [];
  let invalidJsonLd = 0;
  for (const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const v=JSON.parse(m[1]); nodes.push(...(Array.isArray(v)?v:[v]), ...(v['@graph']??[])); } catch { invalidJsonLd++; }
  }
  const product = nodes.find(n => n?.['@type'] === 'Product' || (Array.isArray(n?.['@type']) && n['@type'].includes('Product')));
  const offers = product?.offers ? (Array.isArray(product.offers) ? product.offers : [product.offers]) : [];
  const badge = [...html.matchAll(/>\s*(在庫あり|売切れ|近日入荷|新着|IN STOCK|SOLD OUT|COMING SOON|NEW)\s*<\//g)].map(m=>m[1]);
  const visibleText = clean(html.replace(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi, ''));
  const invalidPrice = /(?:[$¥￥]|\b(?:USD|JPY)\s*)\s*(?:NaN|Infinity)\b/i.test(visibleText);
  const fallback = /Excellent condition\. Ready for export\.|良好な状態。輸出準備完了/.test(condition?.[1]??'');
  return {url,status,canonical:canonical?attr(canonical,'href'):null,h1:heading,product:!!product||!!condition,productSchema:!!product,condition:condition?clean(condition[1]):null,stockLabels:[...new Set(badge)],offers:offers.map(o=>({availability:o.availability??null,itemCondition:o.itemCondition??null})),fallback,invalidJsonLd,invalidPrice,claimReview:inspectCategoryClaims(url,html)};
}

async function get(url) {
  if (new URL(url).origin!==origin) throw new Error('Unexpected origin: '+url);
  const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'User-Agent':'ARKTrading-SEO-Audit/1.0'}});
  return {status:response.status,html:await response.text()};
}
async function crawl() {
  const sitemap=await get(origin+'/sitemap-index.xml');
  if(sitemap.status!==200)throw new Error('Sitemap index HTTP '+sitemap.status);
  const children=locs(sitemap.html);
  if(!children.length||children.length>20)throw new Error('Unexpected sitemap child count');
  const urls=new Set();
  for(const url of children){const r=await get(url);if(r.status!==200)throw new Error('Child sitemap HTTP '+r.status+' '+url);for(const loc of locs(r.html))urls.add(loc);}
  const candidates=[...urls].filter(url=>new URL(url).origin===origin && /^\/(?:en\/)?inventory\/[^/]+\/?$/.test(new URL(url).pathname));
  if(!candidates.length||candidates.length>500)throw new Error('Unexpected inventory URL count: '+candidates.length);
  const rows=[];
  for(let i=0;i<candidates.length;i+=3){
    rows.push(...await Promise.all(candidates.slice(i,i+3).map(async url=>{try{const r=await get(url);return inspectPage(url,r.status,r.html);}catch(e){return {url,status:0,error:String(e.message)};}})));
  }
  const claimReview=rows.filter(r=>r.claimReview?.length).map(r=>({url:r.url,flags:r.claimReview}));
  const products=rows.filter(r=>r.product);
  const ja=products.filter(r=>!new URL(r.url).pathname.startsWith('/en/'));
  const en=products.filter(r=>new URL(r.url).pathname.startsWith('/en/'));
  const key=r=>new URL(r.url).pathname.replace(/^\/en\//,'/').replace(/\/$/,'');
  const jaKeys=new Set(ja.map(key)),enKeys=new Set(en.map(key));
  const unmatched=[...ja.filter(r=>!enKeys.has(key(r))),...en.filter(r=>!jaKeys.has(key(r)))].map(r=>r.url);
  const issues=rows.filter(r=>r.status!==200||r.canonical!==r.url||r.h1?.length!==1||r.invalidJsonLd||r.product&&!r.condition||!r.product&&!isKnownCategory(r.url)||r.fallback||r.invalidPrice).map(r=>r.url);
  const summary={sitemapUrls:urls.size,candidates:rows.length,products:products.length,ja:ja.length,en:en.length,jaProductSchema:ja.filter(r=>r.productSchema).length,enProductSchema:en.filter(r=>r.productSchema).length,jaStock:ja.filter(r=>r.stockLabels.includes('在庫あり')).length,enStock:en.filter(r=>r.stockLabels.includes('IN STOCK')).length,jaConditions:ja.reduce((a,r)=>(a[r.condition??'(missing)']=(a[r.condition??'(missing)']??0)+1,a),{}),unmatched,issues,claimReview,categoryPages:rows.filter(r=>!r.product&&isKnownCategory(r.url)&&r.status===200).map(r=>r.url)};
  const receipt={observedAt:new Date().toISOString(),scope:'Public read-only inventory sitemap crawl; stock labels are not physical verification; claimReview flags require evidence review and do not fail technical QA',summary,rows};
  const output=process.argv[2];if(output)await writeFile(output,JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify(summary,null,2));
  if(!ja.length||!en.length||unmatched.length||issues.length)process.exitCode=2;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await crawl();
