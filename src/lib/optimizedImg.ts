import { getImageProps } from "next/image";
import { isUnoptimized } from "@/lib/homeContentData";

/**
 * `src` / `srcSet` / `sizes` for an admin-uploaded image of unknown
 * dimensions, rendered with a plain `<img>` (intrinsic sizing, no
 * letterboxing) but downloaded resized + WebP through the Next optimiser.
 *
 * Only same-origin paths (e.g. `/api/content/media/…`) and the allowed
 * Unsplash hosts can be optimised; anything else (`data:` URIs, other
 * hosts) is returned untouched so it still renders.
 */
export function optimizedImg(
  src: string | undefined | null,
  sizes: string,
): { src: string; srcSet?: string; sizes?: string } {
  if (!src) return { src: "" };
  if (isUnoptimized(src)) return { src };
  // width/height only seed the optimiser's size list — CSS decides layout.
  const { props } = getImageProps({ src, alt: "", width: 1200, height: 1200, sizes });
  return { src: props.src, srcSet: props.srcSet, sizes: props.sizes };
}
