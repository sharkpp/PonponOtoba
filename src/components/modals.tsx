import { useMemo, useState } from "react";
import type { Asobiba, Orientation, RecEvent, Recording } from "../types";
import { useApp } from "../context";
import { fmtDate, downloadBlob, shareBlob, uid } from "../utils";
import { pinHashOf, dbPutAsobiba, dbPutRecording } from "../db";
import { BUILTIN_BGS, bgDataURL } from "../builtin";
import { newAsobiba } from "../model";
import { buildAsobibaFile, materializeAsobiba, readAsobibaFile } from "../asobibaFile";
import { playItem, renderRecording } from "../audio";
import { blobURL, orientOf } from "../stage";
import { BgView, Seg } from "./ui";
import { IconDownload, IconShare } from "./icons";

/* ===== info ===== */
export function InfoModal({ a }: { a: Asobiba }) {
  const { closeModal } = useApp();
  const tags = (a.tags || []).filter(Boolean);
  return (
    <>
      <h2>{a.name}</h2>
      {a.author && (
        <p className="desc" style={{ marginBottom: 6 }}>作成者：{a.author}</p>
      )}
      {a.description && <p className="desc">{a.description}</p>}
      {tags.length > 0 && (
        <p>
          {tags.map((t) => (
            <span key={t} className="tag">{t}</span>
          ))}
        </p>
      )}
      {a.licenseNote && <p className="desc">利用条件：{a.licenseNote}</p>}
      <p className="desc" style={{ fontSize: 13 }}>
        作成 {fmtDate(a.createdAt)}／更新 {fmtDate(a.updatedAt)}
      </p>
      <button className="btn teal block" id="mClose" onClick={closeModal}>とじる</button>
    </>
  );
}

/* ===== lock ===== */
export function KukuLock({ onOk }: { onOk: () => void }) {
  const { closeModal } = useApp();
  const [round, setRound] = useState(0);
  const [shake, setShake] = useState(false);
  const { a, b, list } = useMemo(() => {
    void round;
    const a = 2 + Math.floor(Math.random() * 8);
    const b = 2 + Math.floor(Math.random() * 8);
    const ans = a * b;
    const cands = new Set([ans]);
    while (cands.size < 9) {
      const v = ans + (Math.floor(Math.random() * 25) - 12);
      if (v > 0 && v !== ans) cands.add(v);
    }
    return { a, b, list: [...cands].sort(() => Math.random() - 0.5) };
  }, [round]);
  return (
    <div className={shake ? "shake" : ""}>
      <h2>おうちの人にきいてね</h2>
      <div className="kukuQ">{a} × {b} = ?</div>
      <div className="kukuGrid">
        {list.map((v) => (
          <button
            key={v}
            data-v={v}
            onClick={() => {
              if (v === a * b) {
                closeModal();
                onOk();
              } else {
                setShake(true);
                setTimeout(() => {
                  setShake(false);
                  setRound((r) => r + 1);
                }, 420);
              }
            }}
          >
            {v}
          </button>
        ))}
      </div>
      <p style={{ margin: "18px 0 0" }}>
        <button id="mCancel" style={{ color: "var(--muted)", fontSize: 16 }} onClick={closeModal}>
          やめる
        </button>
      </p>
    </div>
  );
}

export function PinLock({ onOk }: { onOk: () => void }) {
  const { closeModal, settings } = useApp();
  const [pin, setPin] = useState("");
  const [shake, setShake] = useState(false);
  const press = (v: string) => {
    let next = pin;
    if (v === "⌫") next = pin.slice(0, -1);
    else if (pin.length < 8) next = pin + v;
    if (next.length >= 4 && pinHashOf(next) === settings.pinHash) {
      closeModal();
      onOk();
      return;
    }
    if (next.length >= 8) {
      setShake(true);
      setTimeout(() => {
        setShake(false);
        setPin("");
      }, 420);
      setPin(next);
      return;
    }
    setPin(next);
  };
  return (
    <div className={shake ? "shake" : ""}>
      <h2>PINを入れてね</h2>
      <div className="pinDots">{"●".repeat(pin.length) || "　"}</div>
      <div className="pinPad">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "⌫"].map((v, i) => (
          <button
            key={i}
            data-v={v}
            disabled={v === ""}
            style={v === "" ? { visibility: "hidden" } : undefined}
            onClick={() => press(String(v))}
          >
            {v}
          </button>
        ))}
      </div>
      <p style={{ margin: "18px 0 0" }}>
        <button id="mCancel" style={{ color: "var(--muted)", fontSize: 16 }} onClick={closeModal}>
          やめる
        </button>
      </p>
    </div>
  );
}

/* ===== export ===== */
export function ExportModal({ a }: { a: Asobiba }) {
  const { closeModal, recordings, toast } = useApp();
  const [include, setInclude] = useState(false);
  const recCount = recordings.filter((r) => r.asobibaId === a.id).length;
  return (
    <>
      <h2>あそびばを書き出す</h2>
      <p className="desc">{a.name}.asobiba（中身はzip形式）</p>
      {a.author && <p className="desc">作成者「{a.author}」も一緒に渡ります。</p>}
      <div className="listrow">
        <span style={{ flex: 1, textAlign: "left" }}>録音も含める（{recCount}件）</span>
        <button
          className={"toggle" + (include ? " on" : "")}
          id="incRec"
          aria-label="録音も含める"
          onClick={() => setInclude(!include)}
        />
      </div>
      <div className="btnrow" style={{ marginTop: 18 }}>
        <button
          className="btn"
          id="expDl"
          onClick={async () => {
            const blob = await buildAsobibaFile(a, include, recordings);
            downloadBlob(blob, a.name + ".asobiba");
            closeModal();
            toast("書き出しを試みました。出ない場合は共有を使ってね");
          }}
        >
          <IconDownload className="ic" /> ダウンロード
        </button>
        <button
          className="btn blue"
          id="expShare"
          onClick={async () => {
            const blob = await buildAsobibaFile(a, include, recordings);
            if (await shareBlob(blob, a.name + ".asobiba")) closeModal();
            else toast("この環境では共有できません。ダウンロードを使ってね");
          }}
        >
          <IconShare className="ic" /> 共有
        </button>
      </div>
      <p style={{ margin: "16px 0 0" }}>
        <button id="expCancel" style={{ color: "var(--muted)", fontSize: 16 }} onClick={closeModal}>
          やめる
        </button>
      </p>
    </>
  );
}

/* ===== import ===== */
export function useImportFlow() {
  const app = useApp();
  return async () => {
    const file = await app.pickFile("*/*");
    if (!file) return;
    let entries: Map<string, Uint8Array>;
    let manifest: Asobiba;
    try {
      ({ entries, manifest } = await readAsobibaFile(file));
    } catch (err) {
      app.alertModal("読み込めませんでした", String((err as Error).message || err));
      return;
    }
    app.openModal(<ImportConfirm file={file} entries={entries} manifest={manifest} />);
  };
}

function ImportConfirm(props: {
  file: File;
  entries: Map<string, Uint8Array>;
  manifest: Asobiba;
}) {
  const app = useApp();
  const { file, entries, manifest } = props;
  const [replace, setReplace] = useState(false);
  const dup = app.asobibas.some((x) => x.name === manifest.name);
  const orient = orientOf();
  const previewBg = manifest.backgrounds?.[
    manifest.orientation === "both" && manifest.imageMode === "per" ? orient : "common"
  ];
  return (
    <>
      <h2>読み込む確認</h2>
      <div style={{ borderRadius: 18, overflow: "hidden", position: "relative", aspectRatio: "4/3", marginBottom: 14 }}>
        {previewBg?.type === "image" && previewBg.imageFile && entries.has(previewBg.imageFile) ? (
          <img
            className="bgimg"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
            src={blobURL(new Blob([entries.get(previewBg.imageFile)! as BlobPart]))}
            alt=""
          />
        ) : (
          previewBg && <BgView bg={previewBg} />
        )}
      </div>
      <h2 style={{ fontSize: 21 }}>{manifest.name}</h2>
      {manifest.author && (
        <p className="desc" style={{ marginBottom: 4 }}>作成者：{manifest.author}</p>
      )}
      {manifest.description && <p className="desc">{manifest.description}</p>}
      <p className="desc">
        向き：{manifest.orientation === "portrait" ? "縦専用" : manifest.orientation === "landscape" ? "横専用" : "縦横両方"}
        　場所：{manifest.spots.length}か所
        <br />
        ファイル：{file.name}（{(file.size / 1024 / 1024).toFixed(1)}MB）
      </p>
      {dup && (
        <div className="field">
          <label>同じ名前のあそびばがあります</label>
          <Seg
            name="dupMode"
            options={[["add", "別のあそびばとして追加"], ["replace", "置き換える"]]}
            value={replace ? "replace" : "add"}
            onChange={(v) => setReplace(v === "replace")}
          />
        </div>
      )}
      <div className="btnrow">
        <button className="btn ghost" id="impCancel" onClick={app.closeModal}>やめる</button>
        <button
          className="btn teal"
          id="impOk"
          onClick={async () => {
            try {
              const a = await materializeAsobiba(manifest, entries);
              let next = app.asobibas;
              if (replace) {
                const old = next.find((x) => x.name === a.name);
                if (old) {
                  a.id = old.id;
                  next = next.filter((x) => x.id !== old.id);
                }
              } else {
                a.id = uid();
              }
              a.updatedAt = new Date().toISOString();
              await dbPutAsobiba(a);
              app.setAsobibas([...next, structuredClone(a)]);
              if (Array.isArray(manifest.recordings)) {
                const added: Recording[] = [];
                for (const rm of manifest.recordings) {
                  const events: RecEvent[] = [];
                  for (const ev of rm.events || []) {
                    const item = { ...ev.item };
                    if (item.soundFile && entries.has(item.soundFile)) {
                      item.blob = new Blob([entries.get(item.soundFile)! as BlobPart]);
                    }
                    delete item.soundFile;
                    events.push({ ...ev, item });
                  }
                  const rec = {
                    id: uid(),
                    asobibaId: a.id,
                    name: rm.name || "ろくおん",
                    createdAt: rm.createdAt || new Date().toISOString(),
                    duration: rm.duration || 0,
                    events,
                    wavBlob: new Blob(
                      [(entries.get(rm.wavFile) || new Uint8Array()) as BlobPart],
                      { type: "audio/wav" },
                    ),
                  };
                  await dbPutRecording(rec);
                  added.push(rec);
                }
                app.setRecordings((prev) => [...prev, ...added]);
              }
              app.closeModal();
              app.go({ name: "home" });
              app.toast(`「${a.name}」を読み込みました`);
            } catch (err) {
              app.alertModal("読み込めませんでした", String((err as Error).message || err));
            }
          }}
        >
          読み込む
        </button>
      </div>
    </>
  );
}

/* ===== new asobiba ===== */
export function NewAsobibaModal() {
  const app = useApp();
  const [name, setName] = useState("あたらしいあそびば");
  const [orient, setOrient] = useState<Orientation>("both");
  const [bgId, setBgId] = useState("animals");
  return (
    <>
      <h2>あたらしいあそびば</h2>
      <div className="field">
        <label>なまえ</label>
        <input type="text" id="newName" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label>使える向き</label>
        <Seg
          name="newOrient"
          options={[["portrait", "縦専用"], ["landscape", "横専用"], ["both", "縦横両方"]]}
          value={orient}
          onChange={setOrient}
        />
      </div>
      <div className="field">
        <label>背景</label>
        <div className="thumbgrid">
          {BUILTIN_BGS.map(([id, label]) => (
            <button
              key={id}
              data-newbg={id}
              className={id === bgId ? "on" : ""}
              aria-label={label}
              onClick={() => setBgId(id)}
            >
              <img src={bgDataURL(id)} alt={label} />
            </button>
          ))}
        </div>
      </div>
      <p className="desc">あとから全部変えられます。</p>
      <div className="btnrow">
        <button className="btn ghost" id="newCancel" onClick={app.closeModal}>やめる</button>
        <button
          className="btn"
          id="newCreate"
          onClick={async () => {
            const a = newAsobiba(name.trim() || "あたらしいあそびば");
            a.orientation = orient;
            a.backgrounds.common.builtinId = bgId;
            await dbPutAsobiba(a);
            app.setAsobibas((prev) => [...prev, structuredClone(a)]);
            app.closeModal();
            app.go({ name: "editor", id: a.id });
          }}
        >
          作って編集する
        </button>
      </div>
    </>
  );
}

/* ===== save recording ===== */
export function SaveRecordingModal({ a, events }: { a: Asobiba; events: RecEvent[] }) {
  const app = useApp();
  const now = new Date();
  const defName = `${a.name} ${now.getMonth() + 1}月${now.getDate()}日 ${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`;
  const [name, setName] = useState(defName);
  const [saving, setSaving] = useState(false);
  const lastT = events[events.length - 1].t;
  return (
    <>
      <h2>ろくおんできたよ</h2>
      <div className="timeline">
        <div className="line" />
        {events.map((ev, i) => (
          <div
            key={i}
            className="tick"
            style={{ left: `${lastT ? (ev.t / lastT) * 100 : 0}%`, background: "var(--coral)" }}
          />
        ))}
      </div>
      <p className="desc">最初と最後の無音はカット済み</p>
      <div className="field">
        <label>なまえ</label>
        <input type="text" id="recName" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="btnrow">
        <button
          className="btn teal"
          id="recPreview"
          onClick={() => {
            for (const ev of events) {
              setTimeout(() => void playItem(ev.item, ev.pitchMul || 1, true), ev.t * 1000);
            }
          }}
        >
          ▶ きく
        </button>
        <button
          className="btn"
          id="recSave"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            try {
              const { blob, duration } = await renderRecording(events);
              const rec = {
                id: uid(),
                asobibaId: a.id,
                name: name.trim() || defName,
                createdAt: new Date().toISOString(),
                events,
                wavBlob: blob,
                duration,
              };
              await dbPutRecording(rec);
              app.setRecordings((prev) => [...prev, rec]);
              app.closeModal();
              app.toast("ろくおんを保存しました");
            } catch (err) {
              app.alertModal("保存できませんでした", String((err as Error).message || err));
            }
          }}
        >
          {saving ? "作っています…" : "ほぞん"}
        </button>
      </div>
      <p style={{ margin: "16px 0 0" }}>
        <button id="recDiscard" style={{ color: "var(--muted)", fontSize: 16 }} onClick={app.closeModal}>
          すてる
        </button>
      </p>
    </>
  );
}

