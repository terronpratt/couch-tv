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
// pictures whose decode the test finishes
function picture(complete) {
  const im = { complete, naturalWidth: complete ? 256 : 0 };
  im.decode = () => new Promise((ok, no) => { im.ok = ok; im.no = no; });
  return im;
}
function tile(im) {
  const cls = new Set();
  return {
    pic: im,
    querySelector: () => im || null,
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) },
    hidden: () => cls.has('arriving'),
  };
}
const ctx = {
  gridEls: [],
  Date: { now: () => now },
  setTimeout: (fn, ms) => { const t = { fn, at: now + (ms || 0) }; timers.push(t); return t; },
  clearTimeout: (t) => { timers = timers.filter((x) => x !== t); },
};
vm.createContext(ctx);
vm.runInContext(appJs.slice(from, to), ctx);
const flush = () => new Promise((r) => setImmediate(r));

(async () => {
  // ten tiles as on the LG: seven logos, one app with no logo (a word), an input picture, Settings and More apps
  const els = [picture(false), picture(false), picture(false), null, picture(false), picture(false), picture(false), picture(false), null, null].map(tile);
  ctx.gridEls = els;
  ctx.arriveInOrder(els);
  assert(els.every((e) => e.hidden()), 'on the first draw every tile waits, Settings and More apps too');

  // the pictures finish out of order: the third, then the second
  els[2].pic.ok(); await flush(); tick(0);
  assert(els.every((e) => e.hidden()), 'the third logo is ready, but the first is not: nothing shows yet');
  els[1].pic.ok(); await flush(); tick(0);
  assert(els[0].hidden() && els[1].hidden(), 'the second waits for the first');

  els[0].pic.ok(); await flush(); tick(0);
  assert(!els[0].hidden(), 'the first shows as soon as its logo is ready');
  assert(els[1].hidden(), 'the next one waits its turn');
  tick(45);
  assert(!els[1].hidden() && els[2].hidden(), 'one step later the second');
  tick(45);
  assert(!els[2].hidden(), 'then the third');
  tick(45);
  assert(!els[3].hidden(), 'a tile with no logo goes in its place in the line');
  assert(els[4].hidden(), 'the fifth logo is not ready, so the rest wait');
  for (let i = 4; i < 8; i++) els[i].pic.ok();
  await flush();
  tick(45 * 6);
  assert(els.every((e) => !e.hidden()), 'all in, left to right');

  // drawn again (More apps, a new app): the tiles already shown stay, a new one comes in by itself
  const fresh = tile(picture(false));
  const again = els.slice(0, 9).concat([fresh, els[9]]);
  ctx.gridEls = again;
  ctx.arriveInOrder(again);
  assert(again.slice(0, 9).every((e) => !e.hidden()), 'tiles already on screen do not hide again');
  assert(fresh.hidden() && els[9].hidden() === false, 'only the new tile waits');
  fresh.pic.ok(); await flush(); tick(45);
  assert(!fresh.hidden(), 'and shows when its logo is ready');

  // More apps' tiles warmMoreApps prepared: their pictures are already there, so they show at once
  const warm = [picture(true), picture(true), null].map(tile);
  ctx.gridEls = warm;
  ctx.arriveInOrder(warm);
  assert(warm.every((e) => !e.hidden()), 'prepared tiles show at once, with no line');

  // a logo that never finishes holds the line for at most ARRIVE_MAX, then everything comes in
  const stuck = [picture(false), picture(false), null].map(tile);
  ctx.gridEls = stuck;
  ctx.arriveInOrder(stuck);
  stuck[1].pic.ok(); await flush(); tick(0);
  assert(stuck.every((e) => e.hidden()), 'waiting for the first logo');
  tick(1500 + 45 * 3);
  assert(stuck.every((e) => !e.hidden()), 'a picture that never decodes holds the dock 1.5 s at most');

  // a logo that fails counts as ready (the tile shows the app's name instead)
  const bad = [picture(false), null].map(tile);
  ctx.gridEls = bad;
  ctx.arriveInOrder(bad);
  bad[0].pic.no(new Error('broken')); await flush(); tick(45 * 2);
  assert(bad.every((e) => !e.hidden()), 'a broken logo does not hold the dock');

  console.log('Dock comes in left to right tests passed.');
})().catch((e) => { console.error(e); process.exit(1); });
