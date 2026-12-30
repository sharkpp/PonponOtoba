import { useEffect, useRef, useState } from "react";
import { useApp } from "../context";
import type { Asobiba, Orient, RecEvent, Spot } from "../types";
import { clamp, fmtDur } from "../utils";
import { playItem } from "../audio";
import { bgFor, orientOf, spotDims, spotHit, spotScreenPos } from "../stage";
import { BgView, SpotMark } from "../components/ui";
import { InfoModal, SaveRecordingModal } from "../components/modals";
import { IconHome, IconInfoCircle, IconMusic, IconRotate } from "../components/icons";

interface Runtime {
  seq: number;
  pitchStep: number;
  last: number;
}
interface RecState {
  events: RecEvent[];
  started: number;
  firstTap: number;
  lastTap: number;
}

function stageSize(a: Asobiba) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (a.orientation !== "both" && vw >= 1024) {
    const ar = a.orientation === "portrait" ? 9 / 16 : 16 / 9;
    let w = vw;
    let h = w / ar;
    if (h > vh) {
      h = vh;
      w = h * ar;
    }
    return { w, h };
  }
  return { w: vw, h: vh };
}

export default function Play({ a }: { a: Asobiba }) {
  const app = useApp();
  const [, setResizeTick] = useState(0);
  const [titleVisible, setTitleVisible] = useState(true);
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const [notes, setNotes] = useState<{ id: number; x: number; y: number }[]>([]);
  const [motion, setMotion] = useState<Record<string, { cls: string; n: number }>>({});
  const [recording, setRecording] = useState(false);
  const [recTick, setRecTick] = useState(0);
  const runtime = useRef(new Map<string, Runtime>());
  const rec = useRef<RecState | null>(null);
  const fxId = useRef(0);

  useEffect(() => {
    const onResize = () => setResizeTick((t) => t + 1);
    window.addEventListener("resize", onResize);
    const t = setTimeout(() => setTitleVisible(false), 2600);
    return () => {
      window.removeEventListener("resize", onResize);
      clearTimeout(t);
    };
  }, []);

  const orient: Orient = orientOf();
  const { w, h } = stageSize(a);
  const mismatch = a.orientation !== "both" && a.orientation !== orient && window.innerWidth < 1024;

  const pickSound = (spot: Spot, relY: number) => {
    let rt = runtime.current.get(spot.id);
    if (!rt) {
      rt = { seq: 0, pitchStep: 0, last: -1 };
      runtime.current.set(spot.id, rt);
    }
    const mode = spot.variation.mode;
    let idx = 0;
    let pitchMul = 1;
    if (mode === "sequence") {
      idx = rt.seq % spot.sounds.length;
      rt.seq++;
    } else if (mode === "random") {
      if (spot.sounds.length > 1) {
        do {
          idx = Math.floor(Math.random() * spot.sounds.length);
        } while (idx === rt.last);
      } else idx = 0;
      rt.last = idx;
    } else if (mode === "pitchup") {
      pitchMul = Math.pow(2, rt.pitchStep / 12);
      rt.pitchStep = (rt.pitchStep + 2) % 16;
    } else if (mode === "position") {
      pitchMul = Math.pow(2, ((0.5 - relY) * 12) / 12);
    }
    return { item: spot.sounds[idx] || spot.sounds[0], pitchMul };
  };

  const handleTap = async (x: number, y: number) => {
    let best: { spot: Spot; d: number; dy: number } | null = null;
    let bestD = 1e9;
    for (const spot of a.spots) {
      if (spot.enabled[orient] === false) continue;
      const p = spotScreenPos(a, spot, orient, w, h);
      const dims = spotDims(spot, w, h);
      const dx = x - p.x;
      const dy = y - p.y;
      if (await spotHit(spot, dx, dy, w, h)) {
        const dist = dx * dx + dy * dy;
        if (dist < bestD) {
          bestD = dist;
          best = { spot, d: dims.h, dy };
        }
      }
    }
    const ripId = ++fxId.current;
    setRipples((prev) => [...prev, { id: ripId, x, y }]);
    setTimeout(() => setRipples((prev) => prev.filter((r) => r.id !== ripId)), 750);
    if (!best) return;
    const { spot, d, dy } = best;
    const cls = ["wiggle", "grow", "dent", "shrink", "colorchange"].includes(spot.motion)
      ? spot.motion
      : "pulse";
    setMotion((prev) => ({ ...prev, [spot.id]: { cls, n: (prev[spot.id]?.n || 0) + 1 } }));
    const noteId = ++fxId.current;
    setNotes((prev) => [...prev, { id: noteId, x: x + 18, y: y - 30 }]);
    setTimeout(() => setNotes((prev) => prev.filter((n) => n.id !== noteId)), 1150);
    const relY = clamp(dy / d + 0.5, 0, 1);
    const { item, pitchMul } = pickSound(spot, relY);
    if (rec.current) {
      const now = performance.now();
      if (rec.current.events.length === 0) rec.current.firstTap = now;
      rec.current.events.push({
        t: (now - rec.current.firstTap) / 1000,
        spotId: spot.id,
        item: structuredClone(item),
        pitchMul,
      });
      rec.current.lastTap = now;
    }
    await playItem(item, pitchMul, spot.variation.overlap);
  };

  const stopRecording = () => {
    if (!rec.current) return;
    const events = rec.current.events;
    rec.current = null;
    setRecording(false);
    if (events.length === 0) {
      app.toast("ろくおんを取り消しました");
      return;
    }
    app.openModal(<SaveRecordingModal a={a} events={events} />);
  };

  const startRecording = () => {
    rec.current = {
      events: [],
      started: performance.now(),
      firstTap: 0,
      lastTap: performance.now(),
    };
    setRecording(true);
  };

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => {
      if (!rec.current) return;
      const now = performance.now();
      const idle = (now - rec.current.lastTap) / 1000;
      const limit = app.settings.recIdleSec;
      if (rec.current.events.length > 0 && idle >= limit) {
        stopRecording();
        return;
      }
      if (rec.current.events.length === 0 && idle >= limit * 2) {
        stopRecording();
        return;
      }
      setRecTick((t) => t + 1);
    }, 200);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording, app.settings.recIdleSec]);

  void recTick;
  const now = performance.now();
  const idle = rec.current ? (now - rec.current.lastTap) / 1000 : 0;
  const limit = app.settings.recIdleSec;
  const remain = clamp(1 - idle / limit, 0, 1);

  return (
    <div id="stageWrap">
      <div
        id="stage"
        style={{ width: w, height: h }}
        onPointerDown={(e) => {
          if (mismatch) return;
          if ((e.target as HTMLElement).closest("button")) return;
          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
          void handleTap(e.clientX - rect.left, e.clientY - rect.top);
        }}
      >
        <BgView bg={bgFor(a, orient)} />
        {a.spots
          .filter((s) => s.enabled[orient] !== false)
          .map((s) => (
            <SpotMark
              key={s.id + ":" + (motion[s.id]?.n || 0)}
              a={a}
              spot={s}
              orient={orient}
              stageW={w}
              stageH={h}
              motionClass={motion[s.id]?.cls}
            />
          ))}
        {ripples.map((r) => (
          <div key={r.id} className="ripple" style={{ left: r.x, top: r.y }} />
        ))}
        {notes.map((n) => (
          <div key={n.id} className="note-float" style={{ left: n.x, top: n.y, fontSize: 34 }}>
            ♪
          </div>
        ))}
        <div id="playTitle" style={{ opacity: titleVisible ? 1 : 0 }}>{a.name}</div>
        <button
          className="playbtn"
          id="homeBtn"
          style={{ left: 16, top: 16 }}
          aria-label="ホームへ戻る"
          onClick={() => {
            if (rec.current) {
              stopRecording();
              return;
            }
            app.requireLock(app.settings.homeLock, () => app.go({ name: "home" }));
          }}
        >
          <IconHome className="ic" />
        </button>
        {!recording && (
          <button
            className="playbtn"
            id="recBtn"
            style={{ right: 16, top: 16 }}
            aria-label="ろくおん"
            onClick={() => {
              if (!mismatch) startRecording();
            }}
          >
            <span className="recdot" />
          </button>
        )}
        <button
          className="playbtn"
          id="infoBtn"
          style={{ left: 16, bottom: 16 }}
          aria-label="基本情報"
          onClick={() => app.openModal(<InfoModal a={a} />)}
        >
          <IconInfoCircle className="ic" />
        </button>
        <button
          className="playbtn"
          id="listBtn"
          style={{ right: 16, bottom: 16 }}
          aria-label="ろくおん一覧"
          onClick={() => {
            if (!rec.current) app.go({ name: "recordings", id: a.id });
          }}
        >
          <IconMusic className="ic" />
        </button>
        {mismatch && (
          <div className="rotatePrompt">
            <IconRotate className="ic" />
            <div className="big">{a.orientation === "landscape" ? "よこにしてね" : "たてにしてね"}</div>
            <div>このあそびばは{a.orientation === "landscape" ? "横" : "縦"}向き専用だよ</div>
          </div>
        )}
        <div id="recUI">
          {recording &&
            (app.settings.recDisplay === "mini" ? (
              <>
                <div id="recMiniBar" style={{ width: `${remain * 100}%` }} />
                <button id="recMini" aria-label="ろくおんを止める" onClick={stopRecording}>
                  <span className="dot" />
                  <span className="sq" />
                </button>
              </>
            ) : (
              <div id="recBanner">
                <div className="row">
                  <span className="dot" />
                  <span>
                    ろくおんちゅう{" "}
                    <span id="recTime">
                      {fmtDur((now - (rec.current?.firstTap || rec.current?.started || now)) / 1000)}
                    </span>
                  </span>
                  <button id="recStop" aria-label="止める" onClick={stopRecording}>
                    <span className="sq" />
                  </button>
                </div>
                <div id="recIdle">
                  {rec.current && rec.current.events.length === 0
                    ? "あそびばをタッチしてね"
                    : `おさないと あと${Math.ceil(limit - idle)}びょうで おわる`}
                </div>
                <div id="recBar">
                  <div id="recBarFill" style={{ width: `${remain * 100}%` }} />
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
