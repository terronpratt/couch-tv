// Trending on your apps (home.trending) on the TV home: off unless switched on, asks the bridge only
// while on, never for kids, plays through /api/play, and is in every language.
// Run: node tests/test_trending_row.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('Running Trending on your apps tests...');
const web = path.join(__dirname, '../tv-home/web');
const appJs = fs.readFileSync(path.join(web, 'app.js'), 'utf8');
const i18n = fs.readFileSync(path.join(web, 'i18n.js'), 'utf8');
const server = fs.readFileSync(path.join(__dirname, '../bridge/server.py'), 'utf8');
const config = fs.readFileSync(path.join(__dirname, '../bridge/config.py'), 'utf8');

// Home settings win over home.trending, and the default is off
assert(/TREND_ON = typeof ST\.trending === "boolean" \? ST\.trending : HOME\.trending === true;/.test(appJs), 'setting wins over config, default off');
assert(appJs.includes('key: "trending"'), 'Home settings has the Show Trending row');
assert(appJs.includes('trending: TREND_ON'), 'the setting is in the settings the bridge keeps');
assert(/isinstance\(s\.get\("trending"\), bool\)/.test(server), 'the bridge keeps the Home settings switch');
assert(/isinstance\(h\.get\("trending"\), bool\)/.test(config), 'home.trending is read from config.json');

// off, or with no bridge: no asking and no tiles
assert(/function refreshTrend\(\) \{\n\s*if \(!TREND_ON \|\| OFFLINE\)/.test(appJs), 'no /api/trending call when off or offline');
assert(/if \(!TREND_ON \|\| !TREND\.length \|\| OFFLINE \|\| kidsOn\(\) \|\| kidWatching\(\) \|\| followName\(\)\) return \[\];/.test(appJs),
  'no tiles when off, offline, in kids mode, for a kid, or while the row follows one app');
// a title already in Keep watching is not shown twice
assert(/data\.shows\.forEach\(function \(x\) \{ have\[String\(x\.title/.test(appJs), 'Keep watching titles are left out');

// tiles: after the custom cards, drawn like Keep watching, OK plays the title in its app
assert(/function addCards\(track\) \{\n\s*addCustomCards\(track\);\n\s*addTrend\(track\);/.test(appJs), 'trending comes after the custom cards');
assert(/function trendAt\(i\) \{\n\s*var k = i - data\.shows\.length - CARDS\.length;/.test(appJs), 'trending index follows shows and cards');
assert(appJs.includes('if (trendAt(s)) { openTrend(trendAt(s)); return; }'), 'OK on a trending tile plays it');
assert(/api\("POST", "\/api\/play", \{ title: it\.title, service: it\.service/.test(appJs), 'play names the app it was found on');
assert(appJs.includes('var sh = data.shows[s] || trendAt(s);'), 'Classic focus does not read past the Keep watching list');
// the row stays for trending tiles alone, in every look
assert(!/!KW_ON && !CARDS\.length/.test(appJs), 'every kw-off check counts trending too');
assert(appJs.includes('!anyone && !on && !extraCount()'), 'the Night look keeps the row for extra cards');

// only clean data reaches a tile: http(s) pictures, text titles, capped
const m = appJs.match(/function cleanTrend\(list\) \{[\s\S]*?\n  \}\n/);
assert(m, 'cleanTrend exists');
const cleanTrend = new Function(m[0] + '; return cleanTrend;')();
const out = cleanTrend([
  { id: 't1', title: 'The Body', service: 'netflix', poster: 'https://images.justwatch.com/p/s592', backdrop: 'javascript:alert(1)', app: { id: 'netflix', name: 'Netflix', package: 'com.netflix.ninja' } },
  { title: 'No app', service: 'x' }, null, 'x', { title: 7, service: 'netflix', app: { name: 'Netflix' } },
]);
assert.strictEqual(out.length, 1);
assert.strictEqual(out[0].backdrop, '', 'a javascript: picture is dropped');
assert.strictEqual(out[0].poster, 'https://images.justwatch.com/p/s592');
assert.strictEqual(cleanTrend(Array.from({ length: 30 }, (_, i) => ({ title: 'T' + i, service: 's', app: { name: 'A' } }))).length, 12);
assert.deepStrictEqual(cleanTrend('rubbish'), []);

// every language has the strings (17 with Korean, from upstream 0.13.20)
const langs = (i18n.match(/^\s*S(\.[A-Za-z]+|\["[A-Za-z-]+"\]) = \{/gm) || []).length;
assert(langs >= 17, 'the TV home has its languages: ' + langs);
['trending', 'trending_show', 'trending_sub', 'trending_tag'].forEach((k) => {
  const count = (i18n.match(new RegExp('\\b' + k + ':', 'g')) || []).length;
  assert.strictEqual(count, langs, `${k} must exist in all ${langs} languages (found ${count})`);
});
// A new trending list swaps only the trending tiles at the end of the row (the whole row took ~140 ms on
// an LG CX), and falls back to redrawing the whole row when the heading or the empty row hangs on it.
{
  const vm = require('vm');
  const from = appJs.indexOf('  function addTrend(track) {');
  const to = appJs.indexOf('  // only what the bridge sends that a tile can use');
  const setFrom = appJs.indexOf('  function setTrend(list) {');
  const setTo = appJs.indexOf('  function refreshTrend() {');
  assert(from > 0 && to > from && setFrom > 0 && setTo > setFrom, 'addTrend, swapTrend and setTrend are where the test looks');
  // just enough page: elements with classes and children; innerHTML reads <div class="..."></div> runs
  class El {
    constructor(cls) { this.nodeType = 1; this.className = cls || ''; this.children = []; this.parentNode = null; }
    get classList() { const el = this; return { contains: (c) => el.className.split(/\s+/).indexOf(c) >= 0 }; }
    get firstChild() { return this.children[0] || null; }
    set innerHTML(html) { this.children = []; html.replace(/<div class="([^"]*)"[^>]*><\/div>/g, (m, c) => { this.appendChild(new El(c)); }); }
    appendChild(n) {
      if (n.frag) { n.children.slice().forEach((k) => this.appendChild(k)); n.children = []; return n; }
      if (n.parentNode) n.parentNode.removeChild(n);
      n.parentNode = this; this.children.push(n); return n;
    }
    removeChild(n) { this.children.splice(this.children.indexOf(n), 1); n.parentNode = null; return n; }
    querySelectorAll(sel) { return this.children.filter((k) => k.classList.contains(sel.slice(1))); }
  }
  const track = new El();
  const ctx = {
    document: { createElement: () => new El(), createDocumentFragment: () => { const f = new El(); f.frag = true; return f; } },
    $: () => track, trendTile: (it) => '<div class="tile show t-' + it.title + '"></div>',
    data: { shows: [{ title: 'Bluey' }] }, CARDS: [], TREND: [], TREND_SHOWN: [], shelfEls: [], shelfShown: 'k', key: 'k',
    shelfKey: () => ctx.key, trendList: () => ctx.TREND.slice(), zone: 'grid', s: 0, whole: 0,
    renderShelf: () => { ctx.whole++; }, renderNp: () => {}, paintFocus: () => {}, JSON, Math, Array,
    ENTERED: true, ARRIVE_STEP: 45, arrived: [],
    arriveRow: (els, base, step) => { ctx.arrived.push([Array.prototype.map.call(els, (e) => e.className), base, step]); },
  };
  vm.createContext(ctx);
  vm.runInContext(appJs.slice(from, to) + appJs.slice(setFrom, setTo), ctx);
  const show = new El('tile show'); track.appendChild(show); ctx.shelfEls = [show];
  const titles = () => track.children.map((k) => k.className);

  ctx.setTrend([{ title: 'A' }, { title: 'B' }]);
  assert.strictEqual(ctx.whole, 0, 'a new trending list does not redraw the whole row');
  assert.deepStrictEqual(titles(), ['tile show', 'tile show t-A trend', 'tile show t-B trend']);
  assert.strictEqual(ctx.shelfEls.length, 3, 'the trending tiles join the row the remote moves along');
  assert.strictEqual(ctx.shelfEls[0], show, 'the Keep watching card is the same element, not drawn again');
  assert.deepStrictEqual(ctx.arrived, [[['tile show t-A trend', 'tile show t-B trend'], 0, 45]],
    'trending tiles that come in after the home fade in from the left, the Keep watching card stays');

  ctx.setTrend([{ title: 'C' }]);
  assert.deepStrictEqual(titles(), ['tile show', 'tile show t-C trend'], 'the old trending tiles go, the new one is added');
  assert.deepStrictEqual(ctx.shelfEls.map((k) => k.className), ['tile show', 'tile show t-C trend']);

  ctx.data.shows = [];   // the row has only trending: its heading and the empty row hang on it, so the whole row
  ctx.setTrend([]);
  assert.strictEqual(ctx.whole, 1, 'trending going away from a row of only trending redraws the whole row');
  ctx.data.shows = [{ title: 'Bluey' }]; ctx.key = 'changed';   // the row on screen is out of date
  ctx.setTrend([{ title: 'D' }]);
  assert.strictEqual(ctx.whole, 2, 'a row that is out of date is drawn again whole');
}
console.log('Trending on your apps tests passed.');
