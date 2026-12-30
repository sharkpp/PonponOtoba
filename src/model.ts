import type { Asobiba, Background, SoundItem, Spot } from "./types";
import { uid } from "./utils";
import { soundLabel } from "./builtin";

export const newBg = (): Background => ({
  type: "builtin",
  builtinId: "animals",
  color: "#bfe6ff",
  fit: "cover",
  focal: { x: 0.5, y: 0.5 },
  blob: null,
  fileName: "",
  aspect: 4 / 3,
});
export const newItem = (builtinId = "pon"): SoundItem => ({
  source: "builtin",
  builtinId,
  blob: null,
  fileName: "",
  volume: 80,
  pitch: 0,
});
export const newSpot = (
  name = "あたらしい場所",
  x = 0.5,
  y = 0.5,
  builtinId = "pon",
): Spot => ({
  id: uid(),
  name,
  kind: "range",
  shape: "circle",
  size: 0.22,
  marker: "faint",
  motion: "ripple",
  imageBlob: null,
  imageName: "",
  imageAspect: 1,
  pos: { common: { x, y }, portrait: { x, y }, landscape: { x, y } },
  enabled: { portrait: true, landscape: true },
  sounds: [newItem(builtinId)],
  variation: { mode: "fixed", overlap: true },
});
export const newAsobiba = (name = "あたらしいあそびば"): Asobiba => ({
  id: uid(),
  name,
  author: "",
  description: "",
  tags: [],
  licenseNote: "",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  orientation: "both",
  imageMode: "auto",
  backgrounds: { common: newBg(), portrait: newBg(), landscape: newBg() },
  spots: [newSpot("まんなか", 0.5, 0.55, "pon")],
});

export function itemLabel(item: SoundItem): string {
  if (item.source === "builtin") return soundLabel(item.builtinId);
  return item.fileName || (item.source === "mic" ? "録った声" : "ファイル");
}

export function seedSamples(): Asobiba[] {
  const a = newAsobiba("どうぶつ");
  a.author = "ぽんぽんおとば";
  a.description = "どうぶつをタッチすると鳴き声風の音が鳴ります。ねこ・いぬ・とり・かえる・うさぎの5か所。";
  a.tags = ["どうぶつ"];
  a.backgrounds.common.builtinId = "animals";
  a.spots = [
    newSpot("ねこ", 0.381, 0.603, "cat"),
    newSpot("いぬ", 0.556, 0.62, "dog"),
    newSpot("とり", 0.64, 0.42, "bird"),
    newSpot("かえる", 0.453, 0.787, "frog"),
    newSpot("うさぎ", 0.615, 0.797, "pin"),
  ];
  a.spots[4].sounds[0].pitch = 7;
  const b = newAsobiba("がっき");
  b.author = "ぽんぽんおとば";
  b.description = "おんぷをタッチすると音が鳴ります。まんなかは順番に音が変わります。";
  b.tags = ["がっき"];
  b.backgrounds.common.builtinId = "music";
  const mid = newSpot("おんぷ", 0.544, 0.44, "pon");
  mid.sounds = [newItem("pon"), newItem("pin"), newItem("marimba")];
  mid.variation.mode = "sequence";
  b.spots = [newSpot("あか", 0.4, 0.56, "drum"), mid, newSpot("むらさき", 0.656, 0.66, "bell")];
  const c = newAsobiba("のりもの");
  c.author = "ぽんぽんおとば";
  c.description = "バスをタッチすると、押すたび音が高くなります。";
  c.tags = ["のりもの"];
  c.backgrounds.common.builtinId = "vehicle";
  const bus = newSpot("バス", 0.5, 0.55, "horn");
  bus.size = 0.34;
  bus.variation.mode = "pitchup";
  c.spots = [bus];
  const d = newAsobiba("ぴあの");
  d.author = "ぽんぽんおとば";
  d.description = "けんばんをタッチすると、ドレミファソの音が鳴ります。";
  d.tags = ["がっき", "ぴあの"];
  d.backgrounds.common.builtinId = "piano";
  d.spots = ["ド", "レ", "ミ", "ファ", "ソ"].map((label, i) => {
    const sp = newSpot(label, 0.346 + i * 0.075, 0.583, "marimba");
    sp.shape = "rect";
    sp.size = 0.17;
    sp.marker = "none";
    sp.motion = "grow";
    sp.sounds[0].pitch = [-5, -3, -1, 0, 2][i];
    return sp;
  });
  const e = newAsobiba("おもちゃ");
  e.author = "ぽんぽんおとば";
  e.description = "まるをタッチすると音が鳴ります。小さい子向けのあそびばです。";
  e.tags = ["おもちゃ"];
  e.backgrounds.common.builtinId = "toy";
  e.spots = (
    [
      ["あか", 0.394, 0.5, "pop"],
      ["きいろ", 0.556, 0.447, "pon"],
      ["みどり", 0.65, 0.642, "bell"],
      ["あお", 0.425, 0.767, "drum"],
      ["むらさき", 0.594, 0.8, "pin"],
    ] as [string, number, number, string][]
  ).map(([label, x, y, snd]) => {
    const sp = newSpot(label, x, y, snd);
    sp.size = 0.27;
    sp.marker = "none";
    sp.motion = "grow";
    return sp;
  });
  const f = newAsobiba("がっきいろいろ");
  f.author = "ぽんぽんおとば";
  f.description = "いろんな楽器の音が鳴ります。たいこ・すず・まりんば・くらくしょん・ふえ・ぴん。";
  f.tags = ["がっき"];
  f.backgrounds.common.builtinId = "music";
  f.spots = (
    [
      ["たいこ", 0.375, 0.45, "drum"],
      ["すず", 0.5, 0.4, "bell"],
      ["まりんば", 0.625, 0.45, "marimba"],
      ["くらくしょん", 0.375, 0.68, "horn"],
      ["ふえ", 0.5, 0.73, "whistle"],
      ["ぴん", 0.625, 0.68, "pin"],
    ] as [string, number, number, string][]
  ).map(([label, x, y, snd]) => {
    const sp = newSpot(label, x, y, snd);
    sp.size = 0.2;
    return sp;
  });
  const all = [a, b, c, d, e, f];
  all.forEach((x, i) => {
    x.createdAt = new Date(Date.now() + i).toISOString();
  });
  return all;
}

export function normalizeAsobiba(a: Asobiba): Asobiba {
  for (const spot of a.spots || []) {
    spot.kind = spot.kind || "range";
    if (spot.imageBlob === undefined) spot.imageBlob = null;
    spot.imageName = spot.imageName || "";
    spot.imageAspect = spot.imageAspect || 1;
  }
  return a;
}
