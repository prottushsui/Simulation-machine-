"use client";
import { MapContainer, TileLayer, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
function MapClick({ onSelect }: { onSelect: (p: {lat:number; lng:number}) => void }) {
  useMapEvents({ click(e) { onSelect({ lat: e.latlng.lat, lng: e.latlng.lng }); } });
  return null;
}
export default function MapView({ onSelect }: { onSelect: (p: {lat:number; lng:number}) => void }) {
  return <MapContainer center={[23.8,90.3]} zoom={7} minZoom={5} className="map">
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <MapClick onSelect={onSelect}/>
  </MapContainer>;
}
