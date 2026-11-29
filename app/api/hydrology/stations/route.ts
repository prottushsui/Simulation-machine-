import { NextResponse } from "next/server";
import stationData from "../../../../public/data/bwdb-discharge-stations.json";

export const revalidate = 3600;

export async function GET() {
  return NextResponse.json(stationData, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
