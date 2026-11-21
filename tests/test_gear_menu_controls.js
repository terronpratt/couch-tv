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
    nativeSleep: () => !!env.nativeSleep, nativeInputs: () => false, inputList: () => [],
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
    zone: 'gear', renderGear: () => calls.push('render'), keep: () => {}, TV: null, gridItems: [], gridEls: [], g: 0
  };
  const names = Object.keys(s);
  const api = new Function(...names, section +
    '; return { gearItems, nextSleep, gearMove, wrapGear, readDnd, toggleDnd, dnd: function () { return dnd; },' +
    ' gi: function (v) { if (v !== undefined) gi = v; return gi; } };')(...names.map((n) => s[n]));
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

// a Google TV with the bridge: picture mode and the Bluetooth screen through the bridge; LG's Extend where it applies
r = build({ offline: false, picture: true, bt: true, dev: true });
assert.deepStrictEqual(ids(r), ['sleep', 'screen_off', 'input', 'picture', 'look', 'headphones', 'extend', 'home', 'tv']);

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

// the old one-dimensional list is gone, and the pointer finds the panel's tiles
assert(/function gearMove\(dx, dy\)/.test(js));
assert(/kids\("gear-pop", "\.cc-i"\)/.test(js), 'the Magic Remote pointer points at the tiles');
assert(!/gi = wrapIndex\(gearItems\(\)\.length, dy\)/.test(js));
console.log('Controls panel tests passed.');
