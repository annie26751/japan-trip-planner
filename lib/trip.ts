export type Mode = "walk" | "bus" | "train";
export type Place = { name: string; area: string; lat: number; lng: number; kind?: string; address?: string };
export type Stop = Place & { id: string; stay: number; mode?: Mode; memo?: string };
export type Day = { startAt: string; stops: Stop[] };
export type Prefer = Mode | "fast";
export type Trip = {
  id: string; name: string; regions: Place[]; start: string; end: string; prefer: Prefer; days: Day[];
};
export type Walk = { minutes: number; km: number; line: [number, number][] };

export const MODES: Mode[] = ["walk", "bus", "train"];
export const MODE_NAME: Record<Mode, string> = { walk: "도보", bus: "버스", train: "기차" };
export const MODE_COLOR: Record<Mode, string> = { walk: "#1877b8", bus: "#a85f00", train: "#1e3a8a" };
export const MAX_DAYS = 30;

const parse = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export function addDays(date: string, n: number) {
  const d = parse(date);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function today() {
  const d = new Date();
  return addDays(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, 0);
}

export const dayCount = (start: string, end: string) =>
  start && end ? Math.round((parse(end).getTime() - parse(start).getTime()) / 864e5) + 1 : 0;

export function formatDate(date: string) {
  const d = parse(date);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${"일월화수목금토"[d.getDay()]})`;
}

const weekday = (date: string) => "일월화수목금토"[parse(date).getDay()];

/** 2027.1.28 (목) - 1.30 (토) */
export function formatRange(start: string, end: string, year = true) {
  const [y1, m1, d1] = start.split("-").map(Number);
  const [y2, m2, d2] = end.split("-").map(Number);
  return `${year ? `${y1}.` : ""}${m1}.${d1} (${weekday(start)}) - ${year && y2 !== y1 ? `${y2}.` : ""}${m2}.${d2} (${weekday(end)})`;
}

export function dday(trip: Pick<Trip, "start" | "end">) {
  const left = dayCount(today(), trip.start) - 1;
  if (left > 0) return `D-${left}`;
  return trip.end < today() ? "다녀옴" : "여행 중";
}

export const stopCount = (trip: Trip) => trip.days.reduce((n, d) => n + d.stops.length, 0);

export const describe = (p: Place) => [p.kind, p.area].filter(Boolean).join(" · ");

/** 받침에 맞춰 을/를을 붙인다. */
export function withObject(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return `${word}${code >= 0 && code <= 11171 ? (code % 28 ? "을" : "를") : "을(를)"}`;
}

export const formatMinutes = (m: number) =>
  m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}`;

export const formatClock = (m: number) =>
  `${m >= 1440 ? "다음 날 " : ""}${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** 날짜 수를 맞춘다. 줄어든 날짜의 방문지는 마지막 날로 옮긴다. */
export function resizeDays(days: Day[], count: number): Day[] {
  const next = days.map((d) => ({ ...d, stops: [...d.stops] }));
  while (next.length < count) next.push({ startAt: "10:00", stops: [] });
  while (next.length > count) {
    const removed = next.pop()!;
    next[next.length - 1].stops.push(...removed.stops);
  }
  return next;
}

export const inJapan = (lat: number, lng: number) => lat > 20 && lat < 46 && lng > 122 && lng < 154;
