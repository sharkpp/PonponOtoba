import { useRef, useState, type ReactNode } from "react";
import type { Asobiba, Background, Orient, Spot } from "../types";
import { bgDataURL } from "../builtin";
import { blobURL, spotDims, spotScreenPos } from "../stage";

/** Segmented control (same look as before). */
export function Seg<T extends string>(props: {
  name: string;
  options: [T, string][];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg" data-seg={props.name}>
      {props.options.map(([v, label]) => (
        <button
          key={v}
          data-v={v}
          className={v === props.value ? "on" : ""}
          onClick={() => props.onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Field(props: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <label>{props.label}</label>
      {props.children}
    </div>
  );
}

/**
 * Numeric input per the shared rule: right-aligned, clearable while focused,
 * restores the previous value on blur when empty/invalid, unit in grey inside.
 */
export function NumberField(props: {
  id?: string;
  value: string;
  placeholder?: string;
  unit?: string;
  inputMode?: "numeric" | "decimal";
  validate?: (v: string) => boolean;
  onCommit: (v: string) => void;
  onTextChange?: (v: string) => void;
}) {
  const [text, setText] = useState(props.value);
  const prev = useRef(props.value);
  const input = (
    <input
      type="number"
      inputMode={props.inputMode ?? "numeric"}
      id={props.id}
      placeholder={props.placeholder}
      value={text}
      onFocus={() => {
        prev.current = text;
      }}
      onChange={(e) => { setText(e.target.value); props.onTextChange?.(e.target.value); }}
      onBlur={() => {
        const v = text.trim();
        const ok = v !== "" && (props.validate ? props.validate(v) : !isNaN(Number(v)));
        if (ok) {
          prev.current = v;
          props.onCommit(v);
        } else {
          setText(prev.current);
          props.onTextChange?.(prev.current);
        }
      }}
    />
  );
  if (!props.unit) return input;
  return (
    <div className="numwrap">
      {input}
      <span className="unit">{props.unit}</span>
    </div>
  );
}

export function BgView({ bg }: { bg: Background }) {
  if (bg.type === "color") {
    return <div className="bgimg" style={{ background: bg.color }} />;
  }
  const src = bg.type === "image" && bg.blob ? blobURL(bg.blob) : bgDataURL(bg.builtinId || "animals");
  return (
    <img
      className="bgimg"
      src={src}
      alt=""
      draggable={false}
      style={{
        objectFit: bg.fit === "contain" ? "contain" : "cover",
        objectPosition: `${(bg.focal?.x ?? 0.5) * 100}% ${(bg.focal?.y ?? 0.5) * 100}%`,
        background: "#dceefb",
      }}
    />
  );
}

export function SpotMark(props: {
  a: Asobiba;
  spot: Spot;
  orient: Orient;
  stageW: number;
  stageH: number;
  editor?: boolean;
  index?: number;
  selected?: boolean;
  motionClass?: string;
}) {
  const { a, spot, orient, stageW, stageH } = props;
  const { x, y } = spotScreenPos(a, spot, orient, stageW, stageH);
  const { w, h } = spotDims(spot, stageW, stageH);
  const isImage = spot.kind === "image" && spot.imageBlob;
  const marker = isImage
    ? props.selected
      ? "selected"
      : ""
    : props.editor
      ? "clear"
      : spot.marker;
  const cls = [
    "spotmark",
    spot.shape === "rect" ? "rect" : "",
    marker,
    props.selected ? "selected" : "",
    props.motionClass || "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div
      className={cls}
      data-spot={spot.id}
      style={{ left: x, top: y, width: w, height: h }}
    >
      {isImage && (
        <img className="spotimg" src={blobURL(spot.imageBlob!)} alt="" draggable={false} />
      )}
      <div className="ring" />
      {props.editor && <div className="num">{(props.index ?? 0) + 1}</div>}
    </div>
  );
}
