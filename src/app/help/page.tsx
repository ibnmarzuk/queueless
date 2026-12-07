import type { Metadata } from "next";
import { HelpForm } from "@/components/help-form";
import { Page, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Help and support" };

export default function Help() {
  return (
    <Page narrow>
      <PageHeader eyebrow="Support" title="Help and support" sub="Something not working, or a question about your place in line? Tell us." />
      <HelpForm />
      <p className="mt-4 text-sm text-slate-700">Please do not include medical details, passwords or card numbers. For anything urgent, speak to the staff at the branch.</p>
    </Page>
  );
}
