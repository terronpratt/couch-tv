// LG's own controls as tiles (tv-home/web/app.js LG_TILES, lg/app/webos.js): every tile has an icon and a
// name in every language, every setting name the bridge can send (bridge/lg.py) has words, and LG's inputs
// come into couch-tv's own Input menu with the device behind each port.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

console.log('Running LG tiles tests...');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'tv-home/web/app.js'), 'utf8');
const lgPy = fs.readFileSync(path.join(root, 'bridge/lg.py'), 'utf8');
const webos = fs.readFileSync(path.join(root, 'lg/app/webos.js'), 'utf8');

function objectLiteral(name) {
  const at = app.indexOf('var ' + name + ' = {');
  assert(at >= 0, name + ' is in app.js');
  let i = app.indexOf('{', at), depth = 0, j = i;
  for (; j < app.length; j++) {
    if (app[j] === '{') depth++;
    else if (app[j] === '}' && --depth === 0) break;
  }
  return vm.runInNewContext('(' + app.slice(i, j + 1) + ')');
}
const ICONS = objectLiteral('ICONS');
const LG_TILES = objectLiteral('LG_TILES');
const LG_WORDS = objectLiteral('LG_WORDS');

const sb = { window: {}, navigator: { language: 'en' }, document: { documentElement: {} } };
vm.runInNewContext(fs.readFileSync(path.join(root, 'tv-home/web/i18n.js'), 'utf8'), sb);
const S = sb.window.I18N.strings;

// the tiles: an icon each, a name in every language
Object.keys(LG_TILES).forEach(function (pkg) {
  assert(/^lg:[a-z]+$/.test(pkg), pkg);
  assert(ICONS[LG_TILES[pkg].ic], pkg + ' has an icon');
  Object.keys(S).forEach(function (lang) {
    assert(LG_TILES[pkg].ti in S[lang] || (lang === 'es-MX' && LG_TILES[pkg].ti in S.es), pkg + ' has a name in ' + lang);
  });
});
// webos.js lists the same tiles app.js knows
const listed = (webos.match(/"lg:[a-z]+"/g) || []).map(function (s) { return JSON.parse(s); });
listed.forEach(function (pkg) { assert(LG_TILES[pkg] || pkg === 'lg:wifi', pkg + ' from webos.js is a tile app.js draws'); });
Object.keys(LG_TILES).forEach(function (pkg) { assert(listed.indexOf(pkg) >= 0, pkg + ' is listed by webos.js'); });

// every LG name the bridge sends has words
function pyTuple(name) {
  const m = new RegExp('^' + name + ' = \\(([^)]*)\\)', 'm').exec(lgPy);
  assert(m, name + ' in lg.py');
  return m[1].split(',').map(function (s) { return s.trim().replace(/^"|"$/g, ''); }).filter(Boolean);
}
['PICTURE_MODES', 'SOUND_MODES', 'SOUND_OUTPUTS'].forEach(function (n) {
  pyTuple(n).forEach(function (v) {
    assert(LG_WORDS[v], v + ' (' + n + ') has words');
    assert(LG_WORDS[v] in S.en, LG_WORDS[v] + ' is in English');
  });
});
assert.strictEqual(S.en.lgm_filmmaker, 'Filmmaker Mode');
assert.strictEqual(S.en.lgm_cinema, 'Cinema');   // LG's sound "movie" is shown as Cinema, as LG's own menu does

// the inputs, as the Input menu wants them (the code between lgInputList and lgTile)
const start = app.indexOf('function lgInputList()'), end = app.indexOf('function lgTile(');
const ctx = { lgState: { inputs: [
  { id: 'HDMI_1', label: 'HDMI 1', port: 1, connected: false, devices: [] },
  { id: 'HDMI_2', label: 'HDMI 2', port: 2, connected: true, devices: ['Apple TV'] },
  { id: 'AV_1', label: 'RCA', port: 1, connected: true, app_id: 'com.webos.app.externalinput.av1', devices: [] }] } };
vm.runInNewContext(app.slice(start, end), ctx);
assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.lgInputList())), [
  { id: 'HDMI_1', label: 'HDMI 1', type: 'hdmi', devices: [] },
  { id: 'HDMI_2', label: 'HDMI 2', type: 'hdmi', devices: ['Apple TV'] },
  { id: 'com.webos.app.externalinput.av1', label: 'RCA', type: 'other', devices: [] }]);   // opened by its LG app
// and webos.js opens both kinds
assert(/HDMI_\(\\d\+\)\$/.test(webos) && /externalinput/.test(webos), 'webos.js openInput takes HDMI_n and LG input apps');

// AirPlay opens Home Dashboard (LG's own AirPlay app is only a black screen), and webos.js opens it on the TV
assert(/"lg:airplay"[\s\S]{0,400}lgOpen\("com\.webos\.app\.homeconnect"\)/.test(app.slice(app.indexOf('function lgTile('))), 'AirPlay opens Home Dashboard');
assert(/"com\.webos\.app\.homeconnect": \{ id: "com\.webos\.app\.homeconnect" \}/.test(webos));
assert(/"lg:wifi": \{ id: "com\.palm\.app\.settings", params: \{ target: "network" \} \}/.test(webos));

console.log('LG tiles tests passed.');
