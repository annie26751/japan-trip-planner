"use client";

import { MapPin, Search } from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { describe, type Place } from "@/lib/trip";
import { Empty } from "./Panel";

type Props = {
  placeholder: string;
  onAdd: (place: Place) => void;
  /** 결과를 눌렀을 때. 없으면 onAdd와 같다. */
  onOpen?: (place: Place) => void;
  /** 검색창과 결과 사이에 넣을 내용 */
  children?: ReactNode;
  /** 결과가 없을 때 아래에 보여줄 버튼 */
  fallback?: ReactNode;
};

export default function SearchBox({ placeholder, onAdd, onOpen = onAdd, children, fallback }: Props) {
  const [q, setQ] = useState("");
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const latest = useRef(0);

  function change(value: string) {
    latest.current++;
    setQ(value);
    setPlaces(null);
    setState("idle");
  }

  async function search(e: FormEvent) {
    e.preventDefault();
    if (!q.trim() || state === "busy") return;
    const turn = ++latest.current;
    setState("busy");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`);
      if (!res.ok) throw new Error();
      const found: Place[] = (await res.json()).places;
      if (turn !== latest.current) return;
      setPlaces(found);
      setState("idle");
    } catch {
      if (turn === latest.current) setState("error");
    }
  }

  return (
    <>
      <form className="field" onSubmit={search} role="search">
        <Search size={20} aria-hidden />
        <input type="search" enterKeyHint="search" autoFocus autoComplete="off" aria-label={placeholder}
          placeholder={placeholder} value={q} onChange={(e) => change(e.target.value)} />
        {q.trim() && <button className="link" disabled={state === "busy"}>검색</button>}
      </form>
      {children}
      <p className="sub status" role="status">
        {state === "busy" ? "찾는 중이에요." : state === "error" ? "검색 서버에 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요." : ""}
      </p>
      {places && places.length > 0 && (
        <ul className="results" aria-label="검색 결과">
          {places.map((p, i) => (
            <li key={i}>
              <button className="result" onClick={() => onOpen(p)}>
                <span className="tile"><MapPin size={20} /></span>
                <span><strong>{p.name}</strong><span className="sub">{describe(p)}</span></span>
              </button>
              <button className="pill" aria-label={`${p.name} 추가`} onClick={() => onAdd(p)}>추가</button>
            </li>
          ))}
        </ul>
      )}
      {places?.length === 0 && (
        <>
          <Empty icon={<Search />} title="검색 결과가 없어요">
            일본어나 영어 이름으로 검색하거나<br />{fallback ? "지도에서 위치를 직접 골라 주세요." : "가까운 큰 도시 이름을 넣어 보세요."}
          </Empty>
          {fallback}
        </>
      )}
    </>
  );
}
