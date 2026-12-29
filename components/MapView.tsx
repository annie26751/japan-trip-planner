"use client";

import L from "leaflet";
import { useEffect, useRef, type RefObject } from "react";
import { legText, type Leg } from "@/lib/travel";
import { MODE_COLOR, MODE_NAME, type Place } from "@/lib/trip";

type Props = {
  stops: Place[]; legs?: Leg[]; regions?: Place[];
  /** 첫 번째 핀의 번호 */
  first?: number;
  /** 움직이지 않는 작은 미리보기 지도 */
  still?: boolean;
  /** 바깥에 있는 확대 버튼이 부를 함수를 담는다 */
  zoomIn?: RefObject<(() => void) | null>;
  onPin?: (index: number) => void;
  onPick?: (lat: number, lng: number) => void;
};

const NONE: never[] = [];

const text = (value: string) => {
  const el = document.createElement("span");
  el.textContent = value;
  return el;
};

export default function MapView({ stops, legs = NONE, regions = NONE, first = 1, still = false, zoomIn, onPin, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fit = useRef(() => {});
  const events = useRef({ onPin, onPick });
  events.current = { onPin, onPick };

  useEffect(() => {
    const m = L.map(box.current!, {
      zoomControl: false, attributionControl: false,
      ...(still && { dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false }),
    }).setView([36.2, 138.2], 5);
    L.control.attribution({ position: "bottomleft", prefix: false }).addTo(m);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    m.createPane("legs").style.zIndex = "590"; // 이동시간 라벨은 번호 핀 아래에 둔다
    m.on("click", (e) => events.current.onPick?.(e.latlng.lat, e.latlng.lng));
    map.current = m;
    if (zoomIn) zoomIn.current = () => m.zoomIn();
    layer.current = L.layerGroup().addTo(m);
    const resize = new ResizeObserver(() => {
      m.invalidateSize({ animate: false });
      fit.current();
    });
    resize.observe(box.current!);
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
    };
  }, [still, zoomIn]);

  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    legs.forEach((leg, i) => {
      const a = stops[i], b = stops[i + 1];
      const line: [number, number][] =
        leg.mode === "walk" && leg.walk ? leg.walk.line : [[a.lat, a.lng], [b.lat, b.lng]];
      const path = L.polyline(line, { color: MODE_COLOR[leg.mode], weight: 3, dashArray: "8 6", interactive: false }).addTo(g);
      if (!still)
        path.bindTooltip(text(`${MODE_NAME[leg.mode]} ${legText(leg, leg.mode)}`), {
          permanent: true, pane: "legs", direction: "center", className: `leg-label ${leg.mode}`,
        });
    });
    stops.forEach((s, i) => {
      const pin = L.marker([s.lat, s.lng], {
        icon: L.divIcon({ className: "pin", html: String(i + first), iconSize: [28, 28] }),
        alt: `${i + first}. ${s.name}`, interactive: !still, keyboard: !still,
      }).addTo(g);
      if (!still) pin.bindTooltip(text(s.name), { direction: "top", offset: [0, -14] }).on("click", () => events.current.onPin?.(i));
    });
  }, [stops, legs, first, still]);

  // 장소가 바뀔 때만 화면을 맞춘다. 이동수단을 바꿀 때는 보던 위치를 유지한다.
  const view = (stops.length ? stops : regions).map((p) => `${p.lat},${p.lng}`).join("|");
  const maxZoom = stops.length ? 15 : 12;
  useEffect(() => {
    fit.current = () => {
      if (!view || !map.current?.getSize().x) return;
      const pad = Math.min(96, Math.max(32, map.current.getSize().y * 0.16));
      const points = view.split("|").map((p) => p.split(",").map(Number) as [number, number]);
      map.current.fitBounds(L.latLngBounds(points), { padding: [pad, pad], maxZoom, animate: false });
    };
    fit.current();
  }, [view, maxZoom]);

  return <div ref={box} className={still ? "map still" : "map"} role="region" aria-label="동선 지도" />;
}
