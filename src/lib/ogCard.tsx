/**
 * Shared layout for the 1200×630 share-preview images (`opengraph-image.tsx`).
 *
 * Brand rules: only the four brand hexes (from design-tokens) plus a black
 * alpha scrim over photos; the only font is Ananda Neptouch 2, loaded here and
 * set on every text node so Next's built-in default font never renders.
 * Headings must stay inside Ananda's glyph set (A–Z a–z 0–9 and `!? (),.`) —
 * no "&", apostrophes or dashes.
 *
 * Assets are read from /public at render time (not imported) to stay under the
 * ImageResponse bundle limit. No DB access: previews must survive a DB outage.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brand } from "@/lib/design-tokens";
import { OG_IMAGE_SIZE } from "@/lib/siteMetadata";

const FONT_NAME = "Ananda Neptouch 2";
/** Logo mark aspect (public/bhojpatra-logo1.png is 460×543). */
const LOGO_RATIO = 460 / 543;

function publicFile(path: string): Promise<Buffer> {
  return readFile(join(process.cwd(), "public", path));
}

async function dataUri(path: string, mime: string): Promise<string> {
  return `data:${mime};base64,${(await publicFile(path)).toString("base64")}`;
}

async function loadBrand() {
  const [font, logo] = await Promise.all([
    publicFile("ananda-neptouch-2.regular.ttf"),
    dataUri("bhojpatra-logo1.png", "image/png"),
  ]);
  return { font, logo };
}

/**
 * Split a heading into at most two lines of roughly equal length (word
 * boundaries only), so it stays inside the centre square that chat apps crop
 * to for small thumbnails (x 285–915 of 1200).
 */
export function balancedLines(heading: string): string[] {
  const words = heading.trim().split(/\s+/);
  if (words.length < 2) return [heading.trim()];
  let best = [heading.trim()];
  let bestLen = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const len = Math.max(a.length, b.length);
    if (len < bestLen) {
      bestLen = len;
      best = [a, b];
    }
  }
  return best;
}

/** One div per line (Satori does not flatten fragments or components here). */
function lines(heading: string): React.ReactElement[] {
  return balancedLines(heading).map((line) => (
    <div key={line} style={{ display: "flex", fontFamily: FONT_NAME }}>
      {line}
    </div>
  ));
}

function render(node: React.ReactElement, font: Buffer): ImageResponse {
  return new ImageResponse(node, {
    ...OG_IMAGE_SIZE,
    fonts: [{ name: FONT_NAME, data: font, weight: 400, style: "normal" }],
  });
}

/** Site-wide default card: red field, cream logo mark, cream Ananda heading. */
export async function brandCard(heading: string): Promise<ImageResponse> {
  const { font, logo } = await loadBrand();
  // Logo + two centred lines fit the centre 630×630 square (square thumbnails).
  const logoH = 300;
  return render(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: brand.red,
        fontFamily: FONT_NAME,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse needs a plain <img> */}
      <img src={logo} alt="" width={Math.round(logoH * LOGO_RATIO)} height={logoH} />
      <div
        style={{
          marginTop: 24,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          fontSize: 64,
          lineHeight: 1.1,
          color: brand.cream,
          fontFamily: FONT_NAME,
          textAlign: "center",
          maxWidth: 560,
        }}
      >
        {lines(heading)}
      </div>
    </div>,
    font,
  );
}

/** Landing-page card: hero photo (cover) with a red band holding logo + heading. */
export async function photoCard(opts: { photo: string; heading: string }): Promise<ImageResponse> {
  const mime = opts.photo.endsWith(".png") ? "image/png" : "image/jpeg";
  const [{ font, logo }, photo] = await Promise.all([loadBrand(), dataUri(opts.photo, mime)]);
  const { width, height } = OG_IMAGE_SIZE;
  const bandH = 190;
  // Logo + heading sit centred in the band, inside the centre square
  // (x 285–915) that chat apps crop to for small thumbnails.
  const logoH = 130;
  return render(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: brand.red,
        fontFamily: FONT_NAME,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse needs a plain <img> */}
      <img
        src={photo}
        alt=""
        width={width}
        height={height - bandH}
        style={{ position: "absolute", top: 0, left: 0, objectFit: "cover" }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          width: "100%",
          height: bandH,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: brand.red,
          borderTop: `6px solid ${brand.cream}`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse needs a plain <img> */}
        <img src={logo} alt="" width={Math.round(logoH * LOGO_RATIO)} height={logoH} />
        <div
          style={{
            marginLeft: 28,
            display: "flex",
            flexDirection: "column",
            fontSize: 54,
            lineHeight: 1.1,
            color: brand.cream,
            fontFamily: FONT_NAME,
            maxWidth: 470,
          }}
        >
          {lines(opts.heading)}
        </div>
      </div>
    </div>,
    font,
  );
}
