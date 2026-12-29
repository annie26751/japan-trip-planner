"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import type { Leg } from "@/lib/travel";
import { MODE_COLOR, MODE_NAME, formatMinutes, type Place, type Stop } from "@/lib/trip";

type Props = { stops: Stop[]; legs: Leg[]; regions: Place[] };

const text = (value: string) => {
  const el = document.createElement("span");
  el.textContent = value;
  return el;
};

export default function MapView({ stops, legs, regions }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const m = L.map(box.current!, { zoomControl: false }).setView([36.2, 138.2], 5);
    L.control.zoom({ position: "topright" }).addTo(m);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    m.createPane("legs").style.zIndex = "590"; // 이동시간 라벨은 번호 핀 아래에 둔다
    map.current = m;
    layer.current = L.layerGroup().addTo(m);
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    legs.forEach((leg, i) => {
      const a = stops[i], b = stops[i + 1];
      const line: [number, number][] =
        leg.mode === "walk" && leg.walk ? leg.walk.line : [[a.lat, a.lng], [b.lat, b.lng]];
      L.polyline(line, { color: "#fff", weight: 7, opacity: 0.9 }).addTo(g);
      L.polyline(line, { color: MODE_COLOR[leg.mode], weight: 3, dashArray: "7 7" })
        .bindTooltip(text(`${MODE_NAME[leg.mode]} ${formatMinutes(leg.minutes[leg.mode])}`), {
          permanent: true, pane: "legs", direction: "center", className: `leg-label ${leg.mode}`,
        })
        .addTo(g);
    });
    stops.forEach((s, i) =>
      L.marker([s.lat, s.lng], {
        icon: L.divIcon({ className: "pin", html: String(i + 1), iconSize: [30, 30] }),
        alt: `${i + 1}. ${s.name}`,
      })
        .bindTooltip(text(s.name), { direction: "top", offset: [0, -16] })
        .addTo(g),
    );
  }, [stops, legs]);

  // 장소가 바뀔 때만 화면을 맞춘다. 이동수단을 바꿀 때는 보던 위치를 유지한다.
  const view = (stops.length ? stops : regions).map((p) => `${p.lat},${p.lng}`).join("|");
  const maxZoom = stops.length ? 15 : 12;
  useEffect(() => {
    if (!view) return;
    const points = view.split("|").map((p) => p.split(",").map(Number) as [number, number]);
    map.current?.fitBounds(L.latLngBounds(points), { padding: [44, 44], maxZoom });
  }, [view, maxZoom]);

  return <div ref={box} className="map" role="region" aria-label="동선 지도" />;
}
