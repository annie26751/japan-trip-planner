import { inJapan, type Place } from "@/lib/trip";

const BASE = process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org";
const cache = new Map<string, Place[]>();
let queue: Promise<unknown> = Promise.resolve();

type Row = {
  lat: string; lon: string; name?: string; display_name: string; type?: string;
  address?: Record<string, string>;
};

const KIND: Record<string, string> = {
  attraction: "관광명소", museum: "박물관", gallery: "미술관", viewpoint: "전망대", tower: "전망대", park: "공원",
  garden: "정원", station: "기차역", place_of_worship: "사원", restaurant: "식당", fast_food: "식당", cafe: "카페",
  hotel: "숙소", hostel: "숙소", guest_house: "숙소", theme_park: "테마파크", mall: "쇼핑몰", department_store: "백화점",
  marketplace: "시장", castle: "성", zoo: "동물원", aquarium: "수족관", stadium: "경기장", peak: "산", volcano: "산",
  island: "섬", hot_spring: "온천", public_bath: "온천", beach: "해변", aerodrome: "공항", convenience: "편의점",
};

async function lookup(q: string): Promise<Place[]> {
  const url = new URL(`${BASE}/search`);
  url.search = new URLSearchParams({
    q, format: "jsonv2", countrycodes: "jp", limit: "8", "accept-language": "ko,ja,en", addressdetails: "1",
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
      const a = r.address ?? {};
      const city = a.city ?? a.town ?? a.village ?? a.county ?? "";
      const province = a.province ?? a.state ?? "";
      const name = r.name || parts[0];
      return {
        name,
        kind: KIND[r.type ?? ""],
        area: [...new Set([province, city])].filter((s) => s && s !== name).join(" "),
        address: parts.slice(1).filter((s) => s !== "일본" && !/^\d{3}-\d{4}$/.test(s)).reverse().join(" "),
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
