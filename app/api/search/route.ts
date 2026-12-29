import { inJapan, type Place } from "@/lib/trip";

const BASE = process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org";
const cache = new Map<string, Place[]>();
let queue: Promise<unknown> = Promise.resolve();

type Row = { lat: string; lon: string; name?: string; display_name: string };

async function lookup(q: string): Promise<Place[]> {
  const url = new URL(`${BASE}/search`);
  url.search = new URLSearchParams({
    q, format: "jsonv2", countrycodes: "jp", limit: "8", "accept-language": "ko,ja,en",
  }).toString();
  const res = await fetch(url, {
    headers: { "User-Agent": "japan-trip-planner-demo/0.1" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`search ${res.status}`);
  const rows: Row[] = await res.json();
  return rows
    .map((r) => {
      const parts = r.display_name.split(",").map((s) => s.trim());
      return {
        name: r.name || parts[0],
        area: parts.slice(1).filter((s) => s !== "일본" && !/^[\d-]+$/.test(s)).slice(-2).join(", "),
        lat: Number(r.lat),
        lng: Number(r.lon),
      };
    })
    .filter((x) => inJapan(x.lat, x.lng));
}

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  if (!q) return Response.json({ places: [] });
  const hit = cache.get(q);
  if (hit) return Response.json({ places: hit });

  // 공개 Nominatim 서버의 이용 정책(초당 1회)을 지키기 위해 순서대로 보낸다
  const job = queue.then(() => lookup(q));
  queue = job.catch(() => {}).then(() => new Promise((r) => setTimeout(r, 1000)));
  try {
    const places = await job;
    if (cache.size > 500) cache.clear();
    cache.set(q, places);
    return Response.json({ places });
  } catch {
    return Response.json({ error: "search_failed" }, { status: 502 });
  }
}
