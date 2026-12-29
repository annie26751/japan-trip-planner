"use client";

import { ChevronRight, Map as MapIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Empty } from "@/components/Panel";
import { loadTrips } from "@/lib/store";
import { getLeg } from "@/lib/travel";
import { dday, formatRange, stopCount, today, type Trip } from "@/lib/trip";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

const summary = (t: Trip) => `${formatRange(t.start, t.end)} · ${stopCount(t)}곳`;

function TripCard({ trip }: { trip: Trip }) {
  const stops = trip.days.find((d) => d.stops.length)?.stops ?? [];
  const legs = stops.slice(1).map((to, i) => getLeg(stops[i], to, undefined, trip.prefer));
  return (
    <Link className="trip-card" href={`/trip/${trip.id}`}>
      <MapView still stops={stops} legs={legs} regions={trip.regions} />
      <div>
        <span><strong>{trip.name}</strong><span className="sub">{summary(trip)}</span></span>
        <span className="pill">{dday(trip)}</span>
      </div>
    </Link>
  );
}

export default function HomePage() {
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [wide, setWide] = useState(false);

  useEffect(() => {
    setTrips(loadTrips());
    const query = matchMedia("(min-width: 900px)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  if (!trips) return null;
  const now = today();
  const coming = trips.filter((t) => t.end >= now).sort((a, b) => a.start.localeCompare(b.start));
  const past = trips.filter((t) => t.end < now).sort((a, b) => b.start.localeCompare(a.start));
  const all = [...coming, ...past];
  const cards = wide ? all : coming.slice(0, 1);
  const rows = wide ? [] : all.slice(cards.length);

  return (
    <main className="home">
      <header className="site"><strong>여행 플래너</strong><span>내 여행</span></header>
      <div className="home-head">
        <h1>내 여행</h1>
        {all.length > 0 && <Link className="button only-desktop" href="/new">새 여행 만들기</Link>}
      </div>
      {!all.length && (
        <Empty icon={<MapIcon />} title="아직 만든 여행이 없어요">가고 싶은 지역과 날짜를 고르면<br />바로 일정을 짤 수 있어요.</Empty>
      )}
      {cards.length > 0 && !wide && <h2 className="label">다가오는 여행</h2>}
      <div className="cards">{cards.map((t) => <TripCard key={t.id} trip={t} />)}</div>
      {rows.length > 0 && (
        <ul className="rows">
          {rows.map((t) => (
            <li key={t.id}>
              <Link href={`/trip/${t.id}`}>
                <span><strong>{t.name}</strong><span className="sub">{t.end < now ? `${formatRange(t.start, t.end)} · 다녀온 여행` : summary(t)}</span></span>
                <ChevronRight />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className={`bottom ${all.length ? "only-mobile" : ""}`}><Link className="button" href="/new">새 여행 만들기</Link></div>
    </main>
  );
}
