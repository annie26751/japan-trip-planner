export type Mode = "walk" | "bus" | "train";
export type Place = { name: string; area: string; lat: number; lng: number };
export type Stop = Place & { id: string; stay: number; mode?: Mode };
export type Day = { startAt: string; stops: Stop[] };
export type Trip = { regions: Place[]; start: string; end: string; days: Day[] };
export type Walk = { minutes: number; km: number; line: [number, number][] };

export const MODES: Mode[] = ["walk", "bus", "train"];
export const MODE_NAME: Record<Mode, string> = { walk: "도보", bus: "버스", train: "기차" };
export const MODE_COLOR: Record<Mode, string> = { walk: "#0b7d69", bus: "#a85f00", train: "#6a45d1" };
export const MAX_DAYS = 30;

const KEY = "japan-trip-planner:v1";

export function loadTrip(): Trip | null {
  try {
    const trip = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return Array.isArray(trip?.days) && trip.days.length && Array.isArray(trip.regions) ? trip : null;
  } catch {
    return null;
  }
}

export function saveTrip(trip: Trip) {
  try {
    localStorage.setItem(KEY, JSON.stringify(trip));
  } catch {
    // 저장 공간을 쓸 수 없어도 화면은 계속 동작한다
  }
}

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
