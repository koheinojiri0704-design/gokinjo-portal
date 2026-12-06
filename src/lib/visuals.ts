import type { ChecklistSpot, EventItem, OpeningItem, Place, WalkRoute } from "../../lib/types.ts";

export interface VisualAsset {
  src: string;
  alt: string;
  accentTag?: string;
  creditSlug?: string;
}

function imgPath(fileName: string): string {
  const base = import.meta.env?.BASE_URL || "/";
  return `${base}images/${fileName}`;
}

function spotAsset(slug: string, alt: string, accentTag?: string): VisualAsset {
  return {
    src: imgPath(`spots/${slug}.jpg`),
    alt,
    accentTag,
    creditSlug: slug
  };
}

const CHECKLIST_PHOTO_BY_ID: Record<string, string> = {
  "chk-british-museum": "british-museum",
  "chk-tower-of-london": "tower-of-london",
  "chk-westminster-abbey": "westminster-abbey",
  "chk-st-pauls-cathedral": "st-pauls-cathedral",
  "chk-national-gallery": "national-gallery",
  "chk-tate-modern": "tate-modern",
  "chk-vam-museum": "vam-museum",
  "chk-natural-history-museum": "natural-history-museum",
  "chk-kew-gardens": "kew-gardens",
  "chk-borough-bankside": "borough-market",
  "chk-greenwich": "greenwich",
  "chk-hampton-court": "hampton-court",
  "chk-hampstead-heath": "hampstead-heath",
  "chk-richmond-park": "richmond-park",
  "chk-columbia-road": "columbia-road",
  "chk-little-venice": "little-venice",
  "chk-highgate": "highgate",
  "chk-windsor-castle": "windsor-castle",
  "chk-oxford": "oxford",
  "chk-cambridge": "cambridge",
  "chk-bath": "bath",
  "chk-brighton": "brighton",
  "chk-seven-sisters": "seven-sisters",
  "chk-canterbury": "canterbury",
  "chk-rye": "rye",
  "chk-cotswolds": "cotswolds",
  "chk-york": "york",
  "chk-edinburgh": "edinburgh",
  "chk-lake-district": "lake-district",
  "chk-cornwall-st-ives": "cornwall-st-ives"
};

const PLACE_PHOTO_BY_ID: Record<string, { file: string; creditSlug: string }> = {
  "barbican-centre": { file: "barbican-lakeside.jpg", creditSlug: "barbican-lakeside" },
  "barbican-conservatory": { file: "spots/barbican-conservatory.jpg", creditSlug: "barbican-conservatory" },
  "london-museum-smithfield": { file: "spots/smithfield-market.jpg", creditSlug: "smithfield-market" },
  "the-charterhouse": { file: "spots/the-charterhouse.jpg", creditSlug: "the-charterhouse" },
  "st-bartholomew-the-great": { file: "spots/st-bartholomew-the-great.jpg", creditSlug: "st-bartholomew-the-great" },
  "postmans-park": { file: "spots/postmans-park.jpg", creditSlug: "postmans-park" },
  "museum-order-st-john": { file: "spots/st-johns-gate.jpg", creditSlug: "st-johns-gate" },
  "st-giles-cripplegate": { file: "spots/st-giles-cripplegate.jpg", creditSlug: "st-giles-cripplegate" },
  "st-john-smithfield": { file: "spots/st-john-smithfield.jpg", creditSlug: "st-john-smithfield" },
  "quality-chop-house": { file: "spots/quality-chop-house.jpg", creditSlug: "quality-chop-house" },
  "whitecross-street-market": { file: "spots/whitecross-street.jpg", creditSlug: "whitecross-street" },
  "bunhill-fields": { file: "spots/bunhill-fields.jpg", creditSlug: "bunhill-fields" },
  "exmouth-market": { file: "spots/exmouth-market.jpg", creditSlug: "exmouth-market" },
  "leadenhall-market": { file: "spots/leadenhall-market.jpg", creditSlug: "leadenhall-market" },
  "sky-garden": { file: "spots/sky-garden.jpg", creditSlug: "sky-garden" },
  "horizon-22": { file: "spots/horizon-22.jpg", creditSlug: "horizon-22" },
  "garden-at-120": { file: "spots/garden-at-120.jpg", creditSlug: "garden-at-120" },
  "bank-of-england-museum": { file: "spots/bank-of-england.jpg", creditSlug: "bank-of-england" },
  "guildhall-art-gallery": { file: "spots/guildhall.jpg", creditSlug: "guildhall" },
  "st-dunstan-in-the-east": { file: "spots/st-dunstan-in-the-east.jpg", creditSlug: "st-dunstan-in-the-east" },
  "old-spitalfields-market": { file: "spots/old-spitalfields-market.jpg", creditSlug: "old-spitalfields-market" },
  "royal-exchange": { file: "spots/royal-exchange.jpg", creditSlug: "royal-exchange" },
  "london-mithraeum": { file: "spots/london-mithraeum.jpg", creditSlug: "london-mithraeum" },
  "st-pauls-cathedral": { file: "spots/st-pauls-cathedral.jpg", creditSlug: "st-pauls-cathedral" },
  "monument-great-fire": { file: "spots/monument-great-fire.jpg", creditSlug: "monument-great-fire" },
  "barts-hospital-museum": { file: "spots/barts-hospital.jpg", creditSlug: "barts-hospital" },
  "monmouth-coffee-borough": { file: "spots/monmouth-coffee.jpg", creditSlug: "monmouth-coffee" },
  "columbia-road-flower-market": { file: "spots/columbia-road.jpg", creditSlug: "columbia-road" },
  "borough-market-london": { file: "spots/borough-market.jpg", creditSlug: "borough-market" },
  "hampstead-heath-village": { file: "spots/hampstead-heath.jpg", creditSlug: "hampstead-heath" },
  "greenwich-market-park": { file: "spots/greenwich.jpg", creditSlug: "greenwich" }
};

const ROUTE_PHOTO_BY_ID: Record<string, { file: string; creditSlug: string; alt: string }> = {
  "route-home-30-barbican-wall": {
    file: "barbican-lakeside.jpg",
    creditSlug: "barbican-lakeside",
    alt: "バービカン湖畔の散歩コース"
  },
  "route-home-60-smithfield-clerkenwell": {
    file: "spots/smithfield-market.jpg",
    creditSlug: "smithfield-market",
    alt: "スミスフィールドとクラーケンウェル散策"
  },
  "route-home-90-city-christmas-lights": {
    file: "spots/leadenhall-market.jpg",
    creditSlug: "leadenhall-market",
    alt: "レドンホール・シティー街歩きコース"
  },
  "route-office-30-alleyways": {
    file: "spots/st-dunstan-in-the-east.jpg",
    creditSlug: "st-dunstan-in-the-east",
    alt: "セント・ダンスタン廃墟庭園とシティー路地裏散歩"
  },
  "route-office-45-commute-home": {
    file: "spots/royal-exchange.jpg",
    creditSlug: "royal-exchange",
    alt: "シティー中心部から自宅方面への夕暮れウォーク"
  }
};

export function getChecklistVisual(spot: ChecklistSpot): VisualAsset | null {
  const slug = CHECKLIST_PHOTO_BY_ID[spot.id];
  if (!slug) return null;
  return spotAsset(slug, `${spot.name} (${spot.nameEn})`);
}

export function getPlaceVisual(place: Place): VisualAsset | null {
  const match = PLACE_PHOTO_BY_ID[place.id];
  if (!match) return null;
  return {
    src: imgPath(match.file),
    alt: `${place.name}${place.nameEn && place.nameEn !== place.name ? ` (${place.nameEn})` : ""}`,
    creditSlug: match.creditSlug
  };
}

export function getEventVisual(event: EventItem): VisualAsset | null {
  const venue = event.venue.toLowerCase();
  let accentTag: string | undefined;
  if (event.ticketNote?.includes("無料")) accentTag = "無料・予約不要あり";
  else if (event.area === "office") accentTag = "職場のすぐ近く";
  else if (event.area === "home") accentTag = "自宅徒歩圏";

  if (event.id === "barbican-visit-the-conservatory") {
    return spotAsset("barbican-conservatory", `${event.title} — Barbican Conservatory`, accentTag);
  }
  if (venue.includes("barbican")) {
    return {
      src: imgPath("barbican-lakeside.jpg"),
      alt: `${event.title} — Barbican Centre`,
      accentTag,
      creditSlug: "barbican-lakeside"
    };
  }
  if (venue.includes("leadenhall")) {
    return spotAsset("leadenhall-market", `${event.title} — Leadenhall Market`, accentTag);
  }
  if (venue.includes("smithfield") || event.id.startsWith("lm-")) {
    return spotAsset("smithfield-market", `${event.title} — Smithfield / London Museum`, accentTag);
  }
  if (venue.includes("somerset house")) {
    return spotAsset("somerset-house", `${event.title} — Somerset House`, accentTag);
  }
  if (venue.includes("hampton court")) {
    return spotAsset("hampton-court", `${event.title} — Hampton Court Palace`, accentTag);
  }
  if (venue.includes("bath abbey") || event.id === "c-bath-christmas-market") {
    return spotAsset("bath", `${event.title} — Bath`, accentTag);
  }
  if (venue.includes("tate modern")) {
    return spotAsset("tate-modern", `${event.title} — Tate Modern`, accentTag);
  }
  if (venue.includes("greenwich") || venue.includes("queen's house")) {
    return spotAsset("greenwich", `${event.title} — Greenwich`, accentTag);
  }
  if (venue.includes("southbank centre")) {
    return spotAsset("southbank-centre", `${event.title} — Southbank Centre`, accentTag);
  }
  if (venue.includes("kew")) {
    return spotAsset("kew-gardens", `${event.title} — Kew Gardens`, accentTag);
  }
  if (venue.includes("brighton")) {
    return spotAsset("brighton", `${event.title} — Brighton`, accentTag);
  }
  if (venue.includes("national theatre")) {
    return spotAsset("national-theatre", `${event.title} — National Theatre`, accentTag);
  }
  if (venue.includes("sadler's wells")) {
    return spotAsset("sadlers-wells", `${event.title} — Sadler's Wells Theatre`, accentTag);
  }
  if (venue.includes("savoy theatre")) {
    return spotAsset("savoy-theatre", `${event.title} — Savoy Theatre`, accentTag);
  }
  if (venue.includes("lyric theatre")) {
    return spotAsset("lyric-theatre", `${event.title} — Lyric Theatre`, accentTag);
  }
  if (venue.includes("stamford bridge")) {
    return spotAsset("stamford-bridge", `${event.title} — Stamford Bridge`, accentTag);
  }
  if (venue.includes("tottenham hotspur stadium")) {
    return spotAsset("tottenham-hotspur-stadium", `${event.title} — Tottenham Hotspur Stadium`, accentTag);
  }

  return null;
}

export function getOpeningVisual(opening: OpeningItem): VisualAsset | null {
  if (opening.id === "open-london-museum-smithfield") {
    return spotAsset("smithfield-market", `${opening.placeName}（スミスフィールド周辺）`);
  }
  return null;
}

export function getRouteVisual(route: WalkRoute): VisualAsset | null {
  const match = ROUTE_PHOTO_BY_ID[route.id];
  if (!match) return null;
  return {
    src: imgPath(match.file),
    alt: match.alt,
    creditSlug: match.creditSlug
  };
}
