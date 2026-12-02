// early-pictures.js starts loading the pictures the home opened with last time, from the page's <head>:
// only the home's own background pictures, at most four, and nothing at all from a bad saved value.
// Run: node tests/test_early_pictures.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const vm = require('vm');

console.log('Running early pictures tests...');
const web = path.join(__dirname, '../tv-home/web');
const src = fs.readFileSync(path.join(web, 'early-pictures.js'), 'utf8');
const index = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(web, 'app.js'), 'utf8');

assert(index.indexOf('<script src="early-pictures.js"></script>') < index.indexOf('<link rel="stylesheet" href="app.css">'),
  'it runs at the top of the page, before the stylesheets and every other script');
assert(/function enter\(staged\)[\s\S]*?keepFirstPictures\(\);/.test(app), 'app.js keeps the pictures once the home is in');

function run(saved) {
  const loaded = [];
  const ctx = {
    localStorage: { getItem: () => saved },
    Image: function () { const im = { decode: () => Promise.resolve() }; loaded.push(im); return im; },
    JSON, Array, window: {},
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return loaded.map((im) => im.src);
}

assert.deepStrictEqual(run(JSON.stringify(['backgrounds/scene-night.jpg', 'backgrounds/scene-night-fg.webp', 'backgrounds/scene-night-glass.jpg'])),
  ['backgrounds/scene-night.jpg', 'backgrounds/scene-night-fg.webp', 'backgrounds/scene-night-glass.jpg'], 'last time\'s scene pictures load first thing');
assert.deepStrictEqual(run(JSON.stringify(['backgrounds/mine/own@2x.jpg'])), ['backgrounds/mine/own@2x.jpg'], 'an own scene too');
assert.deepStrictEqual(run(JSON.stringify(['https://example.com/x.jpg', 'javascript:alert(1)', 'backgrounds/../config.js', 'backgrounds/a.js', 'logos/x.png', 42])), [],
  'nothing that is not a home background picture');
assert.strictEqual(run(JSON.stringify(Array(9).fill('backgrounds/a.jpg'))).length, 4, 'at most four');
assert.deepStrictEqual(run('not json'), [], 'a broken saved value loads nothing');
assert.deepStrictEqual(run(null), [], 'nothing saved yet: nothing to load');
assert.deepStrictEqual(run('{"a":1}'), [], 'not a list: nothing');

console.log('Early pictures tests passed.');
