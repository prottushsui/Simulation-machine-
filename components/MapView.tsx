"use client";
import { useEffect, useState } from "react";
import { GeoJSON, MapContainer, TileLayer, WMSTileLayer, useMapEvents } from "react-leaflet";
import type { FeatureCollection } from "geojson";
import "leaflet/dist/leaflet.css";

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

export default function MapView({
  onSelect,
  showDivisions,
  showDistricts,
  showLandCover,
  showRivers,
}: {
  onSelect: (p: { lat: number; lng: number }) => void;
  showDivisions: boolean;
  showDistricts: boolean;
  showLandCover: boolean;
  showRivers: boolean;
}) {
  const divisions = useBoundaryLayer(showDivisions, "/api/boundaries/divisions");
  const districts = useBoundaryLayer(showDistricts, "/api/boundaries/districts");

  return (
    <MapContainer center={[23.8, 90.3]} zoom={7} minZoom={5} className="map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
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
