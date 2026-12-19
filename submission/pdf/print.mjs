// Prints product.html to BriefReady-Round3.pdf. Run from the repo root: node submission/pdf/print.mjs
import { chromium } from "@playwright/test";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(path.join(dir, "product.html")).href, { waitUntil: "networkidle" });
await page.pdf({
  path: path.join(dir, "BriefReady-Round3.pdf"),
  format: "A4",
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: "<span></span>",
  footerTemplate: `<div style="width:100%;font-family:Segoe UI,Arial,sans-serif;font-size:8px;color:#64748b;display:flex;justify-content:space-between;border-top:0.5px solid #e2e8f0;padding-top:4px;margin:0 17mm;width:calc(100% - 34mm)">
    <span>BriefReady: Round 3 product document</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,
  margin: { top: "18mm", bottom: "20mm", left: "17mm", right: "17mm" },
});
await browser.close();
