"""home.lg_languages (lg/languages.py): the LG app keeps only some languages' words. Nothing changes
without it; with it, English and the kept languages read exactly as before, a dropped language is gone
from the picker and falls back to English, and a table laid out differently stops the build."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).parents[1] / "lg"))
import languages

WEB = Path(__file__).parents[1] / "tv-home" / "web"
FILES = ("i18n.js",) + languages.TABLES

# Loads the four files in a bare window and prints what the home reads from them.
NODE = r"""
const fs = require("fs"), vm = require("vm"), dir = process.argv[1], set = process.argv[2] || "";
const win = {}; win.window = win;
win.document = { documentElement: {} };
win.navigator = { language: "en-AU" };
vm.createContext(win);
for (const f of ["i18n.js", "caps-words.js", "widget-lines.js", "matter-words.js"])
  vm.runInContext(fs.readFileSync(dir + "/" + f, "utf8"), win, { filename: f });
const I = win.I18N, M = win.CouchMatterWords, out = { langs: I.langs.map(l => l.id), strings: I.strings,
  caps: win.CouchCapsWords.words, lines: win.CouchWidgetLines.words, matter: {} };
for (const k of M.keys()) out.matter[k] = [M.en(k), M.row(k)];
if (set) {
  out.set = I.set(set);
  out.dir = win.document.documentElement.dir;
  out.word = I.t("sec_language");
  out.matterWord = M.t(M.keys()[0]);
}
process.stdout.write(JSON.stringify(out));
"""


def node(folder, set_lang=""):
    r = subprocess.run(["node", "-e", NODE, str(folder), set_lang], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def only(row, keep):
    return {k: v for k, v in row.items() if k in keep}


class Kept(unittest.TestCase):
    LANGS = languages.read_langs((WEB / "i18n.js").read_text(encoding="utf-8"))

    def test_off_without_the_key(self):
        self.assertIsNone(languages.kept({}, self.LANGS))
        self.assertIsNone(languages.kept(None, self.LANGS))

    def test_english_home_language_and_base_are_kept(self):
        self.assertEqual(languages.kept({"lg_languages": []}, self.LANGS), {"en"})
        self.assertEqual(languages.kept({"lg_languages": ["en"], "language": "es-MX"}, self.LANGS), {"en", "es-MX", "es"})
        self.assertEqual(languages.kept({"lg_languages": ["nl", "ko"]}, self.LANGS), {"en", "nl", "ko"})

    def test_unknown_language_stops_the_build(self):
        with self.assertRaises(SystemExit):
            languages.kept({"lg_languages": ["xx"]}, self.LANGS)
        with self.assertRaises(SystemExit):
            languages.kept({"lg_languages": "en"}, self.LANGS)


@unittest.skipUnless(shutil.which("node"), "needs node")
class RealFiles(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.stage = Path(cls.tmp.name)
        for f in FILES:
            shutil.copy(WEB / f, cls.stage / f)
        cls.keep = languages.trim(str(cls.stage), {"lg_languages": ["nl"], "language": "es-MX"})
        cls.before, cls.after = node(WEB), node(cls.stage)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_kept_languages_read_exactly_as_before(self):
        self.assertEqual(self.keep, {"en", "nl", "es-MX", "es"})
        self.assertEqual(self.after["langs"], [i for i in self.before["langs"] if i in self.keep])
        for lang in self.keep:
            self.assertEqual(self.after["strings"][lang], self.before["strings"][lang], lang)
        for table in ("caps", "lines"):
            self.assertEqual(self.after[table].keys(), self.before[table].keys())
            for k, row in self.before[table].items():
                if isinstance(row, dict):
                    self.assertEqual(self.after[table][k], only(row, self.keep), k)
                else:
                    self.assertEqual(self.after[table][k], row, k)
        for k, (en, row) in self.before["matter"].items():
            self.assertEqual(self.after["matter"][k], [en, only(row, self.keep)], k)

    def test_dropped_languages_are_empty(self):
        # empty, or (fr) filled from English by the line after the Polish block
        en = self.after["strings"]["en"]
        for lang in set(self.before["langs"]) - self.keep:
            s = self.after["strings"][lang]
            self.assertTrue(s == {} or s == en, lang)

    def test_it_is_smaller(self):
        before = sum((WEB / f).stat().st_size for f in FILES)
        after = sum((self.stage / f).stat().st_size for f in FILES)
        self.assertLess(after, before * 0.45)

    def test_a_saved_dropped_language_falls_back_to_english(self):
        # Hebrew saved in Home settings before the trim: English, left to right
        r = node(self.stage, "he")
        self.assertEqual((r["set"], r["dir"], r["word"]), ("en", "ltr", "Language"))
        self.assertEqual(r["matterWord"], r["matter"][list(r["matter"])[0]][0])
        self.assertEqual(node(self.stage, "nl")["word"], "Taal")


class Unrecognised(unittest.TestCase):
    def test_off_leaves_the_files_alone(self):
        with tempfile.TemporaryDirectory() as d:
            for f in FILES:
                shutil.copy(WEB / f, Path(d) / f)
            self.assertIsNone(languages.trim(d, {"language": "nl"}))
            for f in FILES:
                self.assertEqual((Path(d) / f).read_bytes(), (WEB / f).read_bytes(), f)

    def test_off_never_reads_the_tables(self):
        # an upstream i18n.js this cannot read must not stop a build that never asked for the trim
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "i18n.js").write_text("var S = {};\n", encoding="utf-8")
            self.assertIsNone(languages.trim(d, {"language": "nl"}))
            self.assertIsNone(languages.trim(d, None))
            self.assertIsNone(languages.trim(d, "odd"))
            with self.assertRaises(languages.Unrecognised):
                languages.trim(d, {"lg_languages": ["en"]})

    def test_a_row_split_over_lines_stops_the_build(self):
        text = (WEB / "widget-lines.js").read_text(encoding="utf-8")
        split = text.replace('"Not on this TV": {"es":', '"Not on this TV": {\n      "es":', 1)
        self.assertNotEqual(split, text)
        with self.assertRaises(languages.Unrecognised):
            languages.trim_table("widget-lines.js", split, {"en"}, {"es", "es-MX", "fr", "nl", "de", "it", "tr",
                                 "sr-Latn-RS", "pl", "cs", "he", "ar", "pt", "ro", "zh-CN", "ko", "en"})

    def test_a_block_with_code_in_it_stops_the_build(self):
        text = (WEB / "i18n.js").read_text(encoding="utf-8")
        odd = text.replace("  S.cs = {\n", "  S.cs = {\n    x: f(),\n", 1)
        self.assertNotEqual(odd, text)
        with self.assertRaises(languages.Unrecognised):
            languages.trim_i18n(odd, {"en"})

    def test_a_missing_block_stops_the_build(self):
        text = (WEB / "i18n.js").read_text(encoding="utf-8")
        odd = text.replace("  S.cs = {\n", "  var cs = {\n", 1)
        with self.assertRaises(languages.Unrecognised):
            languages.trim_i18n(odd, {"en"})


if __name__ == "__main__":
    unittest.main()
