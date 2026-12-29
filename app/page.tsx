"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import PlaceSearch from "@/components/PlaceSearch";
import { POPULAR_REGIONS, SAMPLE_STOPS } from "@/lib/popular";
import { MAX_DAYS, addDays, dayCount, loadTrip, resizeDays, saveTrip, today, type Place, type Trip } from "@/lib/trip";

export default function SetupPage() {
  const router = useRouter();
  const [saved, setSaved] = useState<Trip | null>(null);
  const [regions, setRegions] = useState<Place[]>([]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const trip = loadTrip();
    setSaved(trip);
    setRegions(trip?.regions ?? []);
    setStart(trip?.start ?? addDays(today(), 30));
    setEnd(trip?.end ?? addDays(today(), 32));
  }, []);

  const same = (a: Place, b: Place) => a.lat === b.lat && a.lng === b.lng;
  const add = (r: Place) => setRegions((all) => (all.some((x) => same(x, r)) ? all : [...all, r]));

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = dayCount(start, end);
    if (!regions.length) return setError("지역을 한 곳 이상 골라 주세요.");
    if (n < 1) return setError("오는 날을 가는 날과 같거나 그 뒤로 골라 주세요.");
    if (n > MAX_DAYS) return setError(`일정은 ${MAX_DAYS}일까지 넣을 수 있어요.`);
    const days = resizeDays(saved?.days ?? [], n);
    if (!saved && regions[0].name === "도쿄")
      days[0].stops = SAMPLE_STOPS.map((s) => ({ ...s, id: crypto.randomUUID(), stay: 60 }));
    saveTrip({ regions, start, end, days });
    router.push("/plan");
  }

  return (
    <main className="setup">
      <form onSubmit={submit}>
        <h1>일본 여행,<br />어디로 떠나시나요?</h1>
        <section>
          {regions.length > 0 && (
            <div className="chips picked">
              {regions.map((r) => (
                <button type="button" key={`${r.lat},${r.lng}`} aria-label={`${r.name} 빼기`}
                  onClick={() => setRegions(regions.filter((x) => x !== r))}>{r.name} ✕</button>
              ))}
            </div>
          )}
          <PlaceSearch id="region" label="지역" placeholder="예: 유후인, 나오시마, 다카야마" onPick={add} />
          <div className="chips">
            {POPULAR_REGIONS.filter((r) => !regions.some((x) => same(x, r))).map((r) => (
              <button type="button" key={r.name} onClick={() => add(r)}>{r.name}</button>
            ))}
          </div>
        </section>
        <div className="dates">
          <label>가는 날<input type="date" id="start" value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <label>오는 날<input type="date" id="end" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary">일정 만들기</button>
      </form>
    </main>
  );
}
