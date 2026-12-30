import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppContext, type AppContextValue, type Screen } from "./context";
import type { Asobiba, LockMethod, Recording, Settings } from "./types";
import {
  SAMPLES_KEY,
  dbAllAsobiba,
  dbAllRecordings,
  dbPutAsobiba,
  loadSettings,
  openDB,
  saveSettings,
} from "./db";
import { normalizeAsobiba, seedSamples } from "./model";
import { KukuLock, PinLock } from "./components/modals";
import Home from "./screens/Home";
import SettingsScreen from "./screens/Settings";
import Play from "./screens/Play";
import Recordings from "./screens/Recordings";
import Editor from "./screens/Editor";

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [asobibas, setAsobibas] = useState<Asobiba[]>([]);
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [modal, setModal] = useState<ReactNode>(null);
  const [toastMsg, setToastMsg] = useState("");
  const [toastShow, setToastShow] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const fileResolve = useRef<((f: File | null) => void) | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    (async () => {
      try {
        await openDB();
        let list = (await dbAllAsobiba())
          .map(normalizeAsobiba)
          .sort((x, y) => x.createdAt.localeCompare(y.createdAt));
        const recs = await dbAllRecordings();
        if (list.length === 0) {
          list = seedSamples();
          for (const a of list) await dbPutAsobiba(a);
          localStorage.setItem(SAMPLES_KEY, "2");
        } else if (localStorage.getItem(SAMPLES_KEY) !== "2") {
          // Add new samples once; refresh the animal sample's spots.
          const samples = seedSamples();
          for (const sample of samples) {
            const existing = list.find((x) => x.name === sample.name);
            if (!existing) {
              list.push(sample);
              await dbPutAsobiba(sample);
            } else if (sample.name === "どうぶつ" && existing.author === "ぽんぽんおとば") {
              existing.spots = sample.spots;
              existing.description = sample.description;
              await dbPutAsobiba(existing);
            }
          }
          list.sort((x, y) => x.createdAt.localeCompare(y.createdAt));
          localStorage.setItem(SAMPLES_KEY, "2");
        }
        setAsobibas(list);
        setRecordings(recs);
      } catch (e) {
        console.warn("IndexedDB unavailable", e);
        setAsobibas(seedSamples());
      }
    })();
  }, []);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastShow(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastShow(false), 2600);
  }, []);

  const openModal = useCallback((node: ReactNode) => setModal(node), []);
  const closeModal = useCallback(() => setModal(null), []);

  const alertModal = useCallback(
    (title: string, desc: string) => {
      setModal(
        <>
          <h2>{title}</h2>
          <p className="desc">{desc}</p>
          <button className="btn block" id="mOk" onClick={() => setModal(null)}>
            OK
          </button>
        </>,
      );
    },
    [],
  );

  const confirmModal = useCallback((title: string, desc: string, okLabel = "OK") => {
    return new Promise<boolean>((res) => {
      setModal(
        <>
          <h2>{title}</h2>
          <p className="desc">{desc}</p>
          <div className="btnrow">
            <button className="btn ghost" id="mNo" onClick={() => { setModal(null); res(false); }}>
              やめる
            </button>
            <button className="btn" id="mYes" onClick={() => { setModal(null); res(true); }}>
              {okLabel}
            </button>
          </div>
        </>,
      );
    });
  }, []);

  const requireLock = useCallback(
    (method: LockMethod, onOk: () => void) => {
      if (method === "none" || !method) {
        onOk();
        return;
      }
      if (method === "pin" && !settingsRef.current.pinHash) {
        toast("PINが未設定なので、九九で確認します");
        setModal(<KukuLock onOk={onOk} />);
        return;
      }
      if (method === "kuku") {
        setModal(<KukuLock onOk={onOk} />);
        return;
      }
      setModal(<PinLock onOk={onOk} />);
    },
    [toast],
  );

  const pickFile = useCallback((accept: string) => {
    return new Promise<File | null>((res) => {
      const fp = fileRef.current;
      if (!fp) {
        res(null);
        return;
      }
      fp.value = "";
      fp.accept = accept;
      fileResolve.current = res;
      fp.click();
    });
  }, []);

  const value: AppContextValue = useMemo(
    () => ({
      settings,
      updateSettings: (patch) => {
        setSettings((prev) => {
          const next = { ...prev, ...patch };
          saveSettings(next);
          return next;
        });
      },
      asobibas,
      setAsobibas,
      recordings,
      setRecordings,
      editMode,
      setEditMode,
      go: setScreen,
      toast,
      openModal,
      closeModal,
      alertModal,
      confirmModal,
      requireLock,
      pickFile,
    }),
    [settings, asobibas, recordings, editMode, toast, openModal, closeModal,
      alertModal, confirmModal, requireLock, pickFile],
  );

  const current =
    screen.name === "play" || screen.name === "recordings" || screen.name === "editor"
      ? asobibas.find((a) => a.id === screen.id)
      : undefined;

  return (
    <AppContext.Provider value={value}>
      {screen.name === "home" && <Home />}
      {screen.name === "settings" && <SettingsScreen />}
      {screen.name === "play" && current && <Play key={current.id} a={current} />}
      {screen.name === "recordings" && current && <Recordings a={current} />}
      {screen.name === "editor" && current && <Editor key={current.id} initial={current} />}
      {modal && (
        <div id="modalRoot">
          <div className="overlay">
            <div className="sheet">{modal}</div>
          </div>
        </div>
      )}
      <div id="toast" className={toastShow ? "show" : ""}>
        {toastMsg}
      </div>
      <input
        type="file"
        id="filePicker"
        ref={fileRef}
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0] || null;
          fileResolve.current?.(f);
          fileResolve.current = null;
        }}
      />
    </AppContext.Provider>
  );
}
