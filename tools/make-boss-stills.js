/* Takes a still picture of every Monthly Boss from the real 3D models (boss-3d.js) into assets/bosses/.
   Run it again whenever a model changes, from the site folder:  node tools/make-boss-stills.js
   Needs Playwright with a Chromium. One or more keys can be given to redo only those. */
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "assets", "bosses"), SIZE = 720;
const ALL = ["glacius", "mole", "entropy", "hydra", "chronos", "kraken", "ghost", "dragon", "quadratica", "spider", "magmar", "examiner"];
const PAGE = '<!doctype html><body style="margin:0;background:#05070a"><canvas id="c" style="display:block;width:' + SIZE + "px;height:" + SIZE + 'px"></canvas></body>';
(async () => {
  const srv = http.createServer((q, r) => {
    const u = q.url.split("?")[0]; if (u === "/") { r.setHeader("content-type", "text/html"); return r.end(PAGE); }
    fs.readFile(path.join(ROOT, path.normalize(u)), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", "text/javascript"); r.end(d); });
  }).listen(0);
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  fs.mkdirSync(OUT, { recursive: true });
  for (const key of process.argv.length > 2 ? process.argv.slice(2) : ALL) {
    const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
    await page.goto("http://localhost:" + srv.address().port + "/");
    const url = await page.evaluate(async ({ key, SIZE }) => {
      const c = document.getElementById("c"), off = c.transferControlToOffscreen(), w = new Worker("/boss-3d.js");
      await new Promise((ok, no) => {
        w.onerror = (e) => no(new Error(e.message));
        w.onmessage = (e) => {
          const m = e.data || {};
          if (m.t === "boot") { if (!m.ok) return no(new Error("no 3D")); w.postMessage({ t: "bind", seq: 1, key, phase: 1, dead: false, hp: 1, look: "trophy", reduced: false, inset: { top: 10, bottom: 70 }, w: SIZE, h: SIZE, dpr: 1, hidden: false }); }
          else if (m.t === "ready") ok(); else if (m.t === "fail") no(new Error("3D failed"));
        };
        w.postMessage({ t: "init", canvas: off, three: new URL("/vendor/three-r128.min.js", location.href).href, flags: { notSoft: true } }, [off]);
      });
      await new Promise((ok) => setTimeout(ok, 3500));
      const o = document.createElement("canvas"); o.width = o.height = SIZE; o.getContext("2d").drawImage(c, 0, 0, SIZE, SIZE);
      w.terminate(); return o.toDataURL("image/webp", 0.82);
    }, { key, SIZE });
    const data = Buffer.from(url.split(",")[1], "base64"); fs.writeFileSync(path.join(OUT, key + ".webp"), data);
    console.log(key, Math.round(data.length / 1024) + " KB"); await page.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
