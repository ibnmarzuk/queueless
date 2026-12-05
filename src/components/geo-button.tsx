"use client";
import { useState } from "react";
import { btnGhost } from "./ui";

// Optional GPS: fills hidden lat/lng fields and submits the search form. Manual search always works.
export function GeoButton() {
  const [msg, setMsg] = useState("");
  function locate(e: React.MouseEvent<HTMLButtonElement>) {
    const form = e.currentTarget.form!;
    if (!("geolocation" in navigator)) return setMsg("Location is not available on this device. Search by area instead.");
    setMsg("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        (form.elements.namedItem("lat") as HTMLInputElement).value = p.coords.latitude.toFixed(5);
        (form.elements.namedItem("lng") as HTMLInputElement).value = p.coords.longitude.toFixed(5);
        form.requestSubmit();
      },
      () => setMsg("Location permission was declined. You can still search by area or name."),
      { timeout: 8000, maximumAge: 60000 },
    );
  }
  return (
    <>
      <input type="hidden" name="lat" />
      <input type="hidden" name="lng" />
      <button type="button" onClick={locate} className={btnGhost}>Use my location</button>
      <p role="status" className="basis-full text-sm text-slate-700">{msg}</p>
    </>
  );
}
