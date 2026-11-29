"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import LocationProfile from "../components/LocationProfile";
const MapView = dynamic(() => import("../components/MapView"), { ssr: false });
const layers = ["Solar resource","Wind resource","Rivers & flow","Elevation","Land cover","Environmental sensitivity"];
export default function Home() {
  const [active,setActive] = useState<string[]>([]);
  const [point,setPoint] = useState<{lat:number;lng:number}|null>(null);
  const [name,setName] = useState("Untitled scenario");
  const [kind,setKind] = useState("Solar installation");
  return <main className="shell">
    <header><div><b>FIELDNOTE / CLIMATE LAB</b><small>GEOSPATIAL SCENARIO WORKBENCH</small></div><span>PHASE 02 · DATA FOUNDATION</span></header>
    <div className="workspace"><aside><p className="eyebrow">WORKSPACE</p><h1>Explore Bangladesh</h1>
      <h2>MAP LAYERS</h2><p className="muted">Layer controls are placeholders until verified spatial datasets are connected.</p>
      {layers.map(x=><button className="layer" key={x} onClick={()=>setActive(a=>a.includes(x)?a.filter(v=>v!==x):[...a,x])}><span>{x}</span><strong>{active.includes(x)?"ON":"OFF"}</strong></button>)}
      <h2>SCENARIO BUILDER</h2><label>Scenario name<input value={name} onChange={e=>setName(e.target.value)}/></label>
      <label>Intervention<select value={kind} onChange={e=>setKind(e.target.value)}>{["Solar installation","Wind farm","Hydroelectric dam","Run-of-river hydro","Tidal energy project","Wetland restoration","Urban greening"].map(x=><option key={x}>{x}</option>)}</select></label>
      <p className="coordinates">{point?point.lat.toFixed(4)+"° N, "+point.lng.toFixed(4)+"° E":"Click the map to select a location"}</p>
      <LocationProfile point={point}/>
      <p className="muted">Scenario controls are a setup shell. No intervention model is run yet.</p>
    </aside><section className="mapstage"><div className="maplabel">BANGLADESH / NATIONAL OVERVIEW <span>BASELINE · NO SIMULATION APPLIED</span></div><MapView onSelect={setPoint}/><footer>© OpenStreetMap contributors · NASA POWER point climatology available after location selection</footer></section></div>
  </main>;
}
