// The dock comes in left to right (arriveInOrder in tv-home/web/app.js): new tiles wait hidden until
// their logo is decoded and every tile before them is in, tiles already on screen show at once, and no
// tile waits for ever. Run: node tests/test_dock_arrive.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const vm = require('vm');

console.log('Running dock comes in left to right tests...');
const web = path.join(__dirname, '../tv-home/web');
const appJs = fs.readFileSync(path.join(web, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(web, 'app.css'), 'utf8');
const from = appJs.indexOf('  var ARRIVE_STEP');
const to = appJs.indexOf('  // A little after the dock is drawn');
assert(from > 0 && to > from, 'the arrive code is where the test looks');
assert(/gridEls = placeTiles\(\$\("grid"\), gridItems\.map\(appHTML\)\);\n\s*arriveInOrder\(gridEls\);/.test(appJs), 'renderGrid runs it on every dock it draws');
assert(/#grid > \.tile\.arriving \{ opacity: 0; \}/.test(css), 'a waiting tile is hidden');
assert(/#grid > \.tile\.arrived, #shelf > \.arrived \{ animation: tile-arrive \d+ms ease-out backwards; \}/.test(css), 'the fade keeps a tile hidden until its turn');
assert(/<html lang="[^"]+" class="entering">/.test(fs.readFileSync(path.join(web, 'index.html'), 'utf8')), 'the page starts hidden, ready to come in');
assert(/html\.entering[^{]*\{ animation: entrance-safe 1ms 5s forwards; \}/.test(css), 'and comes in by itself after 5 s if app.js never lets it in');
const dockHTML = appJs.slice(appJs.indexOf('  function dockHTML'), appJs.indexOf('  function slideDock'));
assert(dockHTML.indexOf('decoding="async"') < 0 && dockHTML.indexOf('decoding="sync"') > 0, 'the dock\'s logos decode as they are drawn, so a tile comes in whole');

// a clock and timers the test moves by hand
let now = 1000;
let timers = [];
function tick(ms) {
  const until = now + ms;
  for (;;) {
    timers.sort((a, b) => a.at - b.at);
    const t = timers[0];
    if (!t || t.at > until) break;
    timers.shift();
    now = t.at;
    t.fn();
  }
  now = until;
}
// pictures the test finishes loading
function picture(complete) {
  const im = { complete, naturalWidth: complete ? 256 : 0, on: {} };
  im.addEventListener = (k, fn) => { im.on[k] = fn; };
  im.decode = () => { throw new Error('the line must not wait for decode(): it held the CX dock for 4 s'); };
  im.ok = () => { im.complete = true; im.naturalWidth = 256; if (im.on.load) im.on.load(); };
  im.no = () => { im.complete = true; if (im.on.error) im.on.error(); };
  return im;
}
function tile(im) {
  const cls = new Set();
  return {
    pic: im, style: {},
    querySelector: () => im || null,
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) },
    reset() { cls.clear(); },   // placeTiles puts a kept tile's first classes back
    hidden: () => cls.has('arriving'),
    fading: () => cls.has('arrived'),
  };
}
const ctx = {
  gridEls: [],
  window: {},   // no requestAnimationFrame: the fade starts at once (the smooth-frame wait is tested below)
  Date: { now: () => now },
  setTimeout: (fn, ms) => { const t = { fn, at: now + (ms || 0) }; timers.push(t); return t; },
  clearTimeout: (t) => { timers = timers.filter((x) => x !== t); },
};
vm.createContext(ctx);
vm.runInContext(appJs.slice(from, to), ctx);
ctx.ENTERED = true;   // the home has come in already (the entrance is tested at the end)
const draw = (els) => { ctx.gridEls = els; els.forEach((e) => e.reset()); ctx.arriveInOrder(els); };
const delays = (els) => els.map((e) => e.style.animationDelay);

// ten tiles as on the LG: seven logos, one app with no logo (a word), an input picture, Settings and More apps
const els = [picture(false), picture(false), picture(false), null, picture(false), picture(false), picture(false), picture(false), null, null].map(tile);
draw(els);
assert(els.every((e) => e.hidden()), 'on the first draw every tile waits, Settings and More apps too');

// the logos load out of order; nothing shows until all of them are in
els[2].pic.ok(); els[0].pic.ok(); els[1].pic.ok();
tick(0);
assert(els.every((e) => e.hidden()), 'some logos are still loading: the whole dock waits');
for (let i = 4; i < 8; i++) els[i].pic.ok();
assert(els.every((e) => !e.hidden() && e.fading()), 'all in: every tile starts its fade at once');
assert.deepStrictEqual(delays(els), ['0ms', '45ms', '90ms', '135ms', '180ms', '225ms', '270ms', '315ms', '360ms', '405ms'],
  'each tile 45 ms after the one before, left to right, run by the browser');

// the dock drawn again mid-fade (the bridge's app list comes in): tiles still to come keep their turn
tick(100);
draw(els);
assert(els.slice(0, 3).every((e) => !e.fading()), 'tiles already faded in stay as they are');
assert(els.slice(3).every((e) => e.fading()), 'tiles whose turn has not come keep waiting for it');
assert.deepStrictEqual(delays(els).slice(3), ['35ms', '80ms', '125ms', '170ms', '215ms', '260ms', '305ms']);
tick(2000);
assert(els.every((e) => !e.hidden() && !e.fading() && e.style.animationDelay === ''), 'and the classes are tidied away after');

// drawn again later (a new app): the tiles already shown stay, the new one comes in by itself
const fresh = tile(picture(false));
const again = els.slice(0, 9).concat([fresh, els[9]]);
draw(again);
assert(again.slice(0, 9).every((e) => !e.hidden()), 'tiles already on screen do not hide again');
assert(fresh.hidden() && !els[9].hidden(), 'only the new tile waits');
fresh.pic.ok();
assert(!fresh.hidden() && fresh.style.animationDelay === '0ms', 'and fades in when its logo is in');

// More apps' tiles warmMoreApps prepared: their logos are already there, so they show at once
const warm = [picture(true), picture(true), null].map(tile);
draw(warm);
assert(warm.every((e) => !e.hidden() && !e.fading()), 'prepared tiles show at once, with no line');

// the dock drawn again while it waits: the line goes on, it does not show all at once
const mid = [picture(false), picture(false), null].map(tile);
draw(mid);
mid[0].pic.ok(); mid[1].pic.complete = true; mid[1].pic.naturalWidth = 256;   // loaded; its load event not handled yet
draw(mid);
assert(mid.every((e) => e.hidden()), 'drawn again while waiting: the tiles stay in the line');
mid[1].pic.ok();
assert.deepStrictEqual(delays(mid), ['0ms', '45ms', '90ms']);

// a logo that never loads holds the dock for ARRIVE_MAX at most
const stuck = [picture(false), picture(false), null].map(tile);
draw(stuck);
stuck[1].pic.ok();
tick(1499);
assert(stuck.every((e) => e.hidden()), 'still waiting for the first logo');
tick(1);
assert(stuck.every((e) => !e.hidden()), 'a logo that never loads holds the dock 1.5 s at most');

// a logo that fails counts as in (the tile shows the app's name instead)
const bad = [picture(false), null].map(tile);
draw(bad);
bad[0].pic.no();
assert(bad.every((e) => !e.hidden()), 'a broken logo does not hold the dock');

// on the TV the fade waits until frames come smoothly: the CX hardly draws while it decodes the scene,
// and a fade run then was never seen (the whole dock came on at once)
let frames = [];
ctx.window.requestAnimationFrame = ctx.requestAnimationFrame = (fn) => { frames.push(fn); };
const frame = (gap) => { tick(gap); const f = frames; frames = []; f.forEach((fn) => fn()); };
const slow = [picture(false), picture(false), null].map(tile);
draw(slow);
slow.forEach((e) => e.pic && e.pic.ok());
assert(slow.every((e) => e.hidden()), 'logos in, but no smooth frames yet: still hidden');
frame(0); frame(300); frame(250);   // the TV is decoding: frames far apart
draw(slow);
assert(slow.every((e) => e.hidden()), 'drawn again while it waits for smooth frames: still hidden');
frame(17); frame(17);
assert(slow.every((e) => e.hidden()), 'two smooth frames are not enough');
frame(17);
assert(slow.every((e) => !e.hidden() && e.fading()), 'three smooth frames in a row: the fade starts');
assert.deepStrictEqual(delays(slow), ['0ms', '45ms', '90ms']);

const busy = [picture(false), null].map(tile);
draw(busy);
busy[0].pic.ok();
frame(0);
for (let i = 0; i < 4; i++) frame(350);
assert(busy.every((e) => e.hidden()), 'never smooth: waits');
frame(350);
assert(busy.every((e) => !e.hidden()), 'but 1.5 s at most');

// as the home first comes in (entrance), the dock waits its turn: after the background, the header and
// Keep watching, ENTER_DOCK ms after the entrance starts
ctx.ENTERED = false;
const first = [picture(false), null].map(tile);
draw(first);
first[0].pic.ok();
frame(0); frame(17); frame(17); frame(17);
assert(first.every((e) => e.hidden()), 'smooth and ready, but the home has not come in yet: the dock waits');
const shelf = [tile(null), tile(null)];
const html = new Set(['entering']);
ctx.document = { querySelectorAll: () => [], documentElement: { classList: { add: (c) => html.add(c), remove: (c) => html.delete(c), contains: (c) => html.has(c) } } };
ctx.$ = () => ({ children: shelf });
ctx.enter(true);
assert(!html.has('entering') && html.has('entered'), 'the entrance lets the home in');
assert.deepStrictEqual(delays(shelf), ['450ms', '510ms'], 'Keep watching cards come in from the left after the header');
assert.deepStrictEqual(delays(first), ['700ms', '745ms'], 'and the dock after them, from the left');
const late = [picture(false)].map(tile);
draw(late);
late[0].pic.ok();
frame(0); frame(17); frame(17); frame(17);
assert(!late[0].hidden(), 'a dock tile that comes after the entrance does not wait for it again');

console.log('Dock comes in left to right tests passed.');
