import { useState } from "react";
import { useApp } from "../context";
import type { LockMethod } from "../types";
import { pinHashOf } from "../db";
import { Field, NumberField, Seg } from "../components/ui";
import { IconArrowLeft } from "../components/icons";

export const APP_VERSION = "0.3.0";

export default function Settings() {
  const app = useApp();
  const { settings } = app;
  const [pinKey, setPinKey] = useState(0);
  const [pinText, setPinText] = useState("");
  const setLock = (key: "homeLock" | "editLock", v: LockMethod) => {
    if (v === "pin" && !settings.pinHash) {
      app.alertModal("先にPINを設定してね", "PINを保存してから、ロック方法にPINを選べます。");
      return;
    }
    app.updateSettings({ [key]: v });
  };
  const lockOptions: [LockMethod, string][] = [
    ["none", "なし"],
    ["kuku", "九九"],
    ["pin", "PIN"],
  ];
  return (
    <div className="screen">
      <div className="topbar">
        <button className="iconbtn" id="backBtn" aria-label="戻る" onClick={() => app.go({ name: "home" })}>
          <IconArrowLeft className="ic" />
        </button>
        <h1>設定</h1>
      </div>
      <div className="panel">
        <h2>ホームへ戻るときのロック</h2>
        <Seg name="homeLock" options={lockOptions} value={settings.homeLock}
          onChange={(v) => setLock("homeLock", v)} />
      </div>
      <div className="panel">
        <h2>編集モードのロック</h2>
        <Seg name="editLock" options={lockOptions} value={settings.editLock}
          onChange={(v) => setLock("editLock", v)} />
        <p className="sub" style={{ margin: "12px 0 0" }}>設定画面も編集モードのロック対象です。</p>
      </div>
      <div className="panel">
        <h2>PIN</h2>
        <Field label={settings.pinHash ? "PINは設定済み。変更する場合は新しいPIN（4〜8桁）" : "PIN（4〜8桁の数字）"}>
          <NumberField
            key={pinKey}
            id="pinInput"
            value=""
            placeholder="●●●●"
            validate={(v) => /^\d{4,8}$/.test(v)}
            onTextChange={setPinText}
            onCommit={setPinText}
          />
        </Field>
        <button
          className="btn blue"
          id="pinSave"
          onClick={() => {
            const pin = pinText.trim();
            if (!/^\d{4,8}$/.test(pin)) {
              app.alertModal("PINを確認してね", "4〜8桁の数字で入れてください。");
              return;
            }
            app.updateSettings({ pinHash: pinHashOf(pin) });
            app.toast("PINを保存しました");
            setPinText("");
            setPinKey((k) => k + 1);
          }}
        >
          PINを保存する
        </button>
      </div>
      <div className="panel">
        <h2>録音</h2>
        <Field label="録音中の表示">
          <Seg
            name="recDisplay"
            options={[["normal", "ふつう"], ["mini", "小さく"]]}
            value={settings.recDisplay}
            onChange={(v) => app.updateSettings({ recDisplay: v })}
          />
        </Field>
        <Field label="押されなかったら止まるまで">
          <Seg
            name="recIdleSec"
            options={[["3", "3秒"], ["5", "5秒"], ["10", "10秒"]]}
            value={String(settings.recIdleSec)}
            onChange={(v) => app.updateSettings({ recIdleSec: +v })}
          />
        </Field>
      </div>
      <div className="panel">
        <h2>バージョン情報</h2>
        <p className="sub">
          ぽんぽんおとば v{APP_VERSION}
          <br />
          アイコン：Tabler Icons（MITライセンス）
          <br />
          データはこの端末の中だけに保存されます。
        </p>
      </div>
    </div>
  );
}
