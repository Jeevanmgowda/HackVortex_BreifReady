import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Workspace · BriefReady",
  description: "Paste a client request and get a checked brief, a Clarity Score and the questions to send back.",
};

export default function WorkspaceLayout({ children }: LayoutProps<"/workspace">) {
  return children;
}
