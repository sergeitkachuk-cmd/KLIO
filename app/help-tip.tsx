"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** One anchored help surface for headings, forms and profile fields, including dialogs. */
export function HelpTip({ label, text, id }: { label: string; text: ReactNode; id?: string }) {
  const generatedId = useId();
  const helpId = id || generatedId;
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState<Element | null>(null);
  const wrap = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerType = useRef("mouse");
  const show = () => { setHost(trigger.current?.closest("dialog[open]") || document.body); setOpen(true); };
  const cancelClose = () => { if (timer.current) clearTimeout(timer.current); };
  const closeSoon = () => { cancelClose(); timer.current = setTimeout(() => setOpen(false), 140); };
  const contains = (node: EventTarget | null) => node instanceof Node && (wrap.current?.contains(node) || panel.current?.contains(node));

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      if (!trigger.current || !panel.current) return;
      const anchor = trigger.current.getBoundingClientRect();
      const surface = panel.current;
      const viewport = window.visualViewport;
      const width = viewport?.width || window.innerWidth;
      const height = viewport?.height || window.innerHeight;
      const top = viewport?.offsetTop || 0;
      const left = viewport?.offsetLeft || 0;
      surface.style.width = `${Math.min(340, width - 24)}px`;
      surface.style.maxHeight = `${Math.max(100, height - 24)}px`;
      const size = surface.getBoundingClientRect();
      let y = anchor.bottom + 9;
      if (y + size.height > top + height - 12) y = anchor.top - size.height - 9;
      surface.style.left = `${Math.max(left + 12, Math.min(anchor.left, left + width - size.width - 12))}px`;
      surface.style.top = `${Math.max(top + 12, Math.min(y, top + height - size.height - 12))}px`;
      surface.style.visibility = "visible";
    };
    place();
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    const observer = new ResizeObserver(place);
    if (panel.current) observer.observe(panel.current);
    return () => {
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
      window.visualViewport?.removeEventListener("resize", place);
      observer.disconnect();
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus({ preventScroll: true }); } };
    const onPointer = (event: PointerEvent) => { if (!contains(event.target)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); };
  }, [open]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return <span className="help-tip" ref={wrap} onPointerLeave={event => { if (event.pointerType === "mouse") closeSoon(); }} onBlur={event => { if (!contains(event.relatedTarget)) closeSoon(); }}>
    <button type="button" ref={trigger} className="help-tip-trigger" aria-label={`Подсказка: ${label}`} aria-expanded={open} aria-controls={helpId} aria-describedby={open ? helpId : undefined}
      onPointerEnter={event => { cancelClose(); if (event.pointerType === "mouse") show(); }}
      onPointerDown={event => { pointerType.current = event.pointerType; }}
      onFocus={event => { cancelClose(); if (event.currentTarget.matches(":focus-visible")) show(); }}
      onClick={event => { cancelClose(); if (event.detail > 0 && pointerType.current === "mouse") show(); else if (open) setOpen(false); else show(); }}><span aria-hidden="true">?</span></button>
    {open && host && createPortal(<div id={helpId} ref={panel} role="tooltip" className="klio-help-surface" style={{ visibility: "hidden" }} onPointerEnter={cancelClose} onPointerLeave={closeSoon} onFocus={cancelClose} onBlur={event => { if (!contains(event.relatedTarget)) closeSoon(); }}>{text}</div>, host)}
  </span>;
}
