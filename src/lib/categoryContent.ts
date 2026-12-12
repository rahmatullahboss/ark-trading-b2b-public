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
    titleEn: "Used Excavators from Japan | Inspection & Export Quotes",
    titleJa: "日本の中古油圧ショベル | 機体点検・輸出見積もり",
    metaDescEn: "Compare used Komatsu, Hitachi and Caterpillar excavators from Japan. Check machine condition, attachments and shipping requirements before requesting a quote.",
    metaDescJa: "日本の中古油圧ショベルを比較。コマツ、日立、キャタピラーなどの機体状態、付属品、輸送条件を確認し、見積もりをご依頼ください。",
    heroDescEn: "Choose an excavator by the work it must perform, including digging depth, reach, site access and bucket configuration. Browse our catalogue and request current availability for the exact unit.",
    heroDescJa: "掘削深さ、作業半径、搬入路、バケット仕様など用途に合わせて中古ショベルを選びましょう。掲載機の最新の在庫状況は個別にお問い合わせください。",
    whyJapanEn: "Compare identification plates, actual hours, maintenance evidence and hydraulic performance rather than relying on a machine's country of origin or age alone.",
    whyJapanJa: "製造国や年式だけで判断せず、銘板、稼働時間、整備資料、油圧性能を実機ごとに比較してください。",
    buyingTipsEn: ["Request the serial number, operating video and available service history.", "Have a qualified inspector assess hydraulic leaks, swing play, pins and undercarriage wear.", "Confirm operating weight, transport dimensions and included attachments."],
    buyingTipsJa: ["製造番号、稼働動画、入手可能な整備記録を確認する。", "油漏れ、旋回部、ピン、足回りを専門家に点検してもらう。", "運転質量、輸送寸法、付属品を確認する。"],
    faqEn: [{"question": "How much does a used excavator from Japan cost?", "answer": "Price depends on the actual model, condition, hours and attachments. Request an itemized quotation identifying the trade terms and transport charges."}, {"question": "How can I check condition before buying?", "answer": "Request recent photos and operating evidence, and arrange a qualified inspection for the specific unit."}, {"question": "How can I ship an excavator?", "answer": "Ask the carrier to assess its actual dimensions, weight, loading method and destination. Confirm local import eligibility before booking."}],
    faqJa: [{"question": "日本の中古ショベルの価格は？", "answer": "型式、状態、稼働時間、付属品によって異なります。取引条件と輸送費を明記した見積もりをご依頼ください。"}, {"question": "購入前に状態を確認するには？", "answer": "対象機の最近の写真、稼働資料を依頼し、専門家による点検を手配してください。"}, {"question": "輸送方法は？", "answer": "実機の寸法・重量・積載方法・仕向地を輸送業者と確認し、予約前に輸入可否をご確認ください。"}],
    relatedCategories: ['mini-excavators', 'wheel-loaders', 'trucks'],
    topBrands: ['Komatsu', 'Hitachi', 'Kobelco', 'CAT', 'Kubota'],
  },
  {
    slug: 'mini-excavators',
    dbCategory: 'mini_excavator',
    nameEn: 'Mini Excavators',
    nameJa: 'ミニショベル',
    titleEn: "Used Mini Excavators for Sale in Japan | Buying Guide",
    titleJa: "日本の中古ミニショベル | 狭所作業・機体選び",
    metaDescEn: "Compare used mini excavators for sale in Japan by access width, reach, tracks and condition. Request current availability and a transport quote.",
    metaDescJa: "中古ミニショベルを搬入幅、作業半径、履帯、状態で比較。最新の在庫と輸送見積もりをご確認ください。",
    heroDescEn: "For landscaping, utility trenches and confined sites, start with access measurements and required digging depth. Compare the actual configuration of used Kubota, Yanmar or Komatsu machines.",
    heroDescJa: "造園、配管工事、狭所作業では搬入幅と必要な掘削深さを確認し、クボタ、ヤンマー、コマツなどの実機仕様を比較してください。",
    whyJapanEn: "A compact model name does not guarantee the required clearance or attachment compatibility. Verify the dimensions, tail swing and hydraulic connections for the specific machine.",
    whyJapanJa: "小型の型式名だけでは必要な旋回スペースや付属品の適合は保証されません。実機の寸法、後方旋回、油圧配管を確認してください。",
    buyingTipsEn: ["Measure the narrowest entrance and tail clearance.", "Check track wear, hydraulic leaks and auxiliary attachments.", "Confirm actual loading dimensions, payload and freight options."],
    buyingTipsJa: ["最も狭い出入口と後方旋回スペースを測る。", "履帯の摩耗、油漏れ、付属品を確認する。", "実際の積載寸法、重量、輸送方法を確認する。"],
    faqEn: [{"question": "Which mini excavator size should I choose?", "answer": "Match the candidate unit's measured dimensions, reach, lift limits and attachments to the intended task."}, {"question": "Can it fit in a shipping container?", "answer": "The freight provider must check dimensions, weight, loading clearance and securing requirements for the actual configuration."}, {"question": "What is the price?", "answer": "Ask for a current unit-specific quote and confirm which inspection, freight and local charges are included."}],
    faqJa: [{"question": "どのサイズを選べばよいですか？", "answer": "実機寸法、作業半径、吊上げ条件、付属品を用途と照合してください。"}, {"question": "コンテナに積載できますか？", "answer": "実機仕様に応じた寸法、重量、積載余裕、固縛条件を輸送業者に確認してください。"}, {"question": "価格はいくらですか？", "answer": "機体別の最新見積もりを依頼し、点検費、運賃、現地費用の範囲をご確認ください。"}],
    relatedCategories: ['excavators', 'forklifts', 'tractors'],
    topBrands: ['Kubota', 'Yanmar', 'Komatsu', 'Takeuchi', 'Hitachi'],
  },
  {
    slug: 'wheel-loaders',
    dbCategory: 'wheel_loader',
    nameEn: 'Wheel Loaders',
    nameJa: 'ホイールローダー',
    titleEn: "Used Wheel Loaders from Japan | Condition & Export Quotes",
    titleJa: "日本の中古ホイールローダー | 状態確認・輸出見積もり",
    metaDescEn: "Compare used wheel loaders by bucket capacity, tires, drivetrain and transport dimensions. Request a Japan export quotation.",
    metaDescJa: "中古ホイールローダーをバケット容量、タイヤ、駆動系、輸送寸法で比較し、輸出見積もりをご依頼ください。",
    heroDescEn: "Match wheel loader configuration to your material density, loading height, ground conditions and work cycle. Browse historical and current listings and ask about availability.",
    heroDescJa: "材料の密度、積込高さ、地盤、作業サイクルに合う機体仕様を選び、掲載機の最新在庫をご確認ください。",
    whyJapanEn: "Compare actual bucket and linkage configuration, rated operating limits and maintenance evidence. Verify the condition of the specific Komatsu, Caterpillar or other candidate.",
    whyJapanJa: "バケットとリンク機構、定格作業条件、整備資料を比較し、コマツやキャタピラーなどの対象機を個別に確認してください。",
    buyingTipsEn: ["Check tire wear, articulation joint play and axle condition.", "Inspect hydraulic cylinders, transmission and bucket wear.", "Verify load limits and loading dimensions with the manufacturer documentation."],
    buyingTipsJa: ["タイヤ摩耗、関節部のガタ、車軸の状態を確認する。", "油圧シリンダー、変速機、バケットの摩耗を点検する。", "メーカー資料で荷重条件と積載寸法を確認する。"],
    faqEn: [{"question": "How much does a used wheel loader cost?", "answer": "Request a quotation for the exact model, bucket and condition; freight depends on the actual machine and destination."}, {"question": "What should I inspect?", "answer": "Arrange qualified checks of the drivetrain, articulation, tires, hydraulic system and load-handling equipment."}, {"question": "How is a loader shipped?", "answer": "The carrier must confirm dimensions, weight, loading method and route before booking."}],
    faqJa: [{"question": "中古ホイールローダーの価格は？", "answer": "型式、バケット、状態に応じた見積もりをご依頼ください。運賃は実機と仕向地によって異なります。"}, {"question": "何を点検すべきですか？", "answer": "駆動系、関節部、タイヤ、油圧系、荷役装置の専門点検を手配してください。"}, {"question": "輸送方法は？", "answer": "予約前に寸法、重量、積載方法、航路を輸送業者と確認してください。"}],
    relatedCategories: ['excavators', 'forklifts', 'trucks'],
    topBrands: ['Komatsu', 'CAT', 'Kawasaki', 'Hitachi', 'Volvo'],
  },
  {
    slug: 'forklifts',
    dbCategory: 'forklift',
    nameEn: 'Forklifts',
    nameJa: 'フォークリフト',
    titleEn: "Used Forklifts from Japan | Capacity, Mast & Export Quotes",
    titleJa: "日本の中古フォークリフト | 荷重・マスト・輸出見積もり",
    metaDescEn: "Compare used Toyota, Komatsu and Mitsubishi forklifts by capacity, mast, fuel and condition. Ask for availability and shipping quotes.",
    metaDescJa: "トヨタ、コマツ、三菱などの中古フォークリフトを荷重、マスト、動力、状態で比較。最新在庫と輸送見積もりをご確認ください。",
    heroDescEn: "Choose a forklift for the actual load, lift height, aisle width and operating environment. Verify the capacity plate and attachment configuration rather than assuming a nominal tonnage is sufficient.",
    heroDescJa: "実際の荷物、揚高、通路幅、作業環境に合わせ、定格荷重銘板と付属品の仕様を確認してください。",
    whyJapanEn: "Compare electric and engine-powered units using actual operating needs, battery or engine condition, maintenance evidence and local service support.",
    whyJapanJa: "電動式とエンジン式を用途、バッテリーやエンジンの状態、整備資料、現地サポートで比較してください。",
    buyingTipsEn: ["Check rated capacity at the required load center and lift height.", "Inspect mast, chains, forks, brakes and battery or engine condition.", "Verify collapsed mast height, dimensions and securing requirements for transport."],
    buyingTipsJa: ["必要な荷重中心と揚高での定格荷重を確認する。", "マスト、チェーン、フォーク、ブレーキ、電池やエンジンを点検する。", "輸送時のマスト高さ、寸法、固縛条件を確認する。"],
    faqEn: [{"question": "What does a used forklift cost?", "answer": "Request a current quote for the exact unit, mast, attachments and power source."}, {"question": "Can multiple forklifts share a container?", "answer": "Only after the freight provider checks dimensions, payload and safe loading and securing for each unit."}, {"question": "Which fuel type is suitable?", "answer": "Match indoor or outdoor use, ventilation, charging or fuel facilities and applicable safety rules."}],
    faqJa: [{"question": "中古フォークリフトの価格は？", "answer": "対象機、マスト、付属品、動力に応じた最新見積もりをご依頼ください。"}, {"question": "複数台をコンテナに積載できますか？", "answer": "各機体の寸法、重量、積載と固縛の安全条件を輸送業者が確認する必要があります。"}, {"question": "どの動力が適していますか？", "answer": "屋内外の用途、換気、充電・燃料設備、安全規則に合わせて選択してください。"}],
    relatedCategories: ['wheel-loaders', 'trucks', 'generators'],
    topBrands: ['Toyota', 'Komatsu', 'Mitsubishi', 'Nissan', 'TCM'],
  },
  {
    slug: 'tractors',
    dbCategory: 'tractor',
    nameEn: 'Tractors',
    nameJa: 'トラクター',
    titleEn: "Used Tractors from Japan | PTO, Implements & Export Quotes",
    titleJa: "日本の中古トラクター | PTO・作業機・輸出見積もり",
    metaDescEn: "Compare used Kubota, Yanmar and Iseki tractors by drivetrain, PTO, implement fit and condition. Request an export quote.",
    metaDescJa: "クボタ、ヤンマー、イセキなどの中古トラクターを駆動方式、PTO、作業機適合、状態で比較し、見積もりをご依頼ください。",
    heroDescEn: "Choose a tractor for soil conditions, intended implements and the available working space. Confirm the exact model, power rating and implement connections before purchase.",
    heroDescJa: "土壌条件、使用する作業機、作業スペースに合わせて選び、正確な型式、出力、連結仕様を購入前に確認してください。",
    whyJapanEn: "Compare machine-specific service records, operating hours, drivetrain and parts availability rather than assuming age or origin predicts condition.",
    whyJapanJa: "年式や製造国から状態を推測せず、実機の整備記録、稼働時間、駆動系、部品供給を比較してください。",
    buyingTipsEn: ["Confirm PTO speed, rotation, shaft and hitch compatibility.", "Inspect transmission, hydraulics, steering and tire condition.", "Check protective equipment, local parts support and actual shipping dimensions."],
    buyingTipsJa: ["PTO回転数、回転方向、軸とヒッチの適合を確認する。", "変速機、油圧系、操舵、タイヤを点検する。", "安全装備、現地部品供給、輸送寸法を確認する。"],
    faqEn: [{"question": "How much does a used tractor cost?", "answer": "Ask for a quote for the actual tractor and included implements, with transport and local costs identified."}, {"question": "Will my implements fit?", "answer": "Check the manufacturer's specifications for the hitch, PTO, hydraulic connections and implement limits."}, {"question": "How many tractors fit in a container?", "answer": "The carrier must calculate the load plan from exact dimensions, weight and attachments."}],
    faqJa: [{"question": "中古トラクターの価格は？", "answer": "対象機と付属作業機の見積もりを依頼し、輸送費と現地費用をご確認ください。"}, {"question": "作業機は適合しますか？", "answer": "メーカー資料でヒッチ、PTO、油圧接続、作業機の条件を確認してください。"}, {"question": "コンテナに何台積めますか？", "answer": "実機の寸法、重量、付属品から輸送業者が積載計画を作成する必要があります。"}],
    relatedCategories: ['mini-excavators', 'generators', 'vehicles'],
    topBrands: ['Kubota', 'Yanmar', 'Iseki', 'Mitsubishi', 'John Deere'],
  },
  {
    slug: 'trucks',
    dbCategory: 'dump_truck',
    nameEn: 'Commercial Trucks',
    nameJa: '商用トラック',
    titleEn: "Used Commercial Trucks from Japan | Payload & Export Quotes",
    titleJa: "日本の中古商用トラック | 積載・輸出見積もり",
    metaDescEn: "Compare Japanese used commercial trucks by payload, body, condition and destination eligibility. Request a unit-specific export quote.",
    metaDescJa: "日本の中古商用トラックを積載量、荷台、状態、仕向地の輸入可否で比較し、車両別見積もりをご依頼ください。",
    heroDescEn: "For dump, cargo and specialized trucks, check the actual payload, body configuration and intended road or worksite use. Ask about availability and the destination's import and registration requirements.",
    heroDescJa: "ダンプ、貨物、特装車は実際の積載量、荷台仕様、道路や現場での用途を確認し、在庫と仕向地の輸入・登録条件をお問い合わせください。",
    whyJapanEn: "Vehicle inspection records can inform a buying decision but do not replace a current condition assessment or destination-country compliance checks.",
    whyJapanJa: "車検や整備記録は購入判断の参考になりますが、現在の状態の点検や仕向国の適合確認に代わるものではありません。",
    buyingTipsEn: ["Confirm vehicle identification, payload, axle limits and body configuration.", "Inspect chassis corrosion, brakes, tires and body hydraulic systems where fitted.", "Check steering position, emissions and local registration eligibility with a broker."],
    buyingTipsJa: ["車両識別、積載量、車軸条件、荷台仕様を確認する。", "車台腐食、ブレーキ、タイヤ、装備された荷台油圧系を点検する。", "ハンドル位置、排ガス、現地登録可否を通関業者と確認する。"],
    faqEn: [{"question": "What commercial trucks are available?", "answer": "Browse the catalogue and request confirmation of the exact vehicle, body and current availability."}, {"question": "How much does a used truck cost?", "answer": "The price depends on the specific vehicle and body. Request an itemized export quote."}, {"question": "Can I register an imported truck?", "answer": "Confirm age, steering, emissions, vehicle classification and registration requirements with your local authorities or broker before purchase."}],
    faqJa: [{"question": "どのような商用トラックがありますか？", "answer": "カタログをご覧いただき、対象車両、荷台仕様、最新在庫をご確認ください。"}, {"question": "中古トラックの価格は？", "answer": "車両と荷台の仕様によって異なります。内訳付き輸出見積もりをご依頼ください。"}, {"question": "輸入トラックを登録できますか？", "answer": "年式、ハンドル位置、排ガス、車両分類、登録条件を購入前に現地当局や業者へ確認してください。"}],
    relatedCategories: ['excavators', 'wheel-loaders', 'vehicles'],
    topBrands: ['Isuzu', 'Hino', 'Mitsubishi Fuso', 'UD Trucks', 'Toyota'],
  },
  {
    slug: 'generators',
    dbCategory: 'generator',
    nameEn: 'Generators',
    nameJa: '発電機',
    titleEn: "Used Generators from Japan | Output & Export Quotes",
    titleJa: "日本の中古発電機 | 出力・輸出見積もり",
    metaDescEn: "Compare used Denyo and Airman generators by rated output, voltage, frequency and condition. Ask for a unit-specific export quote.",
    metaDescJa: "デンヨー、エアマンなどの中古発電機を定格出力、電圧、周波数、状態で比較し、機体別見積もりをご依頼ください。",
    heroDescEn: "Select a generator according to the actual electrical load, starting requirements, duty cycle and site conditions. Have a qualified electrical professional confirm the required rating and configuration.",
    heroDescJa: "実際の電力負荷、始動条件、運転周期、現場条件に合わせ、必要な定格と仕様を電気の専門家に確認してください。",
    whyJapanEn: "Compare the nameplate and service records, operating hours, load-test evidence and available local service support for the exact unit.",
    whyJapanJa: "対象機の銘板、整備記録、稼働時間、負荷試験資料、現地サービスを比較してください。",
    buyingTipsEn: ["Confirm rated output, voltage, frequency and phase with a qualified professional.", "Request operating and load-test evidence; inspect fuel and cooling systems.", "Check transport dimensions and applicable fuel handling and safety requirements."],
    buyingTipsJa: ["定格出力、電圧、周波数、相数を専門家と確認する。", "稼働・負荷試験資料を依頼し、燃料系と冷却系を点検する。", "輸送寸法、燃料取扱、安全条件を確認する。"],
    faqEn: [{"question": "Which generator size should I choose?", "answer": "A qualified professional should calculate actual loads, starting demands and duty cycle, then verify the candidate's rating."}, {"question": "How much does a used generator cost?", "answer": "Request a current quotation for the exact output, condition and accessories."}, {"question": "Can I use it in my country?", "answer": "Confirm electrical compatibility, emissions and installation requirements with qualified local professionals before purchase."}],
    faqJa: [{"question": "どの容量の発電機を選べばよいですか？", "answer": "専門家が実負荷、始動条件、運転周期を計算し、対象機の定格を確認してください。"}, {"question": "中古発電機の価格は？", "answer": "出力、状態、付属品に応じた最新見積もりをご依頼ください。"}, {"question": "自国で使用できますか？", "answer": "購入前に電気仕様、排ガス、設置条件を現地の専門家と確認してください。"}],
    relatedCategories: ['forklifts', 'trucks', 'tractors'],
    topBrands: ['Denyo', 'Airman', 'Kubota', 'Yanmar', 'Mitsubishi'],
  },
  {
    slug: 'vehicles',
    dbCategory: 'used_car',
    nameEn: 'Passenger Vehicles',
    nameJa: '乗用車',
    titleEn: "Used Vehicles from Japan | Condition & Export Quotes",
    titleJa: "日本の中古乗用車 | 状態確認・輸出見積もり",
    metaDescEn: "Compare Japanese used cars, SUVs and vans by vehicle identity, condition, mileage and import eligibility. Request an export quote.",
    metaDescJa: "日本の中古車、SUV、バンを車両識別、状態、走行距離、輸入可否で比較し、輸出見積もりをご依頼ください。",
    heroDescEn: "Browse used passenger vehicle listings and ask about current availability. Compare the exact vehicle's condition, mileage, service evidence and destination requirements before committing.",
    heroDescJa: "中古乗用車の掲載情報から最新の在庫を確認し、車両の状態、走行距離、整備資料、仕向地の条件を購入前に比較してください。",
    whyJapanEn: "Auction sheets and inspection records are useful evidence when available, but their grading systems and scope can vary. Request a current condition assessment for the specific vehicle.",
    whyJapanJa: "入手可能なオークション資料や検査記録は参考になりますが、評価方式や範囲は異なります。対象車両の現在の状態を確認してください。",
    buyingTipsEn: ["Verify vehicle identification and mileage units against available records.", "Check accident or repair evidence, corrosion and mechanical condition.", "Confirm destination eligibility, steering position, emissions and registration rules."],
    buyingTipsJa: ["車両識別と走行距離の単位を資料で確認する。", "事故・修理資料、腐食、機械的状態を点検する。", "仕向地の輸入可否、ハンドル位置、排ガス、登録条件を確認する。"],
    faqEn: [{"question": "What used vehicles are available?", "answer": "Browse the catalogue and ask about the exact vehicle and current availability."}, {"question": "How do I interpret an auction sheet?", "answer": "Request the original record and clarification of its grading system, then compare it with current photos and independent inspection evidence."}, {"question": "What is the total import cost?", "answer": "Request an itemized quote and ask your local broker to confirm duties, taxes, port charges and registration requirements."}],
    faqJa: [{"question": "どのような中古車がありますか？", "answer": "カタログをご覧いただき、対象車両と最新在庫をご確認ください。"}, {"question": "オークション資料の見方は？", "answer": "原資料と評価方式の説明を依頼し、最新の写真や独立した点検資料と照合してください。"}, {"question": "輸入総費用は？", "answer": "内訳付き見積もりを依頼し、税金、港湾費、登録条件を現地業者と確認してください。"}],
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
