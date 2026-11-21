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

// all 16 languages have the strings
['trending', 'trending_show', 'trending_sub', 'trending_tag'].forEach((k) => {
  const count = (i18n.match(new RegExp('\\b' + k + ':', 'g')) || []).length;
  assert.strictEqual(count, 16, `${k} must exist in all 16 languages (found ${count})`);
});
console.log('Trending on your apps tests passed.');
