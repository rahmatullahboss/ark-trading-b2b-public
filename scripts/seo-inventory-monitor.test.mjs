import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectPage } from './seo-inventory-monitor.mjs';
const url='https://arktrading.co.jp/inventory/example/';
test('Japanese product observation, canonical and stock',()=>{
 const r=inspectPage(url,200,'<link href="'+url+'" rel="canonical"><h1>機械</h1><div>コンディション</div><div>中古</div><span>在庫あり</span><script type="application/ld+json">{"@type":"Product","offers":{"availability":"https://schema.org/InStock"}}</script>');
 assert.equal(r.canonical,url);assert.equal(r.product,true);assert.equal(r.condition,'中古');assert.deepEqual(r.stockLabels,['在庫あり']);assert.equal(r.offers[0].availability,'https://schema.org/InStock');
});
test('unpriced product without schema remains a product',()=>{
 const r=inspectPage(url,200,'<h1>Machine</h1><div>Condition Report</div><div>Used</div>');
 assert.equal(r.product,true);assert.equal(r.productSchema,false);assert.equal(r.condition,'Used');
});
test('category is not a product; missing data remains missing',()=>{
 const r=inspectPage(url,200,'<h1>Category</h1><script type="application/ld+json">{"@type":"ItemList"}</script>');
 assert.equal(r.product,false);assert.equal(r.condition,null);assert.deepEqual(r.stockLabels,[]);
});
test('unsupported fallback and broken structured data detected',()=>{
 const r=inspectPage(url,200,'<h1>One</h1><h1>Two</h1><div>Condition</div><div>Excellent condition. Ready for export.</div><script type="application/ld+json">{bad}</script>');
 assert.equal(r.fallback,true);assert.equal(r.invalidJsonLd,1);assert.equal(r.h1.length,2);
});

test('invalid currency display is detected without matching JavaScript internals',()=>{
  assert.equal(inspectPage(url,200,'<span>$NaN</span>').invalidPrice,true);
  assert.equal(inspectPage(url,200,'<span>¥NaN</span>').invalidPrice,true);
  assert.equal(inspectPage(url,200,'<span>USD 500</span><script>const a = "$NaN";</script>').invalidPrice,false);
});
