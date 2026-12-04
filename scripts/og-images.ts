/**
 * Regenerate the landing pages' photo share cards:
 *   src/app/<route>/opengraph-image.jpg  (1200×630 JPEG, ≤ 300 KB)
 *   src/app/<route>/opengraph-image.alt.txt
 *
 * Usage (from the repo root):  npx tsx scripts/og-images.ts
 *
 * The card layout is `photoCard()` in src/lib/ogCard.tsx (ImageResponse →
 * PNG). A full-frame photo PNG is ~1.5 MB — too big for WhatsApp previews — so
 * the PNG is re-encoded as JPEG in the system Chrome (Playwright, already a
 * dev dependency; no extra packages). Edit OG_PAGES in src/lib/siteMetadata.ts
 * to change a heading or photo, then re-run this script and commit the files.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { photoCard } from "../src/lib/ogCard";
import { OG_PAGES, ogAlt } from "../src/lib/siteMetadata";

const MAX_BYTES = 300 * 1024;
const QUALITIES = [0.85, 0.8, 0.75, 0.7];

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  try {
    for (const p of OG_PAGES) {
      const png = Buffer.from(await (await photoCard(p)).arrayBuffer());
      let jpeg: Buffer | null = null;
      for (const q of QUALITIES) {
        const b64 = await page.evaluate(
          async ({ src, q }) => {
            const img = new Image();
            img.src = src;
            await img.decode();
            const c = document.createElement("canvas");
            c.width = img.width;
            c.height = img.height;
            c.getContext("2d")!.drawImage(img, 0, 0);
            return c.toDataURL("image/jpeg", q).split(",")[1];
          },
          { src: `data:image/png;base64,${png.toString("base64")}`, q },
        );
        jpeg = Buffer.from(b64, "base64");
        if (jpeg.length <= MAX_BYTES) break;
      }
      if (!jpeg || jpeg.length > MAX_BYTES) throw new Error(`${p.route}: JPEG still over 300 KB`);
      const dir = join(process.cwd(), "src", "app", p.route);
      writeFileSync(join(dir, "opengraph-image.jpg"), jpeg);
      writeFileSync(join(dir, "opengraph-image.alt.txt"), ogAlt(p.heading));
      console.log(`${p.route}: ${Math.round(jpeg.length / 1024)} KB`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
