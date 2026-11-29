"use client";
import { useEffect, useState } from "react";
import { CircleMarker, GeoJSON, MapContainer, Popup, TileLayer, WMSTileLayer, useMap, useMapEvents } from "react-leaflet";
import type { FeatureCollection } from "geojson";
import "leaflet/dist/leaflet.css";

type RiverPayload = FeatureCollection & { meta?: { matched: number; returned: number; truncated: boolean } };

type BWDBStation = { station_id: string; station_name: string; river: string; district: string; upazila: string; latitude: number; longitude: number; first_available: string; last_available: string };
type BWDBStationsPayload = { stations: BWDBStation[]; source_url: string; data_class: string; limitations: string[] };

type BoundaryPayload = {
  geojson: FeatureCollection;
  source: { name: string; level: string; units: number; boundaryYear: string; license: string };
};

function MapClick({ onSelect }: { onSelect: (p: { lat: number; lng: number }) => void }) {
  useMapEvents({
    click(e) {
      onSelect({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

function useBoundaryLayer(enabled: boolean, endpoint: string) {
  const [payload, setPayload] = useState<BoundaryPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || payload) return;
    let cancelled = false;
    fetch(endpoint)
      .then(async (response) => {
        if (!response.ok) throw new Error("Boundary data is temporarily unavailable.");
        return (await response.json()) as BoundaryPayload;
      })
      .then((result) => {
        if (!cancelled) {
          setPayload(result);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Boundary request failed.");
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, endpoint, payload]);

  return { payload, error };
}


function FAORiverLayer({ enabled }: { enabled: boolean }) {
  const map = useMap();
  const [data, setData] = useState<RiverPayload | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let controller: AbortController | null = null;
    const load = () => {
      controller?.abort();
      if (map.getZoom() < 9) {
        setData(null);
        return;
      }
      controller = new AbortController();
      const bounds = map.getBounds();
      const bbox = [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()].join(",");
      fetch(`/api/rivers?bbox=${encodeURIComponent(bbox)}&limit=2000`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("FAO river data is temporarily unavailable. Try a closer zoom level.");
          return (await response.json()) as RiverPayload;
        })
        .then((payload) => { if (!cancelled) setData(payload); })
        .catch((error: unknown) => {
          if (!cancelled && !(error instanceof Error && error.name === "AbortError")) {
            console.warn(error instanceof Error ? error.message : "River layer request failed.");
          }
        });
    };
    load();
    map.on("moveend", load);
    return () => {
      cancelled = true;
      controller?.abort();
      map.off("moveend", load);
    };
  }, [enabled, map]);

  if (!enabled || !data) return null;
  return (
    <GeoJSON
      data={data}
      style={{ color: "#287caa", weight: 1.7, opacity: 0.9 }}
      onEachFeature={(feature, layer) => {
        const properties = feature.properties ?? {};
        const id = properties.hyriv_id ?? properties.fid ?? "Unknown reach";
        const length = properties.length_km;
        const flow = properties.dis_av_cms;
        const regime = ["cls_a", "cls_b", "cls_c", "cls_d", "cls_e"]
          .map((key) => properties[key])
          .filter((value) => typeof value === "string")
          .join("/");
        layer.bindTooltip(
          `FAO reach ${String(id)}${typeof length === "number" ? ` · ${length.toFixed(1)} km` : ""}${typeof flow === "number" ? ` · long-term mean flow estimate ${flow.toFixed(2)} m³/s` : ""}${regime ? ` · source codes A–E: ${regime}` : ""}`,
          { sticky: true },
        );
      }}
    />
  );
}

function BWDBStationsLayer({ enabled }: { enabled: boolean }) {
  const [payload, setPayload] = useState<BWDBStationsPayload | null>(null);
  useEffect(() => {
    if (!enabled || payload) return;
    let cancelled = false;
    fetch("/api/hydrology/stations")
      .then(async (response) => {
        if (!response.ok) throw new Error("BWDB station metadata is unavailable.");
        return (await response.json()) as BWDBStationsPayload;
      })
      .then((result) => { if (!cancelled) setPayload(result); })
      .catch((error: unknown) => console.warn(error instanceof Error ? error.message : "BWDB station request failed."));
    return () => { cancelled = true; };
  }, [enabled, payload]);

  if (!enabled || !payload) return null;
  return <>
    {payload.stations.map((station) => (
      <CircleMarker key={station.station_id} center={[station.latitude, station.longitude]} radius={7} pathOptions={{ color: "#7b3fb2", weight: 2, fillColor: "#b78bd4", fillOpacity: 0.9 }}>
        <Popup>
          <strong>{station.station_name} · {station.station_id}</strong><br />
          {station.river} River · {station.district}<br />
          Data availability: {station.first_available} to {station.last_available}<br />
          <small>Availability metadata only. No measured discharge series is bundled. Check BWDB for missing years and data-access terms.</small><br />
          <a href={payload.source_url} target="_blank" rel="noreferrer">BWDB source page</a>
        </Popup>
      </CircleMarker>
    ))}
  </>;
}

export default function MapView({
  onSelect,
  showDivisions,
  showDistricts,
  showLandCover,
  showRivers,
  showLocalRivers,
  showHydroStations,
}: {
  onSelect: (p: { lat: number; lng: number }) => void;
  showDivisions: boolean;
  showDistricts: boolean;
  showLandCover: boolean;
  showRivers: boolean;
  showLocalRivers: boolean;
  showHydroStations: boolean;
}) {
  const divisions = useBoundaryLayer(showDivisions, "/api/boundaries/divisions");
  const districts = useBoundaryLayer(showDistricts, "/api/boundaries/districts");

  return (
    <MapContainer center={[23.8, 90.3]} zoom={7} minZoom={5} className="map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FAORiverLayer enabled={showLocalRivers} />
      <BWDBStationsLayer enabled={showHydroStations} />
      {showRivers && (
        <WMSTileLayer
          url="https://data.apps.fao.org/map/gsrv/gsrv1/aquamaps/ows"
          layers="river_network"
          format="image/png"
          transparent={true}
          version="1.3.0"
          attribution='River network: FAO AQUASTAT, Rivers (Global - edition 2026), CC BY 4.0'
          opacity={0.88}
        />
      )}
      {showLandCover && (
        <WMSTileLayer
          url="https://titiler.terrascope.be/wms"
          layers="WORLDCOVER_2021_MAP"
          format="image/png"
          transparent={true}
          version="1.3.0"
          attribution='© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium'
          opacity={0.72}
        />
      )}
      {showDivisions && divisions.payload && (
        <GeoJSON
          data={divisions.payload.geojson}
          style={{ color: "#1d7656", weight: 2, opacity: 0.9, fillColor: "#72b59a", fillOpacity: 0.06 }}
          onEachFeature={(feature, layer) => {
            const properties = feature.properties ?? {};
            const name = properties.shapeName ?? properties.shapeName_en ?? properties.NAME_1 ?? properties.name ?? "Division";
            layer.bindTooltip(String(name), { sticky: true });
          }}
        />
      )}
      {showDistricts && districts.payload && (
        <GeoJSON
          data={districts.payload.geojson}
          style={{ color: "#b66a36", weight: 1, opacity: 0.8, fillColor: "#e5a36e", fillOpacity: 0.015 }}
          onEachFeature={(feature, layer) => {
            const properties = feature.properties ?? {};
            const name = properties.shapeName ?? properties.shapeName_en ?? properties.NAME_2 ?? properties.name ?? "District";
            layer.bindTooltip(String(name), { sticky: true });
          }}
        />
      )}
      <MapClick onSelect={onSelect} />
    </MapContainer>
  );
}
