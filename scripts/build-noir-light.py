#!/usr/bin/env python3
"""Generate app/workspace-noir-light.css from app/workspace-noir.css.

The noir skin is written for the dark theme only (every rule starts with
:root:not([data-theme="light"])). This keeps the same structure for the light
theme and inverts the palette by context:
  * backgrounds / borders / text: neutral greys are inverted (black glass ->
    white glass, white text -> ink), white overlays become faint ink overlays;
  * shadows / glows: dark shadows get much lighter, white glows become soft
    ink shadows;
  * coloured values (green accents, image swatches) are left untouched.
Rules without the dark prefix apply to both themes already and are skipped.
Hand-tuned light-only fixes live at the end of workspace-noir-light.css,
below the GENERATED marker, and survive regeneration.

Run after editing workspace-noir.css:  python3 scripts/build-noir-light.py
"""
import re, pathlib

APP = pathlib.Path(__file__).resolve().parent.parent / "app"
SRC, OUT = APP / "workspace-noir.css", APP / "workspace-noir-light.css"
DARK, LIGHT = ':root:not([data-theme="light"])', ':root[data-theme="light"]'
MARK = "/* ===== END GENERATED — hand-tuned light fixes below ===== */"
SHADOW_PROPS = ("box-shadow", "text-shadow", "filter", "-webkit-filter")
# Things that are already "paper" on the dark skin (white folders, sheets, the
# float card, tool cards, the manuscript) keep their colours; only their
# shadows are softened.
PAPER = ("nd-float", "nd-folder", "nd-sheet", ".fp", "klio-glass-tool-card", "text-desk-manuscript")

def statements(css):
    """Split a stylesheet (or block body) into (prelude, body|None) pieces."""
    out, i, n = [], 0, len(css)
    while i < n:
        j = i
        while j < n and css[j] not in "{;":
            if css.startswith("/*", j):
                j = css.index("*/", j) + 2
                continue
            if css[j] in "\"'":
                q = css[j]; j += 1
                while css[j] != q: j += 2 if css[j] == "\\" else 1
            j += 1
        if j >= n: break
        prelude = css[i:j].strip()
        if css[j] == ";":
            out.append((prelude, None)); i = j + 1; continue
        depth, k = 1, j + 1
        while depth:
            c = css[k]
            if css.startswith("/*", k): k = css.index("*/", k) + 2; continue
            if c in "\"'":
                q = c; k += 1
                while css[k] != q: k += 2 if css[k] == "\\" else 1
            elif c == "{": depth += 1
            elif c == "}": depth -= 1
            k += 1
        out.append((prelude, css[j + 1:k - 1])); i = k
    return out

def split_top(sel):
    """Split a selector list on top-level commas only (not inside :is()/:has())."""
    out, cur, depth = [], "", 0
    for c in sel:
        if c in "([": depth += 1
        elif c in ")]": depth -= 1
        if c == "," and depth == 0: out.append(cur); cur = ""
        else: cur += c
    out.append(cur)
    return out

def strip_comments(s): return re.sub(r"/\*.*?\*/", "", s, flags=re.S)

def neutral(r, g, b): return max(r, g, b) - min(r, g, b) <= 14

def fmt_a(a): return ("%.3f" % a).rstrip("0").rstrip(".") or "0"

def map_rgba(r, g, b, a, shadow):
    if not neutral(r, g, b): return None
    light = (r + g + b) / 3 > 127
    if shadow:
        # white glow -> soft ink shadow; black shadow -> much lighter
        return f"rgba(20,20,20,{fmt_a(a * (0.2 if light else 0.26))})"
    if light and a < 0.5:     # faint white overlay on black -> ink overlay on paper
        # (x1.05, not x0.7: paper needs a little more edge than black glass)
        return f"rgba(0,0,0,{fmt_a(min(0.5, a * 1.05))})"
    return f"rgba({255-r},{255-g},{255-b},{fmt_a(a)})"

def hexcol(m, shadow, enc=False):
    h = m.group(2)
    if len(h) in (3, 4): h = "".join(c * 2 for c in h)
    r, g, b = (int(h[k:k + 2], 16) for k in (0, 2, 4))
    a = int(h[6:8], 16) / 255 if len(h) == 8 else 1
    if not neutral(r, g, b): return m.group(0)
    if shadow:
        return f"rgba(20,20,20,{fmt_a(a * (0.2 if (r+g+b)/3 > 127 else 0.26))})"
    out = "%02x%02x%02x" % (255 - r, 255 - g, 255 - b) + ("%02x" % int(a * 255) if len(h) == 8 else "")
    return m.group(1) + out

HEX = re.compile(r"(#|%23)([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b")
RGBA = re.compile(r"rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+%?))?\s*\)")
RGB_SLASH = re.compile(r"rgb\(\s*255 255 255\s*/\s*((?:[^()]|\([^()]*(?:\([^()]*\))*[^()]*\))*)\)")

def recolor_value(prop, val, paper=False):
    name = strip_comments(prop).strip().lower()
    shadow = name in SHADOW_PROPS or (name.startswith("--") and ("glow" in name or "shadow" in name))
    if paper and not shadow: return val
    if "url(" in val and "svg" in val:
        # the cursor: swap its white arrow and dark outline
        val = val.replace("%23fff", "%23TMPDARK").replace("fill='white'", "fill='TMPDARK'")
        val = HEX.sub(lambda m: hexcol(m, False), val)
        val = re.sub(r"rgba\(0,\s*0,\s*0,", "rgba(255,255,255,", val)
        return val.replace("%23TMPDARK", "%23111").replace("TMPDARK", "#111")
    def rg(m):
        r, g, b = int(m.group(1)), int(m.group(2)), int(m.group(3))
        a = m.group(4); a = 1.0 if a is None else (float(a[:-1]) / 100 if a.endswith("%") else float(a))
        return map_rgba(r, g, b, a, shadow) or m.group(0)
    val = RGBA.sub(rg, val)
    val = RGB_SLASH.sub(lambda m: f"rgb(20 20 20 / calc(({m.group(1)}) * {0.16 if shadow else 0.55}))", val)
    val = HEX.sub(lambda m: hexcol(m, shadow), val)
    return val

def is_paper(sel): return any(k in sel for k in PAPER)

def recolor_body(body, paper=False):
    # nested rules (CSS nesting) recurse; declarations get recoloured
    if "{" in body:
        parts = []
        for pre, sub in statements(body):
            if sub is None: parts.append(recolor_decl(pre, paper) + ";")
            else: parts.append(f"{pre} {{{recolor_body(sub, paper or is_paper(strip_comments(pre)))}}}")
        return "\n  ".join(parts)
    return ";".join(recolor_decl(d, paper) for d in split_decls(body))

def split_decls(body):
    out, cur, depth, q = [], "", 0, None
    for c in body:
        if q:
            cur += c
            if c == q: q = None
            continue
        if c in "\"'": q = c
        elif c == "(": depth += 1
        elif c == ")": depth -= 1
        if c == ";" and depth == 0: out.append(cur); cur = ""
        else: cur += c
    if cur.strip(): out.append(cur)
    return out

def recolor_decl(d, paper=False):
    if ":" not in d: return d
    prop, val = d.split(":", 1)
    return prop + ":" + recolor_value(prop, val, paper)

def convert(css, depth=0):
    out = []
    for pre, body in statements(css):
        pre_c = strip_comments(pre).strip()
        if body is None: continue
        if pre_c.startswith("@media") or pre_c.startswith("@supports"):
            inner = convert(body, depth + 1)
            if inner.strip(): out.append(f"{pre_c} {{\n{inner}\n}}")
        elif pre_c.startswith("@"):
            continue  # @property / @keyframes are global already
        elif DARK in pre_c:
            sels = [s for s in split_top(pre_c) if DARK in s]
            out.append(",\n".join(s.strip().replace(DARK, LIGHT) for s in sels) + " {" + recolor_body(body, is_paper(pre_c)) + "}")
    return "\n".join(out)

src = SRC.read_text()
generated = convert(src)
tail = ""
if OUT.exists() and MARK in OUT.read_text():
    tail = OUT.read_text().split(MARK, 1)[1]
OUT.write_text("/* GENERATED by scripts/build-noir-light.py from workspace-noir.css — edit the source, then rerun. */\n"
               + generated + "\n\n" + MARK + tail)
print(f"wrote {OUT} ({len(generated.splitlines())} lines generated, {len(tail.splitlines())} hand-tuned)")
