// #200: the Settings key and the gear tile open the Controls panel: a grid of controls that act on the spot
// (sleep timer, Screen off, soundscape, Do Not Disturb for an LG's pop-ups, inputs, picture mode, the look,
// and the TV's Wi-Fi and Bluetooth screens where it can open them), then Home settings and TV settings along
// the bottom. Only what this TV can do shows. The arrows move in the grid, then to the bottom row.
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const js = fs.readFileSync(path.join(__dirname, '..', 'tv-home', 'web', 'app.js'), 'utf8');
const start = js.indexOf("  // ---------------- the gear tile's menu: the Controls panel (#200)");
const end = js.indexOf('  function renderGear() {');
assert(start > 0 && end > start, 'the Controls panel section is in app.js');
const section = js.slice(start, end);

function build(env) {
  const calls = [];
  const s = {
    ICONS: new Proxy({}, { get: (_, k) => '<' + String(k) + '>' }),
    t: (k, v) => (v ? k + ':' + JSON.stringify(v) : k),
    OFFLINE: env.offline, ON_TV: !!env.onTv,
    nativeSleep: () => !!env.nativeSleep, nativeInputs: () => false, inputList: () => [], lgControls: () => !!env.lg, lgInputs: () => calls.push('lginputs'), lgRead: () => Promise.resolve({}), lgWifiStatusOn: () => false, lgWifiRead: () => {}, ST: env.st || {}, saveSettings: () => calls.push('save'), hintFlash: '', renderHint: () => {}, flash: (m) => calls.push('flash:' + m),
    lgItems: () => (env.lg ? [{ id: 'lg_picture', act: () => calls.push('lgpic') }, { id: 'lg_wifi', act: () => calls.push('wifi') }] : []),
    nativeSettingsScreen: () => !!env.native, nativeScreensaver: () => !!env.screensaver,
    minutesLeft: () => env.minutes || 0, applySleep: (m) => calls.push('sleep:' + m), SLEEP_CHOICES: [15, 30, 60, 90, 0],
    toggleScreenOff: (on) => calls.push('off:' + on), closeGear: () => calls.push('close'), paintFocus: () => calls.push('paint'),
    cycleSoundscape: () => calls.push('sound'), window: env.sound ? { Soundscape: { current: () => 'off' } } : {},
    openInputs: () => calls.push('inputs'), picShown: !!env.picture, picLabel: () => 'Calibrated', togglePicture: () => calls.push('picture'),
    THEME: 'night', toggleLook: () => calls.push('look'), openSettingsScreen: (w) => calls.push('screen:' + w),
    btShown: !!env.bt, openBluetoothScreen: () => calls.push('bt'), startScreensaver: () => calls.push('saver'),
    devOn: () => !!env.dev, devBusy: false, devExtend: () => calls.push('extend'),
    updReady: () => false, UPD: {}, openSettings: () => calls.push('home'), openTvSettings: () => calls.push('tv'),
    api: (m, p, b) => { calls.push(m + ' ' + p + ' ' + JSON.stringify(b || null)); return Promise.resolve({ supported: true, paused_until: null }); },
    note: () => {}, tBridge: () => '', CLOCK24: true, sleepEnds: null, picMode: null, picCanSet: false, picModes: null,
    zone: 'gear', renderGear: null, keep: () => {}, TV: env.tv || null, gridItems: [], gridEls: [], g: 0
  };
  const names = Object.keys(s);
  // renderGear is outside the section: here it only records what it drew, as the real one does
  let apiRef = null;
  s.renderGear = () => { calls.push('render'); apiRef.shown(apiRef.gearItems().map((i) => i.id)); };
  const api = new Function(...names, section +
    '; return { gearItems, nextSleep, gearMove, wrapGear, readDnd, toggleDnd, refreshGear, ccOpenList, openGear, closeGear: typeof closeGear === "function" ? closeGear : null,' +
    ' sub: function () { return ccSub; }, from: function () { return gearFrom; }, lifted: function () { return ccLift; }, gearHold, ccDrop, dnd: function () { return dnd; },' +
    ' gi: function (v) { if (v !== undefined) gi = v; return gi; }, shown: function (v) { gearShown = v; } };')(...names.map((n) => s[n]));
  apiRef = api;
  if (env.dnd) api.readDnd({ supported: true, paused_until: env.dnd === 'on' ? new Date(Date.now() + 3600e3).toISOString() : null });
  return { api, calls };
}
const ids = (r) => r.api.gearItems().map((i) => i.id);

// an LG with the bridge: no Wi-Fi or Bluetooth screens it can open, Do Not Disturb for its pop-ups
let r = build({ offline: false, sound: true, dnd: 'off' });
assert.deepStrictEqual(ids(r), ['sleep', 'screen_off', 'soundscape', 'dnd', 'input', 'look', 'home', 'tv']);
assert.deepStrictEqual(r.api.gearItems().filter((i) => i.foot).map((i) => i.id), ['home', 'tv'], 'Home and TV settings along the bottom');

// a TV with no pop-ups (Android TV, Samsung...) has no Do Not Disturb
r = build({ offline: false, sound: true });
assert(!ids(r).includes('dnd'));

// the launcher with no bridge, where it can open the system screens and the screensaver itself
r = build({ offline: true, nativeSleep: true, native: true, screensaver: true });
assert.deepStrictEqual(ids(r), ['sleep', 'screen_off', 'look', 'network', 'bluetooth', 'screensaver', 'home', 'tv']);

// no bridge and nothing native: Screen off, the look, and the two settings
r = build({ offline: true });
assert.deepStrictEqual(ids(r), ['screen_off', 'look', 'home', 'tv']);

// a Google TV with the bridge: picture mode and the Bluetooth screen through the bridge
r = build({ offline: false, picture: true, bt: true, dev: true });
assert.deepStrictEqual(ids(r), ['sleep', 'screen_off', 'input', 'picture', 'look', 'headphones', 'home', 'tv'], 'no Extend: the bridge extends every day');
// an LG with no bridge: Extend, which closes the panel as it opens LG's Developer Mode app
r = build({ offline: true, dev: true });
assert.deepStrictEqual(ids(r), ['screen_off', 'look', 'extend', 'home', 'tv']);
r.api.gearItems()[2].act();
assert.deepStrictEqual(r.calls, ['close', 'paint', 'extend']);

// the sleep timer goes round 15, 30, 60, 90, off, from what is running now
assert.deepStrictEqual([0, 10, 15, 29, 30, 60, 89, 90, 120].map(r.api.nextSleep), [15, 15, 30, 30, 60, 90, 90, 0, 0]);

// acting: the sleep timer changes in place (the panel stays open), a screen closes the panel first
r = build({ offline: false, sound: true, minutes: 30 });
r.api.gearItems()[0].act();
assert.deepStrictEqual(r.calls, ['sleep:60', 'render']);
r.calls.length = 0; r.api.gearItems()[1].act();
assert.deepStrictEqual(r.calls, ['close', 'paint', 'off:true']);
r.calls.length = 0; r.api.gearItems()[2].act();
assert.deepStrictEqual(r.calls, ['sound', 'render']);
const sleepTile = r.api.gearItems()[0];
assert.strictEqual(sleepTile.on, true, 'a running timer shows as on');

// Do Not Disturb: on for two hours, and off again when it is on
r = build({ offline: false, dnd: 'off' });
const dndTile = () => r.api.gearItems().find((i) => i.id === 'dnd');
assert.strictEqual(dndTile().on, false);
dndTile().act();
assert(r.calls.includes('POST /api/popups {"minutes":120}'), r.calls.join('|'));
r = build({ offline: false, dnd: 'on' });
assert.strictEqual(dndTile().on, true);
assert(/^dnd_until:/.test(dndTile().sub), 'it says until when');
dndTile().act();
assert(r.calls.includes('POST /api/popups {"minutes":0}'), r.calls.join('|'));

// the arrows: 6 tiles (a row of 4 and a short row of 2), then the bottom row of 2 (indexes 6 and 7)
r = build({ offline: false, sound: true, dnd: 'off' });   // sleep, screen_off, soundscape, dnd, input, look | home, tv
const at = (from, dx, dy) => { r.api.gi(from); r.api.gearMove(dx, dy); return r.api.gi(); };
assert.strictEqual(at(0, 1, 0), 1);
assert.strictEqual(at(3, 1, 0), 3, 'the end of a row stays');
assert.strictEqual(at(4, -1, 0), 4, 'a row does not run into the one above');
assert.strictEqual(at(1, 0, 1), 5, 'straight down');
assert.strictEqual(at(2, 0, 1), 5, 'down onto a short last row lands on its last tile');
assert.strictEqual(at(4, 0, 1), 6, 'from the left of the last row to Home settings');
assert.strictEqual(at(5, 0, 1), 6);
assert.strictEqual(at(6, 1, 0), 7, 'along the bottom row');
assert.strictEqual(at(7, 1, 0), 7);
assert.strictEqual(at(7, 0, -1), 5, 'up from TV settings to the last row');
assert.strictEqual(at(6, 0, -1), 4, 'up from Home settings to the start of the last row');
assert.strictEqual(at(5, 0, -1), 1);
r.api.gi(0); assert.strictEqual(r.api.gearMove(0, -1), false, 'the top row is an edge');
// a single press at an edge goes round
r.api.gi(7); r.api.wrapGear(1); assert.strictEqual(r.api.gi(), 0);
r.api.gi(2); r.api.wrapGear(-1); assert.strictEqual(r.api.gi(), 6);

// a full last row: down from its right half lands on TV settings
r = build({ offline: false, sound: true, dnd: 'off', picture: true, bt: true });   // 8 tiles | home, tv
assert.strictEqual(ids(r).length, 10);
assert.strictEqual(at(7, 0, 1), 9);
assert.strictEqual(at(6, 0, 1), 9);
assert.strictEqual(at(5, 0, 1), 8);

// an LG with the bridge: its own controls after Input, and Input lists LG's own inputs in the panel
{
  const r = build({ offline: false, lg: true });
  const got = ids(r);
  assert.deepStrictEqual(got.slice(got.indexOf('input'), got.indexOf('input') + 3), ['input', 'lg_picture', 'lg_wifi']);
  r.api.gearItems().filter((i) => i.id === 'input')[0].act();
  assert(r.calls.includes('lginputs') && !r.calls.includes('inputs'), r.calls.join(','));
  assert(!ids(build({ offline: false })).some((id) => /^lg_/.test(id)), 'no LG tiles on other TVs');
}
// a list inside the panel (LG's picture modes): up and down only, round at the ends, OK runs the row
{
  const r = build({ offline: false, lg: true });
  r.api.openGear('quick');
  assert.strictEqual(r.api.from(), 'quick', 'the Controls quick button opened it');
  const picked = [];
  r.api.ccOpenList('Picture mode', ['vivid', 'normal', 'filmMaker'].map((v) => ({ label: v, fn: () => picked.push(v) })), 2);
  assert.strictEqual(r.api.sub().i, 2, 'opens on the current one');
  assert.strictEqual(r.api.gearMove(0, 1), false, 'the last row is an end');
  assert.strictEqual(r.api.gearMove(1, 0), false, 'left and right do nothing in a list');
  assert.strictEqual(r.api.gearMove(0, -1), true);
  assert.strictEqual(r.api.sub().i, 1);
  r.api.wrapGear(1);
  assert.strictEqual(r.api.sub().i, 0, 'a press at the end goes round');
  r.api.sub().rows[r.api.sub().i].fn();
  assert.deepStrictEqual(picked, ['vivid']);
  r.api.openGear();
  assert.strictEqual(r.api.from(), 'grid', 'the gear tile opens it above the dock');
  assert.strictEqual(r.api.sub(), null, 'opening again shows the tiles, not the last list');
}
// a long press of OK picks a tile up; the arrows carry it (one place, a row), OK puts it down and it is kept
{
  const st = {};
  const r = build({ offline: false, st: st, sound: true, dnd: 'off', picture: true, bt: true });
  const start = ids(r);
  assert(start.indexOf('home') >= 6, 'enough tiles for two rows: ' + start.join(','));
  r.api.gi(0);
  assert.strictEqual(r.api.gearHold(), true);
  assert.strictEqual(r.api.sub(), null, 'no Move or Hide question first: it is picked up at once');
  assert.strictEqual(r.api.lifted(), start[0]);
  assert.strictEqual(r.api.gearMove(-1, 0), false, 'the first place is an end');
  assert.strictEqual(r.api.gearMove(1, 0), true);
  assert.strictEqual(ids(r)[1], start[0], 'moved one place right');
  assert.strictEqual(r.api.gi(), 1, 'the focus goes with it');
  r.api.wrapGear(1);
  assert.strictEqual(ids(r)[1], start[0], 'carrying never goes round');
  assert.strictEqual(r.api.gearMove(0, 1), true);
  assert.strictEqual(ids(r)[5], start[0], 'down a row is four places');
  r.api.ccDrop();
  assert.strictEqual(r.api.lifted(), null);
  assert(r.calls.includes('save'), 'the order is saved with Home settings');
  assert.strictEqual(st.cc_order[5], start[0]);
  // the saved order comes back in a new panel, and tiles it does not name keep their usual order after it
  const again = build({ offline: false, st: { cc_order: ['look', 'sleep'] }, sound: true, dnd: 'off', picture: true, bt: true });
  assert.deepStrictEqual(ids(again).slice(0, 2), ['look', 'sleep']);
  assert.deepStrictEqual(ids(again).filter((x) => x !== 'look' && x !== 'sleep'), start.filter((x) => x !== 'look' && x !== 'sleep'));
  // a tile hidden in Home settings (cc_hidden) is not in the panel; gearItems(true) still has it, for that list
  const h = build({ offline: false, st: { cc_hidden: ['soundscape'] }, sound: true });
  assert(!ids(h).includes('soundscape'), 'hidden from the panel');
  assert(h.api.gearItems(true).some((i) => i.id === 'soundscape'), 'still listed for Home settings');
  assert(ids(h).includes('home') && ids(h).includes('tv'), 'Home settings and TV settings always stay');
  // Home settings and TV settings along the bottom stay put
  const f = build({ offline: false });
  f.api.gi(ids(f).indexOf('home'));
  assert.strictEqual(f.api.gearHold(), false);
}

// the list's place counts as a move, so a held arrow never wraps it back to the top (navState)
assert(/ccSub \? ccSub\.i : -1, ccLift \|\| ""\]\.join/.test(js), 'navState includes the list position and a lifted tile');
// the Controls quick button, top right, opens it there
assert(/if \(q === "controls"\) openGear\("quick"\)/.test(js));
assert(/var QUICK_ALL = \["controls",/.test(js));

// the on-TV app's own Phone remote screen (launch audit, 24 Nov 2026: /get says Settings, then Phone remote): a tile
// that closes the panel and opens it; a TV whose app has no such screen (the TV home app, a browser) has none
{
  const rp = build({ offline: false, onTv: true, tv: { openPhoneRemote: () => { rp.calls.push('phone'); return true; } } });
  const tile = rp.api.gearItems().find((i) => i.id === 'phone');
  assert(tile, 'the Phone remote tile is there');
  tile.act();
  assert.deepStrictEqual(rp.calls, ['close', 'paint', 'phone']);
  assert(!ids(build({ offline: true, native: true })).includes('phone'));
}

// the old one-dimensional list is gone, and the pointer finds the panel's tiles
assert(/function gearMove\(dx, dy\)/.test(js));
assert(/kids\("gear-pop", "\.cc-i"\)/.test(js), 'the Magic Remote pointer points at the tiles');
assert(!/gi = wrapIndex\(gearItems\(\)\.length, dy\)/.test(js));
// the bridge's answers arrive after the panel opened and add tiles (Do Not Disturb, Picture mode): the
// focus stays on the tile it was on, so OK pressed meanwhile never lands on another one
(async () => {
  const q = build({ offline: false });   // the bridge says yes to everything: popups, picture, Bluetooth
  const before = ids(q);
  q.api.shown(before);
  q.api.gi(before.indexOf('screen_off'));   // where it opened
  const answers = q.api.refreshGear();
  q.api.gi(before.indexOf('input'));        // the arrows moved before the bridge answered
  await answers;
  const after = ids(q);
  assert(after.length > before.length, 'tiles were added: ' + after.join(','));
  assert.strictEqual(after[q.api.gi()], 'input', 'the focus is still on Input');
console.log('Controls panel tests passed.');
})().catch((e) => { console.error(e); process.exit(1); });
