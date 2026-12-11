"use client";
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
      <header className="klio-aui-modal-head"><h2>{title}</h2>{!floatingClose && <button type="button" disabled={busy} aria-label="Закрыть" onClick={onClose}>×</button>}</header>
      {children}
    </section>
    {floatingClose && <button type="button" className="klio-modal-floating-close" disabled={busy} aria-label="Закрыть" title="Закрыть (Esc)" onClick={onClose}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>}
  </div>, document.body);
}
