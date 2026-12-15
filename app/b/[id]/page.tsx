import type { Metadata } from "next";
import { Suspense } from "react";
import ClientBrief from "./ClientBrief";

// Client briefs are private: keep them out of search results.
export const metadata: Metadata = { title: "Project brief · BriefReady", robots: { index: false, follow: false } };

export default function Page({ params }: PageProps<"/b/[id]">) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-muted" role="status">Loading the brief…</p>}>
      <ClientBrief params={params} />
    </Suspense>
  );
}
