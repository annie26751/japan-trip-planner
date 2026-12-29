import { inJapan } from "@/lib/trip";

const BASE = process.env.OSRM_FOOT_URL || "https://routing.openstreetmap.de/routed-foot";

const point = (v: string | null) => {
  const [lat, lng] = (v ?? "").split(",").map(Number);
  return inJapan(lat, lng) ? { lat, lng } : null;
};

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const a = point(params.get("from"));
  const b = point(params.get("to"));
  if (!a || !b) return Response.json({ error: "bad_request" }, { status: 400 });
  try {
    const res = await fetch(
      `${BASE}/route/v1/foot/${a.lng},${a.lat};${b.lng},${b.lat}?overview=simplified&geometries=geojson`,
      {
        headers: { "User-Agent": "japan-trip-planner-demo/0.1" },
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 86400 },
      },
    );
    const route = res.ok ? (await res.json()).routes?.[0] : null;
    if (!route) throw new Error("no route");
    return Response.json({
      minutes: Math.max(1, Math.round(route.duration / 60)),
      km: route.distance / 1000,
      line: route.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng]),
    });
  } catch {
    return Response.json({ error: "route_failed" }, { status: 502 });
  }
}
