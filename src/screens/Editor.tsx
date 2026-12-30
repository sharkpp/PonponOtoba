import { useRef, useState } from "react";
import { useApp } from "../context";
import type { Asobiba, Orient, Spot, SoundItem, VariationMode } from "../types";
import { clamp, fmtDate } from "../utils";
import { dbDel, dbPutAsobiba } from "../db";
import { BUILTIN_BGS, BUILTIN_SOUNDS, bgDataURL } from "../builtin";
import { itemLabel, newItem, newSpot } from "../model";
import { playItem } from "../audio";
import { bgFor, bgSlot, imageRect, spotDims, spotPos, spotScreenPos } from "../stage";
import { BgView, Field, Seg, SpotMark } from "../components/ui";
import {
  IconArrowLeft,
  IconMicrophone,
  IconPlayerPlay,
  IconTrash,
  IconUpload,
} from "../components/icons";

type Tab = "basic" | "bg" | "spot" | "sound" | "variation";
const TABS: [Tab, string][] = [
  ["basic", "基本"],
  ["bg", "背景"],
  ["spot", "場所"],
  ["sound", "音"],
  ["variation", "変わり方"],
];

export default function Editor({ initial }: { initial: Asobiba }) {
  const app = useApp();
  const draftRef = useRef<Asobiba>(structuredClone(initial));
  const a = draftRef.current;
  const [, setVersion] = useState(0);
  const bump = () => setVersion((v) => v + 1);
  const [tab, setTab] = useState<Tab>("basic");
  const [orient, setOrient] = useState<Orient>(
    initial.orientation === "landscape" ? "landscape" : "portrait",
  );
  const [spotId, setSpotId] = useState<string | undefined>(initial.spots[0]?.id);
  const [soundIdx, setSoundIdx] = useState(0);
  const dragRef = useRef<
    | { kind: "spot"; spot: Spot }
    | { kind: "bg"; x: number; y: number; focal: { x: number; y: number } }
    | null
  >(null);

  const spot = a.spots.find((s) => s.id === spotId) || a.spots[0];

  const previewDims = () => {
    const boxW = Math.min(window.innerWidth - 56, 760);
    if (orient === "landscape") return { w: boxW, h: Math.round((boxW * 9) / 16) };
    const h = Math.min(470, window.innerHeight * 0.46);
    return { w: Math.round((h * 9) / 16), h: Math.round(h) };
  };
  const { w, h } = previewDims();

  const saveDraft = async () => {
    a.updatedAt = new Date().toISOString();
    await dbPutAsobiba(a);
    app.setAsobibas((prev) => {
      const i = prev.findIndex((x) => x.id === a.id);
      if (i >= 0) {
        const next = [...prev];
        next[i] = structuredClone(a);
        return next;
      }
      return [...prev, structuredClone(a)];
    });
  };

  const addSpot = () => {
    const s = newSpot("あたらしい場所", 0.5, 0.5, "pon");
    a.spots.push(s);
    setSpotId(s.id);
    setSoundIdx(0);
    setTab("spot");
    bump();
  };

  const onPreviewDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let best: Spot | null = null;
    let bestD = 1e9;
    for (const s of a.spots) {
      const p = spotScreenPos(a, s, orient, w, h);
      const dims = spotDims(s, w, h);
      const dist = (x - p.x) ** 2 + (y - p.y) ** 2;
      if (
        Math.abs(x - p.x) <= Math.max(dims.w, 56) / 2 &&
        Math.abs(y - p.y) <= Math.max(dims.h, 56) / 2 &&
        dist < bestD
      ) {
        bestD = dist;
        best = s;
      }
    }
    if (best) {
      dragRef.current = { kind: "spot", spot: best };
      setSpotId(best.id);
      setSoundIdx(0);
      e.currentTarget.setPointerCapture(e.pointerId);
      bump();
      return;
    }
    if (tab === "bg") {
      dragRef.current = { kind: "bg", x, y, focal: { ...bgFor(a, orient).focal } };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };
  const onPreviewMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (drag.kind === "spot") {
      const bg = bgFor(a, orient);
      const r = imageRect(bg, w, h);
      const pos = spotPos(a, drag.spot, orient);
      pos.x = clamp((x - r.x) / r.w, 0, 1);
      pos.y = clamp((y - r.y) / r.h, 0, 1);
      bump();
    } else {
      const bg = bgFor(a, orient);
      bg.focal.x = clamp(drag.focal.x - (x - drag.x) / w, 0, 1);
      bg.focal.y = clamp(drag.focal.y - (y - drag.y) / h, 0, 1);
      bump();
    }
  };
  const onPreviewUp = () => {
    if (dragRef.current) {
      dragRef.current = null;
      bump();
    }
  };

  const ctx: PanelCtx = {
    a, tab, orient, spot, soundIdx, setSoundIdx, setSpotId, setTab, setOrient,
    bump, addSpot,
  };

  return (
    <div className="screen">
      <div className="topbar">
        <button
          className="iconbtn"
          id="edBack"
          aria-label="戻る"
          onClick={async () => {
            if (await app.confirmModal("編集をやめますか？", "保存していない変更は消えます。", "やめる")) {
              app.go({ name: "home" });
            }
          }}
        >
          <IconArrowLeft className="ic" />
        </button>
        <h1>{a.name}</h1>
        <button
          className="btn teal"
          id="edTry"
          style={{ padding: "12px 20px" }}
          onClick={async () => {
            await saveDraft();
            app.setEditMode(false);
            app.go({ name: "play", id: a.id });
          }}
        >
          <IconPlayerPlay className="ic" /> ためす
        </button>
      </div>
      <div className="editor">
        <div className="left">
          {a.orientation === "both" && (
            <div style={{ maxWidth: 340, margin: "0 auto 10px" }}>
              <Seg
                name="edOrient"
                options={[["portrait", "縦向き"], ["landscape", "横向き"]]}
                value={orient}
                onChange={setOrient}
              />
            </div>
          )}
          <div id="previewBox">
            <div
              id="previewStage"
              style={{ width: w, height: h }}
              onPointerDown={onPreviewDown}
              onPointerMove={onPreviewMove}
              onPointerUp={onPreviewUp}
              onPointerCancel={onPreviewUp}
            >
              <BgView bg={bgFor(a, orient)} />
              {a.spots.map((s, i) => (
                <SpotMark
                  key={s.id}
                  a={a}
                  spot={s}
                  orient={orient}
                  stageW={w}
                  stageH={h}
                  editor
                  index={i}
                  selected={s.id === spot?.id}
                />
              ))}
            </div>
          </div>
          <p className="sub" style={{ textAlign: "center", marginTop: 8 }}>
            印をドラッグして場所を決める{tab === "bg" ? "／背景をドラッグで中心を決める" : ""}
          </p>
        </div>
        <div className="right">
          <div className="tabs">
            {TABS.map(([id, label]) => (
              <button
                key={id}
                data-tab={id}
                className={tab === id ? "on" : ""}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div id="edPanel">
            <Panel {...ctx} />
          </div>
          <button
            className="btn block"
            id="edSave"
            onClick={async () => {
              await saveDraft();
              app.toast("保存しました");
              bump();
            }}
          >
            保存する
          </button>
        </div>
      </div>
    </div>
  );
}

interface PanelCtx {
  a: Asobiba;
  tab: Tab;
  orient: Orient;
  spot: Spot | undefined;
  soundIdx: number;
  setSoundIdx: (n: number) => void;
  setSpotId: (id: string | undefined) => void;
  setTab: (t: Tab) => void;
  setOrient: (o: Orient) => void;
  bump: () => void;
  addSpot: () => void;
}

function Panel(ctx: PanelCtx) {
  const { tab } = ctx;
  if (tab === "basic") return <BasicPanel {...ctx} />;
  if (tab === "bg") return <BgPanel {...ctx} />;
  if (!ctx.spot) {
    return (
      <div className="panel">
        <p className="sub">場所がありません。</p>
        <button className="btn teal block" id="addSpot0" onClick={ctx.addSpot}>
          ＋ 場所を追加
        </button>
      </div>
    );
  }
  if (tab === "spot") return <SpotPanel {...ctx} spot={ctx.spot} />;
  if (tab === "sound") return <SoundPanel {...ctx} spot={ctx.spot} />;
  return <VariationPanel {...ctx} spot={ctx.spot} />;
}

function BasicPanel(ctx: PanelCtx) {
  const { a, bump } = ctx;
  const app = useApp();
  return (
    <div className="panel">
      <Field label="あそびばの名前">
        <input type="text" id="fName" value={a.name}
          onChange={(e) => { a.name = e.target.value; bump(); }} />
      </Field>
      <Field label="作成者">
        <input type="text" id="fAuthor" value={a.author} placeholder="名前やニックネーム"
          onChange={(e) => { a.author = e.target.value; bump(); }} />
      </Field>
      <Field label="概要">
        <textarea id="fDesc" value={a.description} placeholder="どんなあそびばか書いてね"
          onChange={(e) => { a.description = e.target.value; bump(); }} />
      </Field>
      <Field label="タグ（任意・読点やカンマで区切る）">
        <input type="text" id="fTags" value={(a.tags || []).join("、")}
          onChange={(e) => {
            a.tags = e.target.value.split(/[、,]/).map((s) => s.trim()).filter(Boolean);
            bump();
          }} />
      </Field>
      <Field label="利用条件メモ（任意）">
        <input type="text" id="fLicense" value={a.licenseNote} placeholder="自由に使ってOK、など"
          onChange={(e) => { a.licenseNote = e.target.value; bump(); }} />
      </Field>
      <Field label="使える向き">
        <Seg
          name="orientation"
          options={[["portrait", "縦専用"], ["landscape", "横専用"], ["both", "縦横両方"]]}
          value={a.orientation}
          onChange={(v) => {
            a.orientation = v;
            if (v !== "both") ctx.setOrient(v);
            bump();
          }}
        />
      </Field>
      <Field label="縦横の画像">
        <Seg
          name="imageMode"
          options={[["auto", "自動"], ["per", "縦横それぞれ"]]}
          value={a.imageMode}
          onChange={(v) => { a.imageMode = v; bump(); }}
        />
        {a.orientation !== "both" && (
          <p className="sub" style={{ margin: "8px 0 0" }}>縦横両方のときに選べます。</p>
        )}
      </Field>
      <p className="sub">作成 {fmtDate(a.createdAt)}／更新 {fmtDate(a.updatedAt)}</p>
      <button
        className="btn ghost block"
        id="edDelete"
        style={{ color: "var(--red)" }}
        onClick={async () => {
          if (await app.confirmModal("削除しますか？", `「${a.name}」と、その録音を削除します。`, "削除する")) {
            await dbDel("asobiba", a.id);
            for (const r of app.recordings.filter((r) => r.asobibaId === a.id)) {
              await dbDel("recordings", r.id);
            }
            app.setRecordings((prev) => prev.filter((r) => r.asobibaId !== a.id));
            app.setAsobibas((prev) => prev.filter((x) => x.id !== a.id));
            app.setEditMode(true);
            app.go({ name: "home" });
            app.toast("削除しました");
          }
        }}
      >
        <IconTrash className="ic" /> このあそびばを削除する
      </button>
    </div>
  );
}

function BgPanel(ctx: PanelCtx) {
  const { a, orient, bump } = ctx;
  const app = useApp();
  const slot = bgSlot(a, orient);
  const bg = a.backgrounds[slot];
  const slotLabel = slot === "common" ? "" : orient === "portrait" ? "（縦向き用）" : "（横向き用）";
  let warn = "";
  if (a.orientation === "both") {
    const bad: string[] = [];
    for (const o of ["portrait", "landscape"] as Orient[]) {
      const W = o === "portrait" ? 390 : 844;
      const H = o === "portrait" ? 844 : 390;
      for (const s of a.spots) {
        if (s.enabled[o] === false) continue;
        const p = spotScreenPos(a, s, o, W, H);
        if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) {
          bad.push(`${o === "portrait" ? "縦" : "横"}向きで「${s.name}」`);
        }
      }
    }
    if (bad.length) {
      warn = `画面の外に出る場所があります：${bad.join("、")}。中心の位置か場所を調整してね。`;
    }
  }
  return (
    <div className="panel">
      <h2>背景{slotLabel}</h2>
      {warn && <div className="warn">{warn}</div>}
      <Field label="背景の種類">
        <Seg
          name="bgType"
          options={[["builtin", "内蔵"], ["image", "画像"], ["color", "色だけ"]]}
          value={bg.type}
          onChange={(v) => { bg.type = v; bump(); }}
        />
      </Field>
      {bg.type === "builtin" && (
        <div className="thumbgrid">
          {BUILTIN_BGS.map(([id, label]) => (
            <button
              key={id}
              data-bg={id}
              className={bg.builtinId === id ? "on" : ""}
              aria-label={label}
              onClick={() => { bg.builtinId = id; bg.aspect = 4 / 3; bump(); }}
            >
              <img src={bgDataURL(id)} alt={label} />
            </button>
          ))}
        </div>
      )}
      {bg.type === "image" && (
        <Field label={bg.fileName ? "今の画像：" + bg.fileName : "画像ファイルを選んでね"}>
          <button
            className="btn blue block"
            id="bgPick"
            onClick={async () => {
              const f = await app.pickFile("image/*");
              if (!f) return;
              bg.blob = f;
              bg.fileName = f.name;
              const url = URL.createObjectURL(f);
              const img = new Image();
              img.onload = () => {
                bg.aspect = img.naturalWidth / img.naturalHeight;
                URL.revokeObjectURL(url);
                bump();
              };
              img.src = url;
              bump();
            }}
          >
            <IconUpload className="ic" /> 画像を選ぶ
          </button>
        </Field>
      )}
      {bg.type === "color" && (
        <div className="colorgrid">
          {["#bfe6ff", "#ffe6f0", "#fff0cd", "#cdf0d7", "#263238", "#ffffff"].map((c) => (
            <button
              key={c}
              data-color={c}
              className={bg.color === c ? "on" : ""}
              style={{ background: c }}
              aria-label={c}
              onClick={() => { bg.color = c; bump(); }}
            />
          ))}
        </div>
      )}
      {bg.type !== "color" && (
        <div className="field" style={{ marginTop: 16 }}>
          <label>画面への合わせ方</label>
          <Seg
            name="bgFit"
            options={[["cover", "切り抜き"], ["contain", "全体"]]}
            value={bg.fit}
            onChange={(v) => { bg.fit = v; bump(); }}
          />
          <p className="sub" style={{ margin: "8px 0 0" }}>
            切り抜きの中心は、プレビューの背景をドラッグして決められます。
          </p>
        </div>
      )}
    </div>
  );
}

function SpotPanel(ctx: PanelCtx & { spot: Spot }) {
  const { a, spot, bump } = ctx;
  const app = useApp();
  return (
    <div className="panel">
      <div className="chiprow">
        {a.spots.map((s, i) => (
          <button
            key={s.id}
            className={"chip" + (s.id === spot.id ? " on" : "")}
            data-spotchip={s.id}
            onClick={() => { ctx.setSpotId(s.id); ctx.setSoundIdx(0); }}
          >
            {i + 1}. {s.name}
          </button>
        ))}
        <button className="chip" id="addSpot" onClick={ctx.addSpot}>＋ 追加</button>
      </div>
      <Field label="場所の名前">
        <input type="text" id="fSpotName" value={spot.name}
          onChange={(e) => { spot.name = e.target.value; bump(); }} />
      </Field>
      <Field label="タッチする場所の種類">
        <Seg
          name="spotKind"
          options={[["range", "範囲"], ["image", "画像"]]}
          value={spot.kind || "range"}
          onChange={(v) => {
            spot.kind = v;
            spot.motion = v === "image" ? "dent" : "ripple";
            bump();
          }}
        />
      </Field>
      {spot.kind === "image" ? (
        <Field label={spot.imageName ? "今の画像：" + spot.imageName : "画像を選んでね（透明な部分はタッチ判定されません）"}>
          <button
            className="btn blue block"
            id="spotImgPick"
            onClick={async () => {
              const f = await app.pickFile("image/*");
              if (!f) return;
              spot.imageBlob = f;
              spot.imageName = f.name;
              const url = URL.createObjectURL(f);
              const img = new Image();
              img.onload = () => {
                spot.imageAspect = img.naturalWidth / img.naturalHeight;
                URL.revokeObjectURL(url);
                bump();
              };
              img.src = url;
              bump();
            }}
          >
            <IconUpload className="ic" /> 画像を選ぶ
          </button>
        </Field>
      ) : (
        <Field label="形">
          <Seg
            name="shape"
            options={[["circle", "まる"], ["rect", "しかく"]]}
            value={spot.shape}
            onChange={(v) => { spot.shape = v; bump(); }}
          />
        </Field>
      )}
      <Field label="大きさ">
        <div className="sliderrow">
          <input
            type="range"
            id="fSize"
            min={8}
            max={42}
            value={Math.round(spot.size * 100)}
            onChange={(e) => { spot.size = +e.target.value / 100; bump(); }}
          />
          <span className="val">{Math.round(spot.size * 100)}</span>
        </div>
      </Field>
      {spot.kind !== "image" && (
        <Field label="あそびばでの印">
          <Seg
            name="marker"
            options={[["none", "見えない"], ["faint", "うっすら"], ["clear", "はっきり"]]}
            value={spot.marker}
            onChange={(v) => { spot.marker = v; bump(); }}
          />
        </Field>
      )}
      <Field label="押したときの動き">
        {spot.kind === "image" ? (
          <Seg
            name="motion"
            options={[["dent", "凹む"], ["grow", "拡大"], ["shrink", "縮小"], ["colorchange", "色が変わる"]]}
            value={spot.motion}
            onChange={(v) => { spot.motion = v; bump(); }}
          />
        ) : (
          <Seg
            name="motion"
            options={[["ripple", "波紋"], ["grow", "大きくなる"], ["wiggle", "ゆれる"]]}
            value={spot.motion}
            onChange={(v) => { spot.motion = v; bump(); }}
          />
        )}
      </Field>
      {a.orientation === "both" && a.imageMode === "per" && (
        <>
          <div className="listrow">
            <span style={{ flex: 1 }}>縦向きで使う</span>
            <button
              className={"toggle" + (spot.enabled.portrait ? " on" : "")}
              id="enP"
              aria-label="縦向きで使う"
              onClick={() => { spot.enabled.portrait = !spot.enabled.portrait; bump(); }}
            />
          </div>
          <div className="listrow">
            <span style={{ flex: 1 }}>横向きで使う</span>
            <button
              className={"toggle" + (spot.enabled.landscape ? " on" : "")}
              id="enL"
              aria-label="横向きで使う"
              onClick={() => { spot.enabled.landscape = !spot.enabled.landscape; bump(); }}
            />
          </div>
          <button
            className="btn ghost block"
            id="copyPos"
            style={{ marginTop: 12 }}
            onClick={() => {
              const from = ctx.orient;
              const to: Orient = from === "portrait" ? "landscape" : "portrait";
              for (const s of a.spots) s.pos[to] = { ...s.pos[from] };
              app.toast("配置をコピーしました");
            }}
          >
            {ctx.orient === "portrait" ? "縦の配置を横へコピー" : "横の配置を縦へコピー"}
          </button>
        </>
      )}
      <button
        className="btn ghost block"
        id="delSpot"
        style={{ color: "var(--red)", marginTop: 14 }}
        onClick={async () => {
          if (await app.confirmModal("場所を削除しますか？", spot.name, "削除する")) {
            a.spots = a.spots.filter((s) => s.id !== spot.id);
            ctx.setSpotId(a.spots[0]?.id);
            bump();
          }
        }}
      >
        <IconTrash className="ic" /> この場所を削除する
      </button>
    </div>
  );
}

let micRecorder: MediaRecorder | null = null;

function SoundPanel(ctx: PanelCtx & { spot: Spot }) {
  const { spot, bump } = ctx;
  const app = useApp();
  const [micLabel, setMicLabel] = useState("録音する");
  const soundIdx = clamp(ctx.soundIdx, 0, spot.sounds.length - 1);
  const item: SoundItem = spot.sounds[soundIdx];

  const micRecord = async () => {
    if (micRecorder) {
      micRecorder.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      micRecorder = new MediaRecorder(stream);
      micRecorder.ondataavailable = (e) => chunks.push(e.data);
      micRecorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        item.blob = new Blob(chunks, { type: micRecorder?.mimeType || "audio/webm" });
        item.fileName = "録った声";
        micRecorder = null;
        setMicLabel("録音する");
        bump();
        void playItem(item);
      };
      micRecorder.start();
      setMicLabel("止める（録音中）");
    } catch {
      app.alertModal(
        "マイクが使えませんでした",
        "マイクの許可を確認してください。httpsで開いている必要があります。",
      );
    }
  };

  return (
    <div className="panel">
      <div className="chiprow">
        {spot.sounds.map((s, i) => (
          <button
            key={i}
            className={"chip" + (i === soundIdx ? " on" : "")}
            data-sndchip={i}
            onClick={() => ctx.setSoundIdx(i)}
          >
            {i + 1}. {itemLabel(s)}
          </button>
        ))}
        <button
          className="chip"
          id="addSnd"
          onClick={() => {
            spot.sounds.push(newItem("pin"));
            ctx.setSoundIdx(spot.sounds.length - 1);
            bump();
          }}
        >
          ＋ 音を追加
        </button>
      </div>
      <Field label="音の種類">
        <Seg
          name="sndSource"
          options={[["builtin", "内蔵の音"], ["file", "ファイル"], ["mic", "マイク"]]}
          value={item.source}
          onChange={(v) => { item.source = v; bump(); }}
        />
      </Field>
      {item.source === "builtin" && (
        <div className="soundgrid">
          {BUILTIN_SOUNDS.map(([id, label]) => (
            <button
              key={id}
              data-snd={id}
              className={item.builtinId === id ? "on" : ""}
              onClick={() => {
                item.builtinId = id;
                void playItem(item);
                bump();
              }}
            >
              <span className="playic"><IconPlayerPlay className="ic" /></span>
              {label}
            </button>
          ))}
        </div>
      )}
      {item.source === "file" && (
        <Field label={item.fileName ? "今の音：" + item.fileName : "音声ファイルを選んでね"}>
          <button
            className="btn blue block"
            id="sndPick"
            onClick={async () => {
              const f = await app.pickFile("audio/*");
              if (!f) return;
              item.blob = f;
              item.fileName = f.name;
              bump();
              void playItem(item);
            }}
          >
            <IconUpload className="ic" /> 音声ファイルを選ぶ
          </button>
        </Field>
      )}
      {item.source === "mic" && (
        <Field label={item.fileName ? "録った声があります" : "マイクで声を録ってね"}>
          <button className="btn block" id="micBtn" onClick={() => void micRecord()}>
            <IconMicrophone className="ic" /> <span>{micLabel}</span>
          </button>
        </Field>
      )}
      <div className="btnrow" style={{ margin: "16px 0" }}>
        <button className="btn teal" id="sndPreview" onClick={() => void playItem(item)}>
          <IconPlayerPlay className="ic" /> ためし聞き
        </button>
        {spot.sounds.length > 1 && (
          <button
            className="btn ghost"
            id="delSnd"
            style={{ color: "var(--red)" }}
            onClick={() => {
              spot.sounds.splice(soundIdx, 1);
              ctx.setSoundIdx(0);
              bump();
            }}
          >
            <IconTrash className="ic" /> この音を消す
          </button>
        )}
      </div>
      <Field label="音量">
        <div className="sliderrow">
          <input
            type="range"
            id="fVol"
            min={0}
            max={100}
            value={item.volume}
            onChange={(e) => { item.volume = +e.target.value; bump(); }}
          />
          <span className="val">{item.volume}%</span>
        </div>
      </Field>
      <Field label="音の高さ">
        <div className="sliderrow">
          <input
            type="range"
            id="fPitch"
            min={-12}
            max={12}
            value={item.pitch}
            onChange={(e) => { item.pitch = +e.target.value; bump(); }}
          />
          <span className="val">{item.pitch > 0 ? "+" + item.pitch : item.pitch}</span>
        </div>
      </Field>
    </div>
  );
}

function VariationPanel(ctx: PanelCtx & { spot: Spot }) {
  const { spot, bump } = ctx;
  const modes: [VariationMode, string, string][] = [
    ["fixed", "いつも同じ音", "1つ目の音"],
    ["sequence", "順番に変える", "1→2→3"],
    ["random", "ランダムに変える", "同じ音の連続なし"],
    ["pitchup", "押すたび高くなる", "8回で戻る"],
    ["position", "押した場所で高さが変わる", "上ほど高い"],
  ];
  return (
    <div className="panel">
      <h2>「{spot.name}」の音の変わり方</h2>
      {modes.map(([id, label, note]) => (
        <button
          key={id}
          className={"radiorow" + (spot.variation.mode === id ? " on" : "")}
          data-mode={id}
          onClick={() => { spot.variation.mode = id; bump(); }}
        >
          <span className="radio" />
          {label}
          <span className="note">{note}</span>
        </button>
      ))}
      {(spot.variation.mode === "sequence" || spot.variation.mode === "random") && (
        <p className="sub">
          使う音は「音」タブのリスト（{spot.sounds.length}個）です。順番はリストの並びのとおりです。
        </p>
      )}
      <div className="field" style={{ marginTop: 14 }}>
        <label>前の音が鳴っているとき</label>
        <Seg
          name="overlap"
          options={[["1", "重ねて鳴らす"], ["0", "止めて鳴らす"]]}
          value={spot.variation.overlap ? "1" : "0"}
          onChange={(v) => { spot.variation.overlap = v === "1"; bump(); }}
        />
      </div>
    </div>
  );
}
