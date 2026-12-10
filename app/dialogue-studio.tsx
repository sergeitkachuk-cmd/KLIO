"use client";

// Studio chrome for the dialogue mode on wide screens: floating pill toolbar
// on top, an "agents" panel bottom-left and a "files" panel bottom-right.
// Every control here only calls handlers that already exist in
// NativeWorkspace (brand switch, new thread, tool choice, history,
// navigation) — nothing new happens behind them.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Building2, CalendarDays, ChevronDown, FolderOpen, History, Plus } from "lucide-react";

export const STUDIO_TOOLS = [
  { id: "chat", label: "Общение" },
  { id: "topics", label: "Предложить темы" },
  { id: "text", label: "Написать текст" },
  { id: "image", label: "Создать изображение" },
  { id: "carousel", label: "Создать карусель" },
] as const;

const AGENTS = [
  { id: "topics", name: "Стратег", task: "темы", art: "ideas" },
  { id: "text", name: "Копирайтер", task: "тексты", art: "writing" },
  { id: "image", name: "Визуалист", task: "изображения", art: "visual" },
  { id: "carousel", name: "Раскадровка", task: "карусели", art: "stack" },
] as const;

function usePopover() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      box.current?.querySelector<HTMLButtonElement>("button")?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); };
  }, [open]);
  return { open, setOpen, box };
}

function Pill({ caption, value, onClick, expanded, disabled, controls, trailing, label }: {
  caption: string; value: string; onClick: () => void; expanded?: boolean; disabled?: boolean; controls?: string; trailing: ReactNode; label: string;
}) {
  return <button type="button" className="klio-studio-pill" aria-label={label} title={label} aria-expanded={expanded} aria-controls={expanded ? controls : undefined} aria-haspopup={expanded === undefined ? undefined : "menu"} disabled={disabled} onClick={onClick}>
    <span className="klio-studio-pill-text"><small>{caption}</small><b>{value}</b></span>
    <span className="klio-studio-pill-end" aria-hidden="true">{trailing}</span>
  </button>;
}

export function DialogueStudioBar({ brandName, brandId, brands, disabled, tool, onBrandChange, onManageBrands, onNew, onTool }: {
  brandName: string; brandId: string | null; brands: { id: string; name: string }[]; disabled: boolean; tool: string | null;
  onBrandChange: (id: string) => void; onManageBrands: () => void; onNew: () => void; onTool: (tool: string | null) => void;
}) {
  const { open: brandOpen, setOpen: setBrandOpen, box: brandBox } = usePopover();
  const { open: modeOpen, setOpen: setModeOpen, box: modeBox } = usePopover();
  const brandList = useId();
  const modeList = useId();
  const current = STUDIO_TOOLS.find((item) => item.id === (tool || "chat")) || STUDIO_TOOLS[0];
  return <div className="klio-studio-bar" aria-label="Панель диалога">
    <div ref={brandBox} className="klio-studio-pop">
      <Pill caption="Бизнес" value={brandName || "Личное пространство"} label="Выбрать бизнес" expanded={brandOpen} controls={brandList} disabled={disabled} onClick={() => setBrandOpen(!brandOpen)} trailing={<ChevronDown size={15}/>}/>
      {brandOpen && <div id={brandList} className="klio-studio-menu" role="menu">
        {brands.map((item) => <button type="button" role="menuitemradio" aria-checked={item.id === brandId} key={item.id} onClick={() => { setBrandOpen(false); onBrandChange(item.id); }}>{item.name}</button>)}
        <button type="button" role="menuitem" className="is-quiet" onClick={() => { setBrandOpen(false); onManageBrands(); }}>{brands.length ? "Управление бизнесами" : "Добавить бизнес"} →</button>
      </div>}
    </div>
    <Pill caption="Создать" value="Новый диалог" label="Новый диалог" disabled={disabled} onClick={onNew} trailing={<Plus size={15}/>}/>
    <div ref={modeBox} className="klio-studio-pop">
      <Pill caption="Режим" value={current.label} label="Выбрать режим" expanded={modeOpen} controls={modeList} onClick={() => setModeOpen(!modeOpen)} trailing={<ChevronDown size={15}/>}/>
      {modeOpen && <div id={modeList} className="klio-studio-menu" role="menu">
        {STUDIO_TOOLS.map((item) => <button type="button" role="menuitemradio" aria-checked={item.id === current.id} key={item.id} onClick={() => { setModeOpen(false); onTool(item.id === "chat" ? null : item.id); }}>{item.label}</button>)}
      </div>}
    </div>
  </div>;
}

// The materials / business buttons show only once a conversation is open
// (CSS hides them on the empty studio, where the files dock offers them).
export function DialogueStudioActions({ disabled, onHistory, onPublications, onMaterials, onBrand }: { disabled: boolean; onHistory: () => void; onPublications: () => void; onMaterials: () => void; onBrand: () => void }) {
  return <div className="klio-studio-actions">
    <button type="button" className="klio-studio-dark is-file" onClick={onMaterials} aria-label="Материалы" title="Материалы"><FolderOpen size={16}/><span>Материалы</span></button>
    <button type="button" className="klio-studio-dark is-file" onClick={onBrand} aria-label="Мой бизнес" title="Мой бизнес"><Building2 size={16}/><span>Мой бизнес</span></button>
    <button type="button" className="klio-studio-dark" disabled={disabled} onClick={onHistory} aria-label="История диалогов" title="История диалогов"><History size={16}/><span>История</span></button>
    <button type="button" className="klio-studio-dark" onClick={onPublications} aria-label="Публикации" title="Публикации"><CalendarDays size={16}/><span>Публикации</span></button>
  </div>;
}

export function DialogueStudioAgents({ tool, onTool }: { tool: string | null; onTool: (tool: string | null) => void }) {
  return <section className="klio-studio-dock klio-studio-agents" aria-label="Агенты КЛИО">
    <span className="klio-studio-tab">Агенты КЛИО</span>
    <div className="klio-studio-agent-grid">
      {AGENTS.map((agent) => <button type="button" key={agent.id} className={`klio-studio-agent is-${agent.id}`} aria-pressed={tool === agent.id} aria-label={`${agent.name}: ${agent.task}`} title={`${agent.name} — ${agent.task}`} onClick={() => onTool(tool === agent.id ? null : agent.id)}>
        <span className="klio-studio-agent-art" style={{ backgroundImage: `url(/noir-art/${agent.art}.jpg)` }} aria-hidden="true"/>
        <b>{agent.name}</b><small>{agent.task}</small>
      </button>)}
    </div>
  </section>;
}

export function DialogueStudioFiles({ brandName, brandLogoUrl, onMaterials, onBrand }: { brandName: string; brandLogoUrl?: string; onMaterials: () => void; onBrand: () => void }) {
  return <section className="klio-studio-dock klio-studio-files" aria-label="Файлы">
    <span className="klio-studio-tab">Файлы{brandName ? ` · ${brandName}` : ""}</span>
    <div className="klio-studio-file-grid">
      <button type="button" className="klio-studio-file is-materials" onClick={onMaterials} aria-label="Материалы" title="Материалы">
        <span className="klio-studio-file-art" aria-hidden="true"><i/><i/><i/></span>
        <b>Материалы</b><small>архив</small>
      </button>
      <button type="button" className="klio-studio-file is-brand" onClick={onBrand} aria-label="Мой бизнес" title="Мой бизнес">
        <span className="klio-studio-file-art" aria-hidden="true">{brandLogoUrl ? <span className="klio-studio-file-logo" style={{ backgroundImage: `url("${brandLogoUrl}")` }}/> : <em>{(brandName || "К").trim().charAt(0).toUpperCase()}</em>}</span>
        <b>Мой бизнес</b><small>профиль</small>
      </button>
    </div>
  </section>;
}
