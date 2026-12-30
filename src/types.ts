// Data model. Shapes are identical to the pre-React single-HTML version so
// existing IndexedDB records and .asobiba files keep loading unchanged.
export type Orient = "portrait" | "landscape";
export type Orientation = Orient | "both";
export type LockMethod = "none" | "kuku" | "pin";

export interface Settings {
  homeLock: LockMethod;
  editLock: LockMethod;
  pinHash: string;
  recDisplay: "normal" | "mini";
  recIdleSec: number;
}

export interface Background {
  type: "builtin" | "image" | "color";
  builtinId: string;
  color: string;
  fit: "cover" | "contain";
  focal: { x: number; y: number };
  blob: Blob | null;
  fileName: string;
  aspect: number;
  /** only present inside an .asobiba manifest */
  imageFile?: string;
}

export interface SoundItem {
  source: "builtin" | "file" | "mic";
  builtinId: string;
  blob: Blob | null;
  fileName: string;
  volume: number;
  pitch: number;
  /** only present inside an .asobiba manifest */
  soundFile?: string;
}

export type VariationMode = "fixed" | "sequence" | "random" | "pitchup" | "position";

export interface Spot {
  id: string;
  name: string;
  kind: "range" | "image";
  shape: "circle" | "rect";
  size: number;
  marker: "none" | "faint" | "clear";
  motion: string;
  imageBlob: Blob | null;
  imageName: string;
  imageAspect: number;
  /** only present inside an .asobiba manifest */
  spotImageFile?: string;
  pos: Record<"common" | Orient, { x: number; y: number }>;
  enabled: Record<Orient, boolean>;
  sounds: SoundItem[];
  variation: { mode: VariationMode; overlap: boolean };
}

export interface Asobiba {
  id: string;
  name: string;
  author: string;
  description: string;
  tags: string[];
  licenseNote: string;
  createdAt: string;
  updatedAt: string;
  orientation: Orientation;
  imageMode: "auto" | "per";
  backgrounds: Record<"common" | Orient, Background>;
  spots: Spot[];
  /** only present inside an .asobiba manifest */
  format?: string;
  formatVersion?: number;
  recordings?: RecordingManifest[];
}

export interface RecEvent {
  t: number;
  spotId: string;
  item: SoundItem;
  pitchMul: number;
}

export interface Recording {
  id: string;
  asobibaId: string;
  name: string;
  createdAt: string;
  events: RecEvent[];
  wavBlob: Blob;
  duration: number;
}

export interface RecordingManifest {
  id: string;
  name: string;
  createdAt: string;
  duration: number;
  wavFile: string;
  events: RecEvent[];
}
