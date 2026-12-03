// Start loading the pictures the home opened with last time, before anything else on the page. app.js
// keeps their addresses (entrance(), "tvhome.firstpics") once its background is in; this runs from the
// page's <head>, about half a second before app.js builds the scenes, so by then the photo is already
// coming (on an LG CX the photo finished at 1.05 s and its cut-out at 1.33 s, and the home waits for
// both before it comes in). Only the home's own background pictures, at most four. A guess that turns
// out wrong (the sun moved the scene on) costs one picture loaded for nothing.
(function () {
  var list;
  try { list = JSON.parse(localStorage.getItem("tvhome.firstpics") || "[]"); } catch (e) { return; }
  if (!Array.isArray(list)) return;
  window.EARLY_PICTURES = [];
  list.slice(0, 4).forEach(function (src) {
    if (typeof src !== "string" || !/^backgrounds\/[A-Za-z0-9_@.\/-]+\.(jpg|webp|png)$/.test(src) || /\.\./.test(src)) return;
    var im = new Image();
    im.src = src;
    if (im.decode) im.decode().then(null, function () {});   // decoded off the page's own thread, while it starts
    window.EARLY_PICTURES.push(im);   // kept, so the browser keeps them until app.js uses the same addresses
  });
})();
