// Verification: home/play/record/edit/lock/export/import + layout shots.
// Builds the Vite app, serves dist/, and checks it in headless Chrome.
// Usage: node tools/test.mjs
import puppeteer from "puppeteer-core";
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shots = path.join(root, "shots");
fs.mkdirSync(shots, { recursive: true });
const chrome = execSync(
  "find ~/workspace/shot-tool/chrome-headless-shell -name chrome-headless-shell -type f | head -1"
).toString().trim();
execSync("npm run build", { cwd: root, stdio: "inherit" });
const server = spawn("python3", ["-m", "http.server", "8795", "--directory", "dist"], { cwd: root, stdio: "ignore" });
await new Promise(r => setTimeout(r, 900));
let failures = 0;
const check = (name, ok, extra = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${extra ? " — " + extra : ""}`);
  if (!ok) failures++;
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  const browser = await puppeteer.launch({
    executablePath: chrome,
    args: ["--no-sandbox", "--disable-gpu", "--autoplay-policy=no-user-gesture-required"],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });

  // portrait home
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.goto("http://127.0.0.1:8795/", { waitUntil: "networkidle0" });
  await sleep(600);
  check("home cards", await page.$$eval(".card", els => els.length) === 6);
  check("no author under title", !(await page.$(".cauthor")));
  check("sample names", await page.$$eval(".cname", els =>
    els.map(e => e.textContent).join(",")) ===
    "どうぶつ,がっき,のりもの,ぴあの,おもちゃ,がっきいろいろ");
  await page.screenshot({ path: path.join(shots, "home-portrait.png") });

  // play + tap
  await page.click(".card");
  await sleep(500);
  check("play spots", await page.$$eval("#stage .spotmark", els => els.length) === 5);
  const stage = await page.$("#stage");
  const box = await stage.boundingBox();
  await page.touchscreen.tap(box.x + box.width * 0.157, box.y + box.height * 0.603);
  await sleep(300);
  check("tap ripple/note", await page.$eval("#stage", el =>
    !!el.querySelector(".ripple,.note-float")));
  await page.screenshot({ path: path.join(shots, "play-portrait.png") });

  // recording: start, tap twice, stop, save
  await page.click("#recBtn");
  await sleep(300);
  check("rec banner", !!(await page.$("#recBanner")));
  await page.touchscreen.tap(box.x + box.width * 0.157, box.y + box.height * 0.603);
  await sleep(450);
  await page.touchscreen.tap(box.x + box.width * 0.661, box.y + box.height * 0.62);
  await sleep(300);
  await page.screenshot({ path: path.join(shots, "recording-portrait.png") });
  await page.click("#recStop");
  await sleep(400);
  check("save modal", !!(await page.$("#recSave")));
  await page.click("#recSave");
  await sleep(900);
  await page.click("#listBtn");
  await sleep(500);
  check("recording saved in list",
    await page.$$eval(".recitem", els => els.length) === 1);
  await page.screenshot({ path: path.join(shots, "recordings-portrait.png") });
  await page.click("#backBtn");
  await sleep(400);
  await page.click("#homeBtn");
  await sleep(400);
  check("back home", !!(await page.$(".grid")));

  // edit mode + blank + editor
  await page.click("#editToggle");
  await sleep(400);
  check("blank card", !!(await page.$("#blankBtn")));
  check("edit badges", await page.$$eval(".badge.edit", els => els.length) === 6);
  await page.screenshot({ path: path.join(shots, "home-edit-portrait.png") });
  await page.click(".badge.edit");
  await sleep(500);
  check("editor basic tab", !!(await page.$("#fName")));
  await page.screenshot({ path: path.join(shots, "editor-basic-portrait.png") });
  for (const tab of ["bg", "spot", "sound", "variation"]) {
    await page.click(`[data-tab="${tab}"]`);
    await sleep(350);
    await page.screenshot({ path: path.join(shots, `editor-${tab}-portrait.png`) });
  }
  check("variation modes", await page.$$eval(".radiorow", els => els.length) === 5);
  await page.click("#edSave");
  await sleep(500);
  await page.click("#edBack");
  await sleep(300);
  // confirm dialog
  const yes = await page.$("#mYes");
  if (yes) await yes.click();
  await sleep(400);

  // lock: set kuku for home return, then verify gate appears
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("ponpon-otoba-settings") || "{}");
    s.homeLock = "kuku";
    localStorage.setItem("ponpon-otoba-settings", JSON.stringify(s));
  });
  await page.reload({ waitUntil: "networkidle0" });
  await sleep(600);
  await page.click(".card");
  await sleep(400);
  await page.click("#homeBtn");
  await sleep(400);
  check("kuku lock shown", await page.$$eval(".kukuGrid button", els => els.length) === 9);
  await page.screenshot({ path: path.join(shots, "lock-kuku.png") });
  // solve it
  const q = await page.$eval(".kukuQ", el => el.textContent);
  const m = q.match(/(\d+)\s*×\s*(\d+)/);
  const ans = String(+m[1] * +m[2]);
  await page.evaluate(a => {
    [...document.querySelectorAll(".kukuGrid button")]
      .find(b => b.textContent === a).click();
  }, ans);
  await sleep(400);
  check("kuku unlock to home", !!(await page.$(".grid")));
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("ponpon-otoba-settings") || "{}");
    s.homeLock = "none";
    localStorage.setItem("ponpon-otoba-settings", JSON.stringify(s));
  });

  // export/import roundtrip + WAV render, via page functions
  const rt = await page.evaluate(async () => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open("ponpon-otoba", 1);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    const all = await new Promise((res, rej) => {
      const rq = db.transaction("asobiba").objectStore("asobiba").getAll();
      rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
    });
    const recs = await new Promise((res, rej) => {
      const rq = db.transaction("recordings").objectStore("recordings").getAll();
      rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
    });
    const { buildAsobibaFile, zipRead, renderRecording, materializeAsobiba, readAsobibaFile } = window.__ponpon;
    const blob = await buildAsobibaFile(all.find(x=>x.name==="どうぶつ"), true, recs);
    const entries = await zipRead(blob);
    const reread = await readAsobibaFile(blob);
    const materialized = await materializeAsobiba(reread.manifest, reread.entries);
    const manifest = JSON.parse(new TextDecoder().decode(entries.get("asobiba.json")));
    const wav = await renderRecording([
      { t: 0, item: { source: "builtin", builtinId: "pon", volume: 80, pitch: 0 }, pitchMul: 1 },
      { t: 0.5, item: { source: "builtin", builtinId: "pin", volume: 80, pitch: 0 }, pitchMul: 1 },
    ]);
    const wavHead = new Uint8Array(await wav.blob.slice(0, 4).arrayBuffer());
    return {
      name: manifest.name, author: manifest.author, spots: manifest.spots.length,
      hasRec: Array.isArray(manifest.recordings) && manifest.recordings.length === 1,
      wavDur: wav.duration, wavMagic: String.fromCharCode(...wavHead),
      zipSize: blob.size,
      materializedSpots: materialized.spots.length,
      materializedName: materialized.name,
      samplesKey: localStorage.getItem("ponpon-samples-v"),
    };
  });
  check("export manifest", rt.name === "どうぶつ" && rt.spots === 5, JSON.stringify(rt));
  check("export includes recording", rt.hasRec);
  check("import roundtrip materializes", rt.materializedName === "どうぶつ" && rt.materializedSpots === 5);
  check("samples key kept", rt.samplesKey === "2");
  check("wav render trimmed", rt.wavMagic === "RIFF" && rt.wavDur > 1 && rt.wavDur < 1.4,
    `dur=${rt.wavDur.toFixed(2)}`);

  const alpha = await page.evaluate(async () => {
    const cv = document.createElement("canvas"); cv.width = 100; cv.height = 100;
    const cx = cv.getContext("2d");
    cx.fillStyle = "#f00"; cx.fillRect(50, 0, 50, 100);
    const blob = await new Promise(r => cv.toBlob(r, "image/png"));
    const spot = { kind: "image", imageBlob: blob, imageAspect: 1, size: 0.4, shape: "circle" };
    const { spotHit } = window.__ponpon;
    return {
      transparent: await spotHit(spot, -40, 0, 400, 400),
      opaque: await spotHit(spot, 40, 0, 400, 400),
      outside: await spotHit(spot, 0, 200, 400, 400),
    };
  });
  check("image spot alpha hit", alpha.transparent === false && alpha.opaque === true
    && alpha.outside === false, JSON.stringify(alpha));

  // landscape play + desktop home
  await page.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true });
  await page.reload({ waitUntil: "networkidle0" });
  await sleep(600);
  await page.screenshot({ path: path.join(shots, "home-landscape.png") });
  await page.click(".card");
  await sleep(500);
  await page.screenshot({ path: path.join(shots, "play-landscape.png") });
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto("http://127.0.0.1:8795/", { waitUntil: "networkidle0" });
  await sleep(600);
  await page.screenshot({ path: path.join(shots, "home-desktop.png") });
  await page.click("#settingsBtn");
  await sleep(400);
  check("version 0.3.0 shown", await page.$eval(".screen", el => el.textContent.includes("v0.3.0")));

  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 400));
  await browser.close();
} finally {
  server.kill();
}
console.log(failures === 0 ? "ALL PASS" : `${failures} FAILURES`);
process.exit(failures ? 1 : 0);
