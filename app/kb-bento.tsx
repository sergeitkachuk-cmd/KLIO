"use client";

/* Presentational instruments for the bento setup tiles of «Контент-план» and
   «Конкуренты»: arc picker, dot plot, semicircle gauge, tick range, radar
   rings and signal bars. They only draw state and forward clicks — all the
   data and handlers stay in the module that renders them. */

import { useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

const rad = (deg: number) => (deg * Math.PI) / 180;

/** A rotary wheel: the round knob sits on the tile's left edge and the
 *  options ride an arc around it; the chosen one always turns to face the
 *  knob (reference: the Hemoglobin / Metabolic / Glucose radial menu).
 *  Click, swipe up/down, the knob's arrows or the arrow keys turn it. */
export function KbArcPicker<T extends string>({ options, value, onChange, label, center }: {
  options: { id: T; label: string; icon: ReactNode }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  center: ReactNode;
}) {
  const index = Math.max(0, options.findIndex((option) => option.id === value));
  const drag = useRef<{ y: number; moved: boolean } | null>(null);
  const suppress = useRef(false);
  const move = (delta: number) => {
    const next = Math.max(0, Math.min(options.length - 1, index + delta));
    if (next !== index) onChange(options[next].id);
  };
  return <div className="kb-arc" role="radiogroup" aria-label={label} style={{ "--sel": index } as CSSProperties}
    onKeyDown={(event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowRight") { event.preventDefault(); move(1); }
      if (event.key === "ArrowUp" || event.key === "ArrowLeft") { event.preventDefault(); move(-1); }
    }}
    onPointerDown={(event) => { drag.current = { y: event.clientY, moved: false }; }}
    onPointerMove={(event) => {
      const state = drag.current;
      if (!state || event.buttons === 0) return;
      const dy = event.clientY - state.y;
      if (Math.abs(dy) > 42) { move(dy < 0 ? 1 : -1); state.y = event.clientY; state.moved = true; }
    }}
    onPointerUp={() => { suppress.current = Boolean(drag.current?.moved); drag.current = null; }}
    onPointerCancel={() => { drag.current = null; }}>
    <svg className="kb-arc-guide" viewBox="-240 -240 480 480" aria-hidden="true">
      <circle r="212" pathLength="100"/>
      <circle className="kb-arc-guide-inner" r="150"/>
      <path className="kb-arc-window" d="M 206 -40 A 212 212 0 0 1 206 40"/>
    </svg>
    <span className="kb-arc-knob">
      <i aria-hidden="true"/>
      <b aria-hidden="true">{center}</b>
      <button type="button" className="kb-arc-step is-up" aria-label="Предыдущий вариант" disabled={index === 0} onClick={() => move(-1)}><ChevronUp size={15}/></button>
      <button type="button" className="kb-arc-step is-down" aria-label="Следующий вариант" disabled={index === options.length - 1} onClick={() => move(1)}><ChevronDown size={15}/></button>
    </span>
    {options.map((option, position) => {
      const active = option.id === value;
      const offset = position - index;
      return <button key={option.id} type="button" role="radio" aria-checked={active} tabIndex={active ? 0 : -1} className={active ? "is-active" : ""}
        data-far={Math.abs(offset) > 2} style={{ "--i": position, "--d": Math.abs(offset) } as CSSProperties}
        onClick={() => { if (suppress.current) { suppress.current = false; return; } onChange(option.id); }}>
        <span className="kb-arc-icon" aria-hidden="true">{option.icon}</span>{option.label}
      </button>;
    })}
  </div>;
}

/** One dot per planned topic, on faint vertical rules (reference: dot plot). */
export function KbDots({ count }: { count: number }) {
  const columns = count <= 13 ? Math.max(1, count) : Math.min(13, Math.ceil(count / 2));
  return <span className="kb-dots" style={{ "--cols": columns } as CSSProperties} aria-hidden="true">
    {Array.from({ length: count }, (_, index) => <i key={index} style={{ "--k": index } as CSSProperties}/>)}
  </span>;
}

/** Round counter with a dotted bezel, track, fill and a knob at its end. */
export function KbDial({ value, max, unit }: { value: number; max: number; unit: string }) {
  const fraction = Math.max(0, Math.min(1, value / max));
  const angle = fraction * 360;
  const knob = { x: 60 + 46 * Math.sin(rad(angle)), y: 60 - 46 * Math.cos(rad(angle)) };
  return <span className="kb-dial-face" aria-hidden="true">
    <svg viewBox="0 0 120 120">
      <circle className="kb-dial-ticks" cx="60" cy="60" r="57"/>
      <path className="kb-dial-cross" d="M60 22 V34 M60 86 V98 M22 60 H34 M86 60 H98"/>
      <circle className="kb-dial-track" cx="60" cy="60" r="46"/>
      <circle className="kb-dial-fill" cx="60" cy="60" r="46" pathLength="100" transform="rotate(-90 60 60)" style={{ strokeDasharray: `${fraction * 100} 100` }}/>
      <circle className="kb-dial-knob" cx={knob.x} cy={knob.y} r="5"/>
    </svg>
    <b>{value}<small>{unit}</small></b>
  </span>;
}

/** Semicircle gauge with a tick crown (reference: Score calculation). */
export function KbGauge({ value, max, mark, caption }: { value: number; max: number; mark?: number; caption?: ReactNode }) {
  const fraction = Math.max(0, Math.min(1, value / max));
  const point = (f: number, r: number) => ({ x: 80 + r * Math.cos(rad(180 - f * 180)), y: 82 - r * Math.sin(rad(180 - f * 180)) });
  const knob = point(fraction, 60);
  const markPoint = mark !== undefined ? [point(mark / max, 50), point(mark / max, 72)] : null;
  return <span className="kb-gauge" aria-hidden="true">
    <svg viewBox="0 0 160 92">
      {Array.from({ length: 25 }, (_, index) => {
        const a = point(index / 24, 70), b = point(index / 24, index % 6 === 0 ? 78 : 74);
        return <line key={index} className={index === Math.round(fraction * 24) ? "is-lit is-tip" : index / 24 <= fraction ? "is-lit" : ""} x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>;
      })}
      <path className="kb-gauge-track" d="M20 82 A60 60 0 0 1 140 82"/>
      <path className="kb-gauge-fill" d="M20 82 A60 60 0 0 1 140 82" pathLength="100" style={{ strokeDasharray: `${fraction * 100} 100` }}/>
      {markPoint && <line className="kb-gauge-mark" x1={markPoint[0].x} y1={markPoint[0].y} x2={markPoint[1].x} y2={markPoint[1].y}/>}
      <circle className="kb-gauge-knob" cx={knob.x} cy={knob.y} r="5.5"/>
    </svg>
    {caption && <b>{caption}</b>}
  </span>;
}

/** Tick ruler with a marker and an optional minimum (reference: Range). */
export function KbRange({ value, max, min, labels }: { value: number; max: number; min?: number; labels: [string, string, string] }) {
  const at = (n: number) => `${(Math.max(0, Math.min(max, n)) / max) * 100}%`;
  return <span className="kb-range" aria-hidden="true">
    <span className="kb-range-ticks">{Array.from({ length: max * 5 + 1 }, (_, index) => <i key={index} className={index % 5 === 0 ? "is-major" : ""}/>)}</span>
    <span className="kb-range-rail"><u style={{ width: at(value) }}/></span>
    {min !== undefined && <span className="kb-range-min" style={{ left: at(min) }}/>}
    <span className="kb-range-marker" style={{ left: at(value) }}/>
    <span className="kb-range-labels"><small>{labels[0]}</small><small style={{ left: min !== undefined ? at(min) : "50%" }}>{labels[1]}</small><small>{labels[2]}</small></span>
  </span>;
}

/** Concentric search areas; the chosen ring lights up (reference: Variability). */
export function KbRadar({ level }: { level: 0 | 1 | 2 }) {
  const rings = [78, 54, 30];
  return <span className="kb-radar" aria-hidden="true">
    <svg viewBox="0 0 180 180">
      <path className="kb-radar-cross" d="M90 4 V176 M4 90 H176"/>
      {rings.map((r, index) => <circle key={r} cx="90" cy="90" r={r} className={index === level ? "is-active" : index < level ? "is-outer" : ""}/>)}
      {[[90 + 54 * Math.cos(rad(35)), 90 - 54 * Math.sin(rad(35))], [90 + 78 * Math.cos(rad(160)), 90 - 78 * Math.sin(rad(160))], [90 + 30 * Math.cos(rad(-70)), 90 - 30 * Math.sin(rad(-70))]].map(([x, y], index) =>
        <circle key={index} className={`kb-radar-dot ${index === [1, 0, 2][level] ? "is-active" : ""}`} cx={x} cy={y} r="4"/>)}
      <circle className="kb-radar-core" cx="90" cy="90" r="7"/>
    </svg>
  </span>;
}

/** Four signal bars (reference: Signal · Connect). */
export function KbSignal({ on }: { on: boolean }) {
  return <span className={`kb-signal-bars ${on ? "is-on" : ""}`} aria-hidden="true">{[0, 1, 2, 3].map((index) => <i key={index} style={{ height: `${6 + index * 4}px` }}/>)}</span>;
}

/** Dots on a dotted orbit around a core — one per item, up to 12. */
export function KbOrbit({ count }: { count: number }) {
  const shown = Math.min(12, Math.max(0, count));
  return <span className="kb-orbit" aria-hidden="true">
    <svg viewBox="0 0 64 64">
      <circle className="kb-orbit-ring" cx="32" cy="32" r="24"/>
      <circle className="kb-orbit-core" cx="32" cy="32" r="4"/>
      {Array.from({ length: shown }, (_, index) => {
        const a = rad(-90 + (index * 360) / Math.max(1, shown));
        return <circle key={index} className={index === 0 ? "is-lead" : ""} cx={32 + 24 * Math.cos(a)} cy={32 + 24 * Math.sin(a)} r="3"/>;
      })}
    </svg>
  </span>;
}
