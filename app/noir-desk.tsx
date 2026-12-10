"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import { ArrowUpRight, Building2, CalendarDays, ChartNoAxesColumn, ChevronLeft, ChevronRight, FileText, FolderOpen, Image as ImageIcon, Layers, ListChecks, PenLine, Plus, Search, WandSparkles } from "lucide-react";
import { russianPlural } from "./russian-plural.mjs";
import { KlioMark } from "./klio-mark";

/* Start screen of the professional workspace ("noir" skin): a 3D fan of
   tool folders. Purely presentational — every action is a callback the
   workspace already had for the previous EditorialDesk. */

type DeskMaterial = { id: string; title: string; body: string; imageUrl?: string };
type DeskTool = { id: string; title: string; text: string; cta: string };
export type NoirDeskNumbers = { generations: number; research: number; edits: number; saved: number; brandScore: number };

const ICONS = {
  brand: Building2, history: FolderOpen, "content-plan": ListChecks, generator: PenLine, images: ImageIcon,
  adaptation: WandSparkles, publications: CalendarDays, semantics: Search, competitors: ChartNoAxesColumn,
} as const;
const ORDER = ["brand", "history", "content-plan", "generator", "images", "adaptation", "publications", "semantics", "competitors"] as const;
const SHORT: Record<string, string> = {
  brand: "Бренд", history: "Материалы", "content-plan": "Контент‑план", generator: "Тексты", images: "Изображения",
  adaptation: "Редакторы", publications: "Публикации", semantics: "Семантика", competitors: "Конкуренты",
};
const EXTRA: DeskTool[] = [
  { id: "history", title: "Материалы", text: "Все тексты, изображения и исследования бренда в одной коллекции. Откройте любой материал и продолжите работу в редакторе.", cta: "Открыть коллекцию" },
  { id: "images", title: "Генератор изображений", text: "Опишите, что должно быть на картинке, — КЛИО создаст изображение и сохранит его в «Материалы».", cta: "Создать изображение" },
];

/* A sample of what lives inside each folder, drawn on its front sheet. */
function FolderPeek({ id }: { id: string }) {
  switch (id) {
    case "brand": return <span className="fp fp-brand"><em>Профиль бренда</em><span className="fp-row"><u className="fp-avatar">К</u><b>Кофейня «Зерно»</b></span><span className="fp-chips"><s>тёплый</s><s>экспертный</s><s>без канцелярита</s></span></span>;
    case "history": return <span className="fp fp-list"><em>Материалы</em><span><u/><b>Пост · зимнее меню</b><small>12.12</small></span><span><u data-k="img"/><b>Обложка для VK</b><small>09.12</small></span><span><u/><b>Статья о зерне</b><small>04.12</small></span></span>;
    case "content-plan": return <span className="fp fp-check"><em>План на неделю</em><span data-done="1"><u/>Анонс новинки</span><span data-done="1"><u/>Кейс гостя</span><span><u/>Опрос в сторис</span><span><u/>Подборка рецептов</span></span>;
    case "generator": return <span className="fp fp-text"><em>Черновик</em><b>5 идей для зимней витрины</b><span className="fp-lines"><i/><i/><i/><i/></span></span>;
    case "images": return <span className="fp fp-image"><span className="fp-pic"><u/></span><em>Обложка · 1536×1024</em></span>;
    case "adaptation": return <span className="fp fp-edit"><em>Редактура</em><span><s>в целях повышения</s> <b>чтобы</b> гости</span><span>быстрее находили <s>данный</s> <b>наш</b> сезонный</span><span>напиток в меню.</span></span>;
    case "publications": return <span className="fp fp-cal"><em>Декабрь</em><span className="fp-grid">{Array.from({ length: 14 }, (_, day) => <i key={day} data-on={day === 2 || day === 6 || day === 10 ? "1" : undefined}>{day + 7}</i>)}</span></span>;
    case "semantics": return <span className="fp fp-sem"><em>Запросы</em>{[["кофе с собой", 92], ["зерно обжарка", 64], ["раф на овсяном", 41]].map(([word, value]) => <span key={word}><b>{word}</b><u style={{ width: `${value}%` }}/></span>)}</span>;
    case "competitors": return <span className="fp fp-bars"><em>Охват конкурентов</em><span className="fp-chart">{[38, 62, 48, 84, 56, 70].map((value, index) => <i key={index} style={{ height: `${value}%` }} data-me={index === 3 ? "1" : undefined}/>)}</span></span>;
    default: return null;
  }
}

function greeting(hour: number) {
  if (hour < 5) return "Доброй ночи.";
  if (hour < 12) return "Доброе утро.";
  if (hour < 18) return "Добрый день.";
  return "Добрый вечер.";
}

function formatDate(value: string, options: Intl.DateTimeFormatOptions) {
  return new Date(value).toLocaleString("ru-RU", options);
}

export function NoirDesk({ material, publication, count, tools, statistics, numbers, onOpenMaterial, onPublications, onCreate, onTool }: {
  material?: DeskMaterial; publication?: { title: string; scheduledAt: string }; count: number;
  tools: DeskTool[]; statistics: { label: string; value: number }[]; numbers: NoirDeskNumbers;
  onOpenMaterial: () => void; onPublications: () => void; onCreate: () => void; onTool: (id: string) => void;
}) {
  const deck = ORDER.map(id => tools.find(tool => tool.id === id) || EXTRA.find(tool => tool.id === id)).filter((tool): tool is DeskTool => Boolean(tool));
  const total = deck.length;
  const [active, setActive] = useState(() => Math.max(0, deck.findIndex(tool => tool.id === "generator")));
  const [initial] = useState(active);
  const [hello, setHello] = useState({ title: "Добрый день.", date: "" });
  const [hover, setHover] = useState<number | null>(null);
  const rigRef = useRef<HTMLDivElement>(null);
  const fanRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const current = deck[active] || deck[0];

  useEffect(() => {
    const now = new Date();
    queueMicrotask(() => setHello({ title: greeting(now.getHours()), date: now.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" }) }));
  }, []);

  /* Smooth fan physics. The fan has a continuous position (pos) that eases
     toward a target every animation frame; wheel and drag move the target
     continuously and snap it to the nearest folder when the gesture ends.
     Folder transforms are derived from per-folder CSS variables written
     straight to the DOM, so nothing jumps between React renders. */
  const physics = useRef({ pos: initial, target: initial, frame: 0, last: 0, active: initial, snapTimer: 0 });
  const paint = (pos: number) => {
    const rig = rigRef.current;
    if (rig) [...rig.children].forEach((node, index) => {
      const el = node as HTMLElement;
      const d = index - pos;
      const ad = Math.abs(d);
      el.style.setProperty("--d", d.toFixed(4));
      el.style.setProperty("--ad", ad.toFixed(4));
      el.style.setProperty("--k", Math.max(-1, Math.min(1, d)).toFixed(4));
      el.style.setProperty("--n", Math.max(0, 1 - ad).toFixed(4));
      // Horizontal offset: generous next to the centre, tighter far away so
      // the outermost folders stay clear of the info card.
      const x = 82 * Math.min(ad, 1) + 62 * Math.min(ad, 2.5) + 30 * Math.max(0, ad - 2.5);
      el.style.setProperty("--x", `${(Math.sign(d) * x).toFixed(2)}px`);
      el.style.zIndex = String(100 - Math.round(ad * 10));
    });
    const knob = knobRef.current;
    if (knob) {
      const t = total > 1 ? pos / (total - 1) : .5;
      knob.style.left = `${((1 - t) ** 2 * 60 + 2 * (1 - t) * t * 500 + t ** 2 * 940) / 10}%`;
      knob.style.top = `${(((1 - t) ** 2 * 104 + 2 * (1 - t) * t * -36 + t ** 2 * 104) / 120) * 100}%`;
    }
  };
  const tick = (time: number) => {
    const state = physics.current;
    const dt = state.last ? Math.min(64, time - state.last) : 16;
    state.last = time;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const gap = state.target - state.pos;
    state.pos = reduce || Math.abs(gap) < .0015 ? state.target : state.pos + gap * (1 - Math.exp(-dt / 105));
    paint(state.pos);
    const rounded = Math.max(0, Math.min(total - 1, Math.round(state.pos)));
    if (rounded !== state.active) { state.active = rounded; setActive(rounded); }
    if (state.pos !== state.target) state.frame = requestAnimationFrame(tick);
    else { state.frame = 0; state.last = 0; }
  };
  const aim = (target: number) => {
    const state = physics.current;
    state.target = Math.max(0, Math.min(total - 1, target));
    if (!state.frame) state.frame = requestAnimationFrame(tick);
  };
  const go = (index: number) => aim(index);
  const move = (step: number) => {
    const base = Math.round(physics.current.target);
    go((base + step + total) % total);
  };
  useEffect(() => {
    const state = physics.current;
    paint(state.pos);
    return () => { cancelAnimationFrame(state.frame); window.clearTimeout(state.snapTimer); state.frame = 0; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); }
    if (event.key === "ArrowRight") { event.preventDefault(); move(1); }
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onTool(current.id); }
  };

  // Folders are rotated in 3D, so their own hit areas are thin slivers. The
  // fan hit-tests by the projected rectangles instead: of every folder under
  // the pointer, the one drawn on top (closest to the current one) wins.
  const folderAt = (clientX: number, clientY: number) => {
    const bodies = fanRef.current ? [...fanRef.current.querySelectorAll<HTMLElement>(".nd-folder-body")] : [];
    let best: number | null = null;
    let bestRank = Infinity;
    bodies.forEach((body, index) => {
      const box = body.getBoundingClientRect();
      if (clientX < box.left || clientX > box.right || clientY < box.top - 24 || clientY > box.bottom + 24) return;
      const rank = Math.abs(index - physics.current.pos);
      if (rank < bestRank) { bestRank = rank; best = index; }
    });
    return best;
  };

  // Drag / swipe: the fan follows the finger 1:1, then glides to the nearest
  // folder, carrying the release velocity.
  const drag = useRef<{ x: number; start: number; moved: boolean; id: number; vx: number; t: number } | null>(null);
  const PX_PER_FOLDER = 120;
  const onFanDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    drag.current = { x: event.clientX, start: physics.current.target, moved: false, id: event.pointerId, vx: 0, t: event.timeStamp };
  };
  const onFanMove = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (state && state.id === event.pointerId) {
      const dx = event.clientX - state.x;
      if (!state.moved && Math.abs(dx) > 6) {
        state.moved = true;
        try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
        setHover(null);
      }
      if (state.moved) {
        const target = state.start - dx / PX_PER_FOLDER;
        const dt = Math.max(1, event.timeStamp - state.t);
        const v = (target - physics.current.target) / dt;
        state.vx = state.vx * .6 + v * .4;
        state.t = event.timeStamp;
        aim(target);
        return;
      }
    }
    if (event.pointerType === "mouse") setHover(folderAt(event.clientX, event.clientY));
  };
  const onFanUp = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    drag.current = null;
    if (!state || state.id !== event.pointerId) return;
    if (state.moved) {
      const fling = Math.max(-1.5, Math.min(1.5, state.vx * 90));
      go(Math.round(physics.current.target + fling));
      return;
    }
    const hit = folderAt(event.clientX, event.clientY);
    if (hit === null) return;
    if (hit === physics.current.active && Math.abs(physics.current.pos - hit) < .3) onTool(deck[hit].id);
    else go(hit);
  };
  const onFanCancel = () => {
    if (drag.current?.moved) go(Math.round(physics.current.target));
    drag.current = null;
  };

  // Horizontal trackpad / shift+wheel scrolling glides through the folders
  // and settles on the nearest one once the gesture stops. Native listener:
  // React's onWheel is passive and can't stop the browser's swipe-back.
  useEffect(() => {
    const fan = fanRef.current;
    if (!fan) return;
    const onWheel = (event: WheelEvent) => {
      const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.shiftKey ? event.deltaY : 0;
      if (!raw) return;
      event.preventDefault();
      const state = physics.current;
      const dx = event.deltaMode === 1 ? raw * 40 : raw;
      aim(state.target + dx / 160);
      window.clearTimeout(state.snapTimer);
      state.snapTimer = window.setTimeout(() => aim(Math.round(state.target)), 120);
    };
    fan.addEventListener("wheel", onWheel, { passive: false });
    return () => fan.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);
  const onTilt = (event: PointerEvent<HTMLDivElement>) => {
    const rig = rigRef.current;
    if (!rig || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    rig.style.setProperty("--nd-tilt-x", `${((event.clientY - box.top) / box.height - .5) * -6}deg`);
    rig.style.setProperty("--nd-tilt-y", `${((event.clientX - box.left) / box.width - .5) * 8}deg`);
  };
  const resetTilt = () => { rigRef.current?.style.setProperty("--nd-tilt-x", "0deg"); rigRef.current?.style.setProperty("--nd-tilt-y", "0deg"); };

  const stat = (id: string): { value: string; unit?: string; note: string } | null => {
    if (id === "brand") return { value: String(numbers.brandScore), unit: "%", note: "профиль бренда заполнен" };
    if (id === "history") return { value: String(count), note: `${russianPlural(count, ["материал", "материала", "материалов"])} в коллекции` };
    if (id === "generator") return { value: String(numbers.generations), note: "материалов создано" };
    if (id === "adaptation") return { value: String(numbers.edits), note: "правок в редакторах" };
    if (id === "semantics" || id === "competitors") return { value: String(numbers.research), note: "исследований проведено" };
    if (id === "publications") return publication ? { value: formatDate(publication.scheduledAt, { day: "numeric" }), unit: formatDate(publication.scheduledAt, { month: "short" }), note: "ближайшая публикация" } : { value: "0", note: "публикаций в очереди" };
    return null;
  };
  const currentStat = stat(current.id);
  // Knob rides the quadratic arc drawn in the SVG (P0 60,104 · P1 500,-36 · P2 940,104).
  const t0 = total > 1 ? initial / (total - 1) : .5;
  const knob = { x: (1 - t0) ** 2 * 60 + 2 * (1 - t0) * t0 * 500 + t0 ** 2 * 940, y: (1 - t0) ** 2 * 104 + 2 * (1 - t0) * t0 * -36 + t0 ** 2 * 104 };

  return <div className="noir-desk">
    <header className="nd-hero">
      <div className="nd-hero-copy">
        <span className="nd-kicker"><i aria-hidden="true"/>{hello.date || "Ваша редакция"}</span>
        <h1>{hello.title} <span>Что расскажем сегодня?</span></h1>
      </div>
      <button type="button" className="nd-primary" onClick={onCreate}>Новый материал<span aria-hidden="true"><ArrowUpRight size={18}/></span></button>
    </header>

    <div className="nd-toolbar">
      <div className="nd-chips">
        <button type="button" className="nd-chip" onClick={() => onTool("history")}><FolderOpen size={16}/>Материалы <em>({count})</em></button>
        <button type="button" className="nd-chip" onClick={() => go(Math.max(0, deck.findIndex(tool => tool.id === "generator")))}><Layers size={16}/>Инструменты <em>({deck.length})</em></button>
        <button type="button" className="nd-chip" onClick={onPublications}><CalendarDays size={16}/>Календарь</button>
      </div>
      <button type="button" className="nd-timeline" onClick={onPublications}>
        <span className="nd-timeline-date"><CalendarDays size={15}/>{publication ? formatDate(publication.scheduledAt, { day: "numeric", month: "long" }) : "Сегодня"}</span>
        <span className="nd-timeline-bar">
          <i aria-hidden="true"/>
          <b>{publication ? publication.title : "Публикаций пока нет — запланируйте первую"}</b>
          <small>{publication ? formatDate(publication.scheduledAt, { hour: "2-digit", minute: "2-digit" }) : "Открыть"}</small>
        </span>
      </button>
    </div>

    <section className="nd-stage" aria-label="Инструменты КЛИО" onPointerMove={onTilt} onPointerLeave={resetTilt}>
      <div className="nd-arc">
        <svg viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true"><path d="M60 104 Q500 -36 940 104"/></svg>
        <div className="nd-knob" ref={knobRef} style={{ left: `${knob.x / 10}%`, top: `${(knob.y / 120) * 100}%` }}>
          <button type="button" aria-label="Предыдущий инструмент" onClick={() => move(-1)}><ChevronLeft size={15}/></button>
          <button type="button" aria-label="Следующий инструмент" onClick={() => move(1)}><ChevronRight size={15}/></button>
        </div>
      </div>

      <div className="nd-fan" ref={fanRef} role="listbox" aria-label="Выберите инструмент: стрелки влево и вправо, Enter — открыть" aria-activedescendant={`nd-folder-${current.id}`} tabIndex={0} onKeyDown={onKey}
        onPointerDown={onFanDown} onPointerMove={onFanMove} onPointerUp={onFanUp} onPointerCancel={onFanCancel} onPointerLeave={() => setHover(null)} data-hovering={hover !== null && hover !== active}>
        <div className="nd-rig" ref={rigRef}>
          {deck.map((tool, index) => {
            const d = index - active;
            const d0 = index - initial;
            const Icon = ICONS[tool.id as keyof typeof ICONS] || FileText;
            return <button key={tool.id} id={`nd-folder-${tool.id}`} type="button" role="option" aria-selected={d === 0} tabIndex={-1}
              className="nd-folder" data-side={d < 0 ? "l" : d > 0 ? "r" : "c"} data-far={Math.abs(d) > 1} data-hover={hover === index}
              style={{ "--d": d0, "--ad": Math.abs(d0), "--k": Math.max(-1, Math.min(1, d0)), "--n": Math.max(0, 1 - Math.abs(d0)), "--i": index, zIndex: 100 - Math.abs(d0) * 10 } as CSSProperties}
              aria-label={d === 0 ? `${tool.title}: ${tool.cta}` : tool.title}>
              <span className="nd-folder-body">
                <span className="nd-sheets" aria-hidden="true"><i/><i className="nd-sheet-front"><FolderPeek id={tool.id}/></i></span>
                <span className="nd-folder-index">{String(index + 1).padStart(2, "0")}</span>
                <span className="nd-folder-label"><Icon size={17}/>{SHORT[tool.id] || tool.title}</span>
              </span>
            </button>;
          })}
        </div>
        <span className="nd-floor" aria-hidden="true"/>
      </div>

      <article className="nd-float" key={current.id}>
        <header><b>{current.title}</b><button type="button" onClick={() => onTool(current.id)} aria-label={current.cta}><ArrowUpRight size={16}/></button></header>
        <small>{current.cta}</small>
        <strong>{currentStat ? <>{currentStat.value}{currentStat.unit && <sup>{currentStat.unit}</sup>}</> : <>{String(active + 1).padStart(2, "0")}<sup>/{String(deck.length).padStart(2, "0")}</sup></>}</strong>
        <footer><span>{currentStat?.note || "инструмент КЛИО"}</span><i aria-hidden="true"/></footer>
      </article>

      <p className="nd-caption" key={`caption-${current.id}`} aria-live="polite">{current.text}</p>
    </section>

    <div className="nd-bottom">
      <section className="nd-panel nd-stats" aria-labelledby="nd-stats-title">
        <header><div><h3 id="nd-stats-title">Ваша статистика</h3><p>Всё, что сделано вместе с КЛИО</p></div></header>
        <div className="nd-table" role="table" aria-label="Статистика">
          <div className="nd-row nd-row-head" role="row"><span role="columnheader">Всего</span><span role="columnheader">Показатель</span></div>
          {statistics.map(item => <div className="nd-row" role="row" key={item.label}><b role="cell">{item.value.toLocaleString("ru-RU")}</b><span role="cell">{item.label}</span></div>)}
        </div>
        <button type="button" className="nd-plus" onClick={onCreate} aria-label="Новый материал"><Plus size={18}/></button>
      </section>

      <section className="nd-continue" aria-labelledby="nd-continue-title">
        <span className="nd-continue-lamp" aria-hidden="true"/>
        <header className="nd-continue-head">
          <span className="nd-continue-kicker">{material ? "Последний материал бренда" : "Начните с идеи — КЛИО поможет с остальным"}</span>
          <h3 id="nd-continue-title">{material ? "Продолжить работу" : "Следующая история"}</h3>
        </header>
        <button type="button" className="nd-file" onClick={material ? onOpenMaterial : onCreate}>
          <span className="nd-file-thumb">{material?.imageUrl ? <Image src={material.imageUrl} alt="" width={64} height={64} unoptimized/> : <FileText size={22}/>}</span>
          <span className="nd-file-copy"><b>{material?.title || "Дайте вашей идее форму"}</b><small>{material ? (material.body || "Открыть материал").slice(0, 200) : "Создайте текст, найдите визуальный образ и подготовьте публикацию."}</small></span>
          <span className="nd-file-go" aria-hidden="true"><ArrowUpRight size={18}/></span>
        </button>
        <div className="nd-track">
          <span className="nd-track-label"><CalendarDays size={15}/><span>{publication ? `Публикация «${publication.title}»` : "Черновик → публикация"}</span></span>
          <i aria-hidden="true"><u/></i>
          <small>{publication ? formatDate(publication.scheduledAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "по готовности"}</small>
        </div>
        <div className="nd-peek" aria-label="Быстрый переход">
          {["adaptation", "images", "content-plan"].map(id => {
            const tool = deck.find(item => item.id === id);
            if (!tool) return null;
            const Icon = ICONS[id as keyof typeof ICONS];
            return <button type="button" key={id} onClick={() => onTool(id)}>
              <span className="nd-peek-icon" aria-hidden="true"><Icon size={17}/></span>
              <span className="nd-peek-copy"><b>{SHORT[id]}</b><small>{tool.cta}</small></span>
              <span className="nd-peek-go" aria-hidden="true"><ArrowUpRight size={15}/></span>
            </button>;
          })}
        </div>
      </section>
    </div>
  </div>;
}

/* Decorative "lamp stage" for module headers: a glowing tube above a stack of
   glass cards, neon arcs on the sides and КЛИО's cursor editing a line-art
   icon of the module. Hidden outside the dark noir skin (see CSS). */
const STAGE = {
  history: { icon: FolderOpen, note: "Открой последний материал" },
  brand: { icon: Building2, note: "Говорим тепло и на «вы»" },
  "content-plan": { icon: ListChecks, note: "Собери темы на месяц вперёд" },
  generator: { icon: PenLine, note: "Сделай вступление теплее" },
  images: { icon: ImageIcon, note: "Добавь мягкий утренний свет" },
  adaptation: { icon: WandSparkles, note: "Убери канцелярит из второго абзаца" },
  publications: { icon: CalendarDays, note: "Поставь пост на четверг, 11:00" },
  semantics: { icon: Search, note: "Что ищут будущие клиенты?" },
  competitors: { icon: ChartNoAxesColumn, note: "Найди свободный угол в теме" },
} as const;

export function NoirStage({ module }: { module: keyof typeof STAGE }) {
  const { icon: Icon, note } = STAGE[module];
  return <div className="noir-stage" aria-hidden="true">
    <i className="ns-lamp"><i/></i>
    <i className="ns-arc ns-arc-l"/>
    <i className="ns-arc ns-arc-r"/>
    <span className="ns-card ns-card-3"/>
    <span className="ns-card ns-card-2"/>
    <span className="ns-card ns-card-1">
      <span className="ns-bubble"><em>{note}</em><b>К</b></span>
      <span className="ns-art">
        <Icon strokeWidth={0.9}/>
        <i className="ns-select"><u/><u/><u/><u/></i>
        <span className="ns-cursor"><svg viewBox="0 0 16 16"><path d="M2 1.5 13.5 8 8 9.2 5.4 14z"/></svg><small>КЛИО</small></span>
      </span>
      <span className="ns-lines"><i/><i/><i/></span>
    </span>
  </div>;
}

/* "Breathing" background: grid dots of the dark workspace light up at
   random — several at once, each on its own rhythm — so the page feels
   alive. Draws on a fixed canvas aligned to the shell's 26px dot grid;
   only a handful of dots are touched per frame. Hidden by CSS outside the
   dark skin; static for prefers-reduced-motion. */
const GRID = 26;
type Spark = { col: number; row: number; born: number; life: number; peak: number; green: boolean };

export function NoirBreath() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const shell = canvas?.closest<HTMLElement>("main.workspace-shell");
    const ctx = canvas?.getContext("2d");
    if (!canvas || !shell || !ctx) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let width = 0, height = 0, ratio = 1;
    const sparks: Spark[] = [];
    let nextSpawn = 0;
    const resize = () => {
      ratio = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth; height = window.innerHeight;
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (getComputedStyle(canvas).display === "none") return;
      const box = shell.getBoundingClientRect();
      // Dot centres: padding-box origin (1px border) + half a tile.
      const ox = box.left + 1 + GRID / 2, oy = box.top + 1 + GRID / 2;
      const left = Math.max(box.left, 0), right = Math.min(box.right, width);
      const top = Math.max(box.top, 0), bottom = Math.min(box.bottom, height);
      ctx.clearRect(0, 0, width, height);
      if (right <= left || bottom <= top) return;

      // Keep roughly one lit dot per ~120 visible cells, spawning at
      // irregular moments so they never pulse in unison.
      const cells = ((right - left) / GRID) * ((bottom - top) / GRID);
      const target = Math.max(6, Math.min(34, Math.round(cells / 120)));
      if (now >= nextSpawn && sparks.length < target) {
        const burst = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < burst && sparks.length < target; i++) {
          const col = Math.floor((left - ox) / GRID + Math.random() * ((right - left) / GRID));
          const row = Math.floor((top - oy) / GRID + Math.random() * ((bottom - top) / GRID));
          sparks.push({ col, row, born: now + Math.random() * 500, life: 1600 + Math.random() * 2600, peak: .35 + Math.random() * .55, green: Math.random() < .14 });
        }
        nextSpawn = now + 90 + Math.random() * 420;
      }

      const paper = document.documentElement.dataset.theme === "light";
      for (let i = sparks.length - 1; i >= 0; i--) {
        const spark = sparks[i];
        const t = (now - spark.born) / spark.life;
        if (t >= 1) { sparks.splice(i, 1); continue; }
        if (t <= 0) continue;
        const alpha = Math.sin(Math.PI * t) ** 2 * spark.peak;
        const x = ox + spark.col * GRID, y = oy + spark.row * GRID;
        if (x < left || x > right || y < top || y > bottom) continue;
        const tone = spark.green ? (paper ? "46,150,84" : "159,240,180") : (paper ? "24,24,24" : "255,255,255");
        const halo = ctx.createRadialGradient(x, y, 0, x, y, 9);
        halo.addColorStop(0, `rgba(${tone},${alpha * .45})`);
        halo.addColorStop(1, `rgba(${tone},0)`);
        ctx.fillStyle = halo;
        ctx.fillRect(x - 9, y - 9, 18, 18);
        ctx.fillStyle = `rgba(${tone},${Math.min(1, alpha * 1.4)})`;
        ctx.beginPath(); ctx.arc(x, y, 1.15, 0, Math.PI * 2); ctx.fill();
      }
    };
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} className="noir-breath" aria-hidden="true"/>;
}

/* Entry animation of the workspace, in the spirit of the login and landing
   openings: the «К» mark draws itself in the middle of a black (paper in the
   light theme) curtain, the green node lights up, then the curtain lifts and
   the shell rises into place (CSS: .ws-intro, ws-rise). Never blocks input
   and is skipped for prefers-reduced-motion. */
export function WorkspaceIntro() {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setShown(false), reduce ? 0 : 1750);
    return () => window.clearTimeout(timer);
  }, []);
  if (!shown) return null;
  return <div className="ws-intro" aria-hidden="true"><div className="ws-intro-mark"><KlioMark/></div></div>;
}
