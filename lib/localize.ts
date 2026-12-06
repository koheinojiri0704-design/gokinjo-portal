import type { AlertItem, DealItem, EventCategory, EventItem, Place } from "./types.ts";

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  ndash: "–",
  mdash: "—",
  nbsp: " ",
  hellip: "…"
};

export function cleanRawText(raw: string | undefined | null): string {
  if (!raw) return "";
  let s = raw
    // Strip WordPress / Divi builder shortcodes such as [et_pb_section ...], [/et_pb_row], [caption]
    .replace(/\[\/?[a-zA-Z0-9_]+(?:\s+[^\]]*)?\]/g, " ")
    // Strip HTML tags
    .replace(/<[^>]+>/g, " ");

  // Decode numeric character references (decimal and hex)
  s = s.replace(/&#(\d+);/g, (_m, dec) => {
    const code = Number(dec);
    return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : " ";
  });
  s = s.replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
    const code = parseInt(hex, 16);
    return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : " ";
  });
  // Decode named HTML entities
  s = s.replace(/&([a-zA-Z]+);/g, (m, name) => NAMED_ENTITIES[name.toLowerCase()] ?? m);

  return s.replace(/\s+/g, " ").trim();
}

function isMostlyEnglish(text: string): boolean {
  if (!text) return false;
  const jpChars = (text.match(/[\u3040-\u30ff\u4e00-\u9faf]/g) ?? []).length;
  const asciiLetters = (text.match(/[A-Za-z]/g) ?? []).length;
  return asciiLetters > 20 && jpChars < 8;
}

interface EventLocalizationEntry {
  title: string;
  description: string;
  category?: EventCategory;
  ticketNote?: string;
  venue?: string;
}

const KNOWN_EVENTS: Record<string, EventLocalizationEntry> = {
  // Barbican Centre
  "barbican-yuko-mohri-in-concert": {
    title: "毛利悠子展「In Concert」（現代アート）",
    description: "日本人現代アーティスト毛利悠子による The Curve ギャラリー新作展。日常の物や光・音を用いた遊び心あふれるインスタレーションが無料で楽しめます。",
    category: "展示",
    ticketNote: "入場無料（公式サイトで開館時間を確認）"
  },
  "barbican-robert-ryman-the-real-thing": {
    title: "ロバート・ライマン大規模回顧展",
    description: "1950年代〜2010年代までの代表作60点以上が集う英国初の大規模回顧展。白の濃淡と物質感が織りなす静謐な絵画世界を味わえます。",
    category: "展示"
  },
  "barbican-visit-the-conservatory": {
    title: "バービカン熱帯植物園（コンサバトリー）公開",
    description: "ロンドン中心部とは思えない巨大なガラス温室に熱帯植物と錦鯉の池が広がる人気の隠れ家オアシス。事前無料予約で入れます。",
    category: "季節",
    ticketNote: "無料（日時指定の事前予約が必要）"
  },
  "barbican-architecture-tours": {
    title: "バービカン建築ガイドツアー",
    description: "戦後ロンドンを代表するブルータリズム建築群と空中歩道（ハイウォーク）、秘密のテラスの歴史を専門ガイドと巡る約90分の街歩き。",
    category: "その他"
  },
  "barbican-engruna-teatre-univers": {
    title: "ファミリー舞台『Univers（ユニヴェルス）』",
    description: "生演奏と動き、映像詩で描く0〜2歳向けの参加型パフォーマンス。家族みんなでゆったり楽しめる柔らかな芸術体験です。",
    category: "公演"
  },
  "barbican-behemoth": {
    title: "映画『Behemoth!』／ペドロ・パスカル主演",
    description: "トニー・ギルロイ監督、ペドロ・パスカルがチェリストを演じる注目の新作ドラマ。バービカン映画館でのスクリーン上映です。",
    category: "公演"
  },
  "barbican-la-bola-negra": {
    title: "映画『La Bola Negra（黒い玉）』",
    description: "スペインの詩人ガルシア・ロルカへのオマージュから生まれた世代を超えたヒューマンドラマ。バービカン映画館での上映作品です。",
    category: "公演"
  },
  "barbican-you-can-see-everything": {
    title: "映画『You Can See Everything』",
    description: "収監を目前に控えたシリコンバレーの起業家をめぐる風刺的ドキュメンタリードラマ。バービカンのシネマで鑑賞できます。",
    category: "公演"
  },
  "barbican-i-see-buildings-fall-like-lightning": {
    title: "映画『I See Buildings Fall Like Lightning』",
    description: "バーミンガムで育った幼なじみ5人の再会と絆の揺らぎを描く英国青春ドラマ。自宅から徒歩5分で気軽に立ち寄れる上映会です。",
    category: "公演"
  },
  "barbican-members-screening-minotaur": {
    title: "特別上映『Minotaur（ミノタウロス）』",
    description: "アンドレイ・ズビャギンツェフ監督9年ぶりの待望作。バービカン映画館で上映される重厚な人間ドラマです。",
    category: "公演"
  },
  "barbican-relaxed-screening-godzilla-minus-zero": {
    title: "映画『ゴジラ -0.0』特別上映（リラックス上映）",
    description: "山崎貴監督による『ゴジラ-1.0』待望の続編。場内が真っ暗になりすぎないリラックス形式で気軽に楽しめる上映回です。",
    category: "公演"
  },
  "barbican-sir-george-martin-centenary-concert": {
    title: "サー・ジョージ・マーティン生誕100周年記念コンサート",
    description: "「5人目のビートルズ」とも称された伝説的プロデューサーの生誕100周年を祝う、バービカン・ホールでの華やかなオーケストラ公演。",
    category: "公演"
  },

  // Leadenhall Market
  "leadenhall-christmas-at-leadenhall-market-2026": {
    title: "レドンホール・マーケットのクリスマス装飾 ＆ イルミネーション",
    description: "ヴィクトリア朝の美しい鉄骨ガラスアーケードに巨大ツリーと輝くオーナメントが登場。平日の昼休みや仕事帰りに歩くだけで華やぎます。",
    category: "季節",
    venue: "Leadenhall Market（職場徒歩約2分）",
    ticketNote: "入場無料・散策自由"
  },
  "leadenhall-christmas-choir-performances": {
    title: "レドンホール・クリスマス聖歌隊（Choir）ライブ",
    description: "歴史あるマーケットのアーチ下に響く生歌のクリスマス・キャロル。冬の夕暮れに立ち寄りたい、職場近くの無料ライブ催事です。",
    category: "季節",
    venue: "Leadenhall Market（職場徒歩約2分）",
    ticketNote: "観覧無料"
  },
  "leadenhall-leadenhall-wunderkammer": {
    title: "レドンホール「ヴンダーカンマー」冬の特別展示",
    description: "マーケット内の小さな穴場スポットに出現する、エベネザー（クリスマス・キャロル）をテーマにした好奇心あふれる季節のミニ展示。",
    category: "季節",
    venue: "Leadenhall Market（職場徒歩約2分）"
  },
  "leadenhall-la-vina-wunderkammer-takeover": {
    title: "限定ホットサングリア＆冬の一杯（La Viña at Wunderkammer）",
    description: "レドンホールのクリスマス装飾の下で楽しめる、冬季限定の温かなスパイス入りサングリアのポップアップ企画です。",
    category: "季節",
    venue: "Leadenhall Market（職場徒歩約2分）",
    ticketNote: "入場無料（飲食は現地注文）"
  },
  "leadenhall-festive-guided-walks-2026": {
    title: "レドンホール＆シティー冬のガイドウォーク",
    description: "11月20日〜12月18日の毎週水・金曜 18:30〜20:00に開催。クリスマスに彩られたレドンホールとシティーの歴史路地を楽しく歩きます。",
    category: "季節",
    venue: "Leadenhall Market（職場徒歩約2分）"
  },

  // London Museum (Smithfield)
  "lm-smithfield-general-admission": {
    title: "ロンドン博物館（Smithfield新館）一般観覧",
    description: "2026年11月にWest Smithfieldの歴史的市場跡へ移転オープンした新館！ローマ時代から現代までのロンドンの歩みを体験できます。",
    category: "展示",
    venue: "London Museum (Smithfield)（自宅徒歩約6分）",
    ticketNote: "入場無料（公式サイトから事前枠予約が安心）"
  },
  "lm-family-show-great-fire-of-london": {
    title: "体験プログラム「1666年 ロンドン大火の物語」",
    description: "大火災はなぜ広がり、街はどう復興したのか？シティーの歴史をライブ感たっぷりに楽しめるロンドン博物館の新館プログラムです。",
    category: "展示",
    venue: "London Museum (Smithfield)"
  },
  "lm-tea-club": {
    title: "ロンドン博物館「ティー・クラブ」（お茶と歴史トーク）",
    description: "紅茶を片手にロンドンの暮らしや地域の記憶を語り合うアットホームな定例イベント。近所の方々との雰囲気も味わえます。",
    category: "展示",
    venue: "London Museum (Smithfield)"
  },
  "lm-sound-of-london-dj-collective": {
    title: "サウンド・オブ・ロンドン DJコレクティブ",
    description: "音楽文化からロンドンの街のエネルギーを体感するミュージアム企画。展示と音のコラボレーションが新鮮です。",
    category: "展示",
    venue: "London Museum (Smithfield)"
  },
  "lm-second-world-war-family-walk": {
    title: "第二次世界大戦・スミスフィールド歴史ウォーキング",
    description: "戦時下のロンドンで人々がどう暮らしたか、博物館スタッフと周辺の名所を巡りながら辿るガイド付きウォークです。",
    category: "その他",
    venue: "London Museum (Smithfield)"
  },
  "lm-roman-fort-gate-tours": {
    title: "ローマ時代「クリップルゲート要塞・城門」遺跡ツアー",
    description: "自宅からすぐの地下に残る西暦120年頃のローマ軍要塞跡を間近に見学できる特別ツアー。歴史好きには見逃せない近場体験です。",
    category: "その他",
    venue: "London Wall / Smithfield"
  },
  "lm-in-around-smithfield-market": {
    title: "企画展示＆散策「スミスフィールド・マーケットの素顔」",
    description: "800年以上続いた食肉・家畜市場の建築美と人々の物語を掘り下げる新館ならではの地域特集プログラムです。",
    category: "展示",
    venue: "London Museum (Smithfield)"
  },
  "lm-great-fire-of-london-family-walk": {
    title: "ロンドン大火・復興ルート街歩きウォーク",
    description: "1666年の火災跡から現代のスミスフィールド〜セント・ポール周辺まで、街に残された復興の痕跡を歩くガイド企画です。",
    category: "その他",
    venue: "London Museum (Smithfield)"
  }
};

function buildJapaneseFallbackDescription(event: EventItem, cleanedDesc: string): string {
  const venue = event.venue || "ロンドン市内";
  const raw = `${event.title} ${cleanedDesc}`.toLowerCase();

  if (/\(\s*(?:12a|15|18|u|pg)\s*\)/i.test(event.title) || raw.includes("film") || raw.includes("cinema") || raw.includes("screening")) {
    return `${venue}で上映される映画プログラムです。ご近所で気軽にスクリーン鑑賞を楽しめます。`;
  }
  if (raw.includes("concert") || raw.includes("symphony") || raw.includes("orchestra") || raw.includes("choir")) {
    return `${venue}で開催されるライブ音楽・コンサート公演。豊かな音響で特別なひとときを過ごせます。`;
  }
  if (raw.includes("exhibition") || raw.includes("gallery") || event.category === "展示") {
    return `${venue}で開催中の展示・アート企画です。散歩のついでに気軽に立ち寄れます。`;
  }
  if (raw.includes("walk") || raw.includes("tour")) {
    return `${venue}周辺の見どころや街の歴史を案内つきで楽しめるガイドウォーク・ツアーです。`;
  }
  if (raw.includes("christmas") || raw.includes("festive") || event.category === "季節") {
    return `${venue}の季節限定イベントです。冬のロンドンならではの雰囲気を味わえます。`;
  }
  return `${venue}で開催される公式プログラム。時間やチケットの詳細は公式ページから確認できます。`;
}

export function localizeEvent(event: EventItem): EventItem {
  const cleanedTitle = cleanRawText(event.title);
  const cleanedDesc = cleanRawText(event.description);
  const mapped = KNOWN_EVENTS[event.id];

  if (mapped) {
    return {
      ...event,
      title: mapped.title,
      titleEn: event.titleEn ? cleanRawText(event.titleEn) : cleanedTitle,
      category: mapped.category ?? event.category,
      venue: mapped.venue ?? event.venue,
      description: mapped.description,
      ticketNote: mapped.ticketNote ?? event.ticketNote
    };
  }

  const nextDesc =
    !cleanedDesc || isMostlyEnglish(cleanedDesc) || cleanedDesc.includes("公式プログラム。歴史や地域の見どころ")
      ? buildJapaneseFallbackDescription(event, cleanedDesc)
      : cleanedDesc;

  return {
    ...event,
    title: cleanedTitle || event.title,
    titleEn: event.titleEn ? cleanRawText(event.titleEn) : cleanedTitle,
    description: nextDesc
  };
}

export function localizeTflReasonJa(lineName: string, statusJa: string, rawReason?: string): string | undefined {
  if (!rawReason) return undefined;
  const clean = cleanRawText(rawReason);
  const lower = clean.toLowerCase();

  if (!isMostlyEnglish(clean)) return clean;

  if (lower.includes("strike")) {
    return `${lineName}はストライキに伴う運行変更・運休が予定されています。おでかけ前に最新の運行情報をご確認ください。`;
  }
  if (lower.includes("monday to friday only") || lower.includes("no service on saturdays, sundays")) {
    return "平日（月〜金 06:00〜00:30頃）のみ運行のため、土日祝は終日運休です。";
  }
  if (lower.includes("night tube")) {
    const betweenMatch = clean.match(/between\s+([A-Za-z0-9\s'&-]+?)\s+and\s+([A-Za-z0-9\s'&-]+?)(?:\.|,|;| due| replacement|$)/i);
    if (betweenMatch) {
      return `深夜帯（Night Tube）に ${betweenMatch[1].trim()}〜${betweenMatch[2].trim()} 間で計画運休が予定されています（代行バスあり）。`;
    }
    return `深夜帯（Night Tube）の一部に計画運休が予定されています。`;
  }
  if (lower.includes("no service between") || lower.includes("part closure")) {
    const betweenMatch = clean.match(/between\s+([A-Za-z0-9\s'&-]+?)\s+and\s+([A-Za-z0-9\s'&-]+?)(?:\.|,|;| due| replacement|$)/i);
    if (betweenMatch) {
      return `${betweenMatch[1].trim()}〜${betweenMatch[2].trim()} 間で一部区間運休があります（他区間や代替バスの案内が出ています）。`;
    }
    return `${lineName}の一部区間で計画運休が実施されています。`;
  }
  if (lower.includes("minor delays")) {
    const betweenMatch = clean.match(/between\s+([A-Za-z0-9\s'&-]+?)\s+and\s+([A-Za-z0-9\s'&-]+?)(?:\.|,|;| due|$)/i);
    if (betweenMatch) {
      return `${betweenMatch[1].trim()}〜${betweenMatch[2].trim()} 間で一部列車に遅れが出ています（その他区間はおおむね平常運転）。`;
    }
    return `列車本数の調整等により、${lineName}の一部でやや遅れが出ています。`;
  }
  if (lower.includes("severe delays")) {
    return `${lineName}で大幅な遅延が発生しています。別路線や徒歩・バスの利用もご検討ください。`;
  }
  return `${lineName}は現在「${statusJa}」となっています。詳細はTfL公式ステータスでご確認ください。`;
}

function titleCaseLocation(raw: string): string {
  return raw
    .replace(/\[[A-Z0-9]+\]\s*/g, "")
    .replace(/\([^)]*\)?/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export function localizeAlert(alert: AlertItem): AlertItem {
  const cleanTitle = cleanRawText(alert.title);
  const cleanBody = cleanRawText(alert.body);

  if (alert.kind === "road") {
    const rawPlace = cleanTitle.replace(/^(?:道路規制|道路・バス迂回注意):\s*/, "").replace(/\s*付近$/, "");
    const nicePlace = titleCaseLocation(rawPlace) || "シティー周辺道路";
    let bodyJa = `${nicePlace} 付近で道路工事等に伴う通行規制・車線制限が実施されています。バスやタクシー移動時はお気をつけください。`;
    if (cleanBody.toLowerCase().includes("southbound") && cleanBody.toLowerCase().includes("tunnel")) {
      bodyJa = `${nicePlace}（南行き）で工事に伴う通行止め・規制が実施されています。`;
    } else if (cleanBody.toLowerCase().includes("road closed")) {
      bodyJa = `${nicePlace} 付近で道路工事のため一部通行止めとなっています（徒歩は原則通行可）。`;
    }
    return {
      ...alert,
      title: `道路・バス迂回注意: ${nicePlace} 付近`,
      body: bodyJa
    };
  }

  if (alert.id.startsWith("tfl-planned-strike-") && isMostlyEnglish(cleanBody)) {
    return {
      ...alert,
      title: cleanTitle,
      body: "12月17日(木) 正午ごろ〜18日(金)にかけて一部地下鉄路線でストライキが予告されています。対象日の通勤・外出前に最新状況をご確認ください。"
    };
  }

  if (alert.kind === "transport" && isMostlyEnglish(cleanBody)) {
    const lineName = alert.affectedLines?.[0] ?? cleanTitle.split(":")[0] ?? "対象路線";
    const translated = localizeTflReasonJa(lineName, cleanTitle.split(":")[1]?.trim() || "運行変更", cleanBody);
    return {
      ...alert,
      title: cleanTitle,
      body: translated ?? cleanBody
    };
  }

  return {
    ...alert,
    title: cleanTitle,
    body: cleanBody
  };
}

export function selectFeaturedOutings(activeEvents: EventItem[], maxTotal = 8): EventItem[] {
  const byArea = {
    home: activeEvents.filter((e) => e.area === "home"),
    office: activeEvents.filter((e) => e.area === "office"),
    london: activeEvents.filter((e) => e.area === "london")
  };

  const scoreEvent = (e: EventItem): number => {
    let s = 0;
    if (e.category === "季節" || e.category === "展示" || e.category === "ミュージカル") s += 3;
    if (e.ticketNote?.includes("無料")) s += 2;
    if (e.id.includes("yuko-mohri") || e.id.includes("conservatory") || e.id.includes("smithfield-general")) s += 4;
    if (e.id.includes("christmas-at-leadenhall") || e.id.includes("choir")) s += 3;
    if (
      e.id.includes("kew-christmas") ||
      e.id.includes("bath-christmas") ||
      e.id.includes("hampton-court") ||
      e.id.includes("southbank-winter") ||
      e.id.includes("brighton-burning") ||
      e.id.includes("tate-modern") ||
      e.id.includes("greenwich") ||
      e.id.includes("somerset-skate") ||
      e.id.includes("totoro") ||
      e.id.includes("paddington")
    ) {
      s += 4;
    }
    return s;
  };

  const picks: EventItem[] = [];
  const used = new Set<string>();
  const buckets = [
    [...byArea.london].sort((a, b) => scoreEvent(b) - scoreEvent(a)),
    [...byArea.home].sort((a, b) => scoreEvent(b) - scoreEvent(a)),
    [...byArea.office].sort((a, b) => scoreEvent(b) - scoreEvent(a))
  ];

  // Round-robin starting with Greater London/Day-trips, Home, and Office for exciting variety
  let added = true;
  while (picks.length < maxTotal && added) {
    added = false;
    for (const bucket of buckets) {
      const next = bucket.find((e) => !used.has(e.id));
      if (next) {
        used.add(next.id);
        picks.push(next);
        added = true;
        if (picks.length >= maxTotal) break;
      }
    }
  }
  return picks;
}

function summarizeEnglishDealFeed(
  titleEn: string,
  category: DealItem["category"],
  sourceName: string
): { titleJa: string; summaryJa: string; badgeJa?: string; howToUseJa?: string } {
  const lower = titleEn.toLowerCase();

  if (lower.includes("hampton court") && lower.includes("half-price")) {
    return {
      titleJa: "【半額チケット速報】ハンプトン・コート宮殿の特別割引が発表",
      summaryJa: "Waterloo駅から電車約35分の歴史スポット「ハンプトン・コート宮殿」で50%オフの半額チケット案内が出ています。冬〜年始のお出かけ候補に最適です。",
      badgeJa: "チケット50%オフ",
      howToUseJa: "元記事のリンク先で対象日程と事前予約条件を確認のうえ予約してください。"
    };
  }
  if (lower.includes("avios") && (lower.includes("west end") || lower.includes("todaytix"))) {
    return {
      titleJa: "【新特典】ウェストエンド観劇（TodayTix）で Avios ポイント利用が拡大",
      summaryJa: "British Airways の Avios ポイントを TodayTix 経由のウェストエンド・ミュージカルや舞台チケットの割引・交換に使えるキャンペーン情報です。",
      badgeJa: "Avios × 観劇",
      howToUseJa: "British Airways Club / TodayTix アカウント連携と交換レートを元記事で確認できます。"
    };
  }
  if (lower.includes("weekly railway news")) {
    return {
      titleJa: "【ロンドン週刊鉄道ニュース】新車両・運行アップデートまとめ",
      summaryJa: "ロンドン近郊の鉄道や地下鉄、駅前開発・新ダイヤに関する週刊まとめ。週末の電車お出かけ前の路線チェックに役立ちます。",
      badgeJa: "鉄道耳より"
    };
  }
  if (lower.includes("postal museum") || lower.includes("mail rail")) {
    return {
      titleJa: "【自宅近く】Postal Museum（郵便博物館）地下鉄道 Mail Rail 新展示",
      summaryJa: "自宅徒歩圏の Clerkenwell にある人気スポット「Postal Museum」で、地下郵便鉄道 Mail Rail の100周年を記念した新展示ニュースです。",
      badgeJa: "ご近所新展示"
    };
  }
  if (lower.includes("british library")) {
    return {
      titleJa: "【新展示速報】大英図書館（British Library）歴史コレクション公開",
      summaryJa: "St Pancras / King's Cross 隣の大英図書館で注目の新展示トピック。休日の文化散歩や Eurostar・列車利用の前後に立ち寄れます。",
      badgeJa: "特別展示"
    };
  }
  if (lower.includes("greenwich")) {
    return {
      titleJa: "【ロンドン街歩き】グリニッジ中心部の歩行者天国化・街づくり計画",
      summaryJa: "船や DLR で行ける世界遺産グリニッジの最新の街歩きアップデート。マーケット散策と合わせてチェックしたいニュースです。",
      badgeJa: "ロンドン街ネタ"
    };
  }
  if (lower.includes("gatwick express") && lower.includes("ba")) {
    return {
      titleJa: "【空港アクセス×マイル】British Airways と Gatwick Express 提携キャンペーン",
      summaryJa: "ガトウィック空港利用時に使いやすい鉄道提携＆ポイント関連ニュース。LCC や BA 便と組み合わせたヨーロッパ週末旅行の参考に。",
      badgeJa: "空港鉄道・マイル"
    };
  }
  if (lower.includes("eurostar")) {
    return {
      titleJa: "【Eurostar 特集】St Pancras 発ヨーロッパ高速鉄道の最新お得・運行ニュース",
      summaryJa: "パリ・ブリュッセル・アムステルダム行きのユーロスターに関する最新キャンペーンや運用トピックです。",
      badgeJa: "Eurostar 注目"
    };
  }
  if (lower.includes("hotel") && (lower.includes("promo") || lower.includes("reward") || lower.includes("bonus") || lower.includes("ihg") || lower.includes("hilton"))) {
    return {
      titleJa: "【週末ステイ＆海外ホテル割】12月〜冬旅のホテル割引・ポイント増量まとめ",
      summaryJa: "イギリス国内の週末ステイや欧州旅行で使える主要ホテル（Hilton / IHG / Marriott）の宿泊ポイント割引・ボーナスキャンペーン情報です。",
      badgeJa: "ホテル割"
    };
  }
  if (lower.includes("cashback") || lower.includes("amex offers")) {
    return {
      titleJa: "【Amex＆キャッシュバック】ロンドン人気ホテル・ダイニング還元オファー延長",
      summaryJa: "アメリカン・エキスプレス等と連動したロンドン高級ホテル・ダイニングのキャッシュバック延長情報。記念日やご褒美ランチにも活用できます。",
      badgeJa: "還元オファー"
    };
  }
  if (lower.includes("club europe") || lower.includes("london city airport")) {
    return {
      titleJa: "【London City 空港発】欧州ショートトリップでのマイル効率的な使い方",
      summaryJa: "職場エリアから DLR 1本ですぐの London City Airport 発便について、特典航空券（Avios）のお得な使い分け解説です。",
      badgeJa: "空港アクセス"
    };
  }
  if (lower.includes("black friday") || lower.includes("four") || lower.includes("savings") || lower.includes("sixt") || lower.includes("air france") || lower.includes("klm")) {
    return {
      titleJa: "【欧州トラベルセール】航空・レンタカー・ポイント最新お得まとめ",
      summaryJa: "ロンドン発の欧州フライトやレンタカー提携、ブラックフライデー延長セールなど週末旅に活かせる公式プロモーション速報です。",
      badgeJa: "旅セール速報"
    };
  }
  if (lower.includes("rail") || lower.includes("train") || lower.includes("railway")) {
    return {
      titleJa: "【英国鉄道耳より】ロンドン・イギリス国内の列車キャンペーン＆路線ニュース",
      summaryJa: "週末の小旅行や鉄道利用に役立つ最新の運賃プロモーション・路線アップデートです（出典: " + sourceName + "）。",
      badgeJa: "鉄道耳より"
    };
  }
  if (
    lower.includes("avios") ||
    lower.includes("flight") ||
    lower.includes("british airways") ||
    lower.includes("virgin") ||
    lower.includes("amex") ||
    lower.includes("hotel") ||
    lower.includes("nectar") ||
    category === "flight"
  ) {
    return {
      titleJa: "【航空＆マイルアップデート】British Airways・Avios 関連の最新情報",
      summaryJa: "ロンドン発のフライト予約や Avios マイルの価値・購入単価に関する最新トピックです（原文見出しは英語表記欄を参照）。",
      badgeJa: "旅・マイル速報"
    };
  }
  if (
    lower.includes("exhibition") ||
    lower.includes("museum") ||
    lower.includes("library") ||
    lower.includes("postal museum") ||
    lower.includes("free")
  ) {
    return {
      titleJa: "【ロンドン街ネタ】人気美術館・特別展・街歩きの最新オープン情報",
      summaryJa: "バスや地下鉄で足を伸ばせるロンドン各地の展示公開・イベント・街づくり速報です（出典: " + sourceName + "）。",
      badgeJa: "ロンドン街ネタ"
    };
  }
  return {
    titleJa: category === "insider" ? "【ロンドン耳より速報】週末おでかけ＆お得情報" : "【旅のお得情報】英国交通・旅行キャンペーン速報",
    summaryJa: `${sourceName} が報じた最新のイギリスおでかけ・トラベル情報です。詳細条件はリンク先の公式・元記事ページで確認できます。`,
    badgeJa: "最新速報"
  };
}

export function localizeDealItem(raw: DealItem): DealItem {
  const cleanTitle = cleanRawText(raw.title);
  const cleanSummary = cleanRawText(raw.summary);
  const cleanHow = raw.howToUse ? cleanRawText(raw.howToUse) : undefined;
  const sourceName = raw.sources[0]?.name || "公式情報";

  if (!isMostlyEnglish(cleanTitle) && !isMostlyEnglish(cleanSummary)) {
    return {
      ...raw,
      title: cleanTitle || raw.title,
      titleEn: raw.titleEn ? cleanRawText(raw.titleEn) : undefined,
      summary: cleanSummary || raw.summary,
      howToUse: cleanHow
    };
  }

  const mapped = summarizeEnglishDealFeed(cleanTitle || raw.titleEn || "", raw.category, sourceName);
  return {
    ...raw,
    title: isMostlyEnglish(cleanTitle) ? mapped.titleJa : cleanTitle,
    titleEn: raw.titleEn ? cleanRawText(raw.titleEn) : cleanTitle,
    badge: isMostlyEnglish(raw.badge) || !raw.badge ? (mapped.badgeJa ?? "最新情報") : raw.badge,
    summary: !cleanSummary || isMostlyEnglish(cleanSummary) ? mapped.summaryJa : cleanSummary,
    howToUse: cleanHow && !isMostlyEnglish(cleanHow) ? cleanHow : mapped.howToUseJa ?? cleanHow
  };
}

export function selectFeaturedCafes(places: Place[], maxTotal = 4): Place[] {
  const cafes = places.filter((p) => p.category === "カフェ" && !p.isClosed);
  const priorityIds = [
    "prufrock-coffee",
    "sofu-coffee",
    "rosslyn-coffee-royal-exchange",
    "monmouth-coffee-borough"
  ];
  const picks: Place[] = [];
  const used = new Set<string>();
  for (const pid of priorityIds) {
    const found = cafes.find((c) => c.id === pid);
    if (found) {
      picks.push(found);
      used.add(found.id);
    }
  }
  for (const item of cafes) {
    if (picks.length >= maxTotal) break;
    if (!used.has(item.id)) {
      used.add(item.id);
      picks.push(item);
    }
  }
  return picks.slice(0, maxTotal);
}
