import type { Mode, Place, Stop, Walk } from "./trip";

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

/**
 * 버스와 기차는 직선거리로 계산한 예상치다.
 * 실제 서비스에서는 이 함수의 bus, train 값을 NAVITIME 같은 환승 API 결과로 바꾼다.
 */
export function getLeg(from: Stop, to: Stop, walk?: Walk): Leg {
  const d = straightKm(from, to) * 1.3;
  const minutes = {
    walk: walk?.minutes ?? Math.max(1, Math.round((d / 4.8) * 60)),
    bus: Math.round(8 + Math.min(d, 20) * 4 + Math.max(0, d - 20)),
    train: Math.round(
      10 + Math.min(d, 12) * 2 + Math.max(0, Math.min(d, 80) - 12) * 0.8 + Math.max(0, d - 80) * 0.27,
    ),
  };
  const auto: Mode = minutes.walk <= 15 ? "walk" : "train";
  const mode = from.mode && !(from.mode === "walk" && minutes.walk > 180) ? from.mode : auto;
  return { minutes, km: mode === "walk" && walk ? walk.km : d, mode, walk };
}

export const googleMapsUrl = (from: Point, to: Point, mode: Mode) =>
  `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}&travelmode=${mode === "walk" ? "walking" : "transit"}`;
