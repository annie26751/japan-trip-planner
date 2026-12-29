"use client";

import { ArrowLeft, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Calendar from "@/components/Calendar";
import Panel from "@/components/Panel";
import SearchBox from "@/components/SearchBox";
import { POPULAR_REGIONS } from "@/lib/popular";
import { findTrip, putTrip } from "@/lib/store";
import { MAX_DAYS, addDays, dayCount, resizeDays, today, type Place, type Trip } from "@/lib/trip";

const same = (a: Place, b: Place) => a.lat === b.lat && a.lng === b.lng;
const nameOf = (regions: Place[]) => `${regions.map((r) => r.name).join(", ")} 여행`;

export default function NewTripPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<Trip | null>(null);
  const [regions, setRegions] = useState<Place[]>([]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const id = new URLSearchParams(location.search).get("edit");
    const trip = id ? findTrip(id) : null;
    setSaved(trip);
    setRegions(trip?.regions ?? []);
    setStart(trip?.start ?? addDays(today(), 30));
    setEnd(trip?.end ?? addDays(today(), 32));
    setReady(true);
  }, []);

  if (!ready) return null;
  const nights = dayCount(start, end || start) - 1;
  const add = (r: Place) => {
    setError("");
    setRegions((all) => (all.some((x) => same(x, r)) ? all : [...all, r]));
  };
  const remove = (r: Place) => setRegions((all) => all.filter((x) => !same(x, r)));

  function submit() {
    const last = end || start;
    const count = dayCount(start, last);
    if (!regions.length) return setError("지역을 한 곳 이상 골라 주세요.");
    if (count > MAX_DAYS) return setError(`일정은 ${MAX_DAYS}일까지 넣을 수 있어요.`);
    const trip: Trip = {
      id: saved?.id ?? crypto.randomUUID(),
      // 직접 바꾼 이름은 그대로 둔다
      name: saved && saved.name !== nameOf(saved.regions) ? saved.name : nameOf(regions),
      regions, start, end: last, prefer: saved?.prefer ?? "fast",
      days: resizeDays(saved?.days ?? [], count),
    };
    putTrip(trip);
    router.push(`/trip/${trip.id}`);
  }

  const picked = regions.map((r) => (
    <button key={`${r.lat},${r.lng}`} className="region" aria-pressed aria-label={`${r.name} 빼기`} onClick={() => remove(r)}>
      {r.name}<X size={14} strokeWidth={3} aria-hidden />
    </button>
  ));

  return (
    <main className="new">
      <div className="new-card">
        <section>
          <Link className="icon" href={saved ? `/trip/${saved.id}` : "/"} aria-label="뒤로"><ArrowLeft /></Link>
          <h1>일본 여행,<br />어디로 떠나시나요?</h1>
          <button className="field" onClick={() => setSearching(true)}><Search size={20} aria-hidden />도시, 지역 이름 검색</button>
          <div className="regions">
            {picked}
            {POPULAR_REGIONS.filter((r) => !regions.some((x) => same(x, r))).map((r) => (
              <button key={r.name} className="region" onClick={() => add(r)}>{r.name}</button>
            ))}
          </div>
        </section>
        <Calendar start={start} end={end} onChange={(a, b) => { setError(""); setStart(a); setEnd(b); }} />
        <div className="new-foot">
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button" onClick={submit}>{nights ? `${nights}박 ${nights + 1}일` : "당일치기"} {saved ? "일정으로 저장" : "일정 만들기"}</button>
        </div>
      </div>
      {searching && (
        <Panel title="어디로 가세요?" sub="여러 지역을 고를 수 있어요" mobile="page" desktop="modal" className="region-search" onClose={() => setSearching(false)}
          footer={<button className="button" onClick={() => setSearching(false)}>{regions.length ? `${regions.length}곳 선택 완료` : "닫기"}</button>}>
          <SearchBox placeholder="예: 유후인, 나오시마" onAdd={add}>
            {picked.length > 0 && <div className="regions">{picked}</div>}
          </SearchBox>
        </Panel>
      )}
    </main>
  );
}
