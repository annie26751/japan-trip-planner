"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import PlaceSearch from "@/components/PlaceSearch";
import { getLeg, googleMapsUrl, legKey, straightKm } from "@/lib/travel";
import {
  MODES, MODE_NAME, addDays, formatClock, formatDate, formatMinutes, loadTrip, saveTrip,
  type Day, type Stop, type Trip, type Walk,
} from "@/lib/trip";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });
const STAYS = [30, 60, 90, 120, 180, 240];
const NONE: Stop[] = [];

export default function PlanPage() {
  const router = useRouter();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [active, setActive] = useState(0);
  const [walks, setWalks] = useState<Record<string, Walk>>({});
  const [undo, setUndo] = useState<{ message: string; days: Day[] } | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const asked = useRef(new Set<string>());

  useEffect(() => {
    const saved = loadTrip();
    if (saved) setTrip(saved);
    else router.replace("/");
  }, [router]);

  useEffect(() => {
    if (trip) saveTrip(trip);
  }, [trip]);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(timer);
  }, [undo]);

  const stops = trip?.days[active]?.stops ?? NONE;

  useEffect(() => {
    stops.slice(1).forEach(async (to, i) => {
      const from = stops[i];
      const key = legKey(from, to);
      if (asked.current.has(key) || straightKm(from, to) > 12) return;
      asked.current.add(key);
      try {
        const res = await fetch(`/api/walk?from=${from.lat},${from.lng}&to=${to.lat},${to.lng}`);
        if (!res.ok) return;
        const walk: Walk = await res.json();
        setWalks((all) => ({ ...all, [key]: walk }));
      } catch {
        // 실패하면 직선거리 예상치를 그대로 보여준다
      }
    });
  }, [stops]);

  const legs = useMemo(
    () => stops.slice(1).map((to, i) => getLeg(stops[i], to, walks[legKey(stops[i], to)])),
    [stops, walks],
  );

  if (!trip) return null;
  const day = trip.days[active];

  const setDays = (days: Day[]) => setTrip({ ...trip, days });
  const setStops = (next: Stop[]) => setDays(trip.days.map((d, i) => (i === active ? { ...d, stops: next } : d)));
  const patch = (i: number, change: Partial<Stop>) => setStops(stops.map((s, j) => (j === i ? { ...s, ...change } : s)));

  function move(from: number, to: number) {
    const next = [...stops];
    next.splice(to, 0, ...next.splice(from, 1));
    setStops(next);
  }
  function remove(i: number) {
    setUndo({ message: `${stops[i].name} 삭제됨`, days: trip!.days });
    setStops(stops.filter((_, j) => j !== i));
  }
  function moveToDay(i: number, target: number) {
    setUndo({ message: `Day ${target + 1}로 옮김`, days: trip!.days });
    setDays(trip!.days.map((d, j) =>
      j === active ? { ...d, stops: d.stops.filter((_, k) => k !== i) }
        : j === target ? { ...d, stops: [...d.stops, stops[i]] } : d));
  }

  const [h, m] = day.startAt.split(":").map(Number);
  let clock = h * 60 + m;
  const times = stops.map((s, i) => {
    const arrive = clock, leave = clock + s.stay;
    clock = leave + (legs[i]?.minutes[legs[i].mode] ?? 0);
    return { arrive, leave };
  });
  const total = legs.reduce((sum, l) => sum + l.minutes[l.mode], 0);

  return (
    <main className="plan">
      <aside>
        <header>
          <Link href="/" className="back" aria-label="지역과 날짜 수정">←</Link>
          <div>
            <h1>{trip.regions.map((r) => r.name).join(", ")} 여행</h1>
            <p className="hint">{formatDate(trip.start)} ~ {formatDate(trip.end)}</p>
          </div>
        </header>
        <nav aria-label="날짜">
          {trip.days.map((_, i) => (
            <button key={i} aria-pressed={i === active} onClick={() => { setActive(i); setAdding(false); }}>Day {i + 1}</button>
          ))}
        </nav>
        <div className="scroll">
          <div className="day-head">
            <h2>Day {active + 1} <span>{formatDate(addDays(trip.start, active))}</span></h2>
            {stops.length > 0 && <button className="text" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "완료" : "편집"}</button>}
          </div>
          {editing && (
            <label className="start">하루 시작
              <input type="time" value={day.startAt} onChange={(e) => e.target.value &&
                setDays(trip.days.map((d, i) => (i === active ? { ...d, startAt: e.target.value } : d)))} />
            </label>
          )}
          {!stops.length && <p className="empty">아직 방문지가 없어요.<br />가고 싶은 곳을 검색해 첫 장소를 넣어 보세요.</p>}
          <ol>
            {stops.map((s, i) => {
              const leg = legs[i];
              return (
                <li key={s.id}>
                  <b className="num">{i + 1}</b>
                  <article className={drag !== null && drag !== i ? "droppable" : ""} draggable
                    onDragStart={(e) => { e.dataTransfer.setData("text/plain", s.id); setDrag(i); }}
                    onDragEnd={() => setDrag(null)} onDragOver={(e) => drag !== null && e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); if (drag !== null) move(drag, i); setDrag(null); }}>
                    <div className="info">
                      <h3>{s.name}</h3>
                      {s.area && <p className="hint">{s.area}</p>}
                    </div>
                    <p className="time"><strong>{formatClock(times[i].arrive)}</strong><span>{formatMinutes(s.stay)} 머물기</span></p>
                    {editing && (
                      <div className="options">
                        <label>머무는 시간
                          <select value={s.stay} onChange={(e) => patch(i, { stay: Number(e.target.value) })}>
                            {STAYS.map((v) => <option key={v} value={v}>{formatMinutes(v)}</option>)}
                          </select>
                        </label>
                        <label>날짜
                          <select value={active} onChange={(e) => moveToDay(i, Number(e.target.value))}>
                            {trip.days.map((_, j) => <option key={j} value={j}>Day {j + 1}</option>)}
                          </select>
                        </label>
                        <div className="tools">
                          <button aria-label={`${s.name} 위로`} disabled={!i} onClick={() => move(i, i - 1)}>↑</button>
                          <button aria-label={`${s.name} 아래로`} disabled={i === stops.length - 1} onClick={() => move(i, i + 1)}>↓</button>
                          <button aria-label={`${s.name} 삭제`} onClick={() => remove(i)}>삭제</button>
                        </div>
                      </div>
                    )}
                  </article>
                  {leg && (
                    <div className="leg">
                      <div className="modes">
                        {MODES.map((mode) => {
                          const far = mode === "walk" && leg.minutes.walk > 180;
                          const real = mode === "walk" && leg.walk;
                          return (
                            <button key={mode} className={mode} aria-pressed={leg.mode === mode} disabled={far} onClick={() => patch(i, { mode })}>
                              {MODE_NAME[mode]} <strong>{far ? "너무 멀어요" : `${real ? "" : "약 "}${formatMinutes(leg.minutes[mode])}`}</strong>
                            </button>
                          );
                        })}
                      </div>
                      <a href={googleMapsUrl(s, stops[i + 1], leg.mode)} target="_blank" rel="noopener">구글 지도에서 실제 시간 보기</a>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {adding || !stops.length ? (
            <PlaceSearch id="place" label="장소 추가" placeholder="장소, 역, 가게 이름"
              onPick={(p) => { setStops([...stops, { ...p, id: crypto.randomUUID(), stay: 60 }]); setAdding(false); }} />
          ) : (
            <button className="add" onClick={() => setAdding(true)}>장소 추가</button>
          )}
          {stops.length > 1 && <p className="hint note">‘약’이 붙은 시간은 직선거리로 계산한 예상치예요. 버스와 기차는 아직 실제 시간표를 쓰지 않아요.</p>}
        </div>
        <footer>
          {stops.length > 1
            ? <><strong>이동 {formatMinutes(total)}</strong><span>{stops.length}곳, {legs.reduce((k, l) => k + l.km, 0).toFixed(1)}km, {formatClock(times[times.length - 1].leave)} 종료 예정</span></>
            : <span>장소를 두 곳 이상 넣으면 이동시간이 나와요.</span>}
        </footer>
      </aside>
      <MapView stops={stops} legs={legs} regions={trip.regions} />
      {undo && (
        <div className="toast" role="status">{undo.message}
          <button onClick={() => { setDays(undo.days); setUndo(null); }}>되돌리기</button>
        </div>
      )}
    </main>
  );
}
