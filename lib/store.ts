import { inJapan, type Place, type Stop, type Trip } from "./trip";

const KEY = "japan-trip-planner:v2";
const OLD_KEY = "japan-trip-planner:v1";

const text = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isTime = (v: unknown): v is string => typeof v === "string" && /^\d{2}:\d{2}$/.test(v);

type Raw = Record<string, unknown>;

function toPlace(v: unknown): Place | null {
  const p = (v ?? {}) as Raw;
  if (typeof p.lat !== "number" || typeof p.lng !== "number" || !inJapan(p.lat, p.lng)) return null;
  return {
    name: text(p.name) || "이름 없는 장소", area: text(p.area), lat: p.lat, lng: p.lng,
    kind: text(p.kind) || undefined, address: text(p.address) || undefined,
  };
}

function toStop(v: unknown): Stop | null {
  const place = toPlace(v);
  if (!place) return null;
  const s = v as Raw;
  return {
    ...place,
    id: text(s.id) || crypto.randomUUID(),
    stay: typeof s.stay === "number" && s.stay > 0 && s.stay <= 1440 ? s.stay : 60,
    mode: s.mode === "walk" || s.mode === "bus" || s.mode === "train" ? s.mode : undefined,
    memo: text(s.memo, 2000) || undefined,
  };
}

/** 저장소나 공유 링크에서 읽은 값을 검사해 여행으로 바꾼다. */
export function toTrip(v: unknown): Trip | null {
  const t = (v ?? {}) as Raw;
  if (!isDate(t.start) || !isDate(t.end) || !Array.isArray(t.days) || !t.days.length || t.days.length > 30) return null;
  const regions = (Array.isArray(t.regions) ? t.regions : []).map(toPlace).filter((x) => x !== null);
  if (!regions.length) return null;
  return {
    id: text(t.id) || crypto.randomUUID(),
    name: text(t.name, 60) || `${regions.map((r) => r.name).join(", ")} 여행`,
    regions, start: t.start, end: t.end,
    prefer: t.prefer === "walk" || t.prefer === "bus" || t.prefer === "train" ? t.prefer : "fast",
    days: (t.days as Raw[]).map((d) => ({
      startAt: isTime(d?.startAt) ? d.startAt : "10:00",
      stops: (Array.isArray(d?.stops) ? d.stops : []).map(toStop).filter((x) => x !== null),
    })),
  };
}

export function loadTrips(): Trip[] {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return (JSON.parse(saved) as unknown[]).map(toTrip).filter((t) => t !== null);
    // 여행을 하나만 저장하던 이전 버전의 일정을 이어받는다
    const old = toTrip(JSON.parse(localStorage.getItem(OLD_KEY) ?? "null"));
    if (old) saveTrips([old]);
    return old ? [old] : [];
  } catch {
    return [];
  }
}

function saveTrips(trips: Trip[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(trips));
  } catch {
    // 저장 공간을 쓸 수 없어도 화면은 계속 동작한다
  }
}

export const findTrip = (id: string) => loadTrips().find((t) => t.id === id) ?? null;

export function putTrip(trip: Trip) {
  const trips = loadTrips();
  const i = trips.findIndex((t) => t.id === trip.id);
  saveTrips(i < 0 ? [...trips, trip] : trips.map((t, j) => (j === i ? trip : t)));
}

export const removeTrip = (id: string) => saveTrips(loadTrips().filter((t) => t.id !== id));

async function pipe(data: BlobPart, stream: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer());
}

/** 일정을 압축해 링크에 담는다. 서버에 저장하지 않으며 메모는 뺀다. */
export async function shareUrl(trip: Trip) {
  const clean = { ...trip, id: undefined, days: trip.days.map((d) => ({ ...d, stops: d.stops.map((s) => ({ ...s, id: undefined, memo: undefined })) })) };
  const bytes = await pipe(JSON.stringify(clean), new CompressionStream("deflate-raw"));
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return `${location.origin}/shared#${btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

export async function readShare(hash: string): Promise<Trip | null> {
  try {
    const bin = atob(hash.replace(/^#/, "").replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = await pipe(Uint8Array.from(bin, (c) => c.charCodeAt(0)), new DecompressionStream("deflate-raw"));
    return toTrip(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}
