import { NextResponse } from "next/server";

export const revalidate = 86400;

const metadataUrl = "https://www.geoboundaries.org/api/current/gbOpen/BGD/ADM1/";

export async function GET() {
  try {
    const metadataResponse = await fetch(metadataUrl, {
      next: { revalidate: 86400 },
      headers: { Accept: "application/json" },
    });
    if (!metadataResponse.ok) {
      return NextResponse.json(
        { error: "Boundary metadata source is temporarily unavailable." },
        { status: 502 },
      );
    }

    const metadata = await metadataResponse.json();
    const geometryUrl = metadata.simplifiedGeometryGeoJSON || metadata.gjDownloadURL;
    if (!geometryUrl || typeof geometryUrl !== "string") {
      return NextResponse.json(
        { error: "No GeoJSON download is listed by the boundary source." },
        { status: 502 },
      );
    }

    const geometryResponse = await fetch(geometryUrl, {
      next: { revalidate: 86400 },
      headers: { Accept: "application/geo+json, application/json" },
    });
    if (!geometryResponse.ok) {
      return NextResponse.json(
        { error: "Boundary geometry could not be retrieved." },
        { status: 502 },
      );
    }

    const geojson = await geometryResponse.json();
    return NextResponse.json(
      {
        geojson,
        source: {
          name: "geoBoundaries gbOpen",
          country: "Bangladesh",
          level: "ADM1 — divisions",
          units: Number(metadata.admUnitCount),
          boundaryYear: metadata.boundaryYearRepresented,
          license: metadata.boundaryLicense,
          sourceUrl: metadata.boundarySourceURL,
          metadataUrl,
          geometryUrl,
          retrievedAt: new Date().toISOString(),
        },
      },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Boundary data request failed. Please try again later." },
      { status: 502 },
    );
  }
}
