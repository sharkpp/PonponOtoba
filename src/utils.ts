export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const clamp = (v: number, a: number, b: number) =>
  Math.min(b, Math.max(a, v));
export const fmtDur = (sec: number) => {
  sec = Math.max(0, Math.round(sec));
  return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
};
export const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
};

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 4000);
}

export async function shareBlob(blob: Blob, name: string): Promise<boolean> {
  if (!navigator.canShare) return false;
  const f = new File([blob], name, { type: blob.type || "application/octet-stream" });
  if (!navigator.canShare({ files: [f] })) return false;
  try {
    await navigator.share({ files: [f], title: name });
    return true;
  } catch {
    return false;
  }
}
