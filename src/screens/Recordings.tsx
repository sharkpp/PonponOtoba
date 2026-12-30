import { useEffect, useRef, useState } from "react";
import { useApp } from "../context";
import type { Asobiba, Recording } from "../types";
import { downloadBlob, fmtDate, fmtDur } from "../utils";
import { dbDel } from "../db";
import { bgFor, blobURL, orientOf } from "../stage";
import { BgView, SpotMark } from "../components/ui";
import { IconArrowLeft, IconDownload, IconPlayerPlay, IconTrash } from "../components/icons";

export default function Recordings({ a }: { a: Asobiba }) {
  const app = useApp();
  const list = app.recordings
    .filter((r) => r.asobibaId === a.id)
    .sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  const orient = orientOf();
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageW, setStageW] = useState(0);
  const [highlight, setHighlight] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const measure = () => {
      if (stageRef.current) setStageW(stageRef.current.clientWidth);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setHighlight(null);
  };
  useEffect(() => stopPlayback, []);

  const stageH = stageW ? (orient === "landscape" ? (stageW * 9) / 16 : (stageW * 3) / 4) : 0;

  const play = (rec: Recording) => {
    stopPlayback();
    const audio = new Audio(blobURL(rec.wavBlob));
    audioRef.current = audio;
    const started = performance.now();
    void audio.play();
    timerRef.current = setInterval(() => {
      const t = (performance.now() - started) / 1000;
      const ev = [...rec.events].reverse().find((e) => e.t <= t && t - e.t < 0.45);
      setHighlight(ev ? ev.spotId : null);
      if (t > rec.duration + 0.3) stopPlayback();
    }, 90);
    audio.onended = () => stopPlayback();
  };

  return (
    <div className="screen">
      <div className="topbar">
        <button
          className="iconbtn"
          id="backBtn"
          aria-label="戻る"
          onClick={() => {
            stopPlayback();
            app.go({ name: "play", id: a.id });
          }}
        >
          <IconArrowLeft className="ic" />
        </button>
        <h1>ろくおん</h1>
      </div>
      <p className="sub">{a.name} で ほぞんしたもの</p>
      <div
        id="recStage"
        ref={stageRef}
        style={{
          position: "relative",
          borderRadius: 20,
          overflow: "hidden",
          aspectRatio: orient === "landscape" ? "16/9" : "4/3",
          marginBottom: 16,
          background: "#bfe6ff",
        }}
      >
        {stageW > 0 && (
          <>
            <BgView bg={bgFor(a, orient)} />
            {a.spots
              .filter((s) => s.enabled[orient] !== false)
              .map((s, i) => (
                <SpotMark
                  key={s.id}
                  a={a}
                  spot={s}
                  orient={orient}
                  stageW={stageW}
                  stageH={stageH}
                  editor
                  index={i}
                  selected={s.id === highlight}
                />
              ))}
          </>
        )}
      </div>
      {list.length === 0 && (
        <p className="sub">まだ録音がありません。あそびばの赤丸から録音してね。</p>
      )}
      {list.map((r) => (
        <div key={r.id} className="recitem" data-id={r.id}>
          <button className="smallbtn play" data-act="play" aria-label="再生" onClick={() => play(r)}>
            <IconPlayerPlay className="ic" />
          </button>
          <div className="meta">
            <div className="rname">{r.name}</div>
            <div className="rsub">{fmtDur(r.duration)}・{fmtDate(r.createdAt)}</div>
          </div>
          <button
            className="smallbtn"
            data-act="dl"
            aria-label="WAVを書き出す"
            onClick={() => {
              downloadBlob(r.wavBlob, r.name + ".wav");
              app.toast("WAVの書き出しを試みました。出ない場合は共有を使ってね");
            }}
          >
            <IconDownload className="ic" />
          </button>
          <button
            className="smallbtn"
            data-act="del"
            aria-label="削除"
            onClick={() =>
              app.requireLock(app.settings.editLock, async () => {
                if (await app.confirmModal("録音を削除しますか？", r.name, "削除する")) {
                  await dbDel("recordings", r.id);
                  app.setRecordings((prev) => prev.filter((x) => x.id !== r.id));
                }
              })
            }
          >
            <IconTrash className="ic" />
          </button>
        </div>
      ))}
    </div>
  );
}
