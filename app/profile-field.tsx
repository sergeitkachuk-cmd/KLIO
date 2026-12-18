"use client";

import { HelpTip } from "./help-tip";
import { Pencil, Check, ArrowUpRight, Quote, MapPin, Sparkles, ShieldCheck, Users, Package, Fingerprint, Minus } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

export function ProfileField({ id, label, help, wide, value, children }: {
  id: string;
  label: string;
  help: string;
  wide?: boolean;
  value?: string;
  children: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const listStyle = ["brand-advantages", "brand-products", "brand-services", "brand-proof", "brand-restrictions", "brand-prohibited"].includes(id);
  const entries = (value || "").split(/\n+|;\s*/).map(text => text.trim()).filter(Boolean);
  const Mark = id === "brand-audience" ? Users : id === "brand-geography" ? MapPin : id === "brand-voice" ? Quote : id === "brand-restrictions" ? ShieldCheck : id === "brand-products" ? Package : id === "brand-positioning" ? Fingerprint : Sparkles;
  useEffect(() => {
    if (editing) {
      const field = document.getElementById(id);
      field?.focus();
      window.dispatchEvent(new Event("resize"));
    }
  }, [editing, id]);
  return <div data-brand-motion data-field={id} className={`brand-profile-field${wide ? " wide" : ""}${editing ? " is-editing" : ""}${value !== undefined ? " has-editorial-preview" : ""}`}>
    <div className="profile-field-heading">
      {value !== undefined && <Mark className="brand-field-symbol" size={16} aria-hidden="true"/>}
      <label htmlFor={id}>{label}</label>
      <HelpTip id={`${id}-help`} label={label} text={help}/>
    </div>
    {value !== undefined ? <>
      <button className="brand-field-edit icon-only-button" type="button" aria-label={editing ? `Готово: ${label}` : `Редактировать: ${label}`} onClick={() => setEditing(current => !current)}>{editing ? <Check size={14}/> : <Pencil size={13}/>}</button>
      {!editing && <div className={`brand-editorial-value${listStyle ? " is-list" : ""}${id === "brand-vocabulary" ? " is-vocabulary" : ""}`}>
        {!value.trim() ? <button className="brand-field-empty" type="button" onClick={() => setEditing(true)}>Добавить {label.toLocaleLowerCase("ru-RU")} <ArrowUpRight size={16}/></button>
          : listStyle ? <ul>{entries.map((text, index) => <li key={index}><span className="brand-list-marker icon-mark" aria-hidden="true">{id === "brand-restrictions" || id === "brand-prohibited" ? <Minus size={12} aria-hidden="true"/> : <Check size={12} aria-hidden="true"/>}</span><span>{text}</span></li>)}</ul>
          : id === "brand-vocabulary" ? <div className="brand-word-pills">{entries.map((text, index) => <span key={index}>{text}</span>)}</div>
          : <p>{value}</p>}
      </div>}
      <div className="brand-field-editor" hidden={!editing}>{children}</div>
      {id === "brand-cta" && !editing && <ArrowUpRight className="brand-cta-arrow" size={32} aria-hidden="true"/>}
    </> : children}
  </div>;
}
