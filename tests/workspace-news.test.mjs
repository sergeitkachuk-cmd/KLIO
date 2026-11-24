import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Window } from "happy-dom";
import * as React from "react";
import * as ReactDOM from "react-dom";
import * as jsx from "react/jsx-runtime";
import * as icons from "lucide-react";
import ts from "typescript";

test("news refresh preserves reading position; selecting another article resets its reader", async t => {
  const window = new Window({ url: "https://klio.example/workspace" });
  const saved = new Map();
  for (const [key, value] of Object.entries({ window, document: window.document, navigator: window.navigator, HTMLElement: window.HTMLElement, Node: window.Node, IS_REACT_ACT_ENVIRONMENT: true })) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  const exports = {};
  const code = ts.transpileModule(readFileSync(new URL("../app/workspace-news.tsx", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  Function("require", "exports", code)(name => {
    if (name.endsWith(".css")) return {};
    const dependencies = { react: React, "react-dom": ReactDOM, "react/jsx-runtime": jsx, "lucide-react": icons };
    assert.ok(name in dependencies, name);
    return dependencies[name];
  }, exports);
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  t.after(async () => {
    await React.act(() => root.unmount());
    await window.happyDOM.abort();
    for (const [key, value] of saved) {
      if (value) Object.defineProperty(globalThis, key, value); else delete globalThis[key];
    }
  });
  const items = [1, 2].map(id => ({ id: String(id), message: `Новость ${id}\n${"Подробный текст. ".repeat(100)}`, createdAt: "2026-11-24T12:00:00Z" }));
  const render = rows => React.act(() => root.render(React.createElement(exports.WorkspaceNews, { items: rows, onClose() {} })));
  await render(items);
  await React.act(() => document.querySelector(".news-card").click());
  const reader = document.querySelector(".workspace-news-reader");
  reader.scrollTop = 640;
  await render(structuredClone(items));
  assert.equal(reader.scrollTop, 640, "background polling must not send the reader to the beginning");
  await React.act(() => document.querySelectorAll(".news-reader-foot button")[1].click());
  assert.equal(reader.scrollTop, 0);
  assert.equal(document.querySelector("#workspace-news-article-title").textContent, "Новость 2");
});
