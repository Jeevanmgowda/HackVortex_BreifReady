import { expect, it } from "vitest";
import { whatsappHref } from "@/app/ClientLinkPanel";

it("opens WhatsApp with the client link in a ready-to-send message", () => {
  const url = "https://hack-vortex-breif-ready.vercel.app/b/0b6c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c2d";
  const href = whatsappHref(url);
  expect(href.startsWith("https://wa.me/?text=")).toBe(true);
  const text = decodeURIComponent(href.slice("https://wa.me/?text=".length));
  expect(text).toContain(url);
  expect(text).toMatch(/answer the few open questions and approve it/);
});
