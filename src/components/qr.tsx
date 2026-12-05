"use client";
import { QRCodeSVG } from "qrcode.react";

export function QR({ value, size = 160, label }: { value: string; size?: number; label: string }) {
  return <QRCodeSVG value={value} size={size} role="img" aria-label={label} marginSize={1} />;
}
export function PrintButton() {
  return <button onClick={() => window.print()} className="inline-flex min-h-11 items-center rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 print:hidden">Print posters</button>;
}
