import { formatMinutes, type Mode, type Place, type Prefer, type Stop, type Walk } from "./trip";

export type Leg = { minutes: Record<Mode, number>; km: number; mode: Mode; walk?: Walk };

type Point = Pick<Place, "lat" | "lng">;

export function straightKm(a: Point, b: Point) {
  const r = Math.PI / 180;
  const x =
    Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

export const legKey = (a: Point, b: Point) =>
  [a.lat, a.lng, b.lat, b.lng].map((n) => n.toFixed(5)).join(",");

/** 걸어서 이보다 오래 걸리면 도보를 고를 수 없다(분). */
export const WALK_LIMIT = 180;

/**
 * 버스와 기차는 직선거리로 계산한 예상치다.
 * 실제 서비스에서는 이 함수의 bus, train 값을 NAVITIME 같은 환승 API 결과로 바꾼다.
 */
export function getLeg(from: Point & Pick<Stop, "mode">, to: Point, walk?: Walk, prefer: Prefer = "fast"): Leg {
  const d = straightKm(from, to) * 1.3;
  const minutes = {
    walk: walk?.minutes ?? Math.max(1, Math.round((d / 4.8) * 60)),
    bus: Math.round(8 + Math.min(d, 20) * 4 + Math.max(0, d - 20)),
    train: Math.round(
      10 + Math.min(d, 12) * 2 + Math.max(0, Math.min(d, 80) - 12) * 0.8 + Math.max(0, d - 80) * 0.27,
    ),
  };
  const allowed = (["walk", "bus", "train"] as Mode[]).filter((m) => m !== "walk" || minutes.walk <= WALK_LIMIT);
  const fastest = allowed.reduce((a, b) => (minutes[b] < minutes[a] ? b : a));
  const wanted = from.mode ?? (prefer === "fast" ? fastest : prefer);
  const mode = allowed.includes(wanted) ? wanted : fastest;
  return { minutes, km: mode === "walk" && walk ? walk.km : d, mode, walk };
}

/** 실제 경로로 계산한 시간이 아니면 앞에 "약"을 붙인다. */
export const legText = (leg: Leg, mode: Mode) =>
  `${mode === "walk" && leg.walk ? "" : "약 "}${formatMinutes(leg.minutes[mode])}`;

export const googleMapsUrl = (from: Point, to: Point, mode: Mode) =>
  `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}&travelmode=${mode === "walk" ? "walking" : "transit"}`;
