import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectPage, inspectCategoryClaims } from './seo-inventory-monitor.mjs';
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

const enCategory='https://arktrading.co.jp/en/inventory/excavators/';
const jaCategory='https://arktrading.co.jp/inventory/generators/';
test('category review reports complete currency ranges and shipping indicators',()=>{
  const flags=inspectCategoryClaims(enCategory,'<p>Repairs cost &#36;8,000&ndash;$20,000. Shipping takes 2-6 weeks.</p>');
  assert.deepEqual(flags,[{kind:'price_range',matches:['$8,000–$20,000']},{kind:'shipping_claim',matches:['2-6 weeks']}]);
});
test('Japanese claims remain visible to editorial review',()=>{
  const flags=inspectCategoryClaims(jaCategory,'<p>世界第2位。4〜6台。100万円〜200万円。</p>');
  assert.deepEqual(flags.map(f=>f.kind),['price_range','comparative_claim','shipping_claim']);
});
test('legitimate single price and quote guidance are not flagged',()=>{
  assert.deepEqual(inspectCategoryClaims(enCategory,'<p>USD 500. Request an itemized quotation and inspection evidence.</p>'),[]);
});
test('only category pages are scanned, not products or code',()=>{
  assert.deepEqual(inspectCategoryClaims(url,'<p>$8,000-$20,000</p>'),[]);
  assert.deepEqual(inspectCategoryClaims(enCategory,'<!-- fully inspected --><script>const x="$8,000-$20,000";</script><template>2-6 weeks</template>'),[]);
});
test('review indicators are separate from technical results',()=>{
  const r=inspectPage(enCategory,200,'<link rel="canonical" href="'+enCategory+'"><h1>Category</h1><p>Fully inspected.</p>');
  assert.equal(r.invalidPrice,false);
  assert.equal(r.claimReview[0].kind,'inspection_claim');
});
