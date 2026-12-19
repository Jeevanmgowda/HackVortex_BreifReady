import { describe, expect, it } from "vitest";
import { SHARE_KEY, sharePage, sharedText } from "../../lib/share";

const form = (o: Record<string, string>) => new Map(Object.entries(o));

describe("lib/share.ts", () => {
  it("takes WhatsApp's text, drops empty and repeated parts, and caps the length", () => {
    expect(sharedText(form({ title: "", text: "  Bhai website chahiye  " }))).toBe("Bhai website chahiye");
    expect(sharedText(form({ title: "Hi", text: "Hi", url: "https://x.in" }))).toBe("Hi\nhttps://x.in");
    expect(sharedText(form({ text: "a".repeat(6000) }))).toHaveLength(5000);
    expect(sharedText(new Map([["text", 5 as unknown as string]]))).toBe("");
  });

  it("hands the text over without letting it break out of the script", () => {
    const html = sharePage('</script><img src=x onerror=alert(1)>"\u2028');
    expect(html).not.toContain("</script><img");
    expect(html).toContain("\\u003c/script>");
    expect(html).toContain(SHARE_KEY);
    expect(html).toContain('location.replace("/")');
  });
});
