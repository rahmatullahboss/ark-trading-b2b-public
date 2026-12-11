/**
 * categoryContent.ts
 * Programmatic SEO content for category landing pages.
 * Each category has unique bilingual descriptions, FAQs, buying tips, and meta.
 */

export interface CategoryFAQ {
  question: string;
  answer: string;
}

export interface CategorySEOContent {
  slug: string;
  dbCategory: string;
  nameEn: string;
  nameJa: string;
  titleEn: string;
  titleJa: string;
  metaDescEn: string;
  metaDescJa: string;
  heroDescEn: string;
  heroDescJa: string;
  whyJapanEn: string;
  whyJapanJa: string;
  buyingTipsEn: string[];
  buyingTipsJa: string[];
  faqEn: CategoryFAQ[];
  faqJa: CategoryFAQ[];
  relatedCategories: string[];
  topBrands: string[];
}

export const CATEGORY_SEO_CONTENT: CategorySEOContent[] = [
  {
    slug: 'excavators',
    dbCategory: 'excavator',
    nameEn: 'Excavators',
    nameJa: '油圧ショベル',
    titleEn: 'Used Excavators from Japan — Export-Ready Hydraulic Excavators',
    titleJa: '中古油圧ショベル | 日本から輸出 — Ark Trading',
    metaDescEn: 'Buy premium used excavators direct from Japan. Komatsu, Hitachi, Caterpillar — fully inspected, export-ready heavy machinery from Nagoya. Competitive B2B pricing.',
    metaDescJa: '日本から高品質な中古油圧ショベルを直接輸出。コマツ、日立、キャタピラーなど。名古屋から検査済み重機をB2B価格でご提供。',
    heroDescEn: 'Ark Trading exports premium used hydraulic excavators from Japan to buyers worldwide. Every unit is sourced from Japan\'s top auctions, rigorously inspected by certified mechanics, and shipped via Nagoya port. From 1-ton mini excavators to 50-ton heavy-duty machines — we deliver Japanese reliability at competitive prices.',
    heroDescJa: 'アークトレーディングは日本の主要オークションから調達した高品質中古油圧ショベルを世界中のバイヤーへ輸出します。すべての機材は認定整備士による厳格な検査を経て、名古屋港から出荷。1トンのミニショベルから50トン級の大型機まで、日本品質を競争力のある価格でお届けします。',
    whyJapanEn: 'Japanese excavators are globally recognized for their superior engineering, lower operating hours compared to global averages, and meticulous maintenance records. Brands like Komatsu (the world\'s second-largest construction equipment manufacturer) and Hitachi produce machines built to last 15,000+ hours. Japanese auction-sourced units typically have 3,000-8,000 hours — representing significant remaining service life at a fraction of new equipment cost.',
    whyJapanJa: '日本製ショベルは優れたエンジニアリング、世界平均より低い稼働時間、そして細心のメンテナンス記録で世界的に評価されています。コマツ（世界第2位の建設機械メーカー）や日立の機械は15,000時間以上の耐用年数を持ち、日本のオークション出品機は通常3,000～8,000時間と、新品コストの数分の一で大きな残存価値を提供します。',
    buyingTipsEn: [
      'Check operating hours — Japanese units typically have 30-50% fewer hours than equivalents in other markets',
      'Verify maintenance records (整備記録) — most Japanese owners keep detailed service logs',
      'Inspect undercarriage condition — this is often the most expensive component to replace',
      'Confirm export compliance — some models require deregistration before export',
      'Request a pre-purchase inspection report with photos and video from our team',
    ],
    buyingTipsJa: [
      '稼働時間を確認 — 日本の機材は他市場の同等品より30〜50%少ない稼働時間が一般的',
      '整備記録を確認 — 日本のオーナーは詳細な整備ログを保管しています',
      '足回りの状態を検査 — 交換費用が最も高い部品です',
      '輸出コンプライアンスを確認 — 一部モデルは輸出前の抹消登録が必要',
      '購入前検査レポート（写真・動画付き）をチームにリクエストしてください',
    ],
    faqEn: [
      { question: 'How much does a used excavator from Japan cost?', answer: 'Prices vary by size, brand, and condition. Mini excavators (1-7 tons) typically range from $8,000-$35,000 USD. Medium excavators (8-20 tons) range from $25,000-$80,000 USD. Large excavators (20-50 tons) start from $50,000 USD. All prices are FOB Nagoya and include pre-export inspection.' },
      { question: 'Which Japanese excavator brands are available?', answer: 'We source from all major Japanese brands: Komatsu (PC series), Hitachi (ZX series), Kobelco (SK series), CAT (imported models), Kubota, Yanmar, and Takeuchi. Komatsu and Hitachi together account for over 60% of Japan\'s domestic excavator market.' },
      { question: 'How are the excavators inspected before export?', answer: 'Every excavator undergoes a comprehensive multi-point inspection: engine and transmission diagnostics, hydraulic pressure testing, undercarriage measurement, electrical system check, and structural frame inspection. You receive a detailed report with photos and video before shipment.' },
      { question: 'Can I buy from Japanese auctions through Ark Trading?', answer: 'Yes. We act as your authorized proxy bidder at Japan\'s major heavy equipment auctions including USS, Arai, Aucnet, and regional auctions across Japan. We provide translated auction sheets, real-time bidding, and transparent pricing with no hidden margins.' },
      { question: 'What shipping options are available for excavators?', answer: 'We offer RoRo (Roll-on/Roll-off) shipping for drivable units and container shipping for smaller excavators or disassembled units. Shipping from Nagoya port reaches major destinations in 2-6 weeks depending on location.' },
      { question: 'Do Japanese used excavators come with warranty?', answer: 'Used machinery is sold as-is, but our rigorous pre-export inspection ensures transparency about condition. We provide a detailed condition report before you commit to purchase. Many of our repeat B2B clients have operated Japanese machines for 5-10 years after purchase without major issues.' },
    ],
    faqJa: [
      { question: '日本からの中古ショベルの価格はいくらですか？', answer: 'サイズ、ブランド、状態により異なります。ミニショベル（1〜7トン）は約100万〜400万円、中型ショベル（8〜20トン）は400万〜1000万円、大型ショベル（20〜50トン）は800万円〜が目安です。すべてFOB名古屋価格で輸出前検査を含みます。' },
      { question: 'どのブランドのショベルがありますか？', answer: 'コマツ（PCシリーズ）、日立（ZXシリーズ）、コベルコ（SKシリーズ）、CAT、クボタ、ヤンマー、竹内など主要ブランドを取り扱っています。コマツと日立で日本国内ショベル市場の60%以上を占めています。' },
      { question: '輸出前の検査はどのように行われますか？', answer: 'すべてのショベルは包括的なマルチポイント検査を受けます：エンジン・トランスミッション診断、油圧圧力テスト、足回り測定、電気システムチェック、フレーム構造検査。出荷前に写真・動画付きの詳細レポートをお送りします。' },
      { question: 'オークション代行は可能ですか？', answer: 'はい。USS、アライ、オークネットなど日本の主要重機オークションで公認プロキシ入札者として活動します。翻訳済み出品シート、リアルタイム入札、隠れたマージンのない透明な料金体系を提供します。' },
    ],
    relatedCategories: ['mini-excavators', 'wheel-loaders', 'trucks'],
    topBrands: ['Komatsu', 'Hitachi', 'Kobelco', 'CAT', 'Kubota'],
  },
  {
    slug: 'mini-excavators',
    dbCategory: 'mini_excavator',
    nameEn: 'Mini Excavators',
    nameJa: 'ミニショベル',
    titleEn: 'Used Mini Excavators for Sale in Japan | 1-7 Ton Export',
    titleJa: '中古ミニショベル | 日本から輸出 — Ark Trading',
    metaDescEn: 'Used mini excavators for sale in Japan, 1-7 ton. Kubota, Yanmar, Komatsu and more, inspected and export-ready from Nagoya.',
    metaDescJa: '日本製中古ミニショベル（1〜7トン）を直接輸出。クボタ、ヤンマー、コマツなど。狭所作業に最適。名古屋港から出荷。',
    heroDescEn: 'Japanese mini excavators are a strong fit for urban construction, landscaping, utility work, and confined spaces. These 1-7 ton machines combine compact dimensions with capable hydraulics, and Japan is home to leading manufacturers such as Kubota, Yanmar, Komatsu, Hitachi, and Takeuchi.',
    heroDescJa: '日本製ミニショベルはコンパクト建設機械の世界基準です。都市建設、造園、ユーティリティ作業、狭所作業に最適な1〜7トンクラスの機械は、パワフルな油圧と優れた操作性を兼ね備えています。日本は世界のミニショベルの40%以上を生産しており、中古機は優れた価値を提供します。',
    whyJapanEn: 'Japan dominates global mini excavator production. Kubota, Yanmar, and Komatsu pioneered the compact excavator category and continue to lead in innovation. Japanese-market mini excavators benefit from strict domestic emission standards, regular maintenance culture, and typically accumulate fewer hours than units in other markets. A 5-year-old Japanese mini excavator often has only 2,000-4,000 operating hours.',
    whyJapanJa: '日本はミニショベル生産で世界を牽引しています。クボタ、ヤンマー、コマツがコンパクトショベルカテゴリーを開拓し、技術革新をリードし続けています。日本市場のミニショベルは厳格な排出基準、定期的なメンテナンス文化の恩恵を受け、他市場より少ない稼働時間が一般的です。',
    buyingTipsEn: [
      'Mini excavators fit inside standard 20ft and 40ft shipping containers — reducing shipping costs significantly',
      'Check zero-tail-swing capability if you need tight-space operation',
      'Kubota and Yanmar dominate the under-5-ton segment with excellent parts availability worldwide',
      'Rubber tracks are ideal for finished surfaces; steel tracks for rough terrain',
    ],
    buyingTipsJa: [
      'ミニショベルは標準20ft・40ftコンテナに積載可能 — 輸送コストの大幅削減',
      '狭所作業が必要な場合はゼロテールスイング機能を確認',
      'クボタとヤンマーは5トン未満で世界的に部品供給が豊富',
      'ゴムクローラーは仕上げ面に、スチールクローラーは不整地に最適',
    ],
    faqEn: [
      { question: 'What size mini excavator do I need?', answer: 'For residential and landscaping: 1-3 tons. For utility and light construction: 3-5 tons. For medium construction and demolition: 5-7 tons. The most popular exported sizes are 3-ton (versatile) and 5-ton (powerful yet compact) units.' },
      { question: 'Can mini excavators be shipped in containers?', answer: 'Yes — this is a major advantage. Most mini excavators (up to 5 tons) fit in a standard 20ft container. Larger 6-7 ton units fit in 40ft containers. Container shipping is more cost-effective and secure than RoRo for smaller machines.' },
      { question: 'How much does a used mini excavator from Japan cost?', answer: 'Prices range from $5,000-$30,000 USD depending on size, brand, year, and hours. A typical 3-ton Kubota or Yanmar with 3,000 hours costs $12,000-$18,000 FOB Nagoya.' },
      { question: 'What brands make the best mini excavators?', answer: 'Kubota is the global market leader for mini excavators, followed by Yanmar, Komatsu, Caterpillar (Japanese-made models), Hitachi, and Takeuchi. Kubota and Yanmar parts are available in virtually every country.' },
    ],
    faqJa: [
      { question: 'どのサイズのミニショベルが必要ですか？', answer: '住宅・造園工事：1〜3トン。ユーティリティ・軽建設：3〜5トン。中規模建設・解体：5〜7トン。最も人気のある輸出サイズは3トン（汎用性）と5トン（パワフルかつコンパクト）です。' },
      { question: 'ミニショベルはコンテナで出荷できますか？', answer: 'はい。ほとんどのミニショベル（5トンまで）は標準20ftコンテナに積載可能です。6〜7トンクラスは40ftコンテナに適合します。小型機にはRoRoよりコンテナ輸送が経済的で安全です。' },
    ],
    relatedCategories: ['excavators', 'forklifts', 'tractors'],
    topBrands: ['Kubota', 'Yanmar', 'Komatsu', 'Takeuchi', 'Hitachi'],
  },
  {
    slug: 'wheel-loaders',
    dbCategory: 'wheel_loader',
    nameEn: 'Wheel Loaders',
    nameJa: 'ホイールローダー',
    titleEn: 'Used Wheel Loaders from Japan — Komatsu, CAT, Kawasaki',
    titleJa: '中古ホイールローダー | 日本から輸出 — Ark Trading',
    metaDescEn: 'Japanese used wheel loaders for sale. Komatsu WA series, CAT 910-980, Kawasaki — inspected and export-ready from Nagoya, Japan.',
    metaDescJa: '日本製中古ホイールローダーを直接輸出。コマツWAシリーズ、CAT、川崎など。検査済み、名古屋港から出荷。',
    heroDescEn: 'Japanese wheel loaders deliver exceptional productivity for material handling, aggregates, mining, and construction. Our inventory features premium units from Komatsu (WA series), Caterpillar, Kawasaki, and Hitachi — all sourced from Japanese auctions and rigorously inspected before export.',
    heroDescJa: '日本製ホイールローダーは資材運搬、骨材、鉱業、建設で卓越した生産性を発揮します。コマツ（WAシリーズ）、CAT、川崎、日立など、日本のオークションから調達し厳格な検査を経たプレミアム機材をご提供。',
    whyJapanEn: 'Komatsu is the world\'s leading wheel loader manufacturer, and their WA-series loaders are renowned for fuel efficiency, operator comfort, and durability. Japanese-market loaders benefit from paved-road operation (reducing wear), regular dealer maintenance, and Japan\'s temperate climate which prevents extreme corrosion.',
    whyJapanJa: 'コマツは世界トップのホイールローダーメーカーであり、WAシリーズは燃費効率、オペレーター快適性、耐久性で定評があります。日本市場のローダーは舗装路走行（摩耗低減）、ディーラー定期メンテナンス、温暖な気候（極端な腐食防止）の恩恵を受けています。',
    buyingTipsEn: [
      'Bucket capacity and operating weight determine productivity — match to your application',
      'Check tire condition — wheel loader tires are a significant replacement cost',
      'Z-bar linkage offers best digging force; parallel linkage provides better load retention',
      'Komatsu WA series has excellent global parts and service network',
    ],
    buyingTipsJa: [
      'バケット容量と運転重量が生産性を決定 — 用途に合わせて選択',
      'タイヤ状態を確認 — ホイールローダーのタイヤ交換は高額',
      'Z-バーリンケージは掘削力、パラレルリンケージは荷物保持に優れる',
      'コマツWAシリーズは世界的に部品・サービスネットワークが充実',
    ],
    faqEn: [
      { question: 'What sizes of wheel loaders are available?', answer: 'We stock compact (1-3 cubic meter bucket), medium (3-5 cubic meter), and large (5+ cubic meter) wheel loaders. Popular export models include Komatsu WA100, WA200, WA320, WA380, and WA470.' },
      { question: 'How are wheel loaders shipped from Japan?', answer: 'Wheel loaders are typically shipped via RoRo (Roll-on/Roll-off) vessels from Nagoya port. Compact models can be disassembled and container-shipped to reduce costs. Transit time is 2-6 weeks to most destinations.' },
      { question: 'What is the price range for used Japanese wheel loaders?', answer: 'Compact loaders start from $15,000 USD. Medium loaders (WA200-WA320 class) range $25,000-$60,000. Large loaders (WA380+) start from $50,000. Prices are FOB Nagoya.' },
    ],
    faqJa: [
      { question: 'どのサイズのホイールローダーがありますか？', answer: 'コンパクト（バケット1〜3㎥）、中型（3〜5㎥）、大型（5㎥以上）を取り揃えています。人気の輸出モデルはコマツWA100、WA200、WA320、WA380、WA470です。' },
      { question: '輸送方法は？', answer: 'ホイールローダーは通常、名古屋港からRoRo船で出荷します。コンパクトモデルは解体してコンテナ輸送も可能です。到着まで2〜6週間です。' },
    ],
    relatedCategories: ['excavators', 'forklifts', 'trucks'],
    topBrands: ['Komatsu', 'CAT', 'Kawasaki', 'Hitachi', 'Volvo'],
  },
  {
    slug: 'forklifts',
    dbCategory: 'forklift',
    nameEn: 'Forklifts',
    nameJa: 'フォークリフト',
    titleEn: 'Used Forklifts from Japan — Toyota, Komatsu, Mitsubishi',
    titleJa: '中古フォークリフト | 日本から輸出 — Ark Trading',
    metaDescEn: 'Premium Japanese used forklifts for sale. Toyota, Komatsu, Mitsubishi, Nissan — warehouse and industrial forklifts exported from Nagoya.',
    metaDescJa: '日本製中古フォークリフトを直接輸出。トヨタ、コマツ、三菱、日産など。倉庫・産業用フォークリフトを名古屋から出荷。',
    heroDescEn: 'Japan is the world\'s largest forklift manufacturer. Toyota alone holds over 30% of the global forklift market share. Our inventory of used Japanese forklifts — from 1-ton warehouse units to 15-ton heavy-duty models — represents exceptional value. Each unit is inspected, tested, and ready for immediate deployment.',
    heroDescJa: '日本は世界最大のフォークリフト製造国です。トヨタだけで世界のフォークリフト市場の30%以上を占めています。1トンの倉庫用から15トンの大型モデルまで、検査・テスト済みの中古日本製フォークリフトを即戦力としてお届けします。',
    whyJapanEn: 'Toyota is the world\'s #1 forklift manufacturer, and Japanese brands (Toyota, Komatsu, Mitsubishi, Nissan/UniCarriers) collectively produce over 50% of global forklifts. Japanese-market forklifts are maintained to manufacturer specifications with genuine parts, and Japan\'s indoor warehouse use means many units have minimal weather exposure and corrosion.',
    whyJapanJa: 'トヨタは世界第1位のフォークリフトメーカーであり、日本ブランド（トヨタ、コマツ、三菱、日産）は世界のフォークリフト生産の50%以上を占めています。日本市場のフォークリフトは純正部品でメーカー仕様通りにメンテナンスされ、屋内使用が多いため腐食が極めて少ないです。',
    buyingTipsEn: [
      'Toyota forklifts have the best resale value and parts availability globally',
      'Choose between IC (internal combustion) and electric based on your operating environment',
      'Mast type matters: standard, full-free, or triple-stage for different ceiling heights',
      'Japanese forklifts fit standard containers — typically 2-3 units per 40ft container',
    ],
    buyingTipsJa: [
      'トヨタフォークリフトは世界最高のリセールバリューと部品供給力',
      'IC（内燃機関）と電動を作業環境に合わせて選択',
      'マストタイプ：標準、フルフリー、トリプルステージから天井高に応じて選択',
      '日本製フォークリフトは標準コンテナに積載可能 — 40ftコンテナに2〜3台',
    ],
    faqEn: [
      { question: 'How much does a used forklift from Japan cost?', answer: '1-3 ton forklifts: $3,000-$12,000 USD. 3-5 ton: $8,000-$25,000. 5-10 ton: $15,000-$45,000. Toyota and Komatsu hold the best value. Prices are FOB Nagoya.' },
      { question: 'Can multiple forklifts be shipped in one container?', answer: 'Yes — this is one of the biggest advantages of buying forklifts from Japan. 2-3 standard forklifts fit in a 40ft container, dramatically reducing per-unit shipping costs for bulk buyers.' },
      { question: 'What fuel types are available?', answer: 'We offer diesel, LPG (propane), gasoline, and electric forklifts. Diesel units are most popular for outdoor heavy lifting. Electric models are ideal for indoor warehouse use. We can source specific fuel types on request.' },
    ],
    faqJa: [
      { question: '中古フォークリフトの価格は？', answer: '1〜3トン：40万〜150万円。3〜5トン：100万〜300万円。5〜10トン：200万〜500万円。トヨタとコマツが最も高い価値を維持します。FOB名古屋価格。' },
      { question: '複数台をコンテナで出荷できますか？', answer: 'はい。40ftコンテナに標準フォークリフトを2〜3台積載可能です。まとめ買いで1台あたりの輸送コストを大幅に削減できます。' },
    ],
    relatedCategories: ['wheel-loaders', 'trucks', 'generators'],
    topBrands: ['Toyota', 'Komatsu', 'Mitsubishi', 'Nissan', 'TCM'],
  },
  {
    slug: 'tractors',
    dbCategory: 'tractor',
    nameEn: 'Tractors',
    nameJa: 'トラクター',
    titleEn: 'Used Tractors from Japan — Kubota, Yanmar, Iseki, John Deere',
    titleJa: '中古トラクター | 日本から輸出 — Ark Trading',
    metaDescEn: 'Japanese used tractors for sale. Kubota, Yanmar, Iseki — reliable agricultural equipment exported from Nagoya. Perfect for farming and land management.',
    metaDescJa: '日本製中古トラクターを直接輸出。クボタ、ヤンマー、イセキなど。農業・土地管理に最適。名古屋港から出荷。',
    heroDescEn: 'Japanese tractors are trusted worldwide for their compact design, fuel efficiency, and exceptional durability. Kubota and Yanmar are among the world\'s top tractor brands, and Japan\'s used tractor market offers remarkable value — many units with under 1,000 operating hours at a fraction of new equipment cost.',
    heroDescJa: '日本製トラクターはコンパクトな設計、燃費効率、卓越した耐久性で世界中から信頼されています。クボタとヤンマーは世界トップクラスのトラクターブランドであり、稼働時間1,000時間未満の中古機が新品の数分の一の価格で入手可能です。',
    whyJapanEn: 'Japan has over 1.3 million agricultural tractors in use domestically, creating an enormous used market. Japanese farmers maintain equipment meticulously, and many tractors are used only seasonally (rice cultivation), resulting in extremely low operating hours. A 10-year-old Japanese Kubota tractor often has just 500-1,500 hours — equivalent to 1-3 years of continuous use elsewhere.',
    whyJapanJa: '日本には130万台以上のトラクターが稼働しており、膨大な中古市場があります。日本の農家は機材を細心にメンテナンスし、多くのトラクターは季節的使用（稲作）のため稼働時間が極めて低く、10年経過のクボタでも500〜1,500時間程度です。',
    buyingTipsEn: [
      'Japanese tractors often have incredibly low hours — 500-1,500 hours for 10+ year old units',
      'Check for 4WD capability if operating on slopes or soft ground',
      'PTO (Power Take-Off) type matters for implement compatibility',
      'Kubota and Yanmar parts are available in virtually every country',
    ],
    buyingTipsJa: [
      '日本のトラクターは驚くほど低い稼働時間 — 10年以上でも500〜1,500時間',
      '傾斜地や軟弱地盤で使用する場合は4WD機能を確認',
      'PTO（パワーテイクオフ）タイプはアタッチメント互換性に重要',
      'クボタとヤンマーの部品は世界中で入手可能',
    ],
    faqEn: [
      { question: 'How much does a used Japanese tractor cost?', answer: 'Small tractors (15-25HP): $2,000-$8,000 USD. Medium (25-50HP): $5,000-$15,000. Large (50-100HP): $10,000-$30,000. Japanese tractors offer exceptional value due to low operating hours.' },
      { question: 'Are Japanese tractors compatible with international implements?', answer: 'Most Japanese tractors use standard 3-point hitch systems (Category 1 or 2) compatible with implements worldwide. Check PTO speed (540/720 RPM) for rotary tiller and mower compatibility.' },
      { question: 'How many tractors fit in a shipping container?', answer: 'Compact tractors (under 30HP): 3-4 units in a 40ft container. Medium tractors: 2-3 units. This makes bulk purchasing extremely cost-effective for dealers.' },
    ],
    faqJa: [
      { question: '日本の中古トラクターの価格は？', answer: '小型（15〜25馬力）：30万〜100万円。中型（25〜50馬力）：60万〜200万円。大型（50〜100馬力）：150万〜400万円。低稼働時間により優れた価値を提供します。' },
      { question: 'コンテナに何台積めますか？', answer: 'コンパクトトラクター（30馬力未満）は40ftコンテナに3〜4台、中型で2〜3台積載可能です。まとめ買いで輸送コストを大幅に削減。' },
    ],
    relatedCategories: ['mini-excavators', 'generators', 'vehicles'],
    topBrands: ['Kubota', 'Yanmar', 'Iseki', 'Mitsubishi', 'John Deere'],
  },
  {
    slug: 'trucks',
    dbCategory: 'dump_truck',
    nameEn: 'Commercial Trucks',
    nameJa: '商用トラック',
    titleEn: 'Used Commercial Trucks from Japan — Dump Trucks, Cargo Trucks',
    titleJa: '中古商用トラック | 日本から輸出 — Ark Trading',
    metaDescEn: 'Japanese used commercial trucks for sale. Dump trucks, cargo trucks, crane trucks — Isuzu, Hino, Mitsubishi Fuso. Direct export from Nagoya.',
    metaDescJa: '日本製中古商用トラックを直接輸出。ダンプトラック、カーゴトラック、クレーン付きトラック。いすゞ、日野、三菱ふそう。名古屋から出荷。',
    heroDescEn: 'Japanese commercial trucks are the backbone of infrastructure projects worldwide — from construction dump trucks to flatbed cargo carriers. Brands like Isuzu, Hino (Toyota Group), and Mitsubishi Fuso are engineered for reliability in demanding conditions. Our export-ready inventory includes dump trucks, cargo trucks, crane trucks, and specialized vehicles.',
    heroDescJa: '日本製商用トラックは世界中のインフラプロジェクトの基盤です。いすゞ、日野（トヨタグループ）、三菱ふそうなど、過酷な条件下での信頼性に定評のあるブランドを取り揃え、ダンプ、カーゴ、クレーン付きなど各種トラックを輸出します。',
    whyJapanEn: 'Japan enforces strict vehicle inspection standards (車検/shaken) every 2 years, ensuring commercial trucks are maintained to high standards. Japan\'s well-maintained road network means less structural damage. Left-hand-drive conversion is available for specific markets.',
    whyJapanJa: '日本の厳格な車検制度（2年ごと）により商用トラックは高い基準で維持されています。整備された道路網で構造的ダメージが少なく、特定市場向けの左ハンドル転換も対応可能です。',
    buyingTipsEn: [
      'Check gross vehicle weight rating matches your country\'s road regulations',
      'Verify emission standards compliance for your destination country',
      'Japanese trucks are right-hand drive — confirm this is acceptable in your market',
      'Dump body condition and hydraulic lift system should be thoroughly inspected',
    ],
    buyingTipsJa: [
      '車両総重量が仕向国の道路規制に適合するか確認',
      '仕向国の排ガス基準への適合を確認',
      '日本のトラックは右ハンドル — 市場での受入可否を確認',
      'ダンプボディと油圧リフトシステムの状態を徹底検査',
    ],
    faqEn: [
      { question: 'What types of commercial trucks are available?', answer: 'We export dump trucks (2-20 ton payload), cargo/flatbed trucks, crane-equipped trucks (Unic, Tadano), mixer trucks, and specialized vehicles. Popular brands include Isuzu, Hino, Mitsubishi Fuso, and UD Trucks (Nissan Diesel).' },
      { question: 'How much does a used Japanese truck cost?', answer: 'Light trucks (2-4 ton): $5,000-$15,000. Medium (4-8 ton): $10,000-$30,000. Heavy (8-20 ton): $20,000-$60,000. Crane trucks command a premium based on crane capacity.' },
    ],
    faqJa: [
      { question: 'どのような商用トラックがありますか？', answer: 'ダンプトラック（積載2〜20トン）、カーゴ/平ボディ、クレーン付き（ユニック、タダノ）、ミキサー車など各種を取り扱い。いすゞ、日野、三菱ふそう、UDトラックスが人気ブランドです。' },
    ],
    relatedCategories: ['excavators', 'wheel-loaders', 'vehicles'],
    topBrands: ['Isuzu', 'Hino', 'Mitsubishi Fuso', 'UD Trucks', 'Toyota'],
  },
  {
    slug: 'generators',
    dbCategory: 'generator',
    nameEn: 'Generators',
    nameJa: '発電機',
    titleEn: 'Used Generators from Japan — Denyo, Airman, Kubota',
    titleJa: '中古発電機 | 日本から輸出 — Ark Trading',
    metaDescEn: 'Japanese used generators for sale. Denyo, Airman, Kubota — diesel generators from 10kVA to 500kVA. Export-ready from Nagoya port.',
    metaDescJa: '日本製中古発電機を直接輸出。デンヨー、エアマン、クボタなど。10kVA〜500kVAディーゼル発電機。名古屋港から出荷。',
    heroDescEn: 'Japanese generators from Denyo and Airman are the industry standard for construction sites, events, and backup power worldwide. These ultra-reliable diesel generators feature low noise levels, excellent fuel efficiency, and robust build quality. Our inventory ranges from portable 10kVA units to heavy-duty 500kVA systems.',
    heroDescJa: '日本製発電機のデンヨーとエアマンは世界中の建設現場、イベント、非常用電源の業界標準です。低騒音、優れた燃費効率、堅牢な構造品質を備えたディーゼル発電機を10kVAの可搬型から500kVAの大型まで取り揃えています。',
    whyJapanEn: 'Denyo is the world\'s leading portable generator manufacturer, and Airman (Hokuetsu Industries) is renowned across Asia and the Middle East. Japanese generators are designed for Japan\'s demanding construction industry standards — ultra-quiet operation, compact footprint, and exceptional fuel efficiency.',
    whyJapanJa: 'デンヨーは世界トップの可搬型発電機メーカーであり、エアマン（北越工業）はアジア・中東で高い評価を得ています。日本の厳格な建設業界基準に設計された超静音、コンパクト、高燃費効率の発電機です。',
    buyingTipsEn: [
      'Match kVA output to your power requirements with 20-30% overhead margin',
      'Soundproof models (super-silent type) are essential for urban and event use',
      'Generators ship efficiently in containers — 4-6 small units per 40ft container',
      'Check voltage/frequency output matches your country (50Hz/60Hz, single/three phase)',
    ],
    buyingTipsJa: [
      '必要電力に20〜30%の余裕を持たせたkVA出力を選択',
      '超静音型は都市部・イベント使用に必須',
      'コンテナ輸送に最適 — 40ftコンテナに小型4〜6台積載可能',
      '電圧・周波数が仕向国に適合するか確認（50Hz/60Hz、単相/三相）',
    ],
    faqEn: [
      { question: 'What generator sizes are available?', answer: 'We stock 10kVA-500kVA diesel generators. Most popular export sizes: 25kVA, 45kVA, 100kVA, and 200kVA. Denyo and Airman are our primary brands.' },
      { question: 'How much does a used Japanese generator cost?', answer: 'Small (10-25kVA): $2,000-$6,000. Medium (25-100kVA): $5,000-$20,000. Large (100-500kVA): $15,000-$60,000. Prices FOB Nagoya.' },
    ],
    faqJa: [
      { question: 'どのサイズの発電機がありますか？', answer: '10kVA〜500kVAのディーゼル発電機を取り揃え。人気サイズは25kVA、45kVA、100kVA、200kVA。デンヨーとエアマンが主要ブランドです。' },
    ],
    relatedCategories: ['forklifts', 'trucks', 'tractors'],
    topBrands: ['Denyo', 'Airman', 'Kubota', 'Yanmar', 'Mitsubishi'],
  },
  {
    slug: 'vehicles',
    dbCategory: 'used_car',
    nameEn: 'Passenger Vehicles',
    nameJa: '乗用車',
    titleEn: 'Used Vehicles from Japan — Cars, SUVs, Vans for Export',
    titleJa: '中古乗用車 | 日本から輸出 — Ark Trading',
    metaDescEn: 'Japanese used vehicles for export. Toyota, Nissan, Honda, Suzuki — passenger cars, SUVs, and vans. Direct from Japanese auctions via Nagoya.',
    metaDescJa: '日本製中古車を直接輸出。トヨタ、日産、ホンダ、スズキなど。乗用車、SUV、バン。日本のオークションから名古屋経由で出荷。',
    heroDescEn: 'Japanese used vehicles are the most sought-after in global markets — and for good reason. Japan\'s strict biennial vehicle inspection (shaken/車検) ensures every car on the road meets high safety and emission standards. Combined with Japan\'s culture of meticulous maintenance, this creates an unmatched supply of high-quality used vehicles at competitive prices.',
    heroDescJa: '日本の中古車は世界市場で最も人気があります。2年ごとの厳格な車検制度により走行中のすべての車が高い安全・排出基準を満たし、細心のメンテナンス文化と相まって、高品質な中古車を競争力のある価格で提供しています。',
    whyJapanEn: 'Japan is the world\'s third-largest car market with over 3.5 million used vehicles traded annually at auction. The mandatory shaken inspection system means vehicles are regularly maintained. Japanese roads are well-paved, reducing undercarriage damage. Low average annual mileage (8,000-10,000 km) compared to global averages means more life remaining.',
    whyJapanJa: '日本は年間350万台以上の中古車がオークションで取引される世界第3位の自動車市場です。車検制度による定期的メンテナンス、整備された道路による低ダメージ、年間走行距離8,000〜10,000kmの低走行が特徴です。',
    buyingTipsEn: [
      'Check auction grade — Japanese auctions use detailed grading systems (3-5 star)',
      'Verify mileage is recorded in kilometers (not miles)',
      'Right-hand drive is standard — confirm acceptance in your country',
      'Toyota and Nissan have the strongest global parts and service networks',
    ],
    buyingTipsJa: [
      'オークション評価点を確認 — 日本のオークションは詳細な格付けシステムを使用',
      '走行距離がキロメートル表記であることを確認',
      '右ハンドルが標準 — 仕向国での受入可否を確認',
      'トヨタと日産は世界最強の部品・サービスネットワークを保有',
    ],
    faqEn: [
      { question: 'What types of vehicles can you export?', answer: 'We export sedans, SUVs, pickup trucks, minivans, cargo vans, and commercial vehicles. Popular models include Toyota Land Cruiser, Hilux, HiAce, Nissan Patrol, and Suzuki Jimny.' },
      { question: 'How does the Japanese auction system work?', answer: 'Japanese vehicle auctions (USS, TAA, CAA) grade every car on interior, exterior, and mechanical condition on a 1-5 scale. We translate auction sheets, provide photos, recommend bidding limits, and handle all post-auction logistics.' },
    ],
    faqJa: [
      { question: 'どのような車両を輸出できますか？', answer: 'セダン、SUV、ピックアップ、ミニバン、商用バンなどを輸出。人気モデルはトヨタ ランドクルーザー、ハイラックス、ハイエース、日産 パトロール、スズキ ジムニーなど。' },
    ],
    relatedCategories: ['trucks', 'forklifts'],
    topBrands: ['Toyota', 'Nissan', 'Honda', 'Suzuki', 'Mitsubishi'],
  },
];

/** Lookup by slug or dbCategory */
export function getCategoryContent(key: string): CategorySEOContent | undefined {
  return CATEGORY_SEO_CONTENT.find(c => c.slug === key || c.dbCategory === key);
}

/** Get all category slugs */
export function getAllCategorySlugs(): string[] {
  return CATEGORY_SEO_CONTENT.map(c => c.slug);
}
