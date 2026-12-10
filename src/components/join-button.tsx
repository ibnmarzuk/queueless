"use client";
import { useActionState } from "react";
import { joinAction, payAndJoinAction, type FormState } from "@/app/actions";
import { PRIORITY_REASONS, type TicketSource } from "@/lib/types";
import { btnPrimary } from "./ui";

export function JoinButton({ serviceId, source = "remote", label = "Join queue", disabled, priorityLane, fee }: {
  serviceId: string; source?: TicketSource; label?: string; disabled?: boolean; priorityLane?: boolean; fee?: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>((fee ? payAndJoinAction : joinAction).bind(null, serviceId, source), {});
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
      <button className={btnPrimary} disabled={pending || disabled} type="submit">{pending ? (fee ? "Opening payment…" : "Joining…") : fee ? `Pay ${fee} and join` : label}</button>
      {fee && <p className="text-xs text-slate-700 sm:text-right">Pay online to skip the counter. You get your ticket straight after paying.</p>}
      {state.error && <p role="alert" className="text-sm font-medium text-red-700">{state.error}</p>}
    </form>
  );
}
