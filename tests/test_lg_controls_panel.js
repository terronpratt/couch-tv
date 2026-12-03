// LG's own controls in the Controls panel (tv-home/web/app.js lgItems, lg/app/webos.js): every setting name the
// bridge can send (bridge/lg.py) has words in every language, LG's inputs come into the panel's Input list with
// the device behind each port, AirPlay opens Home Dashboard, and nothing is added to the dock or More apps.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

console.log('Running LG controls panel tests...');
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
const LG_WORDS = objectLiteral('LG_WORDS');

const sb = { window: {}, navigator: { language: 'en' }, document: { documentElement: {} } };
vm.runInNewContext(fs.readFileSync(path.join(root, 'tv-home/web/i18n.js'), 'utf8'), sb);
const S = sb.window.I18N.strings;

// every LG name the bridge sends has words, and every word is in every language
function pyTuple(name) {
  const m = new RegExp('^' + name + ' = \\(([^)]*)\\)', 'm').exec(lgPy);
  assert(m, name + ' in lg.py');
  return m[1].split(',').map(function (s) { return s.trim().replace(/^"|"$/g, ''); }).filter(Boolean);
}
const keys = ['lg_picture', 'lg_sound', 'lg_soundout', 'lg_wifi', 'lg_airplay', 'lg_on_now', 'lg_last_set', 'lg_now_set', 'quick_controls'];
['PICTURE_MODES', 'SOUND_MODES', 'SOUND_OUTPUTS'].forEach(function (n) {
  pyTuple(n).forEach(function (v) {
    assert(LG_WORDS[v], v + ' (' + n + ') has words');
    keys.push(LG_WORDS[v]);
  });
});
Object.keys(S).forEach(function (lang) {
  keys.forEach(function (k) { assert(k in S[lang] || (lang === 'es-MX' && k in S.es), k + ' in ' + lang); });
});
assert.strictEqual(S.en.lgm_cinema, 'Cinema');   // LG's sound "movie" is shown as Cinema, as LG's own menu does
assert(ICONS.airplay && ICONS.sliders && ICONS.note, 'the icons the panel uses');

// the inputs, as the panel's list wants them (the code between lgInputList and lgItems)
const start = app.indexOf('function lgInputList()'), end = app.indexOf('function lgItems(');
const ctx = { lgState: { inputs: [
  { id: 'HDMI_1', label: 'HDMI 1', port: 1, connected: false, app_id: 'com.webos.app.hdmi1', devices: [] },
  { id: 'HDMI_2', label: 'HDMI 2', port: 2, connected: true, app_id: 'com.webos.app.hdmi2', devices: ['Apple TV'] },
  { id: 'AV_1', label: 'RCA', port: 1, connected: true, app_id: 'com.webos.app.externalinput.av1', devices: [] }] } };
vm.runInNewContext(app.slice(start, end), ctx);
assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.lgInputList())), [
  { id: 'HDMI_1', label: 'HDMI 1', type: 'hdmi', devices: [] },
  { id: 'HDMI_2', label: 'HDMI 2', type: 'hdmi', devices: ['Apple TV'] },
  { id: 'com.webos.app.externalinput.av1', label: 'RCA', type: 'other', devices: [] }]);   // opened by its LG app
assert(/HDMI_\(\\d\+\)\$/.test(webos) && /externalinput/.test(webos), 'webos.js openInput takes HDMI_n and LG input apps');

// the panel's LG tiles: Wi-Fi and AirPlay with or without the bridge, the rest with it
const items = app.slice(app.indexOf('function lgItems('), app.indexOf('function lgInputs('));
assert(/if \(!lgOpen\("lg:airplay"\)\) lgOpen\("com\.webos\.app\.homeconnect"\)/.test(items), 'AirPlay settings, else Home Dashboard');
assert(/"lg:airplay": \{ luna: "luna:\/\/airplay\.service\/showAirplayPage", fallback: "com\.webos\.app\.homeconnect" \}/.test(webos),
  'webos.js asks LG\'s AirPlay service for its settings page, Home Dashboard if it says no');
assert(/if \(lgControls\(\)\) \{[\s\S]*lg_picture[\s\S]*lg_sound[\s\S]*lg_soundout[\s\S]*\}\s*if \(lgPages\(\)\)/.test(items));
assert(/"lg:wifi": \{ id: "com\.palm\.app\.settings", params: \{ target: "network" \} \}/.test(webos));
assert(/lgPages: true/.test(webos) && /lgControls: !!BRIDGE/.test(webos));

// Wi-Fi: read on the TV (the connection manager is what LG allows an app), shown as a list in the panel;
// its last row opens LG's Connection settings. No key presses into Settings (they landed on the wrong page).
assert(/connectionmanager\/getStatus/.test(webos) && /wifiStatus: wifiStatus/.test(webos));
assert(!/\/api\/lg\/wifi/.test(app) && !/WIFI_KEYS/.test(lgPy), 'no Wi-Fi key presses left');
{
  const w0 = app.indexOf('function lgWifi()'), w1 = app.indexOf('function lgOpen(');
  const opened = [], lists = [];
  const c = { TV: null, window: { MOCK_WIFI: null }, ICONS: ICONS, t: (k, v) => (v ? k + JSON.stringify(v) : k),
    ccClose: (fn) => fn, lgOpen: (id) => opened.push(id), setTimeout: (f) => f(),
    ccOpenList: (title, rows, i) => lists.push({ title: title, rows: rows, i: i }) };
  vm.runInNewContext(app.slice(w0, w1) + '; this.lgWifiList = lgWifiList; this.lgWifiStatusOn = lgWifiStatusOn;', c);
  c.window.MOCK_WIFI = { state: 'connected', ssid: 'Pirates', internet: true, ip: '192.168.0.69', channel: 149, wired: false };
  assert(c.lgWifiStatusOn());
  c.lgWifiList();
  const l = lists.pop();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(l.rows.map((r) => r.label))), ['Pirates', 'lg_wifi_ip{"ip":"192.168.0.69"}', 'lg_wifi_settings']);
  assert.strictEqual(l.rows[0].sub, 'lg_wifi_internet');
  assert.strictEqual(l.rows[1].sub, 'lg_wifi_band{"band":"5","ch":149}');
  assert.strictEqual(l.i, 2, 'the focus starts on Network settings');
  l.rows[2].fn();
  assert.deepStrictEqual(opened, ['lg:wifi']);
  c.window.MOCK_WIFI = { state: 'disconnected', wired: true, wiredIp: '192.168.0.70' };
  c.lgWifiList();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(lists.pop().rows.map((r) => r.label))), ['lg_wifi_off', 'lg_wired', 'lg_wifi_settings']);
}

// nothing in the dock or More apps: webos.js lists only the TV's apps, app.js draws no LG tile
assert(!/shown\.push\(\{ package: id/.test(webos) && !/"lg:inputs"/.test(webos), 'webos.js adds no tiles to the apps');
assert(!/LG_TILES/.test(app), 'no LG tiles in app.js');

console.log('LG controls panel tests passed.');
