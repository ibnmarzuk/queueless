import type { Industry } from "@/lib/types";

type P = { className?: string };
const base = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

export const IconHospital = ({ className }: P) => (<svg {...base} className={className}><path d="M4 21V7l8-4 8 4v14" /><path d="M12 9v6M9 12h6" /><path d="M9 21v-4h6v4" /></svg>);
export const IconBank = ({ className }: P) => (<svg {...base} className={className}><path d="M3 10 12 4l9 6" /><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8" /><path d="M3 21h18" /></svg>);
export const IconPhone = ({ className }: P) => (<svg {...base} className={className}><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></svg>);
export const IconGov = ({ className }: P) => (<svg {...base} className={className}><path d="M3 21h18M5 21V10M19 21V10M9 21v-5h6v5" /><path d="M12 3v4M12 3l4 1.5L12 6" /><path d="M3 10h18" /></svg>);
export const IconCap = ({ className }: P) => (<svg {...base} className={className}><path d="m2 9 10-5 10 5-10 5L2 9Z" /><path d="M6 11.5V16c0 1.2 2.7 3 6 3s6-1.8 6-3v-4.5" /><path d="M22 9v6" /></svg>);
export const IconPin = ({ className }: P) => (<svg {...base} className={className}><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>);
export const IconQr = ({ className }: P) => (<svg {...base} className={className}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h1" /></svg>);
export const IconUsers = ({ className }: P) => (<svg {...base} className={className}><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.8c1.8.7 3 2.3 3 5.2" /></svg>);
export const IconClock = ({ className }: P) => (<svg {...base} className={className}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>);
export const IconBell = ({ className }: P) => (<svg {...base} className={className}><path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>);
export const IconChart = ({ className }: P) => (<svg {...base} className={className}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>);
export const IconShield = ({ className }: P) => (<svg {...base} className={className}><path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6L12 3Z" /><path d="m9 12 2 2 4-4" /></svg>);
export const IconPhoneOff = IconPhone;
export const IconSignal = ({ className }: P) => (<svg {...base} className={className}><path d="M5 19v-3M10 19v-7M15 19V8M20 19V4" /></svg>);
export const IconCheck = ({ className }: P) => (<svg {...base} className={className}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>);
export const IconMenu = ({ className }: P) => (<svg {...base} className={className}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
export const IconBuilding = ({ className }: P) => (<svg {...base} className={className}><path d="M5 21V4h9v17M14 9h5v12M3 21h18" /><path d="M8 8h3M8 12h3M8 16h3" /></svg>);

export function IndustryIcon({ industry, className }: { industry: Industry; className?: string }) {
  const I = { healthcare: IconHospital, banking: IconBank, telecom: IconPhone, government: IconGov, education: IconCap }[industry];
  return <I className={className} />;
}
