import { sharePage, sharedText } from "@/lib/share";

export async function POST(request: Request) {
  let text = "";
  try {
    text = sharedText(await request.formData());
  } catch {
    // Not a form; open the app empty.
  }
  return new Response(sharePage(text), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

export function GET(request: Request) {
  return Response.redirect(new URL("/", request.url), 303);
}
