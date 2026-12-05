"use client";
import { useActionState } from "react";
import { joinAction, type FormState } from "@/app/actions";
import type { TicketSource } from "@/lib/types";
import { btnPrimary } from "./ui";

export function JoinButton({ serviceId, source = "remote", label = "Join queue", disabled }: {
  serviceId: string; source?: TicketSource; label?: string; disabled?: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(joinAction.bind(null, serviceId, source), {});
  return (
    <form action={action} className="flex flex-col items-stretch gap-1 sm:items-end">
      <button className={btnPrimary} disabled={pending || disabled} type="submit">{pending ? "Joining…" : label}</button>
      {state.error && <p role="alert" className="text-sm font-medium text-red-700">{state.error}</p>}
    </form>
  );
}
