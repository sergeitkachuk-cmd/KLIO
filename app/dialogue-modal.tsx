"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** `floatingClose` keeps the close button outside the panel, pinned to the
 *  viewport corner, so a long material never has to be scrolled back up. */
export function DialogueModal({ title, onClose, children, busy = false, floatingClose = false, className = "" }: { title: string; onClose: () => void; children: ReactNode; busy?: boolean; floatingClose?: boolean; className?: string }) {
  const panel = useRef<HTMLElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const latest = useRef({ onClose, busy });
  useEffect(() => { latest.current = { onClose, busy }; }, [onClose, busy]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>("input,button,textarea,select")?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !latest.current.busy) { event.preventDefault(); latest.current.onClose(); }
      if (event.key !== "Tab") return;
      const items = Array.from(layer.current?.querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href]") || []);
      const first = items[0], last = items.at(-1);
      if (!first || !last) return;
      if (!layer.current?.contains(document.activeElement) || document.activeElement === (event.shiftKey ? first : last)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
    };
    document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("keydown", key, true); if (previous?.isConnected) previous.focus(); };
  }, []);
  return createPortal(<div ref={layer} className={`klio-chatkit-thread-dialog-layer${floatingClose ? " has-floating-close" : ""}${className ? ` ${className}` : ""}`}>
    <section ref={panel} className="klio-chatkit-thread-dialog" role="dialog" aria-modal="true" aria-label={title} aria-busy={busy}>
      <header className="klio-aui-modal-head"><h2>{title}</h2>{!floatingClose && <button type="button" className="icon-only-button" disabled={busy} aria-label="Закрыть" onClick={onClose}><X size={18} aria-hidden="true"/></button>}</header>
      {children}
    </section>
    {floatingClose && <button type="button" className="klio-modal-floating-close icon-only-button" disabled={busy} aria-label="Закрыть" title="Закрыть (Esc)" onClick={onClose}><X size={20} aria-hidden="true" strokeWidth={1.8}/></button>}
  </div>, document.body);
}
