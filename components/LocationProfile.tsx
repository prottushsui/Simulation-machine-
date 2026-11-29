"use client";
import { useEffect, useState } from "react";

type Point = { lat:number; lng:number } | null;
type Row = { ALLSKY_SFC_SW_DWN:number|null; WS10M:number|null; T2M:number|null; PRECTOTCORR:number|null };
type Profile = { period:{start:number;end:number}; classification:string; units:Record<string,string>; monthly:Record<string,Row>; source:{name:string;url:string} };
const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export default function LocationProfile({ point }: { point:Point }) {
  const [profile,setProfile] = useState<Profile|null>(null);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  useEffect(() => {
    if (!point) { setProfile(null); setError(""); return; }
    const controller = new AbortController();
    setLoading(true); setError(""); setProfile(null);
    fetch(`/api/power?lat=${point.lat}&lon=${point.lng}`, { signal:controller.signal })
      .then(async r => { const body = await r.json(); if (!r.ok) throw new Error(body.error || "Data request failed"); return body as Profile; })
      .then(setProfile)
      .catch(e => { if (!(e instanceof Error) || e.name !== "AbortError") setError(e instanceof Error ? e.message : "Could not load NASA POWER data."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [point?.lat, point?.lng]);

  if (!point) return <div className="profile-empty">Choose a point on the map to request a monthly climate and solar-resource profile.</div>;
  if (loading) return <div className="profile-empty">Loading NASA POWER monthly profile…</div>;
  if (error) return <div className="profile-error">{error}</div>;
  if (!profile) return null;

  const rows = months.map((month,index) => ({ month, ...profile.monthly[String(index+1).padStart(2,"0")] }));
  const maxSolar = Math.max(0,...rows.map(r=>r.ALLSKY_SFC_SW_DWN ?? 0));
  const maxWind = Math.max(0,...rows.map(r=>r.WS10M ?? 0));
  return <section className="profile">
    <div className="profile-heading"><strong>LOCATION CLIMATOLOGY</strong><span>NASA POWER · {profile.period.start}–{profile.period.end}</span></div>
    <p className="profile-class">Gridded satellite / reanalysis-derived estimates · 20-year calendar-month means</p>
    <div className="profile-metric"><div><span>Solar irradiation</span><b>{rows[0].ALLSKY_SFC_SW_DWN ?? "—"} <small>kWh/m²/day · Jan</small></b></div><div><span>10 m wind speed</span><b>{rows[0].WS10M ?? "—"} <small>m/s · Jan</small></b></div></div>
    <div className="profile-chart-title">MONTHLY RESOURCE PATTERN</div>
    <div className="profile-bars">{rows.map(r=><div className="profile-bar-col" key={r.month} title={`${r.month}: solar ${r.ALLSKY_SFC_SW_DWN ?? "no data"}; wind ${r.WS10M ?? "no data"}`}><div className="bar-pair"><i className="solar-bar" style={{height:`${maxSolar ? (r.ALLSKY_SFC_SW_DWN ?? 0)/maxSolar*100 : 0}%`}}/><i className="wind-bar" style={{height:`${maxWind ? (r.WS10M ?? 0)/maxWind*100 : 0}%`}}/></div><span>{r.month}</span></div>)}</div>
    <div className="profile-legend"><span><i className="solar-key"/> Solar</span><span><i className="wind-key"/> Wind at 10 m</span></div>
    <div className="profile-table"><div className="profile-table-head"><span>MONTH</span><span>SOLAR</span><span>WIND</span><span>TEMP</span></div>{rows.map(r=><div className="profile-table-row" key={r.month}><span>{r.month}</span><span>{r.ALLSKY_SFC_SW_DWN ?? "—"}</span><span>{r.WS10M ?? "—"}</span><span>{r.T2M ?? "—"}°</span></div>)}</div>
    <a className="source-link" href={profile.source.url} target="_blank" rel="noreferrer">Source: NASA POWER ↗</a>
  </section>;
}
