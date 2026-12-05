// Google Maps embed + directions link. Needs no API key: uses Google's public embed and directions URLs.
export function BranchMap({ name, lat, lng, address }: { name: string; lat?: number | null; lng?: number | null; address: string }) {
  const place = lat != null && lng != null ? `${lat},${lng}` : address;
  const embed = `https://www.google.com/maps?q=${encodeURIComponent(place)}&z=16&output=embed`;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`;
  return (
    <section aria-labelledby="map" className="mt-4 overflow-hidden rounded-3xl border border-black/5 bg-white shadow-[0_8px_24px_-12px_rgba(14,31,23,0.15)]">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <h2 id="map" className="font-display text-xl font-bold text-ink">Find us</h2>
        <a href={directions} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 py-2 text-sm font-semibold text-white hover:bg-teal-900">Get directions in Google Maps<span className="sr-only"> to {name} (opens in a new tab)</span></a>
      </div>
      <iframe title={`Map showing ${name}`} src={embed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-72 w-full border-0 sm:h-80" />
    </section>
  );
}
