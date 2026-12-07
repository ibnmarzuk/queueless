"use client";
import { useActionState } from "react";
import { joinAction, type FormState } from "@/app/actions";
import { PRIORITY_REASONS, type TicketSource } from "@/lib/types";
import { btnPrimary } from "./ui";

export function JoinButton({ serviceId, source = "remote", label = "Join queue", disabled, priorityLane }: {
  serviceId: string; source?: TicketSource; label?: string; disabled?: boolean; priorityLane?: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(joinAction.bind(null, serviceId, source), {});
  return (
    <form action={action} className="flex flex-col items-stretch gap-1 sm:items-end">
      {priorityLane && (
        <div className="text-left sm:text-right">
          <label htmlFor={`pr-${serviceId}`} className="block text-xs font-medium text-slate-700">Priority line <span className="font-normal">(staff may check)</span></label>
          <select id={`pr-${serviceId}`} name="priority" defaultValue="" className="mt-1 min-h-11 w-full rounded-2xl border border-black/10 bg-white px-3 text-sm text-slate-900">
            <option value="">No, join the regular line</option>
            {PRIORITY_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
      )}
      <button className={btnPrimary} disabled={pending || disabled} type="submit">{pending ? "Joining…" : label}</button>
      {state.error && <p role="alert" className="text-sm font-medium text-red-700">{state.error}</p>}
    </form>
  );
}
