import type { ChecklistSpot, DealItem, EventItem, OpeningItem, Place, WalkRoute } from "../../lib/types.ts";

export interface VisualAsset {
  src: string;
  alt: string;
  accentTag?: string;
}

function imgPath(fileName: string): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${base}images/${fileName}`;
}

export function getEventVisual(event: EventItem): VisualAsset {
  const text = `${event.id} ${event.venue} ${event.title} ${event.titleEn ?? ""}`.toLowerCase();

  let accentTag: string | undefined;
  if (event.ticketNote?.includes("無料")) accentTag = "無料・予約不要あり";
  else if (event.area === "office") accentTag = "職場のすぐ近く";
  else if (event.area === "home") accentTag = "自宅徒歩圏";

  if (text.includes("leadenhall")) {
    return {
      src: imgPath("leadenhall-winter.jpg"),
      alt: "冬のイルミネーションが灯るレドンホール・マーケットのアーケード",
      accentTag
    };
  }
  if (text.includes("londonmuseum") || text.includes("smithfield") || event.id.startsWith("lm-")) {
    return {
      src: imgPath("smithfield-museum.jpg"),
      alt: "歴史あるスミスフィールドの街並みとロンドン博物館周辺",
      accentTag
    };
  }
  if (text.includes("kew") || text.includes("columbia")) {
    return {
      src: imgPath("city-garden-walk.jpg"),
      alt: `${event.title} — 豊かな植物と光に包まれた王立庭園の風景`,
      accentTag
    };
  }
  if (text.includes("bath") || text.includes("brighton") || text.includes("hampton")) {
    return {
      src: imgPath("uk-countryside-trip.jpg"),
      alt: `${event.title} — イギリス郊外の美しい街並み・宮殿旅`,
      accentTag
    };
  }
  if (text.includes("greenwich") || text.includes("southbank") || text.includes("tate")) {
    return {
      src: imgPath("london-landmark-thames.jpg"),
      alt: `${event.title} — テームズ川とロンドンの象徴的な景観`,
      accentTag
    };
  }
  if (
    text.includes("conservatory") ||
    text.includes("植物園") ||
    text.includes("yuko-mohri") ||
    text.includes("ryman") ||
    event.category === "展示"
  ) {
    return {
      src: imgPath("barbican-arts.jpg"),
      alt: "バービカン・センターの陽光あふれる熱帯植物園・アート空間",
      accentTag
    };
  }
  if (
    event.category === "ミュージカル" ||
    event.category === "スポーツ" ||
    event.area === "london" ||
    text.includes("concert") ||
    text.includes("theatre") ||
    text.includes("godzilla")
  ) {
    return {
      src: imgPath("westend-theatre.jpg"),
      alt: "夜の光が輝くロンドン中心部の劇場街",
      accentTag: event.area === "london" ? "ロンドン・近郊" : accentTag
    };
  }
  if (text.includes("barbican") || text.includes("gallery") || text.includes("exhibition")) {
    return {
      src: imgPath("barbican-arts.jpg"),
      alt: "バービカン・センターの建築とアート空間",
      accentTag
    };
  }
  return {
    src: imgPath("barbican-lakeside.jpg"),
    alt: "バービカン・センター湖畔テラスの風景",
    accentTag
  };
}

export function getPlaceVisual(place: Place): VisualAsset {
  const text = `${place.id} ${place.name} ${place.nameEn ?? ""} ${place.category}`.toLowerCase();

  if (place.category === "カフェ" || place.category === "レストラン" || place.category === "美容") {
    return {
      src: imgPath("london-cafe-dining.jpg"),
      alt: `${place.name} — ロンドンのスペシャルティカフェ・ダイニング風景`
    };
  }
  if (
    text.includes("columbia") ||
    text.includes("hampstead") ||
    (place.category === "公園・水辺" && !text.includes("barbican") && !text.includes("sky garden"))
  ) {
    return {
      src: imgPath("city-garden-walk.jpg"),
      alt: `${place.name} — 緑と花に包まれたロンドンの名所`
    };
  }
  if (text.includes("greenwich") || text.includes("borough-market") || text.includes("st-pauls") || text.includes("monument")) {
    return {
      src: imgPath("london-landmark-thames.jpg"),
      alt: `${place.name} — テームズ川・歴史あるロンドンの風景`
    };
  }
  if (
    text.includes("leadenhall") ||
    text.includes("royal-exchange") ||
    text.includes("spitalfields") ||
    text.includes("eataly") ||
    text.includes("marks-spencer")
  ) {
    return {
      src: imgPath("leadenhall-winter.jpg"),
      alt: `${place.name} — レドンホール・シティー周辺`
    };
  }
  if (text.includes("barbican") || text.includes("sky-garden") || text.includes("garden-at-120")) {
    return {
      src: imgPath("barbican-arts.jpg"),
      alt: `${place.name} — 建築と緑の空間`
    };
  }
  if (
    text.includes("smithfield") ||
    text.includes("charterhouse") ||
    text.includes("guildhall") ||
    text.includes("barts") ||
    text.includes("boots") ||
    text.includes("waitrose") ||
    text.includes("daunt")
  ) {
    return {
      src: imgPath("smithfield-museum.jpg"),
      alt: `${place.name} — スミスフィールド・シティー周辺の街並み`
    };
  }
  return {
    src: imgPath("barbican-lakeside.jpg"),
    alt: `${place.name} の周辺風景`
  };
}

export function getOpeningVisual(opening: OpeningItem): VisualAsset {
  const text = `${opening.id} ${opening.placeName} ${opening.category}`.toLowerCase();
  if (text.includes("museum") || text.includes("smithfield")) {
    return {
      src: imgPath("smithfield-museum.jpg"),
      alt: `${opening.placeName}（スミスフィールド周辺の新スポット）`
    };
  }
  return {
    src: imgPath("london-cafe-dining.jpg"),
    alt: `${opening.placeName}（新しくオープンした注目のお店）`
  };
}

export function getRouteVisual(route: WalkRoute): VisualAsset {
  const text = `${route.id} ${route.title}`.toLowerCase();
  if (text.includes("christmas") || text.includes("レドンホール") || text.includes("取引所")) {
    return {
      src: imgPath("leadenhall-winter.jpg"),
      alt: `${route.title} — 冬の光が美しいレドンホール方面コース`
    };
  }
  if (text.includes("alleyways") || text.includes("庭園")) {
    return {
      src: imgPath("city-garden-walk.jpg"),
      alt: `${route.title} — 緑あふれる歴史庭園ウォーク`
    };
  }
  if (text.includes("smithfield")) {
    return {
      src: imgPath("smithfield-museum.jpg"),
      alt: `${route.title} — スミスフィールド＆クラーケンウェル散策`
    };
  }
  if (text.includes("barbican")) {
    return {
      src: imgPath("barbican-lakeside.jpg"),
      alt: `${route.title} — バービカン湖畔の散歩コース`
    };
  }
  return {
    src: imgPath("city-garden-walk.jpg"),
    alt: route.title
  };
}

export function getChecklistVisual(spot: ChecklistSpot): VisualAsset {
  switch (spot.imageKey) {
    case "london-landmark":
      return { src: imgPath("london-landmark-thames.jpg"), alt: `${spot.name} — ロンドンを代表する名所風景` };
    case "uk-countryside":
      return { src: imgPath("uk-countryside-trip.jpg"), alt: `${spot.name} — イギリス日帰り・週末旅の景色` };
    case "rail-travel":
      return { src: imgPath("rail-flight-travel.jpg"), alt: `${spot.name} — 鉄道で巡る英国旅` };
    case "barbican-arts":
      return { src: imgPath("barbican-arts.jpg"), alt: `${spot.name} — 美術館・建築空間` };
    case "city-garden":
      return { src: imgPath("city-garden-walk.jpg"), alt: `${spot.name} — 緑と花に包まれた庭園・公園` };
    case "leadenhall":
      return { src: imgPath("leadenhall-winter.jpg"), alt: `${spot.name} — 歴史あるアーケード` };
    case "smithfield":
      return { src: imgPath("smithfield-museum.jpg"), alt: `${spot.name} — 博物館・歴史建築` };
    case "westend":
      return { src: imgPath("westend-theatre.jpg"), alt: `${spot.name} — ロンドン中心部の文化スポット` };
    case "cafe":
      return { src: imgPath("london-cafe-dining.jpg"), alt: `${spot.name} — マーケット＆グルメ散歩` };
  }
}

export function getDealVisual(deal: DealItem): VisualAsset {
  switch (deal.category) {
    case "rail":
    case "eurostar":
      return { src: imgPath("rail-flight-travel.jpg"), alt: `${deal.title} — 鉄道＆ユーロスターのお得情報` };
    case "flight":
      return { src: imgPath("uk-countryside-trip.jpg"), alt: `${deal.title} — イギリス発ヨーロッパ旅行セール` };
    case "ticket":
      return { src: imgPath("westend-theatre.jpg"), alt: `${deal.title} — 観光・ミュージカル割引情報` };
    case "insider":
      return { src: imgPath("london-landmark-thames.jpg"), alt: `${deal.title} — ロンドン最新の耳より情報` };
  }
}
