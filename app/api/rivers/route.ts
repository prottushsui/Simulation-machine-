import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Feature, FeatureCollection, Geometry } from "geojson";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RiverCollection = FeatureCollection<Geometry, Record<string, unknown>>;
type IndexedRiver = { feature: Feature; bounds: [number, number, number, number] };

let cached: IndexedRiver[] | null = null;
let loadPromise: Promise<IndexedRiver[]> | null = null;

async function loadRivers(): Promise<IndexedRiver[]> {
  if (cached) return cached;
  if (!loadPromise) {
    loadPromise = readFile(
      path.join(process.cwd(), "public", "data", "generated", "fao-rivers-bangladesh-display.geojson"),
      "utf8",
    ).then((raw) => {
      const parsed = JSON.parse(raw) as RiverCollection;
      if (parsed.type !== "FeatureCollection" || !Array.isArray(parsed.features)) {
        throw new Error("The generated river file is not a valid GeoJSON FeatureCollection.");
      }
      cached = parsed.features.flatMap((feature) => {
        if (!feature.geometry) return [];
        const bounds = geometryBounds(feature.geometry);
        return bounds ? [{ feature: feature as Feature, bounds }] : [];
      });
      return cached;
    }).finally(() => {
      loadPromise = null;
    });
  }
  return loadPromise;
}

function geometryBounds(geometry: Geometry): [number, number, number, number] | null {
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  const visit = (value: unknown) => {
    if (!Array.isArray(value)) return;
    if (value.length >= 2 && typeof value[0] === "number" && typeof value[1] === "number") {
      const [lng, lat] = value as [number, number];
      west = Math.min(west, lng); east = Math.max(east, lng);
      south = Math.min(south, lat); north = Math.max(north, lat);
      return;
    }
    for (const child of value) visit(child);
  };
  if (geometry.type === "GeometryCollection") {
    for (const child of geometry.geometries) {
      const bounds = geometryBounds(child);
      if (bounds) {
        west = Math.min(west, bounds[0]); south = Math.min(south, bounds[1]);
        east = Math.max(east, bounds[2]); north = Math.max(north, bounds[3]);
      }
    }
  } else {
    visit(geometry.coordinates);
  }
  return Number.isFinite(west) ? [west, south, east, north] : null;
}

function intersects(a: [number, number, number, number], b: [number, number, number, number]) {
  return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
}

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("bbox");
  const values = raw?.split(",").map(Number);
  if (!values || values.length !== 4 || values.some((value) => !Number.isFinite(value))) {
    return NextResponse.json({ error: "Provide bbox=west,south,east,north in WGS84 coordinates." }, { status: 400 });
  }
  const [west, south, east, north] = values;
  if (west >= east || south >= north || west < -180 || east > 180 || south < -90 || north > 90) {
    return NextResponse.json({ error: "The requested bounding box is invalid." }, { status: 400 });
  }
  const requestedLimit = Number(request.nextUrl.searchParams.get("limit") ?? 2500);
  const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(5000, Math.floor(requestedLimit))) : 2500;

  try {
    const collection = await loadRivers();
    const bounds: [number, number, number, number] = [west, south, east, north];
    const matches: Feature[] = [];
    let matched = 0;
    for (const item of collection) {
      if (!intersects(item.bounds, bounds)) continue;
      matched += 1;
      if (matches.length < limit) matches.push(item.feature);
    }
    return NextResponse.json({
      type: "FeatureCollection",
      features: matches,
      meta: { matched, returned: matches.length, truncated: matched > matches.length, limit, bbox: bounds,
        source: "FAO AQUASTAT Rivers (Global - edition 2026), CC BY 4.0",
        note: "Viewport filtering uses feature bounding boxes; intersecting reaches may extend beyond the viewport. Geometry is simplified for display only." },
    }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch (error) {
    const missing = (error as NodeJS.ErrnoException)?.code === "ENOENT";
    return NextResponse.json({
      error: missing
        ? "Local river data has not been generated yet. Run the FAO downloader, validator, and display-layer generator."
        : "The local river dataset could not be read.",
      dataReady: false,
    }, { status: missing ? 503 : 500 });
  }
}
