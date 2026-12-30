import { createContext, useContext, type ReactNode } from "react";
import type { Asobiba, LockMethod, Recording, Settings } from "./types";

export type Screen =
  | { name: "home" }
  | { name: "settings" }
  | { name: "play"; id: string }
  | { name: "recordings"; id: string }
  | { name: "editor"; id: string };

export interface AppContextValue {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  asobibas: Asobiba[];
  setAsobibas: (next: Asobiba[] | ((prev: Asobiba[]) => Asobiba[])) => void;
  recordings: Recording[];
  setRecordings: (next: Recording[] | ((prev: Recording[]) => Recording[])) => void;
  editMode: boolean;
  setEditMode: (v: boolean) => void;
  go: (screen: Screen) => void;
  toast: (msg: string) => void;
  openModal: (node: ReactNode) => void;
  closeModal: () => void;
  alertModal: (title: string, desc: string) => void;
  confirmModal: (title: string, desc: string, okLabel?: string) => Promise<boolean>;
  requireLock: (method: LockMethod, onOk: () => void) => void;
  pickFile: (accept: string) => Promise<File | null>;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("AppContext missing");
  return ctx;
}
