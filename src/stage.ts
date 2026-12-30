import type { Asobiba, Background, Orient, Spot } from "./types";
import { clamp, uid } from "./utils";

const objURLs = new WeakMap<Blob, string>();
export function blobURL(blob: Blob): string {
  let url = objURLs.get(blob);
  if (!url) {
    url = URL.createObjectURL(blob);
    objURLs.set(blob, url);
  }
  return url;
}

export function bgSlot(a: Asobiba, orient: Orient): "common" | Orient {
  return a.orientation === "both" && a.imageMode === "per" ? orient : "common";
}
export function bgFor(a: Asobiba, orient: Orient): Background {
  return a.backgrounds[bgSlot(a, orient)];
}

/** Displayed image rect inside the stage (spots use image coordinates). */
export function imageRect(bg: Background, stageW: number, stageH: number) {
  if (bg.type === "color") return { x: 0, y: 0, w: stageW, h: stageH };
  const aspect = bg.aspect || 4 / 3;
  const stageAspect = stageW / stageH;
  let w: number, h: number;
  if (bg.fit === "contain") {
    if (aspect > stageAspect) { w = stageW; h = stageW / aspect; }
    else { h = stageH; w = stageH * aspect; }
  } else {
    if (aspect > stageAspect) { h = stageH; w = stageH * aspect; }
    else { w = stageW; h = stageW / aspect; }
  }
  const fx = bg.focal?.x ?? 0.5;
  const fy = bg.focal?.y ?? 0.5;
  return { x: (stageW - w) * fx, y: (stageH - h) * fy, w, h };
}

export function spotPos(a: Asobiba, spot: Spot, orient: Orient) {
  if (a.orientation === "both" && a.imageMode === "per") {
    return spot.pos[orient] || spot.pos.common;
  }
  return spot.pos.common;
}

export function spotScreenPos(
  a: Asobiba,
  spot: Spot,
  orient: Orient,
  stageW: number,
  stageH: number,
) {
  const bg = bgFor(a, orient);
  const r = imageRect(bg, stageW, stageH);
  const p = spotPos(a, spot, orient);
  return { x: r.x + p.x * r.w, y: r.y + p.y * r.h, rect: r };
}

export function spotDims(spot: Spot, stageW: number, stageH: number) {
  const d = spot.size * Math.min(stageW, stageH);
  if (spot.kind === "image") return { w: d, h: d / (spot.imageAspect || 1) };
  return { w: d, h: d };
}

/* Alpha hit test for image spots: transparent pixels do not count. */
const alphaCache = new Map<string, Promise<{ data: Uint8ClampedArray; w: number; h: number } | null>>();
const blobIds = new WeakMap<Blob, string>();
function spotAlpha(blob: Blob) {
  let id = blobIds.get(blob);
  if (!id) {
    id = uid();
    blobIds.set(blob, id);
  }
  const key = blob.size + ":" + id;
  const cached = alphaCache.get(key);
  if (cached) return cached;
  const promise = (async () => {
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, 256 / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const cx = cv.getContext("2d", { willReadFrequently: true })!;
    cx.drawImage(bmp, 0, 0, w, h);
    return { data: cx.getImageData(0, 0, w, h).data, w, h };
  })().catch(() => null);
  alphaCache.set(key, promise);
  return promise;
}

export async function spotHit(
  spot: Spot,
  dx: number,
  dy: number,
  stageW: number,
  stageH: number,
): Promise<boolean> {
  const { w, h } = spotDims(spot, stageW, stageH);
  if (spot.kind === "image" && spot.imageBlob) {
    const rx = dx / w + 0.5;
    const ry = dy / h + 0.5;
    if (rx < 0 || rx > 1 || ry < 0 || ry > 1) return false;
    const alpha = await spotAlpha(spot.imageBlob);
    if (!alpha) return true;
    const px = clamp(Math.floor(rx * alpha.w), 0, alpha.w - 1);
    const py = clamp(Math.floor(ry * alpha.h), 0, alpha.h - 1);
    return alpha.data[(py * alpha.w + px) * 4 + 3] > 20;
  }
  if (spot.shape === "rect") return Math.abs(dx) <= w / 2 && Math.abs(dy) <= h / 2;
  return dx * dx + dy * dy <= (w / 2) * (w / 2);
}

export const orientOf = (): Orient =>
  window.innerWidth >= window.innerHeight ? "landscape" : "portrait";
