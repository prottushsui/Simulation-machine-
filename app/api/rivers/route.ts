import { NextRequest, NextResponse } from "next/server";
import type { Feature, FeatureCollection, Geometry } from "geojson";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WFS_URL = "https://data.apps.fao.org/map/gsrv/gsrv1/aquamaps/wfs";
const SOURCE = "FAO AQUASTAT Rivers (Global - edition 2026), CC BY 4.0";
type RiverProperties = Record<string, unknown>;
type RiverCollection = FeatureCollection<Geometry, RiverProperties> & {
  numberMatched?: number | string;
  numberReturned?: number;
  links?: Array<{ rel?: string; href?: string }>;
};

const responseCache = new Map<string, { expires: number; payload: unknown }>();
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 80;

function parseBbox(raw: string | null): [number, number, number, number] | null {
  if (!raw) return null;
  const values = raw.split(",").map(Number);
  if (values.length !== 4 || values.some((value) => !Number.isFinite(value))) return null;
  const [west, south, east, north] = values;
  if (west >= east || south >= north || west < -180 || east > 180 || south < -90 || north > 90) return null;
  return [west, south, east, north];
}

export async function GET(request: NextRequest) {
  const bbox = parseBbox(request.nextUrl.searchParams.get("bbox"));
  if (!bbox) {
    return NextResponse.json(
      { error: "Provide bbox=west,south,east,north in WGS84 coordinates." },
      { status: 400 },
    );
  }

  const requestedLimit = Number(request.nextUrl.searchParams.get("limit") ?? 1500);
  const limit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.min(2000, Math.floor(requestedLimit)))
    : 1500;
  const [west, south, east, north] = bbox;
  const cacheKey = [...bbox.map((value) => value.toFixed(4)), String(limit)].join(",");
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) {
    return NextResponse.json(cached.payload, {
      headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600", "X-River-Cache": "HIT" },
    });
  }

  // WFS 2.0.0 with EPSG:4326 declares latitude,longitude axis order in BBOX.
  // GeoJSON coordinates returned by the service are longitude,latitude.
  const params = new URLSearchParams({
    SERVICE: "WFS",
    VERSION: "2.0.0",
    REQUEST: "GetFeature",
    TYPENAMES: "aquamaps:river_network",
    OUTPUTFORMAT: "application/json",
    SRSNAME: "urn:ogc:def:crs:EPSG::4326",
    BBOX: `${south},${west},${north},${east},urn:ogc:def:crs:EPSG::4326`,
    COUNT: String(limit),
    STARTINDEX: "0",
    SORTBY: "hyriv_id",
  });

  try {
    const upstream = await fetch(`${WFS_URL}?${params.toString()}`, {
      headers: { Accept: "application/geo+json, application/json" },
      signal: AbortSignal.timeout(25_000),
      next: { revalidate: 900 },
    });
    if (!upstream.ok) {
      return NextResponse.json(
        { error: `FAO river service returned HTTP ${upstream.status}.`, source: SOURCE },
        { status: 502 },
      );
    }

    const data = (await upstream.json()) as RiverCollection;
    if (data.type !== "FeatureCollection" || !Array.isArray(data.features)) {
      return NextResponse.json({ error: "FAO returned an unexpected WFS response.", source: SOURCE }, { status: 502 });
    }

    const matched = typeof data.numberMatched === "number"
      ? data.numberMatched
      : Number(data.numberMatched ?? data.features.length);
    const returned = data.features.length;
    const payload = {
      type: "FeatureCollection",
      features: data.features,
      meta: {
        matched: Number.isFinite(matched) ? matched : returned,
        returned,
        truncated: data.links?.some((link) => link.rel === "next") ?? (Number.isFinite(matched) && matched > returned),
        limit,
        bbox,
        source: SOURCE,
        note: "FAO WFS reach geometries and attributes. dis_av_cms is a long-term average estimate, not current or monthly observed flow. Classification fields are shown as source codes; their definitions are not inferred here.",
      },
    };

    if (responseCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = responseCache.keys().next().value;
      if (oldestKey) responseCache.delete(oldestKey);
    }
    responseCache.set(cacheKey, { expires: Date.now() + CACHE_TTL_MS, payload });

    return NextResponse.json(payload, {
      headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600", "X-River-Cache": "MISS" },
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return NextResponse.json(
      {
        error: timedOut ? "FAO river service timed out. Try a closer zoom level." : "Could not retrieve river data from FAO.",
        source: SOURCE,
      },
      { status: 502 },
    );
  }
}
