"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import LocationProfile from "../components/LocationProfile";

const MapView = dynamic(() => import("../components/MapView"), { ssr: false });
const layers = [
  { name: "Administrative divisions", status: "LIVE" },
  { name: "District boundaries", status: "LIVE" },
  { name: "Land cover (ESA WorldCover 2021)", status: "LIVE" },
  { name: "Solar resource", status: "PLANNED" },
  { name: "Wind resource", status: "PLANNED" },
  { name: "Rivers & flow", status: "PLANNED" },
  { name: "Elevation", status: "PLANNED" },
  { name: "Land cover", status: "PLANNED" },
  { name: "Environmental sensitivity", status: "PLANNED" },
];

export default function Home() {
  const [active, setActive] = useState<string[]>(["Administrative divisions"]);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [name, setName] = useState("Untitled scenario");
  const [kind, setKind] = useState("Solar installation");

  return (
    <main className="shell">
      <header>
        <div><b>FIELDNOTE / CLIMATE LAB</b><small>GEOSPATIAL SCENARIO WORKBENCH</small></div>
        <span>PHASE 02 · DATA FOUNDATION</span>
      </header>
      <div className="workspace">
        <aside>
          <p className="eyebrow">WORKSPACE</p>
          <h1>Explore Bangladesh</h1>
          <h2>MAP LAYERS</h2>
          <p className="muted">Division and district boundaries plus ESA WorldCover land-cover visualization are available. Analytical raster downloads and other resource layers remain disabled until integrated and checked.</p>
          {layers.map((layer) => {
            const enabled = active.includes(layer.name);
            const available = layer.status === "LIVE";
            return (
              <button
                className={`layer ${!available ? "layer-disabled" : ""}`}
                key={layer.name}
                disabled={!available}
                aria-pressed={enabled}
                onClick={() => setActive((current) => enabled ? current.filter((item) => item !== layer.name) : [...current, layer.name])}
              >
                <span>{layer.name}<small className="layer-status">{layer.status}</small></span>
                <strong>{available ? (enabled ? "ON" : "OFF") : "SOON"}</strong>
              </button>
            );
          })}
          <h2>SCENARIO BUILDER</h2>
          <label>Scenario name<input value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label>Intervention<select value={kind} onChange={(event) => setKind(event.target.value)}>{["Solar installation", "Wind farm", "Hydroelectric dam", "Run-of-river hydro", "Tidal energy project", "Wetland restoration", "Urban greening"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <p className="coordinates">{point ? `${point.lat.toFixed(4)}° N, ${point.lng.toFixed(4)}° E` : "Click the map to select a location"}</p>
          <LocationProfile point={point} />
          <p className="muted">Scenario controls are a setup shell. No intervention model is run yet.</p>
        </aside>
        <section className="mapstage">
          <div className="maplabel">BANGLADESH / NATIONAL OVERVIEW <span>BASELINE · NO SIMULATION APPLIED</span></div>
          <MapView
            onSelect={setPoint}
            showDivisions={active.includes("Administrative divisions")}
            showDistricts={active.includes("District boundaries")}
            showLandCover={active.includes("Land cover (ESA WorldCover 2021)")}
          />
          <footer>© OpenStreetMap contributors · ADM1 divisions: geoBoundaries / Wikimedia Commons (2015, CC0 1.0) · ADM2 districts: geoBoundaries / BBS / OCHA ROAP (2020, CC BY 3.0 IGO)</footer>
        </section>
      </div>
    </main>
  );
}
