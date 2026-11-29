"use client";
import { useEffect, useState } from "react";
import { GeoJSON, MapContainer, TileLayer, useMapEvents } from "react-leaflet";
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

export default function MapView({
  onSelect,
  showDivisions,
}: {
  onSelect: (p: { lat: number; lng: number }) => void;
  showDivisions: boolean;
}) {
  const [boundaries, setBoundaries] = useState<BoundaryPayload | null>(null);
  const [boundaryError, setBoundaryError] = useState<string | null>(null);

  useEffect(() => {
    if (!showDivisions || boundaries) return;
    let cancelled = false;
    fetch("/api/boundaries/divisions")
      .then(async (response) => {
        if (!response.ok) throw new Error("Division boundaries are temporarily unavailable.");
        return (await response.json()) as BoundaryPayload;
      })
      .then((payload) => {
        if (!cancelled) {
          setBoundaries(payload);
          setBoundaryError(null);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setBoundaryError(error instanceof Error ? error.message : "Boundary request failed.");
      });
    return () => {
      cancelled = true;
    };
  }, [showDivisions, boundaries]);

  return (
    <MapContainer center={[23.8, 90.3]} zoom={7} minZoom={5} className="map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {showDivisions && boundaries && (
        <GeoJSON
          data={boundaries.geojson}
          style={{ color: "#1d7656", weight: 2, opacity: 0.9, fillColor: "#72b59a", fillOpacity: 0.08 }}
          onEachFeature={(feature, layer) => {
            const properties = feature.properties ?? {};
            const name = properties.shapeName ?? properties.NAME_1 ?? properties.name ?? "Division";
            layer.bindTooltip(String(name), { sticky: true });
          }}
        />
      )}
      <MapClick onSelect={onSelect} />
    </MapContainer>
  );
}
