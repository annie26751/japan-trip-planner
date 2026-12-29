"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import type { Place } from "@/lib/trip";

type Props = { id: string; label: string; placeholder: string; onPick: (place: Place) => void };

export default function PlaceSearch({ id, label, placeholder, onPick }: Props) {
  const [q, setQ] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);

  function change(value: string) {
    latest.current++;
    setQ(value);
    setPlaces([]);
    setMessage("");
    setBusy(false);
  }

  async function search() {
    if (!q.trim() || busy) return;
    const turn = ++latest.current;
    setBusy(true);
    setMessage("찾는 중이에요.");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`);
      if (!res.ok) throw new Error();
      const found: Place[] = (await res.json()).places;
      if (turn !== latest.current) return;
      setPlaces(found);
      setMessage(found.length ? "" : "찾지 못했어요. 일본어나 영어 이름으로 검색해 보세요.");
    } catch {
      if (turn === latest.current) setMessage("검색 서버에 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요.");
    } finally {
      if (turn === latest.current) setBusy(false);
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    search();
  }

  return (
    <div className="search">
      <label htmlFor={id}>{label}</label>
      <div className="search-row">
        <input id={id} type="search" value={q} placeholder={placeholder} autoComplete="off"
          onChange={(e) => change(e.target.value)} onKeyDown={onKeyDown} />
        <button type="button" onClick={search} disabled={busy || !q.trim()}>검색</button>
      </div>
      <p className="hint" role="status">{message}</p>
      {places.length > 0 && (
        <ul className="results">
          {places.map((p, i) => (
            <li key={i}>
              <button type="button" onClick={() => { onPick(p); change(""); }}>
                <strong>{p.name}</strong>
                <span>{p.area}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
