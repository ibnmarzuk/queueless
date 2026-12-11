export type Industry = "healthcare" | "banking" | "telecom" | "government" | "education";
export type TicketStatus =
  | "waiting" | "notified" | "called" | "serving" | "served" | "skipped" | "no_show" | "cancelled";
export type TicketSource = "remote" | "qr" | "walk_in";
export type TicketAction = "serving" | "served" | "skip" | "no_show" | "recall" | "cancel";

/** Most priority tickets that may wait at once per service for remote or QR joins (staff can always add more). */
export const PRIORITY_CAP = 5;

export const PRIORITY_REASONS: { value: string; label: string }[] = [
  { value: "elderly", label: "Elderly (65 or older)" },
  { value: "pregnant", label: "Pregnant" },
  { value: "disability", label: "Person with a disability" },
  { value: "urgent", label: "Urgent need" },
];
export const priorityLabel = (v: string | null | undefined) => PRIORITY_REASONS.find((r) => r.value === v)?.label ?? null;

export const INDUSTRIES: { value: Industry; label: string }[] = [
  { value: "healthcare", label: "Hospitals & clinics" },
  { value: "banking", label: "Banks" },
  { value: "telecom", label: "Telecom centres" },
  { value: "government", label: "Government centres" },
  { value: "education", label: "Universities" },
];

export interface BranchResult {
  branch_id: string;
  branch_name: string;
  organisation_name: string;
  industry: Industry;
  street_address: string;
  city: string;
  state: string;
  lga: string | null;
  postcode: string | null;
  postcode_match?: "exact" | "area" | "town" | null;
  distance_km: number | null;
  waiting: number;
  est_wait_minutes: number;
  is_open: boolean;
}

export interface ServiceInfo {
  id: string;
  name: string;
  prefix: string;
  waiting: number;
  est_wait_minutes: number;
  priority_lane?: boolean;
  fee?: number | null;
}

export interface BranchDetail extends BranchResult {
  services: ServiceInfo[];
  hours: string;
  lat?: number | null;
  lng?: number | null;
}

export interface SupportRequest {
  id: string; message: string; contact: string | null; ticket_ref: string | null; created_at: string; resolved: boolean;
}
export type SupportInput = { message: string; contact?: string; ticketRef?: string };

export type BillingStatus = "free" | "active" | "past_due" | "canceled";
export interface BillingInfo {
  plan: Plan; status: BillingStatus; renews_at: string | null; has_customer: boolean;
}
export interface ConnectInfo { has_account: boolean; ready: boolean }
export interface BillingPatch {
  plan?: Plan; status?: BillingStatus; customerId?: string | null; subscriptionId?: string | null; renewsAt?: string | null;
}

export type Role = "staff" | "org" | "admin";
export type OrgStatus = "pending" | "approved" | "suspended";
export type Plan = "pilot" | "starter" | "growth";

export interface Notification {
  id: string;
  ticket_id: string;
  text: string;
  kind: "joined" | "next" | "called" | "served" | "cancelled" | "info";
  at: string;
  read: boolean;
}

export interface Analytics {
  days: number;
  totals: {
    tickets: number; served: number; no_show: number; cancelled: number;
    completion_rate: number | null; no_show_rate: number | null;
    avg_wait_min: number | null; avg_service_min: number | null;
    avg_rating: number | null; ratings: number;
  };
  by_hour: { hour: number; tickets: number }[];
  by_day: { date: string; tickets: number }[];
  by_service: { name: string; tickets: number; avg_wait_min: number | null }[];
}

export interface BranchAdmin {
  id: string; name: string; state: string; city: string; lga: string | null; neighbourhood: string | null;
  street: string; postcode: string | null; lat: number | null; lng: number | null; phone: string | null;
  open: string; close: string; days: number[];
  services: { id: string; name: string; prefix: string; avg: number; active: boolean; max_waiting: number | null; priority_lane: boolean; fee: number | null }[];
  counters: { id: string; name: string }[];
}

export interface OrgSummary {
  id: string; name: string; industry: Industry; status: OrgStatus; plan: Plan; branches: number; created_at: string;
}

export interface TicketView {
  ticket_id: string;
  ticket_number: string;
  status: TicketStatus;
  queue_position: number | null;
  ahead: number | null;
  est_wait_minutes: number | null;
  service_name: string;
  branch_name: string;
  organisation_name: string;
  counter_name: string | null;
  created_at: string;
  checked_in: boolean;
  rated: boolean;
  priority: string | null;
}

export interface StaffTicket {
  id: string;
  ticket_number: string;
  status: TicketStatus;
  name: string;
  checked_in: boolean;
  source: TicketSource;
  counter_name: string | null;
  created_at: string;
  priority: string | null;
}

export interface StaffBoard {
  branch_name: string;
  organisation_name: string;
  counters: { id: string; name: string; active: TicketView | null }[];
  services: { id: string; name: string; prefix: string; waiting: number }[];
  tickets: StaffTicket[];
  stats: { waiting: number; served_today: number; avg_wait_minutes: number | null };
}

export class QueueError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

export const ERROR_TEXT: Record<string, string> = {
  priority_not_available: "Priority is not offered for this service.",
  priority_full: "The priority line is full right now. You can join the regular line instead.",
  message_too_short: "Please tell us a little more (at least 10 characters).",
  payment_failed: "The payment could not be completed. Nothing was charged.",
  fee_not_available: "This service cannot take online payments right now.",
  queue_full: "This queue is full right now. Please try again a little later.",
  already_in_queue: "You already have an active ticket for this service.",
  sign_in_required: "Please sign in to join a queue.",
  service_unavailable: "This service is not available right now.",
  branch_unavailable: "This branch is not available right now.",
  organisation_unavailable: "This organisation is not available yet.",
  not_authorised: "You are not allowed to do that.",
  invalid_input: "Please check the details and try again.",
  not_found: "That item could not be found.",
  walk_in_name_required: "Enter the customer's name.",
  queue_empty: "Nobody is waiting for this service.",
  not_waiting: "This ticket is no longer in the queue.",
  counter_busy: "Finish the current customer at this counter first.",
  counter_unavailable: "That counter is not available.",
  ticket_not_found: "Ticket not found.",
  bad_login: "That email or password is not correct.",
  locked: "Too many wrong attempts. Try again in 15 minutes.",
  weak_password: "Use at least 10 characters, different from the current one.",
  email_taken: "An account with that email already exists.",
};

export function errorText(e: unknown): string {
  const code = e instanceof QueueError ? e.code : e instanceof Error ? e.message : "";
  if (code.startsWith("invalid_transition")) return "That action is not possible for this ticket right now.";
  return ERROR_TEXT[code] ?? "Something went wrong. Please try again.";
}
