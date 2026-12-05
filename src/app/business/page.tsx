import type { Metadata } from "next";
import { BusinessForm } from "@/components/simple-form";
import { INDUSTRIES } from "@/lib/types";
import { registerBusinessAction } from "../actions";

export const metadata: Metadata = { title: "Register your organisation" };

export default function Business() {
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-3xl font-bold text-slate-900">Register your organisation</h1>
      <p className="text-slate-700">Tell us about your organisation. New organisations are reviewed by our team before they appear in the directory.</p>
      <BusinessForm action={registerBusinessAction} industries={INDUSTRIES} />
    </div>
  );
}
