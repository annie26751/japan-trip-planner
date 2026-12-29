"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { legKey, straightKm } from "@/lib/travel";
import type { Stop, Walk } from "@/lib/trip";

/** 구간별 실제 도보 경로를 불러온다. 실패한 구간은 직선거리 예상치로 남는다. */
export function useWalks(stops: Stop[]) {
  const [walks, setWalks] = useState<Record<string, Walk>>({});
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const asked = useRef(new Set<string>());
  const quiet = useRef(false);

  useEffect(() => {
    stops.slice(1).forEach(async (to, i) => {
      const from = stops[i];
      const key = legKey(from, to);
      if (asked.current.has(key) || straightKm(from, to) > 12) return;
      asked.current.add(key);
      try {
        const res = await fetch(`/api/walk?from=${from.lat},${from.lng}&to=${to.lat},${to.lng}`);
        if (!res.ok) throw new Error();
        const walk: Walk = await res.json();
        setWalks((all) => ({ ...all, [key]: walk }));
      } catch {
        asked.current.delete(key);
        if (!quiet.current) setFailed(true);
      }
    });
  }, [stops, round]);

  const retry = useCallback(() => {
    setFailed(false);
    setRound((n) => n + 1);
  }, []);
  /** 이 화면을 보는 동안 다시 묻지 않는다. */
  const useEstimate = useCallback(() => {
    quiet.current = true;
    setFailed(false);
  }, []);

  return { walks, failed, retry, useEstimate };
}
