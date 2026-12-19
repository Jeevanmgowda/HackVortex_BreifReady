// Android share sheet -> BriefReady (manifest share_target). The text travels in the POST body, then sessionStorage, never the URL.
export const SHARE_KEY = "briefready-shared";
const MAX = 5000;

/** The shared message: WhatsApp sends it as `text`; other apps may add a title or link. */
export function sharedText(form: { get(name: string): unknown }): string {
  const part = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v.trim() : "";
  };
  return [...new Set([part("title"), part("text"), part("url")].filter(Boolean))].join("\n").slice(0, MAX);
}

/** A tiny page that hands the text to the main page and moves on. JSON is escaped so the text can't close the script tag. */
export function sharePage(text: string): string {
  const json = JSON.stringify(text).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  return `<!doctype html><meta charset="utf-8"><title>BriefReady</title><script>try{sessionStorage.setItem(${JSON.stringify(SHARE_KEY)},${json})}catch(e){}location.replace("/")</script>`;
}
