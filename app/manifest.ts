import type { MetadataRoute } from "next";

// Installing BriefReady lets Android list it in the share sheet: share a WhatsApp message and it lands in the text box (app/share/route.ts).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BriefReady",
    short_name: "BriefReady",
    description: "Check a client request before you quote",
    start_url: "/",
    display: "standalone",
    background_color: "#080b14",
    theme_color: "#080b14",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    // POST keeps the client's message out of the URL and out of request logs.
    share_target: {
      action: "/share",
      method: "POST",
      enctype: "application/x-www-form-urlencoded",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}
