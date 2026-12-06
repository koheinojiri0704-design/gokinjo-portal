export type AnchorId = "home" | "office";
export type AreaId = "home" | "office" | "london";
export type UserRole = "husband" | "wife";
export type PriorityLevel = "high" | "medium" | "low";

export interface SourceRef {
  name: string;
  url: string;
  fetchedAt: string; // ISO 8601
}

export interface WalkTime {
  anchor: AnchorId;
  minutes: number;
  distanceBand: "under500m" | "under1km" | "under2km" | "over2km";
}

export type PlaceCategory =
  | "カフェ"
  | "レストラン"
  | "食料品・日用品"
  | "公園・水辺"
  | "文化施設"
  | "書店・雑貨"
  | "医療・薬局"
  | "美容"
  | "その他";

export interface Place {
  id: string;
  name: string;
  nameEn?: string;
  category: PlaceCategory;
  area: AreaId;
  description: string; // 2〜3行
  walkTimes: WalkTime[];
  openingHours?: string;
  closedDays?: string;
  addressNote?: string;
  transitNote?: string;
  cafeTip?: string;
  officialUrl?: string;
  photoUrl?: string;
  lat?: number; // 店舗・施設の公開座標のみ（自宅座標は絶対に格納しない）
  lng?: number;
  isStaple?: boolean;
  crowdTip?: string; // 職場ランチ等の混雑しにくい時間帯メモ
  takeaway?: boolean;
  afterWorkNote?: string; // 帰り道メモ
  isClosed?: boolean;
  sources: SourceRef[];
  updatedAt: string;
}

export type EventCategory = "公演" | "展示" | "マーケット" | "スポーツ" | "季節" | "ミュージカル" | "その他";

export interface EventItem {
  id: string;
  title: string;
  titleEn?: string;
  venue: string;
  area: AreaId;
  category: EventCategory;
  description?: string;
  startsAt: string; // ISO 8601
  endsAt: string;   // ISO 8601
  isAllDay?: boolean;
  ticketNote?: string;
  stationNote?: string; // エリアC用の最寄り駅メモ
  walkTimes: WalkTime[];
  officialUrl?: string;
  lat?: number;
  lng?: number;
  sources: SourceRef[];
  updatedAt: string;
}

export interface AlertItem {
  id: string;
  kind: "transport" | "safety" | "road" | "weather";
  severity: "high" | "medium" | "low";
  title: string;
  body: string;
  validFrom: string;
  validUntil: string;
  affectedLines?: string[];
  isOngoing?: boolean; // 行方不明など確認まで残す案件
  resolved?: boolean;
  sources: SourceRef[];
  updatedAt: string;
}

export interface OpeningItem {
  id: string;
  placeName: string;
  placeNameEn?: string;
  category: string;
  area: AreaId;
  description?: string;
  addressNote?: string;
  openedOn?: string; // YYYY-MM-DD または ISO 8601。不明なら空にする
  isUpcoming: boolean;
  isClosed?: boolean;
  walkTimes: WalkTime[];
  officialUrl?: string;
  sources: SourceRef[];
  updatedAt: string;
}

export interface WalkStop {
  placeId?: string;
  name: string;
  note: string;
}

export interface WalkRoute {
  id: string;
  title: string;
  startAnchor: AnchorId;
  durationMinutes: number;
  distanceKm: number;
  summary: string;
  stops: WalkStop[];
  season?: string;
  rainAlternative?: string;
  path?: [number, number][]; // 地図表示用のルート座標（最初の地点も公開通り・交差点等にする）
  sources: SourceRef[];
}

export interface HistoryItem {
  id: string;
  era: string;
  yearLabel: string;
  title: string;
  summary: string;
  relatedPlaceId?: string;
  relatedPlaceName?: string;
  sources: SourceRef[];
}

export interface QuizItem {
  id: string;
  category: string;
  question: string;
  choices: string[]; // 4件
  answerIndex: number;
  explanation: string;
  relatedPlaceId?: string;
  sources: SourceRef[];
}

export interface CommuteLineStatus {
  lineId: string;
  name: string;
  anchorGroup: AnchorId;
  severityScore: number;
  statusLabel: string;
  statusJa: string;
  reason?: string;
  isDisrupted: boolean;
  officialUrl: string;
  fetchedAt: string;
}

export interface CrimeAreaStats {
  area: AnchorId;
  areaLabel: string;
  latestMonth: string; // YYYY-MM
  monthlyCounts: { month: string; total: number }[];
  categories: { category: string; labelJa: string; count: number }[];
  safetyNotes: string[];
  source: SourceRef;
}

export interface WeatherHour {
  time: string; // ISO 8601 in Europe/London
  tempC: number;
  precipProb: number;
  precipMm: number;
  weatherCode: number;
  labelJa: string;
}

export interface WeatherData {
  fetchedAt: string;
  todaySummaryJa: string;
  todayCode: number;
  tempMaxC: number;
  tempMinC: number;
  rainHoursSummary: string;
  commuteHomeNote: string;
  tomorrowSummaryJa: string;
  tomorrowTempMaxC: number;
  tomorrowTempMinC: number;
  tomorrowPrecipProbMax: number;
  hourly: WeatherHour[];
  source: SourceRef;
}

export interface SavedEntry {
  targetId: string;
  targetType: "place" | "event";
  savedBy: UserRole;
  savedAt: string;
  plannedDate?: string; // YYYY-MM-DD
  priority: PriorityLevel;
}

export interface VisitedEntry {
  placeId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  memo: string;
  updatedBy: UserRole;
  updatedAt: string;
}

export type DealCategory = "rail" | "flight" | "eurostar" | "ticket" | "insider";

export interface DealItem {
  id: string;
  category: DealCategory;
  title: string;
  titleEn?: string;
  badge: string;
  summary: string;
  howToUse?: string;
  validUntilLabel?: string;
  officialUrl: string;
  isLiveFeed?: boolean;
  publishedAt: string;
  sources: SourceRef[];
}

export type ChecklistRegion = "london-classic" | "london-around" | "uk-daytrip" | "uk-weekend";

export type ChecklistImageKey =
  | "london-landmark"
  | "uk-countryside"
  | "rail-travel"
  | "barbican-arts"
  | "city-garden"
  | "leadenhall"
  | "smithfield"
  | "westend"
  | "cafe";

export interface ChecklistSpot {
  id: string;
  name: string;
  nameEn: string;
  region: ChecklistRegion;
  areaTag: string;
  accessNote: string;
  summary: string;
  bestSeason: string;
  bestTimeOfDay: string;
  durationHint: string;
  savingTip?: string;
  officialUrl: string;
  imageKey: ChecklistImageKey;
  sources: SourceRef[];
}

export interface ChecklistProgressEntry {
  spotId: string;
  status: "conquered" | "want";
  visitedDate?: string;
  memo?: string;
  updatedBy: UserRole;
  updatedAt: string;
}

export interface NotificationSettings {
  safetyAndTransport: boolean;
  fridayHighlight: boolean;
  newOpenings: boolean; // 既定 false
}

export interface QuizProgress {
  answeredIds: string[];
  correctIds: string[];
  lastAnsweredDate?: string; // Europe/London YYYY-MM-DD
}

export interface CoupleState {
  saved: SavedEntry[];
  visited: Record<string, VisitedEntry>;
  checklist: Record<string, ChecklistProgressEntry>;
  notifications: NotificationSettings;
  defaultAnchor: AnchorId;
  quiz?: QuizProgress;
  updatedAt: string;
}

export interface SourceRunStatus {
  id: string;
  name: string;
  ok: boolean;
  itemCount: number;
  lastSuccessAt?: string;
  lastAttemptAt: string;
  error?: string;
}

export interface PipelineMeta {
  lastRunAt: string;
  lastSuccessfulRunAt?: string;
  sources: SourceRunStatus[];
  newEventsCount: number;
  updatedEventsCount: number;
  removedExpiredCount: number;
}
