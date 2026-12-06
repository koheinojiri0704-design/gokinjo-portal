import type { EventItem, OpeningItem, Place, WalkRoute } from "../../lib/types.ts";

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
      accentTag: event.area === "london" ? "ロンドン注目" : accentTag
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
      alt: `${place.name} — ロンドンご近所のカフェ・ダイニング風景`
    };
  }
  if (place.category === "公園・水辺" && !text.includes("barbican") && !text.includes("sky garden")) {
    return {
      src: imgPath("city-garden-walk.jpg"),
      alt: `${place.name} — 緑に包まれたシティーの静かな庭園`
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
    text.includes("st-pauls") ||
    text.includes("guildhall") ||
    text.includes("barts") ||
    text.includes("boots") ||
    text.includes("waitrose") ||
    text.includes("daunt")
  ) {
    return {
      src: imgPath("smithfield-museum.jpg"),
      alt: `${place.name} — スミスフィールド・シティ周辺の街並み`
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
