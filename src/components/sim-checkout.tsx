import type { ReactNode } from "react";

// A card-checkout screen for simulated payment mode. It is styled like a typical hosted card checkout so the
// payment flow can be demonstrated without a payment-provider account. It is NOT a real payment page:
// the card fields have no names, so nothing typed or shown here is ever submitted anywhere.
export function SimCheckout({ merchant, title, amount, per, lines, payLabel, action, backHref, backLabel }: {
  merchant: string; title: string; amount: string; per?: string;
  lines: { label: string; value: string }[]; payLabel: string;
  action: () => Promise<void>; backHref: string; backLabel: string;
}): ReactNode {
  const field = "mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-base text-slate-900";
  return (
    <div className="mx-auto grid min-h-[80vh] w-full max-w-5xl overflow-hidden rounded-3xl border border-black/10 bg-white shadow-xl md:grid-cols-2">
      <section aria-label="Order summary" className="flex flex-col gap-6 bg-slate-50 p-6 sm:p-10">
        <a href={backHref} className="inline-flex min-h-11 items-center text-sm font-semibold text-slate-700 hover:underline">← {backLabel}</a>
        <div>
          <p className="text-sm font-medium text-slate-700">Pay {merchant}</p>
          <p className="mt-1 text-4xl font-extrabold tracking-tight text-slate-900">{amount}{per && <span className="ml-1 text-base font-medium text-slate-700">{per}</span>}</p>
          <p className="mt-2 text-slate-800">{title}</p>
        </div>
        <dl className="space-y-2 border-t border-slate-200 pt-4 text-sm">
          {lines.map((l) => <div key={l.label} className="flex justify-between gap-4"><dt className="text-slate-700">{l.label}</dt><dd className="font-semibold text-slate-900">{l.value}</dd></div>)}
        </dl>
        <p className="mt-auto rounded-2xl bg-amber-100 p-3 text-sm font-semibold text-amber-900">SIMULATED PAYMENT. This is a demonstration page. No card is used and no money moves.</p>
      </section>
      <section aria-label="Payment details" className="p-6 sm:p-10">
        <h1 className="text-xl font-bold text-slate-900">Pay with card</h1>
        <form action={action} className="mt-5 space-y-4">
          <div><label htmlFor="sc-email" className="text-sm font-medium text-slate-800">Email</label><input id="sc-email" readOnly defaultValue="demo@example.com" className={field} /></div>
          <div>
            <label htmlFor="sc-card" className="text-sm font-medium text-slate-800">Card information <span className="font-normal text-slate-700">(test card)</span></label>
            <input id="sc-card" readOnly defaultValue="4242 4242 4242 4242" inputMode="numeric" autoComplete="off" className={`${field} rounded-b-none`} />
            <div className="grid grid-cols-2">
              <input aria-label="Expiry date" readOnly defaultValue="12 / 34" autoComplete="off" className={`${field} mt-0 rounded-t-none rounded-br-none border-t-0`} />
              <input aria-label="Security code" readOnly defaultValue="123" autoComplete="off" className={`${field} mt-0 rounded-t-none rounded-bl-none border-l-0 border-t-0`} />
            </div>
          </div>
          <div><label htmlFor="sc-name" className="text-sm font-medium text-slate-800">Name on card</label><input id="sc-name" readOnly defaultValue="Demo Customer" className={field} /></div>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-indigo-700 px-4 text-base font-semibold text-white hover:bg-indigo-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700">{payLabel}</button>
          <p className="text-center text-xs text-slate-700">Test details are filled in for you. Never enter a real card number on a demonstration page.</p>
        </form>
      </section>
    </div>
  );
}
