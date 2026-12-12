/**
 * exportContent.ts
 * Programmatic SEO content for country-specific export landing pages.
 * Focused on wealthy/high-GDP countries that import Japanese machinery.
 */

export interface ExportFAQ {
  question: string;
  answer: string;
}

export interface ExportCountryContent {
  slug: string;
  nameEn: string;
  nameJa: string;
  flagEmoji: string;
  titleEn: string;
  titleJa: string;
  metaDescEn: string;
  metaDescJa: string;
  heroDescEn: string;
  heroDescJa: string;
  shippingInfoEn: string;
  shippingInfoJa: string;
  popularCategories: string[];
  importRegulationsEn: string[];
  importRegulationsJa: string[];
  faqEn: ExportFAQ[];
  faqJa: ExportFAQ[];
  transitDays: string;
  portOfEntry: string;
  shippingMethods?: { en: string; ja: string };
  officialSources?: { labelEn: string; labelJa: string; url: string }[];
}

export const EXPORT_COUNTRY_CONTENT: ExportCountryContent[] = [
  {
    slug: 'uae',
    nameEn: 'United Arab Emirates',
    nameJa: 'アラブ首長国連邦',
    flagEmoji: '🇦🇪',
    titleEn: 'Export Heavy Machinery to UAE — Japanese Equipment from Nagoya to Dubai',
    titleJa: 'UAE向け中古重機輸出 | 日本からドバイへ — Ark Trading',
    metaDescEn: 'Export Japanese used heavy machinery to UAE. Excavators, wheel loaders, trucks direct from Nagoya to Jebel Ali port, Dubai. Fast 14-day shipping.',
    metaDescJa: '日本からUAEへ中古重機を輸出。ショベル、ローダー、トラックをナゴヤからジュベルアリ港へ直送。14日間の高速輸送。',
    heroDescEn: 'The UAE is one of the world\'s largest importers of Japanese heavy machinery, driven by massive infrastructure development in Dubai, Abu Dhabi, and across the Emirates. Ark Trading provides direct export from Nagoya port to Jebel Ali — the Middle East\'s busiest port — with transit times as short as 14 days. Our B2B clients across the UAE trust us for quality-assured, competitively priced Japanese construction equipment.',
    heroDescJa: 'UAEはドバイ、アブダビの大規模インフラ開発により日本製中古重機の世界最大級の輸入国です。名古屋港からジュベルアリ港（中東最大の港）への直接輸出を最短14日で提供。品質保証された競争力のある日本の建設機材をお届けします。',
    shippingInfoEn: 'Direct RoRo and container service from Nagoya to Jebel Ali port, Dubai. Transit time: 14-18 days. Multiple weekly sailings available. Free trade zone clearance available for re-export businesses.',
    shippingInfoJa: '名古屋からジュベルアリ港への直接RoRoおよびコンテナサービス。輸送時間：14〜18日。週に複数便就航。フリーゾーン通関にも対応。',
    popularCategories: ['excavators', 'wheel-loaders', 'trucks', 'forklifts', 'generators'],
    importRegulationsEn: [
      'No age restriction on used machinery imports to UAE',
      'Jebel Ali Free Zone (JAFZA) allows duty-free re-export',
      'Certificate of Origin required from Japan Chamber of Commerce',
      'Import duties: 5% for most categories (0% in free zones)',
      'Emirates Authority for Standardization and Metrology (ESMA) compliance for vehicles',
    ],
    importRegulationsJa: [
      'UAEへの中古機械輸入に年式制限なし',
      'ジュベルアリ・フリーゾーン（JAFZA）で免税再輸出可能',
      '日本商工会議所からの原産地証明書が必要',
      '輸入関税：ほとんどのカテゴリーで5%（フリーゾーンは0%）',
    ],
    faqEn: [
      { question: 'How long does shipping take from Japan to UAE?', answer: 'Direct shipping from Nagoya to Jebel Ali port takes 14-18 days via RoRo vessel. Container shipping takes 16-21 days. We arrange customs clearance documentation before departure.' },
      { question: 'Is there a duty on used machinery imports to UAE?', answer: 'Standard import duty is 5% CIF value for most heavy machinery categories. However, businesses operating within Jebel Ali Free Zone (JAFZA) or other UAE free zones can import duty-free for re-export purposes.' },
      { question: 'Can I re-export Japanese machinery from Dubai?', answer: 'Yes — Dubai is the Middle East\'s largest machinery re-export hub. Many of our UAE clients purchase from Japan through Ark Trading and re-export to markets across Africa, Central Asia, and the broader Middle East region.' },
      { question: 'What machinery is most popular in UAE?', answer: 'Excavators (Komatsu, Hitachi) and wheel loaders are the top sellers for construction projects. Generators (Denyo, Airman) are in high demand for temporary power at development sites. Crane trucks are also popular for the building sector.' },
    ],
    faqJa: [
      { question: '日本からUAEへの輸送期間は？', answer: '名古屋からジュベルアリ港へRoRo船で14〜18日、コンテナ輸送で16〜21日です。出発前に通関書類の手配を完了します。' },
      { question: 'UAEへの中古機械輸入に関税はありますか？', answer: '標準輸入関税はCIF価格の5%です。ジュベルアリ・フリーゾーン（JAFZA）等で営業する企業は再輸出目的で免税輸入が可能です。' },
    ],
    transitDays: '14-18 days',
    portOfEntry: 'Jebel Ali, Dubai',
  },
  {
    slug: 'saudi-arabia',
    nameEn: 'Saudi Arabia',
    nameJa: 'サウジアラビア',
    flagEmoji: '🇸🇦',
    titleEn: 'Export Heavy Machinery to Saudi Arabia — Japanese Equipment for Vision 2030',
    titleJa: 'サウジアラビア向け中古重機輸出 — Ark Trading',
    metaDescEn: 'Export Japanese used machinery to Saudi Arabia. Supporting Vision 2030 mega-projects with excavators, loaders, trucks from Nagoya to Jeddah & Dammam.',
    metaDescJa: '日本からサウジアラビアへ中古重機を輸出。ビジョン2030メガプロジェクトを支援。ジェッダ・ダンマンへ直送。',
    heroDescEn: 'Saudi Arabia\'s Vision 2030 is driving unprecedented demand for construction equipment. With mega-projects like NEOM, The Line, and the Riyadh Metro, the Kingdom requires massive quantities of reliable heavy machinery. Ark Trading exports premium Japanese construction equipment direct from Nagoya to Jeddah Islamic Port and King Abdulaziz Port in Dammam.',
    heroDescJa: 'サウジアラビアのビジョン2030はNEOM、ザ・ライン、リヤドメトロなど前例のない規模のインフラ需要を生んでいます。アークトレーディングは日本の高品質建設機材を名古屋からジェッダ・ダンマン港へ直接輸出します。',
    shippingInfoEn: 'RoRo and container service from Nagoya to Jeddah Islamic Port (west coast) or King Abdulaziz Port, Dammam (east coast). Transit: 18-25 days. Regular sailings via major shipping lines.',
    shippingInfoJa: '名古屋からジェッダ港（西海岸）またはダンマン港（東海岸）へのRoRo・コンテナサービス。輸送：18〜25日。主要船社による定期便。',
    popularCategories: ['excavators', 'wheel-loaders', 'trucks', 'generators'],
    importRegulationsEn: [
      'Saudi Standards, Metrology and Quality Organization (SASO) compliance required',
      'Certificate of Conformity (CoC) from an approved body',
      'SABER platform registration for imports',
      'Import duties: 5-12% depending on category',
      'Commercial vehicles must be under 5 years old for registration',
    ],
    importRegulationsJa: [
      'SASO（サウジ標準化機構）適合が必要',
      '認定機関からの適合証明書（CoC）',
      'SABERプラットフォーム登録',
      '輸入関税：カテゴリーにより5〜12%',
    ],
    faqEn: [
      { question: 'What machinery does Saudi Arabia need most?', answer: 'Large excavators (30+ ton Komatsu/Hitachi), wheel loaders, dump trucks, and mobile cranes are in highest demand due to Vision 2030 construction projects across the Kingdom.' },
      { question: 'How long does shipping to Saudi Arabia take?', answer: 'Nagoya to Jeddah: 18-22 days. Nagoya to Dammam: 20-25 days via RoRo vessel. Container shipping may take slightly longer.' },
    ],
    faqJa: [
      { question: 'サウジアラビアで最も需要の高い機械は？', answer: 'ビジョン2030建設プロジェクトにより、大型ショベル（30トン以上）、ホイールローダー、ダンプトラック、移動式クレーンの需要が最も高いです。' },
    ],
    transitDays: '18-25 days',
    portOfEntry: 'Jeddah / Dammam',
  },
  {
    slug: 'australia',
    nameEn: 'Australia',
    nameJa: 'オーストラリア',
    flagEmoji: '🇦🇺',
    titleEn: 'Import Used Japanese Machinery to Australia | Cleaning & Shipping Guide',
    titleJa: 'オーストラリア向け中古重機輸出・洗浄と輸送の確認 — Ark Trading',
    metaDescEn: 'Buying used excavators or machinery from Japan for Australia? Check biosecurity cleaning, asbestos risk, import requirements and shipping quotes.',
    metaDescJa: '日本からオーストラリアへ中古重機を輸入する際の洗浄、バイオセキュリティ、アスベスト対策、輸送見積もりの確認。',
    heroDescEn: 'Planning to import used Japanese equipment for an Australian project? Compare the exact machine, condition and transport dimensions, then confirm biosecurity and customs requirements before purchase. Ask Ark Trading for sourcing and an itemized export quotation.',
    heroDescJa: 'オーストラリア向けに日本の中古重機をご検討の方へ。実機の状態や輸送寸法を比較し、購入前にバイオセキュリティと通関条件をご確認ください。調達や輸出見積もりについてお問い合わせいただけます。',
    shippingInfoEn: 'Share your preferred Australian port, machine dimensions, weight and attachments. Ask the freight provider to confirm the vessel, route, loading method and schedule. Budget separately for cleaning, inspection, port handling and any inland delivery unless included in your written quote.',
    shippingInfoJa: '希望するオーストラリアの港、機体寸法・重量、付属品をお知らせください。船便、航路、積載方法、日程は輸送業者へ確認し、見積もりに含まれない洗浄・検査・港湾作業・国内輸送費もご考慮ください。',
    popularCategories: ['excavators', 'mini-excavators', 'wheel-loaders', 'generators', 'tractors'],
    importRegulationsEn: [
      'Check the applicable machinery import conditions in Australia’s BICON system before purchase and shipment.',
      'Used machinery must meet the applicable biosecurity cleanliness standards; soil and organic contamination can cause inspection, treatment or rejection.',
      'Australia prohibits asbestos imports except where a lawful exception or permission applies; assess risk regardless of machine age and obtain appropriate evidence.',
      'Confirm tariff classification, duties, GST and any vehicle or equipment approvals with your Australian customs broker.',
    ],
    importRegulationsJa: [
      '購入・出荷前にBICONで対象機械の輸入条件を確認してください。',
      '中古機械は適用されるバイオセキュリティ洗浄基準を満たす必要があります。土壌や有機物の付着は検査・処理・輸入拒否につながる場合があります。',
      'オーストラリアでは法的な例外や許可を除きアスベストの輸入が禁止されています。年式を問わずリスクを確認し、必要な証拠を用意してください。',
      '関税分類、関税、GST、機材・車両の許認可は現地の通関業者へご確認ください。',
    ],
    faqEn: [
      { question: 'What should I check before importing used machinery into Australia?', answer: 'Review the current BICON conditions, plan cleaning and inspection, assess asbestos risk and confirm the specific machine’s customs classification with your broker.' },
      { question: 'Can I receive a fixed shipping time before choosing a machine?', answer: 'Transit depends on the actual unit, port, freight method and vessel schedule. Request a current written quotation and confirm the expected sailing and arrival dates before committing.' },
    ],
    faqJa: [
      { question: 'オーストラリアへ中古機械を輸入する前に何を確認すべきですか？', answer: 'BICONの最新条件、洗浄・検査、アスベストリスク、対象機の関税分類を現地の通関業者と確認してください。' },
      { question: '輸送日数は事前に確定できますか？', answer: '実機、港、輸送方法、船便により異なります。購入前に最新の見積もりと予定日をご確認ください。' },
    ],
    transitDays: 'Confirm with quote',
    portOfEntry: 'Sydney / Melbourne / Fremantle',
    shippingMethods: { en: 'Confirm by unit', ja: '機体別に確認' },
    officialSources: [
      { labelEn: 'Australian machinery import conditions', labelJa: '豪州の機械輸入条件', url: 'https://www.agriculture.gov.au/import/goods/vehicles-machinery' },
      { labelEn: 'Machinery cleanliness requirements', labelJa: '機械の洗浄基準', url: 'https://www.agriculture.gov.au/import/goods/vehicles-machinery/regulations/cleanliness' },
      { labelEn: 'Australian Border Force asbestos guidance', labelJa: '豪州国境警備隊のアスベスト指針', url: 'https://www.abf.gov.au/importing-exporting-and-manufacturing/prohibited-goods/asbestos/ensuring-the-goods-do-not-contain-asbestos' },
    ],
  },
  {
    slug: 'qatar',
    nameEn: 'Qatar',
    nameJa: 'カタール',
    flagEmoji: '🇶🇦',
    titleEn: 'Export Heavy Machinery to Qatar — Japanese Equipment for Infrastructure Projects',
    titleJa: 'カタール向け中古重機輸出 — Ark Trading',
    metaDescEn: 'Export Japanese used machinery to Qatar. Construction equipment for Doha development projects. Direct from Nagoya to Hamad Port.',
    metaDescJa: '日本からカタールへ中古重機を輸出。ドーハ開発プロジェクト向け建設機材。名古屋からハマド港へ直送。',
    heroDescEn: 'Qatar\'s ongoing infrastructure investment — from Lusail City development to industrial expansion — maintains strong demand for quality construction equipment. Japanese machinery from Komatsu, Hitachi, and CAT delivers the reliability required for Qatar\'s demanding desert construction environment. Ark Trading ships directly from Nagoya to Hamad Port, Doha.',
    heroDescJa: 'カタールのルサイルシティ開発から産業拡大まで、継続的なインフラ投資が高品質建設機材への需要を支えています。名古屋からハマド港（ドーハ）への直接出荷を提供します。',
    shippingInfoEn: 'RoRo and container service from Nagoya to Hamad Port, Doha. Transit: 18-24 days. Customs process is efficient with proper documentation.',
    shippingInfoJa: '名古屋からドーハ・ハマド港へのRoRo・コンテナサービス。輸送：18〜24日。適切な書類で迅速な通関。',
    popularCategories: ['excavators', 'wheel-loaders', 'generators', 'trucks'],
    importRegulationsEn: [
      'Qatar General Organization for Standards and Metrology (QS) compliance',
      'Import duty: 5% on most construction equipment',
      'Certificate of Origin and commercial invoice required',
      'Free zone options available at Hamad Port',
    ],
    importRegulationsJa: [
      'カタール標準化機構（QS）適合',
      '輸入関税：ほとんどの建設機材で5%',
      '原産地証明書と商業インボイスが必要',
    ],
    faqEn: [
      { question: 'How long does shipping to Qatar take?', answer: '18-24 days from Nagoya to Hamad Port, Doha via RoRo vessel. Container shipping may take 20-28 days depending on the shipping line and route.' },
    ],
    faqJa: [],
    transitDays: '18-24 days',
    portOfEntry: 'Hamad Port, Doha',
  },
  {
    slug: 'kuwait',
    nameEn: 'Kuwait',
    nameJa: 'クウェート',
    flagEmoji: '🇰🇼',
    titleEn: 'Export Heavy Machinery to Kuwait — Japanese Construction Equipment',
    titleJa: 'クウェート向け中古重機輸出 — Ark Trading',
    metaDescEn: 'Export Japanese used machinery to Kuwait. Construction and industrial equipment from Nagoya to Shuwaikh Port.',
    metaDescJa: '日本からクウェートへ中古重機を輸出。建設・産業機材を名古屋からシュワイフ港へ。',
    heroDescEn: 'Kuwait\'s New Kuwait 2035 vision drives continued investment in infrastructure, construction, and industrial development. Japanese heavy machinery is the preferred choice for its reliability and low total cost of ownership. Ark Trading exports directly from Nagoya to Shuwaikh Port with competitive pricing and thorough pre-shipment inspection.',
    heroDescJa: 'クウェートの「ニュークウェート2035」ビジョンはインフラ、建設、産業開発への継続的投資を推進しています。日本の重機は信頼性と低い総所有コストで最良の選択です。',
    shippingInfoEn: 'Service from Nagoya to Shuwaikh Port. Transit: 18-25 days. GCC unified customs regulations apply.',
    shippingInfoJa: '名古屋からシュワイフ港へのサービス。輸送：18〜25日。GCC統一関税規則適用。',
    popularCategories: ['excavators', 'wheel-loaders', 'trucks', 'generators'],
    importRegulationsEn: [
      'GCC unified customs tariff: 5% on most equipment',
      'PAI (Public Authority for Industry) registration may be required',
      'Certificate of Origin required',
    ],
    importRegulationsJa: [
      'GCC統一関税：ほとんどの機材で5%',
      '原産地証明書が必要',
    ],
    faqEn: [
      { question: 'What is the import duty in Kuwait?', answer: 'Kuwait follows the GCC unified customs tariff of 5% on most heavy equipment categories. Some items may qualify for exemptions under government infrastructure contracts.' },
    ],
    faqJa: [],
    transitDays: '18-25 days',
    portOfEntry: 'Shuwaikh Port',
  },
  {
    slug: 'singapore',
    nameEn: 'Singapore',
    nameJa: 'シンガポール',
    flagEmoji: '🇸🇬',
    titleEn: 'Export Machinery to Singapore — Japanese Equipment Hub of Southeast Asia',
    titleJa: 'シンガポール向け機械輸出 — Ark Trading',
    metaDescEn: 'Export Japanese used machinery to Singapore. Forklifts, generators, mini excavators — fast 7-10 day shipping from Nagoya.',
    metaDescJa: '日本からシンガポールへ機械を輸出。フォークリフト、発電機、ミニショベル。名古屋から7〜10日の高速輸送。',
    heroDescEn: 'Singapore serves as Southeast Asia\'s premier machinery trading hub. With its world-class port infrastructure and free trade policies, Singapore is both a direct market for Japanese equipment and a re-export gateway to the broader ASEAN region. Ark Trading offers fast 7-10 day shipping from Nagoya to the Port of Singapore.',
    heroDescJa: 'シンガポールは東南アジア最高の機械取引ハブです。世界クラスの港湾インフラと自由貿易政策により、日本製機材の直接市場かつASEAN地域への再輸出ゲートウェイとなっています。名古屋からシンガポール港へ7〜10日の高速輸送を提供。',
    shippingInfoEn: 'Ultra-fast shipping from Nagoya to Port of Singapore. Transit: 7-10 days — one of the fastest routes from Japan. Daily sailings on major carriers.',
    shippingInfoJa: '名古屋からシンガポール港への超高速輸送。輸送：7〜10日 — 日本から最速ルートの一つ。主要キャリアで毎日便。',
    popularCategories: ['forklifts', 'generators', 'mini-excavators', 'vehicles'],
    importRegulationsEn: [
      'Zero import duty on most machinery and equipment',
      '9% GST applies on imported value',
      'TradeNet declaration required',
      'NEA emission standards for diesel equipment',
      'LTA approval required for road vehicles',
    ],
    importRegulationsJa: [
      'ほとんどの機械・機材で輸入関税ゼロ',
      'GST 9%が輸入額に適用',
      'TradeNet申告が必要',
    ],
    faqEn: [
      { question: 'Is there import duty on machinery in Singapore?', answer: 'Singapore has zero import duty on virtually all machinery and industrial equipment. Only GST (9%) applies on the CIF value. This makes Singapore one of the most cost-effective destinations for Japanese machinery imports.' },
      { question: 'How fast is shipping from Japan to Singapore?', answer: 'Nagoya to Singapore takes just 7-10 days — one of the fastest international shipping routes from Japan. Multiple daily sailings are available on major shipping lines.' },
    ],
    faqJa: [
      { question: 'シンガポールの機械輸入関税は？', answer: 'シンガポールはほぼすべての機械と産業機材に輸入関税がかかりません。GST（9%）のみがCIF価格に適用されます。' },
    ],
    transitDays: '7-10 days',
    portOfEntry: 'Port of Singapore',
  },
  {
    slug: 'united-states',
    nameEn: 'United States',
    nameJa: 'アメリカ合衆国',
    flagEmoji: '🇺🇸',
    titleEn: 'Export Japanese Machinery to USA — Heavy Equipment from Japan to America',
    titleJa: 'アメリカ向け日本製重機輸出 — Ark Trading',
    metaDescEn: 'Export Japanese used heavy machinery to USA. Komatsu, Hitachi excavators and equipment shipped from Nagoya to US ports.',
    metaDescJa: '日本からアメリカへ中古重機を輸出。コマツ、日立のショベルや機材をナゴヤから米国の港へ。',
    heroDescEn: 'The United States is the world\'s largest construction equipment market. Japanese machinery brands — particularly Komatsu (the US market\'s #2 after Caterpillar), Hitachi, and Kobelco — are widely used across American construction, mining, and forestry operations. Ark Trading exports Japanese-sourced equipment at competitive prices well below US domestic used equipment rates.',
    heroDescJa: 'アメリカは世界最大の建設機器市場です。日本のコマツ（米国市場第2位）、日立、コベルコは米国の建設、鉱業、林業で広く使用されています。米国中古機市場より大幅に安い価格で日本調達機材を輸出します。',
    shippingInfoEn: 'RoRo and container service from Nagoya to US West Coast (Long Beach, Tacoma) in 12-16 days. East Coast (Newark, Savannah) in 25-30 days via Panama Canal or transpacific routes.',
    shippingInfoJa: '名古屋から米国西海岸（ロングビーチ、タコマ）へ12〜16日、東海岸（ニューアーク、サバンナ）へ25〜30日のRoRo・コンテナサービス。',
    popularCategories: ['excavators', 'mini-excavators', 'forklifts', 'generators'],
    importRegulationsEn: [
      'EPA (Environmental Protection Agency) emission standards compliance',
      'CBP (Customs and Border Protection) entry filing required',
      'Harmonized Tariff: 0-2.5% for most construction equipment',
      'Bond required for commercial imports',
      'ISF (Importer Security Filing) 24 hours before loading',
    ],
    importRegulationsJa: [
      'EPA（環境保護庁）排出基準適合',
      'CBP（税関・国境警備局）の輸入申告が必要',
      '関税：ほとんどの建設機材で0〜2.5%',
    ],
    faqEn: [
      { question: 'Are Japanese excavators EPA compliant in the US?', answer: 'Most construction equipment (non-road engines) is exempt from EPA on-road standards. However, Tier 4 emission requirements may apply to newer models for road-registerable equipment. Our team can verify compliance for your specific model before purchase.' },
      { question: 'How much does it cost to ship machinery from Japan to the US?', answer: 'RoRo shipping a standard excavator from Nagoya to Long Beach costs approximately $2,500-$5,000 depending on size. Container rates for forklifts and small equipment start from $3,000 per 40ft container. We provide exact quotes based on your equipment and destination port.' },
    ],
    faqJa: [],
    transitDays: '12-30 days',
    portOfEntry: 'Long Beach / Tacoma / Newark',
  },
  {
    slug: 'united-kingdom',
    nameEn: 'United Kingdom',
    nameJa: 'イギリス',
    flagEmoji: '🇬🇧',
    titleEn: 'Export Japanese Machinery to UK — Heavy Equipment from Japan to Britain',
    titleJa: 'イギリス向け日本製重機輸出 — Ark Trading',
    metaDescEn: 'Export Japanese used heavy machinery to UK. Excavators, mini excavators, and construction equipment from Nagoya to Tilbury/Southampton.',
    metaDescJa: '日本からイギリスへ中古重機を輸出。ショベル、ミニショベル、建設機材を名古屋からティルベリー/サウサンプトンへ。',
    heroDescEn: 'The UK is Europe\'s second-largest construction equipment market and a natural destination for Japanese machinery. Right-hand drive compatibility means Japanese vehicles and equipment require no modification for British roads. The UK\'s strong infrastructure spending (HS2, housing) drives consistent demand.',
    heroDescJa: 'イギリスはヨーロッパ第2位の建設機器市場であり、日本の機械にとって自然な仕向地です。右ハンドルの互換性により日本車両・機器は英国の道路用に改造不要です。',
    shippingInfoEn: 'Nagoya to Tilbury (London) or Southampton. Transit: 30-40 days via Suez Canal route. Container and RoRo options available.',
    shippingInfoJa: '名古屋からティルベリー（ロンドン）またはサウサンプトンへ。輸送：スエズ運河経由30〜40日。コンテナ・RoRo対応。',
    popularCategories: ['mini-excavators', 'excavators', 'forklifts', 'tractors', 'vehicles'],
    importRegulationsEn: [
      'UK import duty: 0-4.5% on most construction machinery',
      'VAT at 20% on import value',
      'UKCA marking may be required for certain equipment categories',
      'Right-hand drive — no conversion needed for Japanese vehicles',
      'V5C registration for road vehicles via DVLA',
    ],
    importRegulationsJa: [
      '英国輸入関税：ほとんどの建設機材で0〜4.5%',
      'VAT 20%が輸入額に適用',
      '右ハンドル — 日本車両は改造不要',
    ],
    faqEn: [
      { question: 'Do Japanese vehicles need conversion for UK roads?', answer: 'No — Japan and the UK both use right-hand drive. Japanese vehicles can be registered directly with DVLA without any steering conversion, making the UK one of the easiest markets for Japanese vehicle exports.' },
    ],
    faqJa: [],
    transitDays: '30-40 days',
    portOfEntry: 'Tilbury / Southampton',
  },
  {
    slug: 'canada',
    nameEn: 'Canada',
    nameJa: 'カナダ',
    flagEmoji: '🇨🇦',
    titleEn: 'Export Japanese Machinery to Canada — Heavy Equipment for Mining & Forestry',
    titleJa: 'カナダ向け日本製重機輸出 — Ark Trading',
    metaDescEn: 'Export Japanese used machinery to Canada. Mining, forestry, and construction equipment from Nagoya to Vancouver.',
    metaDescJa: '日本からカナダへ中古重機を輸出。鉱業、林業、建設機材を名古屋からバンクーバーへ。',
    heroDescEn: 'Canada\'s resource-rich economy demands reliable heavy equipment for mining, forestry, and infrastructure. Japanese Komatsu and Hitachi machines are widely used across Canadian worksites. Ark Trading exports from Nagoya to Vancouver (12-15 day transit) at prices significantly below the Canadian used equipment market.',
    heroDescJa: 'カナダの資源豊かな経済は鉱業、林業、インフラのための信頼性の高い重機を必要としています。名古屋からバンクーバーへ12〜15日で輸出しカナダ中古市場より大幅に安い価格を提供します。',
    shippingInfoEn: 'Nagoya to Vancouver: 12-15 days. Nagoya to Montreal: 30-35 days via Panama Canal. Regular sailings available.',
    shippingInfoJa: '名古屋からバンクーバーへ12〜15日、モントリオールへパナマ運河経由30〜35日。定期便あり。',
    popularCategories: ['excavators', 'wheel-loaders', 'tractors', 'generators', 'trucks'],
    importRegulationsEn: [
      'CBSA customs entry required',
      'Most construction equipment: 0% duty under specific tariff codes',
      'GST/HST applies (5-15% depending on province)',
      'Transport Canada compliance for road vehicles',
      '15-year rule for vehicle imports (vehicles must be 15+ years old)',
    ],
    importRegulationsJa: [
      'CBSA税関申告が必要',
      'ほとんどの建設機材：特定関税コードで関税0%',
      'GST/HST 5〜15%（州により異なる）',
    ],
    faqEn: [
      { question: 'Is there duty on construction equipment imported to Canada?', answer: 'Most construction equipment qualifies for 0% import duty under specific Harmonized Tariff codes. GST/HST (5-15%) applies based on province of entry. Contact us for duty estimates on specific equipment.' },
    ],
    faqJa: [],
    transitDays: '12-35 days',
    portOfEntry: 'Vancouver / Montreal',
  },
  {
    slug: 'new-zealand',
    nameEn: 'New Zealand',
    nameJa: 'ニュージーランド',
    flagEmoji: '🇳🇿',
    titleEn: 'Export Japanese Machinery to New Zealand — Equipment for Agriculture & Construction',
    titleJa: 'ニュージーランド向け日本製重機輸出 — Ark Trading',
    metaDescEn: 'Export Japanese used machinery to New Zealand. Tractors, excavators, mini excavators — 12-16 day shipping from Nagoya to Auckland.',
    metaDescJa: '日本からニュージーランドへ中古重機を輸出。トラクター、ショベル、ミニショベル。名古屋からオークランドへ12〜16日。',
    heroDescEn: 'New Zealand\'s agriculture and construction sectors rely heavily on Japanese equipment. Kubota tractors, Yanmar machines, and Komatsu excavators are extremely popular across Kiwi farms and worksites. With short transit times from Nagoya to Auckland (12-16 days) and right-hand drive compatibility, New Zealand is a natural market for Japanese machinery.',
    heroDescJa: 'ニュージーランドの農業・建設セクターは日本製機材に大きく依存しています。クボタトラクター、ヤンマー、コマツショベルがNZの農場・作業現場で非常に人気です。右ハンドル互換性もあり日本機械の自然な市場です。',
    shippingInfoEn: 'Nagoya to Auckland: 12-16 days. Also servicing Christchurch/Lyttelton and Tauranga. Regular sailings.',
    shippingInfoJa: '名古屋からオークランドへ12〜16日。クライストチャーチ/リトルトン、タウランガも対応。定期便。',
    popularCategories: ['tractors', 'mini-excavators', 'excavators', 'forklifts', 'vehicles'],
    importRegulationsEn: [
      'MPI biosecurity clearance — strict soil and organism-free requirements',
      'Right-hand drive compatible — no conversion needed',
      'Import duty: 0-5% on most equipment',
      'GST: 15% on imported value',
      'NZTA compliance for road vehicles',
    ],
    importRegulationsJa: [
      'MPI バイオセキュリティクリアランス — 厳格な土壌・生物除去が必要',
      '右ハンドル対応 — 改造不要',
      '輸入関税：0〜5%、GST 15%',
    ],
    faqEn: [
      { question: 'Are biosecurity requirements strict for importing to New Zealand?', answer: 'Yes — New Zealand has some of the strictest biosecurity requirements globally. All equipment must be thoroughly cleaned of soil, plant matter, and organisms. Ark Trading arranges certified steam-cleaning and biosecurity certificates to ensure smooth clearance.' },
    ],
    faqJa: [],
    transitDays: '12-16 days',
    portOfEntry: 'Auckland',
  },
  {
    slug: 'oman',
    nameEn: 'Oman',
    nameJa: 'オマーン',
    flagEmoji: '🇴🇲',
    titleEn: 'Export Japanese Machinery to Oman — Heavy Equipment for Infrastructure',
    titleJa: 'オマーン向け日本製重機輸出 — Ark Trading',
    metaDescEn: 'Export Japanese used machinery to Oman. Construction and mining equipment from Nagoya to Sohar/Muscat port.',
    metaDescJa: '日本からオマーンへ中古重機を輸出。建設・鉱業機材を名古屋からソハール/マスカット港へ。',
    heroDescEn: 'Oman\'s Vision 2040 strategy drives investment in mining, infrastructure, and tourism development. Japanese heavy equipment delivers the reliability needed for Oman\'s challenging terrain. Ark Trading exports from Nagoya to Sohar and Muscat ports with established logistics corridors.',
    heroDescJa: 'オマーンのビジョン2040は鉱業、インフラ、観光開発への投資を推進しています。日本の重機はオマーンの厳しい地形に必要な信頼性を提供します。',
    shippingInfoEn: 'Nagoya to Sohar/Muscat: 18-24 days via RoRo or container. GCC customs union benefits apply.',
    shippingInfoJa: '名古屋からソハール/マスカットへ18〜24日。GCC関税同盟の恩恵適用。',
    popularCategories: ['excavators', 'wheel-loaders', 'generators', 'trucks'],
    importRegulationsEn: [
      'GCC unified customs tariff: 5%',
      'Certificate of Origin required',
      'Oman Standards and Metrology Organization compliance',
    ],
    importRegulationsJa: ['GCC統一関税5%', '原産地証明書が必要'],
    faqEn: [],
    faqJa: [],
    transitDays: '18-24 days',
    portOfEntry: 'Sohar / Muscat',
  },
  {
    slug: 'chile',
    nameEn: 'Chile',
    nameJa: 'チリ',
    flagEmoji: '🇨🇱',
    titleEn: 'Export Japanese Machinery to Chile — Mining Equipment from Japan',
    titleJa: 'チリ向け日本製重機輸出 — Ark Trading',
    metaDescEn: 'Export Japanese used mining machinery to Chile. Excavators, wheel loaders for copper mining operations. Nagoya to San Antonio.',
    metaDescJa: '日本からチリへ中古鉱業機械を輸出。銅鉱山向けショベル、ローダー。名古屋からサンアントニオ港へ。',
    heroDescEn: 'Chile — the world\'s largest copper producer — requires massive fleets of heavy equipment for its mining industry. Komatsu has a dominant presence in Chilean mining, and used Japanese Komatsu equipment is highly sought after. Ark Trading exports directly from Nagoya to San Antonio and Valparaíso ports.',
    heroDescJa: 'チリは世界最大の銅生産国として鉱業用重機の大規模フリートを必要としています。コマツはチリ鉱業市場で圧倒的な存在感を持ち、日本製中古コマツ機材は高い需要があります。',
    shippingInfoEn: 'Nagoya to San Antonio/Valparaíso: 28-35 days via transpacific route. Container and RoRo available.',
    shippingInfoJa: '名古屋からサンアントニオ/バルパライソへ太平洋横断28〜35日。コンテナ・RoRo対応。',
    popularCategories: ['excavators', 'wheel-loaders', 'trucks', 'generators'],
    importRegulationsEn: [
      'Import duty: 6% on most equipment (0% for FTA-eligible goods)',
      'Japan-Chile FTA may provide preferential rates',
      'SAG (Agricultural Service) inspection for biosecurity',
      'IVA (VAT): 19%',
    ],
    importRegulationsJa: [
      '輸入関税：ほとんどの機材で6%（FTA対象品は0%）',
      '日本・チリFTAによる優遇税率の可能性',
      'IVA（付加価値税）19%',
    ],
    faqEn: [
      { question: 'Does the Japan-Chile FTA reduce import duties?', answer: 'Yes — Japan and Chile have a bilateral Economic Partnership Agreement (EPA) that provides preferential tariff rates on many machinery categories. This can reduce or eliminate the standard 6% import duty. Ask our team for specific duty calculations.' },
    ],
    faqJa: [],
    transitDays: '28-35 days',
    portOfEntry: 'San Antonio / Valparaíso',
  },
  {
    slug: 'bangladesh',
    nameEn: 'Bangladesh',
    nameJa: 'バングラデシュ',
    flagEmoji: '🇧🇩',
    titleEn: 'Used Excavators from Japan to Bangladesh | Import & Quote Guide',
    titleJa: 'バングラデシュ向け日本の中古重機輸出・輸入見積もり — Ark Trading',
    metaDescEn: 'Compare Japanese used excavators for Bangladesh. Prepare a Chattogram shipping quote, machine inspection and customs classification before purchase.',
    metaDescJa: 'バングラデシュ向け日本の中古ショベル。機体点検、チッタゴン港への輸送見積もり、関税分類を購入前に確認。',
    heroDescEn: 'Buying a used excavator or mini excavator from Japan for work in Bangladesh? Start with the machine’s actual condition, site requirements and budget, then request a quotation for your preferred destination. Check whether local import rules permit the specific used equipment before committing.',
    heroDescJa: 'バングラデシュで使用する日本の中古ショベル・ミニショベルをお探しの方へ。実機の状態、現場条件、予算を確認し、希望する仕向地への見積もりをご依頼ください。購入前に対象中古機の輸入可否を確認しましょう。',
    shippingInfoEn: 'Tell us whether your preferred destination is Chattogram and provide the machine model, verified transport dimensions, weight and attachments. Ask for the proposed freight route, loading method, expected dates and an itemized quotation. Confirm which charges are included and which local port, customs and inland costs remain payable in Bangladesh.',
    shippingInfoJa: 'チッタゴン港など希望する仕向地と、型式、確認済みの輸送寸法・重量、付属品をお知らせください。航路、積載方法、予定日、費用内訳を確認し、現地港湾費、通関費、国内輸送費の負担範囲を明確にしてください。',
    popularCategories: ['excavators', 'mini-excavators', 'wheel-loaders', 'forklifts'],
    importRegulationsEn: [
      'Ask your Bangladesh customs broker to confirm the current import eligibility and correct tariff classification of the exact used equipment.',
      'Check the operative tariff and applicable duties, taxes and exemptions using Bangladesh Customs; do not assume a single rate for every machine.',
      'Confirm which commercial invoice, transport document, machine identification and other import documents are needed before shipment.',
      'Confirm payment, importer registration and clearance requirements with your bank and licensed broker, and budget for local port and inland delivery charges.',
    ],
    importRegulationsJa: [
      '現地の通関業者に対象中古機の輸入可否と関税分類をご確認ください。',
      'バングラデシュ税関の最新税率表で関税・税金・免除条件を確認し、機種共通の税率と考えないでください。',
      '商業送り状、輸送書類、機体識別資料、その他必要書類を出荷前に確認してください。',
      '銀行・通関業者と支払方法、輸入者登録、通関条件を確認し、港湾費や国内輸送費も予算に含めてください。',
    ],
    faqEn: [
      { question: 'How much does it cost to import a used excavator into Bangladesh?', answer: 'The landed cost depends on the machine price, freight, insurance if applicable, tariff classification, duties and local charges. Request an itemized quote and have a local broker verify the current taxes and fees.' },
      { question: 'Can I ship an excavator from Japan to Chattogram?', answer: 'Ask for a current freight proposal using the exact unit dimensions, weight and attachment configuration. The carrier and broker must confirm route, handling and import eligibility before booking.' },
      { question: 'What should I check before buying?', answer: 'Request machine identification, recent photographs, service history where available, an operating video and inspection evidence. Compare the condition and transport dimensions with your intended work and local parts support.' },
    ],
    faqJa: [
      { question: 'バングラデシュへの中古ショベル輸入費用はいくらですか？', answer: '機体価格、運賃、必要な保険、関税分類、税金、現地費用により異なります。内訳付き見積もりと現地通関業者の確認が必要です。' },
      { question: 'チッタゴン港への輸送は可能ですか？', answer: '対象機の寸法・重量・付属品を基に最新の輸送案をお問い合わせください。航路、荷役、輸入可否は船社と通関業者の確認が必要です。' },
      { question: '購入前に何を確認すべきですか？', answer: '機体識別情報、最近の写真、入手可能な整備記録、稼働動画、点検資料を確認し、用途や部品供給と照合してください。' },
    ],
    transitDays: 'Confirm with quote',
    portOfEntry: 'Chattogram',
    shippingMethods: { en: 'Confirm by unit', ja: '機体別に確認' },
    officialSources: [
      { labelEn: 'Bangladesh Customs — operative tariff', labelJa: 'バングラデシュ税関・関税情報', url: 'https://customs.gov.bd/index.jsf' },
      { labelEn: 'Bangladesh Customs — harmonised tariff', labelJa: 'バングラデシュ税関・関税分類', url: 'https://customs.gov.bd/portal/services/tariff/index.jsf' },
      { labelEn: 'Chattogram Port Authority', labelJa: 'チッタゴン港湾局', url: 'https://cpa.gov.bd/' },
    ],
  },
];

/** Lookup by slug */
export function getExportCountry(slug: string): ExportCountryContent | undefined {
  return EXPORT_COUNTRY_CONTENT.find(c => c.slug === slug);
}

/** Get all slugs */
export function getAllExportSlugs(): string[] {
  return EXPORT_COUNTRY_CONTENT.map(c => c.slug);
}
