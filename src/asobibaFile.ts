import type { Asobiba, Background, Recording, RecordingManifest } from "./types";
import { zipRead, zipWrite, type ZipEntry } from "./zip";
import { newAsobiba, newBg, newItem, normalizeAsobiba } from "./model";

// .asobiba = zip with asobiba.json + images/ + sounds/ (+ recordings/).
// Identical layout to the single-HTML version.
const extOf = (name: string, type: string): string => {
  const m = /\.([a-z0-9]+)$/i.exec(name || "");
  if (m) return "." + m[1].toLowerCase();
  const map: Record<string, string> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "audio/wav": ".wav",
    "audio/mpeg": ".mp3",
    "audio/ogg": ".ogg",
    "audio/webm": ".webm",
    "audio/mp4": ".m4a",
  };
  return map[type] || ".bin";
};

export async function buildAsobibaFile(
  a: Asobiba,
  includeRecs: boolean,
  recordings: Recording[],
): Promise<Blob> {
  const entries: ZipEntry[] = [];
  const manifest = structuredClone(a) as Omit<Asobiba, "backgrounds"> & {
    backgrounds: Record<string, Omit<Background, "blob"> & { blob?: Blob | null }>;
  };
  const putBlob = async (blob: Blob, path: string) => {
    entries.push({ name: path, data: new Uint8Array(await blob.arrayBuffer()) });
  };
  for (const slot of ["common", "portrait", "landscape"] as const) {
    const bg = manifest.backgrounds[slot];
    if (bg.type === "image" && bg.blob) {
      const path = `images/bg-${slot}${extOf(bg.fileName, bg.blob.type)}`;
      await putBlob(bg.blob, path);
      bg.imageFile = path;
    }
    delete bg.blob;
  }
  for (let i = 0; i < manifest.spots.length; i++) {
    const spot = manifest.spots[i] as Omit<typeof manifest.spots[number], "imageBlob"> & {
      imageBlob?: Blob | null;
    };
    if (spot.kind === "image" && spot.imageBlob) {
      const path = `images/spot${i + 1}${extOf(spot.imageName, spot.imageBlob.type)}`;
      await putBlob(spot.imageBlob, path);
      spot.spotImageFile = path;
    }
    delete spot.imageBlob;
    for (let j = 0; j < spot.sounds.length; j++) {
      const item = spot.sounds[j] as Omit<typeof spot.sounds[number], "blob"> & { blob?: Blob | null };
      if (item.blob) {
        const path = `sounds/spot${i + 1}-${j + 1}${extOf(item.fileName, item.blob.type)}`;
        await putBlob(item.blob, path);
        item.soundFile = path;
      }
      delete item.blob;
    }
  }
  if (includeRecs) {
    const recs = recordings.filter((r) => r.asobibaId === a.id);
    manifest.recordings = [];
    for (const rec of recs) {
      const recManifest: RecordingManifest = {
        id: rec.id,
        name: rec.name,
        createdAt: rec.createdAt,
        duration: rec.duration,
        wavFile: `recordings/${rec.id}.wav`,
        events: [],
      };
      for (let k = 0; k < rec.events.length; k++) {
        const ev = structuredClone(rec.events[k]);
        const item = ev.item as Omit<typeof ev.item, "blob"> & { blob?: Blob | null };
        if (item.blob) {
          const path = `sounds/rec-${rec.id}-${k}${extOf(item.fileName, item.blob.type)}`;
          await putBlob(item.blob, path);
          item.soundFile = path;
        }
        delete item.blob;
        recManifest.events.push(ev);
      }
      await putBlob(rec.wavBlob, recManifest.wavFile);
      manifest.recordings.push(recManifest);
    }
  }
  manifest.format = "asobiba";
  manifest.formatVersion = 1;
  entries.unshift({
    name: "asobiba.json",
    data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
  });
  return zipWrite(entries);
}

export async function readAsobibaFile(
  file: Blob,
): Promise<{ entries: Map<string, Uint8Array>; manifest: Asobiba }> {
  const entries = await zipRead(file);
  const jsonBytes = entries.get("asobiba.json");
  if (!jsonBytes) throw new Error("asobiba.json が入っていません");
  const manifest = JSON.parse(new TextDecoder().decode(jsonBytes)) as Asobiba;
  if (manifest.format !== "asobiba" || !manifest.name || !Array.isArray(manifest.spots)) {
    throw new Error("あそびばのファイルではありません");
  }
  return { entries, manifest };
}

export async function materializeAsobiba(
  manifest: Asobiba,
  entries: Map<string, Uint8Array>,
): Promise<Asobiba> {
  const a: Asobiba = { ...newAsobiba(manifest.name), ...manifest };
  delete a.format;
  delete a.formatVersion;
  delete a.recordings;
  a.backgrounds = Object.assign(
    { common: newBg(), portrait: newBg(), landscape: newBg() },
    manifest.backgrounds || {},
  );
  for (const slot of ["common", "portrait", "landscape"] as const) {
    const bg = a.backgrounds[slot];
    if (bg.imageFile) {
      const data = entries.get(bg.imageFile);
      if (!data) throw new Error(`背景画像 ${bg.imageFile} が入っていません`);
      bg.blob = new Blob([data as BlobPart]);
      bg.type = "image";
      delete bg.imageFile;
      const url = URL.createObjectURL(bg.blob);
      bg.aspect = await new Promise<number>((res) => {
        const img = new Image();
        img.onload = () => {
          res(img.naturalWidth / img.naturalHeight);
          URL.revokeObjectURL(url);
        };
        img.onerror = () => res(4 / 3);
        img.src = url;
      });
    }
  }
  for (const spot of a.spots) {
    if (spot.spotImageFile) {
      const data = entries.get(spot.spotImageFile);
      if (!data) throw new Error(`場所の画像 ${spot.spotImageFile} が入っていません`);
      spot.imageBlob = new Blob([data as BlobPart]);
      spot.kind = "image";
      delete spot.spotImageFile;
    }
    spot.sounds = spot.sounds?.length ? spot.sounds : [newItem("pon")];
    for (const item of spot.sounds) {
      if (item.soundFile) {
        const data = entries.get(item.soundFile);
        if (!data) throw new Error(`音 ${item.soundFile} が入っていません`);
        item.blob = new Blob([data as BlobPart]);
        delete item.soundFile;
      }
    }
  }
  return normalizeAsobiba(a);
}
