import { NextRequest, NextResponse } from "next/server";

const BD = { south: 20.5, north: 26.7, west: 88.0, east: 92.7 };
const PARAMETERS = ["ALLSKY_SFC_SW_DWN", "WS10M", "T2M", "PRECTOTCORR"] as const;
const UNITS: Record<string, string> = {
  ALLSKY_SFC_SW_DWN: "kWh/m²/day",
  WS10M: "m/s",
  T2M: "°C",
  PRECTOTCORR: "mm/day"
};

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get("lat"));
  const lon = Number(url.searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) ||
      lat < BD.south || lat > BD.north || lon < BD.west || lon > BD.east) {
    return NextResponse.json({ error: "Coordinates must fall within the Bangladesh study-area bounding box." }, { status: 400 });
  }

  const query = new URLSearchParams({
    parameters: PARAMETERS.join(","),
    community: "RE",
    longitude: lon.toFixed(4),
    latitude: lat.toFixed(4),
    format: "JSON",
    start: "2001",
    end: "2020"
  });
  const endpoint = `https://power.larc.nasa.gov/api/temporal/monthly/point?${query.toString()}`;

  try {
    const response = await fetch(endpoint, { next: { revalidate: 60 * 60 * 24 } });
    if (!response.ok) {
      return NextResponse.json({ error: "NASA POWER request failed.", providerStatus: response.status }, { status: 502 });
    }
    const payload = await response.json();
    const parameterData = payload?.properties?.parameter ?? {};
    const monthly: Record<string, Record<string, number | null>> = {};

    for (const parameter of PARAMETERS) {
      const values = parameterData[parameter] ?? {};
      const buckets: number[][] = Array.from({ length: 12 }, () => []);
      for (const [period, raw] of Object.entries(values)) {
        const value = Number(raw);
        const month = Number(period.slice(-2)) - 1;
        if (month >= 0 && month < 12 && Number.isFinite(value) && value > -900) buckets[month].push(value);
      }
      buckets.forEach((bucket, index) => {
        const key = String(index + 1).padStart(2, "0");
        monthly[key] ??= {};
        monthly[key][parameter] = bucket.length
          ? Number((bucket.reduce((sum, value) => sum + value, 0) / bucket.length).toFixed(3))
          : null;
      });
    }

    return NextResponse.json({
      location: { latitude: lat, longitude: lon },
      period: { start: 2001, end: 2020 },
      temporalAggregation: "20-year mean for each calendar month",
      classification: "reanalysis_or_satellite_derived_estimate",
      source: { name: "NASA POWER", url: "https://power.larc.nasa.gov/", api: endpoint },
      units: UNITS,
      monthly
    }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch {
    return NextResponse.json({ error: "Unable to retrieve NASA POWER data at this time." }, { status: 502 });
  }
}
