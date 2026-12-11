export interface BrandSEOContent {
  brand: string;
  en: {
    heroDesc: string;
    aboutText: string;
    keyFeatures: string[];
  };
  ja: {
    heroDesc: string;
    aboutText: string;
    keyFeatures: string[];
  };
}

export function getBrandContent(brandName: string): BrandSEOContent {
  // Normalize brandName
  const normalized = brandName.toLowerCase();
  
  const contentMap: Record<string, BrandSEOContent> = {
    'komatsu': {
      brand: 'Komatsu',
      en: {
        heroDesc: "Premium used Komatsu heavy machinery sourced directly from Japanese auctions. Known for unmatched durability and earthmoving capabilities.",
        aboutText: "Komatsu is the world's second-largest manufacturer of construction equipment. Buying a used Komatsu direct from Japan ensures you get well-maintained machinery built for extreme durability. Our Komatsu inventory is rigorously inspected and export-ready.",
        keyFeatures: ["High-performance hydraulics", "Exceptional durability in harsh conditions", "Strong resale value", "Globally available spare parts"]
      },
      ja: {
        heroDesc: "日本国内のオークションから直接調達したコマツの中古重機。圧倒的な耐久性と掘削力で知られています。",
        aboutText: "コマツは世界有数の建機メーカーです。日本から直接中古のコマツ機材を調達することで、メンテナンスの行き届いた高品質な機械を確保できます。弊社のコマツ在庫はすべて検査済みで、輸出の準備が整っています。",
        keyFeatures: ["高性能な油圧システム", "過酷な環境での優れた耐久性", "高いリセールバリュー", "世界中で入手可能な交換部品"]
      }
    },
    'toyota': {
      brand: 'Toyota',
      en: {
        heroDesc: "Reliable used Toyota vehicles, forklifts, and commercial machinery from Japan. Renowned for low maintenance costs and long-lasting engineering.",
        aboutText: "Toyota is globally recognized for its incredible reliability. Whether it's a Toyota forklift for your warehouse or a commercial vehicle for your fleet, buying used from Japan guarantees authentic quality. Our Toyota inventory offers excellent fuel efficiency and low downtime.",
        keyFeatures: ["Industry-leading reliability", "Low total cost of ownership (TCO)", "High fuel efficiency", "Easy maintenance"]
      },
      ja: {
        heroDesc: "信頼性の高いトヨタの中古フォークリフトや商用車。維持費の低さと長寿命な設計で高く評価されています。",
        aboutText: "トヨタは世界最高水準の信頼性を誇ります。倉庫用フォークリフトから商用フリートまで、日本から中古で調達することで、純正の品質を保証します。当社のトヨタ在庫は、優れた燃費と高い稼働率を提供いたします。",
        keyFeatures: ["業界トップクラスの信頼性", "総所有コスト（TCO）の低さ", "優れた燃費性能", "メンテナンスの容易さ"]
      }
    },
    'caterpillar': {
      brand: 'Caterpillar',
      en: {
        heroDesc: "Tough and versatile used Caterpillar equipment ready for export. Built to handle the heaviest workloads efficiently.",
        aboutText: "Caterpillar (CAT) equipment sets the standard for heavy industry. By sourcing used CAT machinery directly from Japan, you access equipment that has been maintained to strict standards. With our CAT inventory, you secure maximum productivity for your construction or mining needs.",
        keyFeatures: ["Maximum digging/lifting power", "Robust build quality", "Advanced operator controls", "Global parts network"]
      },
      ja: {
        heroDesc: "過酷な作業にも対応する強力で多用途なキャタピラー（CAT）の中古機材。即出荷可能です。",
        aboutText: "キャタピラー（CAT）は重機業界のグローバルスタンダードです。日本から直接中古CAT機材を調達することで、厳しい基準で管理された機材を入手できます。建設や鉱山での生産性を最大化するための最適な選択です。",
        keyFeatures: ["最大の掘削・吊り上げ力", "堅牢な製造品質", "高度なオペレーター制御", "世界規模の部品ネットワーク"]
      }
    },
    'cat': {
      brand: 'Caterpillar',
      en: {
        heroDesc: "Tough and versatile used Caterpillar equipment ready for export. Built to handle the heaviest workloads efficiently.",
        aboutText: "Caterpillar (CAT) equipment sets the standard for heavy industry. By sourcing used CAT machinery directly from Japan, you access equipment that has been maintained to strict standards. With our CAT inventory, you secure maximum productivity for your construction or mining needs.",
        keyFeatures: ["Maximum digging/lifting power", "Robust build quality", "Advanced operator controls", "Global parts network"]
      },
      ja: {
        heroDesc: "過酷な作業にも対応する強力で多用途なキャタピラー（CAT）の中古機材。即出荷可能です。",
        aboutText: "キャタピラー（CAT）は重機業界のグローバルスタンダードです。日本から直接中古CAT機材を調達することで、厳しい基準で管理された機材を入手できます。建設や鉱山での生産性を最大化するための最適な選択です。",
        keyFeatures: ["最大の掘削・吊り上げ力", "堅牢な製造品質", "高度なオペレーター制御", "世界規模の部品ネットワーク"]
      }
    },
    'hitachi': {
      brand: 'Hitachi',
      en: {
        heroDesc: "Precision-engineered used Hitachi excavators and loaders. Export-ready from Japan with superior hydraulic efficiency.",
        aboutText: "Hitachi construction machinery is favored for its smooth operability and fuel-efficient hydraulics. Hitachi excavators sourced from Japan are heavily sought after worldwide. We ensure each unit is export-ready to boost your operational efficiency.",
        keyFeatures: ["ZAXIS hydraulic technology", "Smooth multi-functioning", "Excellent fuel economy", "Comfortable operator cabins"]
      },
      ja: {
        heroDesc: "精密に設計された日立の中古ショベルやローダー。優れた油圧効率を誇り、日本から世界へ出荷します。",
        aboutText: "日立建機は、スムーズな操作性と燃費の良い油圧システムで高く評価されています。日本から輸出される日立のショベルは世界中で需要があります。現場の作業効率を高めるため、各機材は出荷前に厳密に検査されます。",
        keyFeatures: ["ZAXIS油圧テクノロジー", "スムーズな複合操作", "優れた燃費性能", "快適なオペレーターキャビン"]
      }
    },
    'mitsubishi': {
      brand: 'Mitsubishi',
      en: {
        heroDesc: "Heavy-duty used Mitsubishi trucks and machinery. Powerful, reliable, and prepared for global export.",
        aboutText: "From commercial Fuso trucks to durable forklifts, Mitsubishi delivers heavy-duty performance. Sourcing used Mitsubishi vehicles from Japan provides excellent value and trusted engineering for logistics, construction, and material handling.",
        keyFeatures: ["Strong payload capacity", "Durable diesel engines", "Reliable commercial performance", "Cost-effective maintenance"]
      },
      ja: {
        heroDesc: "頑丈な三菱の中古トラックや機材。パワフルで信頼性が高く、即座に輸出可能です。",
        aboutText: "キャンターなどの商用トラックから耐久性のあるフォークリフトまで、三菱は過酷な作業環境に強い性能を提供します。日本から中古の三菱車両を調達することで、物流や建設における優れた価値と信頼の技術を手に入れることができます。",
        keyFeatures: ["高い積載能力", "耐久性のあるディーゼルエンジン", "安定した商用パフォーマンス", "コストパフォーマンスの良いメンテナンス"]
      }
    },
    'kubota': {
      brand: 'Kubota',
      en: {
        heroDesc: "Compact and efficient used Kubota tractors and mini excavators. The global leader in compact machinery.",
        aboutText: "Kubota dominates the compact machinery market. Perfectly suited for agriculture, landscaping, and tight urban construction sites. A used Kubota from Japan means buying highly reliable, low-hour equipment that retains incredible capability.",
        keyFeatures: ["Compact zero-tail swing models", "High-output diesel engines", "Versatile attachments", "Perfect for confined spaces"]
      },
      ja: {
        heroDesc: "コンパクトで高効率なクボタの中古トラクターやミニショベル。小型機材のグローバルリーダーです。",
        aboutText: "クボタは小型機材市場を牽引しています。農業、造園、狭い都市部の建設現場に最適です。日本で使用されていたクボタの中古機材は稼働時間が少なく、非常に高い信頼性と作業能力を維持しています。",
        keyFeatures: ["コンパクトな後方超小旋回モデル", "高出力ディーゼルエンジン", "多彩なアタッチメント", "狭小地での作業に最適"]
      }
    }
  };

  if (!contentMap[normalized]) {
    return {
      brand: brandName,
      en: {
        heroDesc: `Premium used ${brandName} heavy machinery sourced directly from Japanese auctions. Rigorously inspected and export-ready.`,
        aboutText: `Buying a used ${brandName} from Japan ensures you get high-quality, authentic machinery. We source the best ${brandName} units available across Japanese auction houses and thoroughly inspect them at our Nagoya yard before worldwide export.`,
        keyFeatures: ["Thoroughly inspected in Japan", "Export-ready condition", "Direct from auctions", "Competitive pricing"]
      },
      ja: {
        heroDesc: `日本のオークションから直接調達された${brandName}の中古重機。厳格に検査され、輸出の準備が整っています。`,
        aboutText: `日本から中古の${brandName}を購入することで、高品質で確かな機材を手に入れることができます。私たちは日本全国のオークションから最良の${brandName}機材を調達し、名古屋ヤードで徹底的に検査してから世界中に輸出します。`,
        keyFeatures: ["日本国内で徹底検査済み", "輸出可能な状態での引き渡し", "オークションからの直接買い付け", "競争力のある価格"]
      }
    };
  }

  return contentMap[normalized];
}
