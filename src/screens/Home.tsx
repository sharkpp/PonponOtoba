import { useApp } from "../context";
import { bgFor, orientOf } from "../stage";
import { BgView } from "../components/ui";
import { ExportModal, InfoModal, NewAsobibaModal, useImportFlow } from "../components/modals";
import { IconDownload, IconInfoCircle, IconPencil, IconSettings, IconUpload } from "../components/icons";
import type { Asobiba } from "../types";

const orientLabel = (a: Asobiba) =>
  a.orientation === "portrait" ? "縦専用" : a.orientation === "landscape" ? "横専用" : "";

export default function Home() {
  const app = useApp();
  const importFlow = useImportFlow();
  const orient = orientOf();
  const { editMode } = app;
  return (
    <div className="screen">
      <div className="topbar">
        <h1>ぽんぽんおとば</h1>
        <button
          className={"iconbtn" + (editMode ? " on" : "")}
          id="editToggle"
          aria-label="編集モード"
          onClick={() => {
            if (editMode) app.setEditMode(false);
            else app.requireLock(app.settings.editLock, () => app.setEditMode(true));
          }}
        >
          <IconPencil className="ic" />
        </button>
        <button
          className="iconbtn"
          id="settingsBtn"
          aria-label="設定"
          onClick={() => {
            if (app.settings.editLock !== "none") {
              app.requireLock(app.settings.editLock, () => app.go({ name: "settings" }));
            } else {
              app.go({ name: "settings" });
            }
          }}
        >
          <IconSettings className="ic" />
        </button>
      </div>
      {editMode ? (
        <div className="banner">
          へんしゅうモード
          <button id="editDone" onClick={() => app.setEditMode(false)}>おわる</button>
        </div>
      ) : (
        <p className="sub">あそびばを えらんでね</p>
      )}
      <div className="grid">
        {app.asobibas.map((a) => (
          <div
            key={a.id}
            className="card"
            data-id={a.id}
            role="button"
            tabIndex={0}
            aria-label={a.name}
            onClick={() => {
              app.setEditMode(false);
              app.go({ name: "play", id: a.id });
            }}
          >
            <div className="thumb">
              <BgView bg={bgFor(a, orient)} />
              {orientLabel(a) && <span className="orienttag">{orientLabel(a)}</span>}
            </div>
            <div className="cname">{a.name}</div>
            {editMode ? (
              <>
                <button
                  className="badge dl"
                  data-act="export"
                  aria-label="書き出す"
                  onClick={(e) => {
                    e.stopPropagation();
                    app.openModal(<ExportModal a={a} />);
                  }}
                >
                  <IconDownload className="ic" />
                </button>
                <button
                  className="badge edit"
                  data-act="edit"
                  aria-label="編集する"
                  onClick={(e) => {
                    e.stopPropagation();
                    app.go({ name: "editor", id: a.id });
                  }}
                >
                  <IconPencil className="ic" />
                </button>
              </>
            ) : (
              <button
                className="badge info"
                data-act="info"
                aria-label="基本情報"
                onClick={(e) => {
                  e.stopPropagation();
                  app.openModal(<InfoModal a={a} />);
                }}
              >
                <IconInfoCircle className="ic" />
              </button>
            )}
          </div>
        ))}
        {editMode && (
          <div>
            <button className="blank" id="blankBtn" onClick={() => void importFlow()}>
              <IconUpload className="ic" />
              <span className="btitle">ブランク</span>
              <span className="bsub">押すとファイルから読み込む（.asobiba）</span>
              <span
                className="newbtn"
                id="newBtn"
                onClick={(e) => {
                  e.stopPropagation();
                  app.openModal(<NewAsobibaModal />);
                }}
              >
                ＋ あたらしく作る
              </span>
            </button>
          </div>
        )}
      </div>
      {app.asobibas.length === 0 && !editMode && (
        <p className="sub">あそびばがまだありません。鉛筆ボタンから編集モードに入って作ってね。</p>
      )}
    </div>
  );
}
