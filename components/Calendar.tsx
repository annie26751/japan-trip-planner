"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { formatDate, today } from "@/lib/trip";

type Props = { start: string; end: string; onChange: (start: string, end: string) => void };

const pad = (n: number) => String(n).padStart(2, "0");

/** 첫 번째로 누른 날이 가는 날, 두 번째로 누른 날이 오는 날이 된다. end가 비어 있으면 고르는 중이다. */
export default function Calendar({ start, end, onChange }: Props) {
  const now = today();
  const [month, setMonth] = useState(start.slice(0, 7));
  const [y, m] = month.split("-").map(Number);
  const blanks = new Date(y, m - 1, 1).getDay();
  const count = new Date(y, m, 0).getDate();
  const go = (n: number) => {
    const d = new Date(y, m - 1 + n, 1);
    setMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  };

  function pick(date: string) {
    if (end || date < start) onChange(date, "");
    else onChange(start, date);
  }

  return (
    <div className="calendar">
      <div className="month">
        <h2 aria-live="polite">{y}년 {m}월</h2>
        {month > now.slice(0, 7) && <button type="button" className="icon" aria-label="이전 달" onClick={() => go(-1)}><ChevronLeft /></button>}
        <button type="button" className="icon" aria-label="다음 달" onClick={() => go(1)}><ChevronRight /></button>
      </div>
      <div className="week" aria-hidden>{[..."일월화수목금토"].map((d) => <span key={d}>{d}</span>)}</div>
      <div className="days">
        {Array.from({ length: count }, (_, i) => {
          const date = `${month}-${pad(i + 1)}`;
          const edge = date === start || date === end;
          return (
            <button type="button" key={date} style={i ? undefined : { gridColumnStart: blanks + 1 }}
              className={edge ? "edge" : end && date > start && date < end ? "between" : ""}
              aria-label={formatDate(date)} aria-pressed={edge} disabled={date < now && date !== start}
              onClick={() => pick(date)}>{i + 1}</button>
          );
        })}
      </div>
    </div>
  );
}
