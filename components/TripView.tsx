"use client";

import {
  ArrowLeft, Bus, CircleAlert, Footprints, GripVertical, LocateFixed, Map as MapIcon, MapPin, Plus, Share2, TrainFront,
  Trash2, X,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { WALK_LIMIT, getLeg, googleMapsUrl, legKey, legText, type Leg } from "@/lib/travel";
import {
  MODES, MODE_NAME, addDays, describe, formatClock, formatDate, formatMinutes, formatRange, withObject,
  type Day, type Mode, type Place, type Prefer, type Stop, type Trip,
} from "@/lib/trip";
import { shareUrl } from "@/lib/store";
import Panel, { Empty } from "./Panel";
import SearchBox from "./SearchBox";
import { useWalks } from "./useWalks";

const MapView = dynamic(() => import("./MapView"), { ssr: false });
const MODE_ICON = { walk: Footprints, bus: Bus, train: TrainFront };
const STAYS = [30, 60, 90, 120, 180, 240];
const NONE: Stop[] = [];

type Open =
  | { type: "search" } | { type: "pick" } | { type: "full" } | { type: "share" } | { type: "manage" } | { type: "remove-trip" }
  | { type: "detail"; place: Place; custom?: boolean }
  | { type: "compare"; index: number; mode: Mode }
  | { type: "stop" | "remove"; index: number };

type Props = {
  trip: Trip;
  /** 없으면 보기 전용이다. */
  onChange?: (trip: Trip) => void;
  onRemove?: () => void;
  /** 보기 전용 화면의 아래쪽 영역 */
  footer?: ReactNode;
  subtitle?: string;
};

export default function TripView({ trip, onChange, onRemove, footer, subtitle }: Props) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<Open | null>(null);
  const [editing, setEditing] = useState(false);
  const [focus, setFocus] = useState(0);
  const [toast, setToast] = useState("");
  const list = useRef<HTMLUListElement>(null);
  const zoomIn = useRef<(() => void) | null>(null);
  const readOnly = !onChange;

  const index = Math.min(active, trip.days.length - 1);
  const day = trip.days[index];
  const stops = day.stops.length ? day.stops : NONE;
  const { walks, failed, retry, useEstimate: showEstimate } = useWalks(stops);
  const legs = useMemo(
    () => stops.slice(1).map((to, i) => getLeg(stops[i], to, walks[legKey(stops[i], to)], trip.prefer)),
    [stops, walks, trip.prefer],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const [h, m] = day.startAt.split(":").map(Number);
  let clock = h * 60 + m;
  const times = stops.map((s, i) => {
    const arrive = clock, leave = clock + s.stay;
    clock = leave + (legs[i]?.minutes[legs[i].mode] ?? 0);
    return { arrive, leave };
  });
  const total = legs.reduce((sum, l) => sum + l.minutes[l.mode], 0);
  const dayLabel = formatDate(addDays(trip.start, index));

  const close = () => setOpen(null);
  const setDays = (days: Day[]) => onChange?.({ ...trip, days });
  const setDay = (change: Partial<Day>) => setDays(trip.days.map((d, i) => (i === index ? { ...d, ...change } : d)));

  function move(from: number, to: number) {
    if (to < 0 || to >= stops.length || from === to) return;
    const next = [...stops];
    next.splice(to, 0, ...next.splice(from, 1));
    setDay({ stops: next });
  }

  function add(place: Place, target = index, stay = 60) {
    const stop: Stop = { ...place, id: crypto.randomUUID(), stay };
    setDays(trip.days.map((d, i) => (i === target ? { ...d, stops: [...d.stops, stop] } : d)));
    setActive(target);
    close();
  }

  function saveStop(i: number, change: Partial<Stop>, target: number) {
    const stop = { ...stops[i], ...change };
    setDays(trip.days.map((d, j) => {
      if (j === index) return { ...d, stops: target === index ? d.stops.map((s, k) => (k === i ? stop : s)) : d.stops.filter((_, k) => k !== i) };
      return j === target ? { ...d, stops: [...d.stops, stop] } : d;
    }));
    close();
  }

  const drag = useRef<{ id: string } | null>(null);
  const latest = useRef({ stops, move });
  latest.current = { stops, move };
  function startDrag(id: string) {
    drag.current = { id };
    const onMove = (e: PointerEvent) => {
      const now = latest.current;
      const from = now.stops.findIndex((s) => s.id === drag.current?.id);
      const rows = [...(list.current?.children ?? [])].map((r) => r.getBoundingClientRect());
      const to = rows.findIndex((r) => e.clientY >= r.top && e.clientY < r.bottom);
      if (from >= 0 && to >= 0 && to !== from) now.move(from, to);
    };
    const end = () => {
      drag.current = null;
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
  }

  const tabs = (value: number, onPick: (i: number) => void) => (
    <div className="tabs" role="group" aria-label="날짜">
      {trip.days.map((_, i) => (
        <button key={i} className="tab" aria-pressed={i === value} onClick={() => onPick(i)}>Day {i + 1}</button>
      ))}
    </div>
  );
  const pickDay = (i: number) => {
    setActive(i);
    setFocus(0);
    if (open?.type !== "full") close();
  };
  const chips = (i: number) => legs[i] && (
    <div className="chips">
      {MODES.map((mode) => {
        const Icon = MODE_ICON[mode];
        const far = mode === "walk" && legs[i].minutes.walk > WALK_LIMIT;
        const label = far ? "멀어요" : legText(legs[i], mode);
        return (
          <button key={mode} className={`chip ${mode}`} aria-pressed={legs[i].mode === mode} disabled={far || readOnly}
            aria-label={`${stops[i].name}에서 ${stops[i + 1].name}까지 ${MODE_NAME[mode]} ${label}`}
            onClick={() => setOpen({ type: "compare", index: i, mode })}><Icon size={16} aria-hidden />{label}</button>
        );
      })}
    </div>
  );
  const card = (i: number) => (
    <button className="card" disabled={readOnly} onClick={() => setOpen({ type: "stop", index: i })}>
      <span><strong>{stops[i].name}</strong><span className="sub">{stops[i].memo || describe(stops[i])}</span></span>
      <span className="when"><strong>{formatClock(times[i].arrive)}</strong><span className="sub">{formatMinutes(stops[i].stay)}</span></span>
    </button>
  );

  const full = open?.type === "full" || open?.type === "pick";
  const shown = Math.min(focus, stops.length - 1);

  return (
    <main className={`trip ${full ? "full" : ""} ${editing ? "editing" : ""}`}>
      {editing ? (
        <aside>
          <header className="trip-head">
            <button className="icon" aria-label="편집 닫기" onClick={() => setEditing(false)}><X /></button>
            <div><h1>Day {index + 1} 편집</h1><p className="sub">{dayLabel}</p></div>
          </header>
          <div className="scroll">
            <label className="row">하루 시작
              <input type="time" value={day.startAt} onChange={(e) => e.target.value && setDay({ startAt: e.target.value })} />
            </label>
            <ul ref={list} className="edit-list">
              {stops.map((s, i) => (
                <li key={s.id}>
                  <button className="grip" aria-label={`${s.name} 순서 바꾸기. 위아래 화살표 키로 옮길 수 있어요.`}
                    onPointerDown={(e) => { e.preventDefault(); e.currentTarget.focus(); startDrag(s.id); }}
                    onKeyDown={(e) => {
                      const step = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
                      if (step) { e.preventDefault(); move(i, i + step); }
                    }}><GripVertical /></button>
                  <button className="name" onClick={() => setOpen({ type: "stop", index: i })}>
                    <strong>{s.name}</strong>
                    <span className="sub">{formatClock(times[i].arrive)} · {formatMinutes(s.stay)}</span>
                  </button>
                  <button className="icon" aria-label={`${s.name} 삭제`} onClick={() => setOpen({ type: "remove", index: i })}><Trash2 /></button>
                </li>
              ))}
            </ul>
            <p className="sub">손잡이를 끌면 순서를 바꿀 수 있어요.<br />장소를 누르면 시간과 메모를 고칠 수 있어요.</p>
          </div>
          <footer className="bottom"><button className="button" onClick={() => setEditing(false)}>편집 완료</button></footer>
        </aside>
      ) : (
        <aside>
          <header className="trip-head">
            <Link href="/" className="icon" aria-label="내 여행으로"><ArrowLeft /></Link>
            {readOnly
              ? <div><h1>{trip.name}</h1><p className="sub">{subtitle}</p></div>
              : <button className="title" aria-label="여행 관리" onClick={() => setOpen({ type: "manage" })}>
                  <h1>{trip.name}</h1><span className="sub">{formatRange(trip.start, trip.end)}</span>
                </button>}
            {!readOnly && <button className="icon" aria-label="공유하기" onClick={() => setOpen({ type: "share" })}><Share2 /></button>}
          </header>
          <nav>{tabs(index, pickDay)}</nav>
          <div className="scroll">
            <div className="day-head">
              <h2>Day {index + 1}&nbsp; {dayLabel}</h2>
              {readOnly ? <span className="link">보기만 가능</span>
                : stops.length > 0 && <button className="link" onClick={() => { setEditing(true); close(); }}>편집</button>}
            </div>
            {stops.length ? (
              <ol className="stops">
                {stops.map((s, i) => (
                  <li key={s.id}>
                    <div className="order"><b className="num">{i + 1}</b></div>
                    <div className="stop">{card(i)}{chips(i)}</div>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty icon={<MapPin />} title={readOnly ? "이 날은 비어 있어요" : "첫 장소를 넣어 보세요"}>
                {readOnly ? "다른 날짜를 눌러 보세요." : "두 곳부터 이동시간을 비교할 수 있어요."}
              </Empty>
            )}
          </div>
          <footer className="summary">
            {footer ?? (
              <>
                <div>
                  <strong>{stops.length > 1 ? `이동 ${formatMinutes(total)}` : `방문지 ${stops.length}곳`}</strong>
                  <span className="sub">{stops.length ? `${stops.length}곳 · ${formatClock(times[stops.length - 1].leave)} 종료 예정` : `${day.startAt} 시작`}</span>
                </div>
                <button className="button" onClick={() => setOpen({ type: "search" })}>장소 추가</button>
              </>
            )}
          </footer>
        </aside>
      )}

      <div className="map-area">
        <MapView stops={stops} legs={legs} regions={trip.regions} zoomIn={zoomIn}
          onPin={(i) => { setFocus(i); if (!full) setOpen({ type: "full" }); }}
          onPick={open?.type === "pick" ? (lat, lng) => setOpen({ type: "detail", custom: true, place: { name: "", area: "지도에서 고른 곳", lat, lng } }) : undefined} />
        <button className="map-button zoom only-desktop" aria-label="지도 확대" onClick={() => zoomIn.current?.()}><Plus /></button>
        {!full && <button className="map-button" aria-label="전체 지도 보기" onClick={() => setOpen({ type: "full" })}><MapIcon className="only-mobile" /><LocateFixed className="only-desktop" /></button>}
        {full && (
          <div className="map-top">
            <button className="icon" aria-label="지도 닫기" onClick={close}><X /></button>
            {open.type === "pick" ? <strong>지도를 눌러 위치를 골라 주세요</strong> : tabs(index, pickDay)}
          </div>
        )}
        {open?.type === "full" && shown >= 0 && <div className="map-card">{card(shown)}{chips(shown)}</div>}
      </div>

      {open?.type === "search" && (
        <Panel title={`Day ${index + 1}에 장소 추가`} sub={dayLabel} mobile="page" desktop="float" onClose={close}>
          <SearchBox placeholder="장소, 역, 가게 이름 검색" onAdd={(p) => add(p)} onOpen={(place) => setOpen({ type: "detail", place })}
            fallback={<button className="button plain" onClick={() => setOpen({ type: "pick" })}>지도에서 직접 고르기</button>} />
        </Panel>
      )}
      {open?.type === "detail" && (
        <Detail key={`${open.place.lat},${open.place.lng}`} place={open.place} custom={open.custom} trip={trip} day={index}
          tabs={tabs} onAdd={add} onClose={() => setOpen({ type: open.custom ? "pick" : "search" })} />
      )}
      {open?.type === "compare" && legs[open.index] && (
        <Compare from={stops[open.index]} to={stops[open.index + 1]} leg={legs[open.index]} leave={times[open.index].leave}
          initial={open.mode} onClose={close}
          onSave={(mode) => { setDay({ stops: stops.map((s, i) => (i === open.index ? { ...s, mode } : s)) }); close(); }} />
      )}
      {open?.type === "stop" && stops[open.index] && (
        <EditStop stop={stops[open.index]} day={index} tabs={tabs} onClose={close}
          onSave={(change, target) => saveStop(open.index, change, target)}
          onRemove={() => setOpen({ type: "remove", index: open.index })} />
      )}
      {open?.type === "remove" && stops[open.index] && (
        <Confirm title={`${withObject(stops[open.index].name)} 삭제할까요?`} onClose={close}
          onYes={() => { setDay({ stops: stops.filter((_, i) => i !== open.index) }); close(); }}>
          메모도 함께 사라지고,<br />앞뒤 이동시간을 다시 계산해요.
        </Confirm>
      )}
      {open?.type === "remove-trip" && (
        <Confirm title={`${withObject(trip.name)} 삭제할까요?`} onClose={close} onYes={() => onRemove?.()}>
          넣어 둔 장소와 메모가 모두 사라지고,<br />되돌릴 수 없어요.
        </Confirm>
      )}
      {open?.type === "share" && <Share trip={trip} onClose={close} onCopied={() => { close(); setToast("링크를 복사했어요."); }} />}
      {open?.type === "manage" && (
        <Panel title="여행 관리" sub={trip.name} mobile="page" desktop="modal" onClose={close}
          footer={<button className="button plain" onClick={() => setOpen({ type: "remove-trip" })}>여행 삭제</button>}>
          <div>
            <label className="row">여행 이름
              <input value={trip.name} maxLength={60} onChange={(e) => onChange?.({ ...trip, name: e.target.value })} />
            </label>
            <Link className="row" href={`/new?edit=${trip.id}`}>지역<strong>{trip.regions.map((r) => r.name).join(", ")}</strong></Link>
            <Link className="row" href={`/new?edit=${trip.id}`}>날짜<strong>{formatRange(trip.start, trip.end, false)}</strong></Link>
            <label className="row">하루 시작 시각
              <input type="time" value={trip.days[0].startAt} onChange={(e) => e.target.value &&
                setDays(trip.days.map((d) => ({ ...d, startAt: e.target.value })))} />
            </label>
            <label className="row">먼저 고를 이동수단
              <select value={trip.prefer} onChange={(e) => onChange?.({ ...trip, prefer: e.target.value as Prefer })}>
                <option value="fast">가장 빠른 것</option>
                {MODES.map((x) => <option key={x} value={x}>{MODE_NAME[x]}</option>)}
              </select>
            </label>
          </div>
          <p className="sub">날짜를 줄이면 빠진 날의 장소는 마지막 날로 옮겨져요.</p>
        </Panel>
      )}
      {failed && !open && (
        <Panel title="이동시간 조회 실패" mobile="sheet" desktop="modal" className="notice" onClose={showEstimate}
          footer={<><button className="button" onClick={retry}>다시 시도</button><button className="button plain" onClick={showEstimate}>예상치로 보기</button></>}>
          <Empty icon={<CircleAlert />} title="이동시간을 불러오지 못했어요">
            인터넷 연결을 확인하고 다시 시도해 주세요.<br />그동안 거리로 계산한 예상치를 볼 수 있어요.
          </Empty>
        </Panel>
      )}
      {toast && <p className="toast" role="status">{toast}</p>}
    </main>
  );
}

type Tabs = (value: number, onPick: (i: number) => void) => ReactNode;

function Detail({ place, custom, trip, day, tabs, onAdd, onClose }: {
  place: Place; custom?: boolean; trip: Trip; day: number; tabs: Tabs;
  onAdd: (place: Place, day: number, stay: number) => void; onClose: () => void;
}) {
  const [target, setTarget] = useState(day);
  const [stay, setStay] = useState(60);
  const [name, setName] = useState(place.name);
  const before = trip.days[target].stops.at(-1);
  const leg = before && getLeg({ lat: before.lat, lng: before.lng }, place, undefined, trip.prefer);
  const pins = useMemo(() => [place], [place]);
  return (
    <Panel title={custom ? "지도에서 고른 곳" : place.name} sub={custom ? undefined : describe(place)} mobile="page" desktop="float" onClose={onClose}
      footer={<button className="button" disabled={!name.trim()} onClick={() => onAdd({ ...place, name: name.trim() }, target, stay)}>Day {target + 1}에 추가</button>}>
      <div className="mini-map"><MapView still stops={pins} first={trip.days[target].stops.length + 1} /></div>
      <div>
        {custom && <label className="row">장소 이름<input value={name} maxLength={60} autoFocus placeholder="이름을 넣어 주세요" onChange={(e) => setName(e.target.value)} /></label>}
        {place.address && <p className="row">주소<strong>{place.address}</strong></p>}
        {leg && <p className="row">{before.name}에서<strong>{MODE_NAME[leg.mode]} {legText(leg, leg.mode)}</strong></p>}
        <label className="row">머무는 시간
          <select value={stay} onChange={(e) => setStay(Number(e.target.value))}>
            {STAYS.map((v) => <option key={v} value={v}>{formatMinutes(v)}</option>)}
          </select>
        </label>
      </div>
      <h3>넣을 날짜</h3>
      {tabs(target, setTarget)}
    </Panel>
  );
}

function Compare({ from, to, leg, leave, initial, onSave, onClose }: {
  from: Stop; to: Stop; leg: Leg; leave: number; initial: Mode; onSave: (mode: Mode) => void; onClose: () => void;
}) {
  const [mode, setMode] = useState(initial);
  const can = (x: Mode) => x !== "walk" || leg.minutes.walk <= WALK_LIMIT;
  const best = MODES.filter(can).reduce((a, b) => (leg.minutes[b] < leg.minutes[a] ? b : a));
  return (
    <Panel title={`${from.name} → ${to.name}`} mobile="sheet" desktop="float" className="compare" onClose={onClose}
      footer={<>
        <button className="button" onClick={() => onSave(mode)}>{MODE_NAME[mode]}로 이동하기</button>
        <a className="button plain" href={googleMapsUrl(from, to, mode)} target="_blank" rel="noopener">구글 지도에서 열기</a>
      </>}>
      <p className="sub">{formatClock(leave)} 출발 기준</p>
      {MODES.map((x) => (
        <button key={x} className={`option ${x}`} aria-pressed={x === mode} disabled={!can(x)} onClick={() => setMode(x)}>
          <span>
            <span className="option-name"><strong>{MODE_NAME[x]}</strong>{x === best && <small>가장 빨라요</small>}</span>
            <span className="sub">
              {x === "walk" && leg.walk ? `${leg.walk.km.toFixed(1)}km` : "거리로 계산한 예상치"} · {formatClock(leave + leg.minutes[x])} 도착
            </span>
          </span>
          <b>{can(x) ? legText(leg, x) : "너무 멀어요"}</b>
        </button>
      ))}
    </Panel>
  );
}

function EditStop({ stop, day, tabs, onSave, onRemove, onClose }: {
  stop: Stop; day: number; tabs: Tabs; onSave: (change: Partial<Stop>, day: number) => void; onRemove: () => void; onClose: () => void;
}) {
  const [stay, setStay] = useState(stop.stay);
  const [target, setTarget] = useState(day);
  const [memo, setMemo] = useState(stop.memo ?? "");
  return (
    <Panel title={stop.name} mobile="sheet" desktop="float" onClose={onClose}
      footer={<>
        <button className="button" onClick={() => onSave({ stay, memo: memo.trim() || undefined }, target)}>저장</button>
        <button className="button plain" onClick={onRemove}>이 장소 삭제</button>
      </>}>
      <h3>머무는 시간</h3>
      <div className="tabs" role="group" aria-label="머무는 시간">
        {[...new Set([...STAYS, stop.stay])].sort((a, b) => a - b).map((v) => (
          <button key={v} className="tab" aria-pressed={v === stay} onClick={() => setStay(v)}>{formatMinutes(v)}</button>
        ))}
      </div>
      <h3>날짜</h3>
      {tabs(target, setTarget)}
      <h3 id="memo">메모</h3>
      <textarea aria-labelledby="memo" value={memo} maxLength={2000} placeholder="예약 번호나 할 일을 적어 두세요" onChange={(e) => setMemo(e.target.value)} />
    </Panel>
  );
}

function Confirm({ title, children, onYes, onClose }: { title: string; children: ReactNode; onYes: () => void; onClose: () => void }) {
  return (
    <Panel title={title} mobile="dialog" desktop="modal" className="confirm" onClose={onClose}
      footer={<><button className="button" onClick={onYes}>삭제</button><button className="button plain" onClick={onClose}>취소</button></>}>
      <p className="body">{children}</p>
    </Panel>
  );
}

function Share({ trip, onCopied, onClose }: { trip: Trip; onCopied: () => void; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const [manual, setManual] = useState(false);
  useEffect(() => {
    shareUrl(trip).then(setUrl).catch(() => {});
  }, [trip]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      onCopied();
    } catch {
      setManual(true);
    }
  }
  return (
    <Panel title="일정 공유하기" mobile="sheet" desktop="modal" onClose={onClose}
      footer={<>
        <button className="button" disabled={!url} onClick={copy}>링크 복사</button>
        {"share" in navigator && <button className="button plain" disabled={!url} onClick={() => navigator.share({ title: trip.name, url }).catch(() => {})}>다른 앱으로 보내기</button>}
      </>}>
      <div className="option selected"><span><strong>보기만 가능</strong><span className="sub">링크가 있는 사람이 일정을 볼 수 있어요</span></span></div>
      <p className="sub">지금 일정이 링크에 담겨요. 나중에 고치면 링크를 다시 보내 주세요. 메모는 공유되지 않아요.</p>
      {manual && <label className="copy-manual">복사하지 못했어요. 아래 링크를 직접 복사해 주세요.<input readOnly value={url} onFocus={(e) => e.target.select()} /></label>}
    </Panel>
  );
}
