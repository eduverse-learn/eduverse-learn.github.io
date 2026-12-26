/* EduVerse · boss-art.js: the still picture of a Monthly Boss. It is a photo of the real 3D model
   (assets/bosses/<key>.webp, made by tools/make-boss-stills.js). boss.js shows it at once while the live 3D picture
   (boss-3d.js) is loading, in the small pictures, and on devices that cannot run 3D.
   window.EVBossArt.mount(canvas, key, { small, dead }) -> { set, hit, attack, surge, defeat, party, stop } */
(function () {
  "use strict";
  if (window.EVBossArt) return;
  var IMG = {}, LIVE = [];
  function image(key) {
    var i = IMG[key]; if (i) return i;
    i = IMG[key] = new Image(); i.src = "assets/bosses/" + key + ".webp"; return i;
  }
  function mount(canvas, key, opts) {
    opts = opts || {};
    var img = image(key), dead = !!opts.dead, gone = false, ro = null;
    function draw() {
      if (gone || !img.complete || !img.naturalWidth) return;
      var w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height; if (!w || !h) return;
      var d = Math.min(window.devicePixelRatio || 1, opts.cap || 2), W = Math.round(w * d), H = Math.round(h * d);
      if (canvas.width !== W) canvas.width = W; if (canvas.height !== H) canvas.height = H;
      var c = canvas.getContext("2d"), inset = opts.inset || {}, top = (inset.top || 0) * d, tall = H - top - (inset.bottom || 0) * d / 2;
      /* a small picture is filled and a little closer; a big one shows the whole creature */
      var s = opts.small ? Math.max(W, H) / img.naturalWidth * 1.15 : Math.min(W, tall) / img.naturalWidth * 1.06, side = img.naturalWidth * s;
      c.globalCompositeOperation = "source-over"; c.fillStyle = "#05070a"; c.fillRect(0, 0, W, H);
      var x = (W - side) / 2, y = top + (tall - side) / 2;
      c.drawImage(img, x, y, side, side);
      if (!opts.small) {          /* the square photo melts into the dark around it */
        var f = side * .2;
        [[x, 0, x + f, 0, x - 1, y - 1, f + 1, side + 2], [x + side, 0, x + side - f, 0, x + side - f, y - 1, f + 1, side + 2],
         [0, y, 0, y + f, x - 1, y - 1, side + 2, f + 1], [0, y + side, 0, y + side - f, x - 1, y + side - f, side + 2, f + 1]].forEach(function (e) {
          var g = c.createLinearGradient(e[0], e[1], e[2], e[3]); g.addColorStop(0, "rgba(5,7,10,1)"); g.addColorStop(1, "rgba(5,7,10,0)");
          c.fillStyle = g; c.fillRect(e[4], e[5], e[6], e[7]);
        });
      }
      if (dead) {          /* beaten: the colour drains away */
        c.globalCompositeOperation = "saturation"; c.fillStyle = "#777"; c.fillRect(0, 0, W, H);
        c.globalCompositeOperation = "source-over"; c.fillStyle = "rgba(3,4,5,.45)"; c.fillRect(0, 0, W, H);
      }
    }
    var api = {
      set: function (o) { if (o && o.dead != null && !!o.dead !== dead) { dead = !!o.dead; draw(); } },
      hit: function () { }, attack: function () { }, surge: function () { }, party: function () { },
      defeat: function () { dead = true; draw(); },
      stop: function () { gone = true; if (ro) ro.disconnect(); img.removeEventListener("load", draw); var i = LIVE.indexOf(api); if (i >= 0) LIVE.splice(i, 1); }
    };
    if (img.complete) draw(); else img.addEventListener("load", draw);
    if (!opts.small) { LIVE.push(api); if (window.ResizeObserver) { ro = new ResizeObserver(draw); ro.observe(canvas); } }
    return api;
  }
  window.EVBossArt = { mount: mount, live: function () { return LIVE.length; } };
})();
