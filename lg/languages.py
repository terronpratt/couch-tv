"""home.lg_languages: build only these languages into the LG app (lg/build.py).

The home's word tables carry every language it speaks: i18n.js (one S.<lang> block each) and the
widget, settings and Matter tables (caps-words.js, widget-lines.js, matter-words.js: one JSON line per
English line, with every language in it). About 1.7 MB of it is parsed at every start, and a slow LG
(a CX on webOS 5) spends up to about 0.1 s on it. With

    "home": { "lg_languages": ["en"] }

the app keeps English, the languages listed, home.language and each one's base (es-MX needs es), and
drops the rest: a dropped language's i18n.js block becomes {} (code after it still finds S.<lang>), its
row leaves LANGS (so Home settings no longer offers it, and a saved choice of it, or a TV set to it,
falls back to English) and its words leave the three tables. Without lg_languages nothing changes.

The files are rewritten by their line shapes, so a change upstream that this does not recognise stops
the build with a message instead of shipping a broken home.
"""
import json
import os
import re

TABLES = ("caps-words.js", "widget-lines.js", "matter-words.js")

_STR = r'"(?:[^"\\]|\\.)*"'
_BLOCK = re.compile(r'^(\s*S(?:\.([A-Za-z]+)|\["([\w-]+)"\])\s*=\s*)\{\s*$')
_BLOCK_END = re.compile(r'^\s*\};\s*$')
# a line inside a language block: key: "words" (maybe "a" + "b"), a comment or nothing
_BLOCK_LINE = re.compile(r'^\s*(?:(?:[A-Za-z_$][\w$]*|' + _STR + r')\s*:\s*' + _STR + r'(?:\s*\+\s*' + _STR
                         + r')*\s*,?\s*)?(?://.*)?$')
_LANGS_START = re.compile(r'^\s*var LANGS = \[\s*$')
_LANGS_ROW = re.compile(r'^\s*\{ id: "([\w-]+)",.*\},\s*$')
_LANGS_END = re.compile(r'^\s*\];\s*$')
_BASE = re.compile(r'\bbase: "([\w-]+)"')
# a table line: "English": {...} or key: ["English", {...}], one per line
_ENTRY = re.compile(r'^(\s*(?:' + _STR + r'|[A-Za-z_$][\w$]*)\s*:\s*)([\[{].*?)(,?)\s*$')


class Unrecognised(SystemExit):
    pass


def _fail(name, why):
    raise Unrecognised(f"lg/languages.py: {name} is not laid out the way home.lg_languages expects ({why}). "
                       "Build without home.lg_languages, or update lg/languages.py.")


def read_langs(text):
    """i18n.js's LANGS: [(id, base or None)] in order."""
    lines = text.split("\n")
    start = next((i for i, l in enumerate(lines) if _LANGS_START.match(l)), None)
    if start is None:
        _fail("i18n.js", "no 'var LANGS = [' line")
    out = []
    for l in lines[start + 1:]:
        if _LANGS_END.match(l):
            break
        if not l.strip() or l.strip().startswith("//"):
            continue
        m = _LANGS_ROW.match(l)
        if not m:
            _fail("i18n.js", f"a LANGS row reads {l.strip()[:60]!r}")
        b = _BASE.search(l)
        out.append((m.group(1), b.group(1) if b else None))
    else:
        _fail("i18n.js", "LANGS has no end")
    return out


def kept(home, langs):
    """The language ids to keep, or None to keep them all (no home.lg_languages)."""
    want = (home or {}).get("lg_languages")
    if want is None:
        return None
    ids = [i for i, _ in langs]
    if not isinstance(want, list) or not all(isinstance(x, str) for x in want):
        raise SystemExit('home.lg_languages must be a list of language ids, for example ["en", "nl"]')
    bad = [x for x in want if x not in ids]
    if bad:
        raise SystemExit(f"home.lg_languages: {', '.join(bad)} is not a language the home has ({', '.join(ids)})")
    keep = {"en"} | set(want)
    if (home or {}).get("language") in ids:
        keep.add(home["language"])
    base = dict(langs)
    for i in list(keep):
        if base.get(i):
            keep.add(base[i])
    return keep


def trim_i18n(text, keep):
    langs = [i for i, _ in read_langs(text)]
    lines = text.split("\n")
    out, seen, i, in_langs = [], [], 0, False
    while i < len(lines):
        l = lines[i]
        if _LANGS_START.match(l):
            in_langs = True
        elif in_langs and _LANGS_END.match(l):
            in_langs = False
        elif in_langs:
            m = _LANGS_ROW.match(l)
            if m and m.group(1) not in keep:
                i += 1
                continue
        m = _BLOCK.match(l)
        if m:
            lang = m.group(2) or m.group(3)
            seen.append(lang)
            j = i + 1
            while j < len(lines) and not _BLOCK_END.match(lines[j]):
                if not _BLOCK_LINE.match(lines[j]):
                    _fail("i18n.js", f"S.{lang} line {j + 1} reads {lines[j].strip()[:60]!r}")
                j += 1
            if j == len(lines):
                _fail("i18n.js", f"S.{lang} has no end")
            if lang in keep:
                out.extend(lines[i:j + 1])
            else:
                out.append(m.group(1) + "{};")
            i = j + 1
            continue
        out.append(l)
        i += 1
    if sorted(seen) != sorted(langs) or len(seen) != len(set(seen)):
        _fail("i18n.js", f"its blocks ({', '.join(seen)}) are not its LANGS ({', '.join(langs)})")
    return "\n".join(out)


def _json(v):
    s = json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    return s.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def trim_table(name, text, keep, known):
    lines, n = text.split("\n"), 0
    for k, l in enumerate(lines):
        m = _ENTRY.match(l)
        if not m:
            continue
        try:
            v = json.loads(m.group(2))
        except ValueError:
            continue
        row = v if isinstance(v, dict) else (v[1] if isinstance(v, list) and len(v) == 2 and isinstance(v[0], str)
                                             and isinstance(v[1], dict) else None)
        if row is None:
            if isinstance(v, list) and all(isinstance(x, str) for x in v):
                continue   # caps-words.js "same": lines that read the same in every language
            _fail(name, f"line {k + 1} is neither a row of languages nor a list of words")
        odd = [x for x in row if x not in known]
        if odd:
            _fail(name, f"line {k + 1} has {', '.join(odd)}, which is not a language")
        for x in list(row):
            if x not in keep:
                del row[x]
        lines[k] = m.group(1) + _json(v) + m.group(3)
        n += 1
    if n < 20:
        _fail(name, f"only {n} rows found")
    out = "\n".join(lines)
    code = "\n".join(l for l in lines if not l.lstrip().startswith("//"))   # the header comments show a row
    left = sorted({x for x in known - keep if re.search(r'"' + re.escape(x) + r'"\s*:', code)})
    if left:
        _fail(name, f"words for {', '.join(left)} are left on a line it did not read")
    return out


def trim(stage, home):
    """Trim the staged word tables in place. Returns the kept ids, or None when nothing was trimmed."""
    if not isinstance(home, dict) or home.get("lg_languages") is None:
        return None   # without the key nothing is read, so a reshaped table never stops a plain build
    path = os.path.join(stage, "i18n.js")
    with open(path, encoding="utf-8") as f:
        text = f.read()
    langs = read_langs(text)
    keep = kept(home, langs)
    if keep is None:
        return None
    with open(path, "w", encoding="utf-8") as f:
        f.write(trim_i18n(text, keep))
    known = {i for i, _ in langs}
    for name in TABLES:
        p = os.path.join(stage, name)
        with open(p, encoding="utf-8") as f:
            t = trim_table(name, f.read(), keep, known)
        with open(p, "w", encoding="utf-8") as f:
            f.write(t)
    order = [i for i, _ in langs if i in keep]
    print(f"languages: {', '.join(order)} (home.lg_languages; {len(langs) - len(order)} left out)")
    return keep
