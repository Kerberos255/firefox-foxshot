import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const previewDir = path.join(root, "dist", "ui-preview");
fs.mkdirSync(previewDir, { recursive: true });

function findBrowser() {
  const candidates = [
    process.env.FOXSHOT_BROWSER_EXECUTABLE,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/microsoft-edge"
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error("No Chromium-based browser executable found. Set FOXSHOT_BROWSER_EXECUTABLE.");
}

const zhMessages = Object.fromEntries(
  Object.entries(JSON.parse(fs.readFileSync(path.join(root, "_locales/zh_CN/messages.json"), "utf8")))
    .map(([k, v]) => [k, v.message])
);

const chatFixtureHtml = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; }
  html, body { height: 100%; overflow: hidden; font: 14px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Noto Sans CJK SC", sans-serif; background: #f4f5f7; color: #111827; }
  .fixed-top {
    position: fixed; top: 0; left: 0; right: 0; height: 44px; z-index: 20;
    background: rgb(37, 99, 235); color: #f8fafc; display: flex; align-items: center; padding: 0 24px; font-weight: 600;
  }
  .shell {
    height: 100vh; padding-top: 44px; display: flex; flex-direction: column; align-items: center;
  }
  #chat-scroll {
    flex: 1 1 auto; min-height: 0; width: 640px; overflow-y: auto; background: #ffffff;
    padding: 18px 28px 46px; border-left: 1px solid #e5e7eb; border-right: 1px solid #e5e7eb;
  }
  .msg {
    height: 112px; margin-bottom: 14px; padding: 14px 18px; border-radius: 12px;
    background: #f8fafc; border: 1px solid #e2e8f0;
  }
  .msg strong { display: block; font-size: 14px; color: #0f172a; margin-bottom: 4px; }
  .msg p { font-size: 13px; color: #475569; }
  #composer-dock {
    flex: 0 0 auto; width: 640px; padding: 0 24px 12px;
    background: linear-gradient(180deg, rgba(255,255,255,0) 0%, #ffffff 28%);
    margin-top: -22px; position: relative; z-index: 8;
    border-left: 1px solid #e5e7eb; border-right: 1px solid #e5e7eb;
  }
  .composer-card {
    background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 16px;
    padding: 10px 14px 9px; box-shadow: 0 6px 20px -10px rgba(15,23,42,0.18);
  }
  .composer-top {
    display: flex; align-items: center; gap: 8px; font-size: 13.5px; color: #64748b; margin-bottom: 10px;
  }
  .marker-top { width: 14px; height: 14px; border-radius: 4px; background: rgb(219, 39, 119); flex-shrink: 0; }
  .composer-bar {
    display: flex; align-items: center; justify-content: space-between; font-size: 12.5px; color: #475569;
  }
  .composer-left { display: flex; align-items: center; gap: 8px; }
  .marker-bot { width: 16px; height: 16px; border-radius: 4px; background: rgb(16, 185, 129); }
  .send-pill { background: #f97316; color: #fff; font-weight: 600; padding: 3px 12px; border-radius: 999px; font-size: 12px; }
</style>
</head>
<body>
  <header class="fixed-top">对话演示 · 内部滚动 + 底部非滚动输入框</header>
  <div class="shell">
    <main id="chat-scroll">
      ${Array.from({ length: 10 }, (_, i) => `
        <article class="msg">
          <strong>段落 #${i + 1} · 聊天内容</strong>
          <p>这是第 ${i + 1} 段可滚动聊天正文，用于验证长截图跨越内部滚动区与底部非滚动输入框时的无缝拼接。</p>
        </article>
      `).join("")}
    </main>
    <footer id="composer-dock">
      <div class="composer-card">
        <div class="composer-top"><span class="marker-top"></span><span>输入回复消息…</span></div>
        <div class="composer-bar">
          <div class="composer-left"><span class="marker-bot"></span><span>+ 附件 · 默认模式</span></div>
          <span class="send-pill">发送</span>
        </div>
      </div>
    </footer>
  </div>
  <script>
    window.__listeners = [];
    window.__capSeq = 0;
    window.__capPending = {};
    window.__deliverCap = (id, dataUrl) => {
      const resolve = window.__capPending[id];
      delete window.__capPending[id];
      resolve?.(dataUrl);
    };
    window.__zh = ${JSON.stringify(zhMessages)};
    window.browser = {
      i18n: {
        getMessage: (key, subs) => {
          let msg = window.__zh[key] || "";
          if (subs != null) {
            const arr = Array.isArray(subs) ? subs : [subs];
            msg = msg.replace(/\\$([1-9])/g, (_, i) => arr[Number(i) - 1] ?? "");
          }
          return msg;
        }
      },
      storage: {
        local: { get: async (d) => ({ ...d, hideFloatingElements: true, uiTheme: "light" }), set: async () => {} },
        onChanged: { addListener: () => {} }
      },
      runtime: {
        onMessage: { addListener: (fn) => window.__listeners.push(fn) },
        sendMessage: async (msg) => {
          if (msg.type === "foxshot.captureVisible") {
            const id = String(++window.__capSeq);
            return new Promise((resolve) => {
              window.__capPending[id] = resolve;
              window.__captureReq(id);
            });
          }
          return true;
        }
      }
    };
    window.__dispatch = async (msg) => { for (const fn of window.__listeners) await fn(msg); };
  </script>
  <script src="/content/capture.js"></script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  if (url.pathname === "/chat") {
    res.setHeader("content-type", "text/html; charset=utf-8");
    res.end(chatFixtureHtml);
    return;
  }
  const rel = url.pathname.replace(/^\/+/, "");
  const filePath = path.resolve(root, rel);
  if (!filePath.startsWith(root + path.sep) || !fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end("not found");
    return;
  }
  res.setHeader("content-type", rel.endsWith(".js") ? "text/javascript; charset=utf-8" : "application/octet-stream");
  res.end(fs.readFileSync(filePath));
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const site = `http://127.0.0.1:${server.address().port}`;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "foxshot-longfoot-"));
const child = spawn(findBrowser(), [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try { const v = await fn(); if (v) return v; } catch {}
    await sleep(50);
  }
  throw new Error("timeout");
}

let ws;
try {
  const port = await until(() => {
    const f = path.join(profile, "DevToolsActivePort");
    return fs.existsSync(f) ? Number(fs.readFileSync(f, "utf8").split("\n")[0]) : null;
  });
  const target = await until(async () => {
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    return list.find((x) => x.type === "page" && x.webSocketDebuggerUrl);
  });
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0;
  const pending = new Map();
  const cdp = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result || {});
    }
    if (msg.method === "Runtime.bindingCalled" && msg.params?.name === "__captureReq") {
      const id = msg.params.payload;
      void (async () => {
        const cap = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
        await cdp("Runtime.evaluate", {
          expression: `window.__deliverCap(${JSON.stringify(id)}, ${JSON.stringify("data:image/png;base64," + cap.data)})`
        });
      })().catch(console.error);
    }
  };
  await cdp("Page.enable");
  await cdp("Runtime.enable");
  await cdp("Runtime.addBinding", { name: "__captureReq" });
  await cdp("Emulation.setDeviceMetricsOverride", { width: 900, height: 640, deviceScaleFactor: 1, mobile: false });

  const ev = async (expression) => {
    const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result?.value;
  };
  const mouse = (type, x, y, buttons) => cdp("Input.dispatchMouseEvent", {
    type, x, y,
    button: type === "mousePressed" || type === "mouseReleased" ? "left" : "none",
    buttons: buttons ? 1 : 0,
    clickCount: type === "mousePressed" || type === "mouseReleased" ? 1 : 0
  });

  // --- Case 1: Extend through inner scroller AND past rect.bottom into non-scrolling composer ---
  await cdp("Page.navigate", { url: site + "/chat?case=1" });
  await until(() => ev("location.search === '?case=1' && window.__listeners?.length > 0"));
  const geom = await ev(`(() => {
    const sc = document.getElementById('chat-scroll');
    const r = sc.getBoundingClientRect();
    return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), scrollHeight: sc.scrollHeight, clientHeight: sc.clientHeight };
  })()`);
  assert.ok(geom.bottom < 600, "composer must sit below inner scroller bottom: " + JSON.stringify(geom));

  await ev("window.__dispatch({type:'foxshot.start', mode:'long'})");
  await mouse("mouseMoved", geom.left + 8, geom.top + 12, false);
  await mouse("mousePressed", geom.left + 8, geom.top + 12, true);
  await mouse("mouseMoved", geom.right - 8, 300, true);
  await mouse("mouseReleased", geom.right - 8, 300, false);
  await until(() => ev("Boolean(document.querySelector('[data-foxshot-ui]')?.shadowRoot?.querySelector('.handle.s.long-grip'))"));

  // Wheel scrolling must scroll the inner chat scroller instead of getting swallowed by .stage
  await cdp("Input.dispatchMouseEvent", { type: "mouseWheel", x: 450, y: 200, deltaX: 0, deltaY: 160 });
  await sleep(80);
  const wheelTop = await ev("document.getElementById('chat-scroll').scrollTop");
  assert.ok(wheelTop >= 120, "mouse wheel must scroll inner scroller during long capture, got " + wheelTop);
  await ev("document.getElementById('chat-scroll').scrollTop = 0");
  await sleep(60);

  // Drag the orange bottom handle straight down past scroller.rect.bottom into the non-scrolling composer
  const handlePos = await ev(`(() => {
    const h = document.querySelector('[data-foxshot-ui]').shadowRoot.querySelector('.handle.s.long-grip').getBoundingClientRect();
    return { x: Math.round(h.left + h.width / 2), y: Math.round(h.top + h.height / 2) };
  })()`);
  await mouse("mouseMoved", handlePos.x, handlePos.y, false);
  await mouse("mousePressed", handlePos.x, handlePos.y, true);
  await mouse("mouseMoved", handlePos.x, 636, true);

  // Wait until inner scroller hits bottom AND selection extends past geom.bottom into composer
  await until(() => ev(`(() => {
    const sc = document.getElementById('chat-scroll');
    const sel = document.querySelector('[data-foxshot-ui]').shadowRoot.querySelector('.selection').getBoundingClientRect();
    return sc.scrollTop >= sc.scrollHeight - sc.clientHeight - 2 && sel.bottom >= 632;
  })()`), 12000);
  await mouse("mouseReleased", handlePos.x, 636, false);
  await sleep(100);

  const atBottomClass = await ev("document.querySelector('[data-foxshot-ui]').shadowRoot.querySelector('.handle.s.long-grip').classList.contains('at-bottom')");
  assert.equal(atBottomClass, true, "bottom grip should shift inward with .at-bottom when reaching viewport bottom");

  const extShot = await cdp("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(previewDir, "long-footer-extending.png"), Buffer.from(extShot.data, "base64"));

  // Complete capture and inspect real stitched pixels!
  await ev("document.querySelector('[data-foxshot-ui]').shadowRoot.querySelector('button[title=\"按当前范围生成长截图\"]').click()");
  await until(() => ev("Boolean(document.querySelector('[data-foxshot-ui]')?.shadowRoot?.querySelector('.result-preview')?.complete)"), 20000);
  await sleep(150);

  const stitchedStats = await ev(`(() => {
    const img = document.querySelector('[data-foxshot-ui]').shadowRoot.querySelector('.result-preview');
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    const countColor = (yStart, yEnd, tr, tg, tb) => {
      let n = 0;
      for (let y = Math.max(0, yStart); y < Math.min(c.height, yEnd); y++) {
        for (let x = 0; x < c.width; x++) {
          const i = (y * c.width + x) * 4;
          if (Math.abs(data[i] - tr) <= 18 && Math.abs(data[i+1] - tg) <= 18 && Math.abs(data[i+2] - tb) <= 18) n++;
        }
      }
      return n;
    };
    return {
      w: img.naturalWidth,
      h: img.naturalHeight,
      dataUrl: img.src,
      // Middle band of chat must contain ZERO composer markers and ZERO top fixed header bars
      midMagenta: countColor(100, c.height - 130, 219, 39, 119),
      midGreen: countColor(100, c.height - 130, 16, 185, 129),
      midFixedTop: countColor(100, c.height - 130, 37, 99, 235),
      // Bottom band of stitched image must contain BOTH overlapping top marker (magenta) and non-scrolling bottom marker (green)
      botMagenta: countColor(c.height - 120, c.height, 219, 39, 119),
      botGreen: countColor(c.height - 120, c.height, 16, 185, 129)
    };
  })()`);

  fs.writeFileSync(
    path.join(previewDir, "long-footer-stitched.png"),
    Buffer.from(stitchedStats.dataUrl.replace(/^data:image\/png;base64,/, ""), "base64")
  );
  assert.ok(stitchedStats.h > geom.scrollHeight, `stitched height (${stitchedStats.h}) must include non-scrolling bottom composer beyond scrollHeight (${geom.scrollHeight})`);
  assert.equal(stitchedStats.midMagenta, 0, "overlapping composer top must not ghost into middle frames");
  assert.equal(stitchedStats.midGreen, 0, "composer bottom must not ghost into middle frames");
  assert.equal(stitchedStats.midFixedTop, 0, "fixed top header must not repeat inside stitched chat");
  assert.ok(stitchedStats.botMagenta > 50, "complete composer rounded top must appear cleanly at bottom of stitched PNG");
  assert.ok(stitchedStats.botGreen > 50, "non-scrolling composer bottom bar must appear cleanly at bottom of stitched PNG");

  console.log("PASS case 1: extended past inner scroller into non-scrolling composer, height =", stitchedStats.h);

  // --- Case 2: Stop inside scroller (extraBottom === 0) -> pure chat content without sliced composer ---
  await cdp("Page.navigate", { url: site + "/chat?case=2" });
  await until(() => ev("location.search === '?case=2' && window.__listeners?.length > 0"));
  await ev("document.getElementById('chat-scroll').scrollTop = 9999");
  await sleep(60);
  await ev("window.__dispatch({type:'foxshot.start', mode:'long'})");
  await mouse("mouseMoved", geom.left + 8, geom.top + 20, false);
  await mouse("mousePressed", geom.left + 8, geom.top + 20, true);
  await mouse("mouseMoved", geom.right - 8, geom.bottom - 2, true);
  await mouse("mouseReleased", geom.right - 8, geom.bottom - 2, false);
  await until(() => ev("Boolean(document.querySelector('[data-foxshot-ui]')?.shadowRoot?.querySelector('.toolbar.long-bar'))"));
  await ev("document.querySelector('[data-foxshot-ui]').shadowRoot.querySelector('button[title=\"按当前范围生成长截图\"]').click()");
  await until(() => ev("Boolean(document.querySelector('[data-foxshot-ui]')?.shadowRoot?.querySelector('.result-preview')?.complete)"), 20000);
  await sleep(120);

  const pureStats = await ev(`(() => {
    const img = document.querySelector('[data-foxshot-ui]').shadowRoot.querySelector('.result-preview');
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let magenta = 0, green = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (Math.abs(data[i] - 219) <= 18 && Math.abs(data[i+1] - 39) <= 18 && Math.abs(data[i+2] - 119) <= 18) magenta++;
      if (Math.abs(data[i] - 16) <= 18 && Math.abs(data[i+1] - 185) <= 18 && Math.abs(data[i+2] - 129) <= 18) green++;
    }
    return { h: img.naturalHeight, magenta, green };
  })()`);
  assert.equal(pureStats.magenta, 0, "when stopping inside scroller (extraBottom=0), overlapping composer top must stay cleanly hidden");
  assert.equal(pureStats.green, 0, "when stopping inside scroller (extraBottom=0), non-scrolling footer must not appear");

  console.log("PASS case 2: stopping inside scroller keeps overlapping composer out, height =", pureStats.h);

  // --- Case 3: Sticky bottom bar inside inner scroller (where scroller.rect.bottom < innerHeight) must not repeat ---
  await cdp("Page.navigate", { url: site + "/chat?case=3" });
  await until(() => ev("location.search === '?case=3' && window.__listeners?.length > 0"));
  await ev(`(() => {
    const sc = document.getElementById('chat-scroll');
    const sticky = document.createElement('div');
    sticky.id = 'inner-sticky';
    sticky.style.cssText = 'position:sticky;bottom:0;height:42px;background:rgb(147,51,234);color:#fff;display:flex;align-items:center;padding:0 16px;font-weight:600;';
    sticky.textContent = 'Inner sticky footer';
    sc.append(sticky);
  })()`);
  await ev("window.__dispatch({type:'foxshot.start', mode:'full'})");
  await until(() => ev("Boolean(document.querySelector('[data-foxshot-ui]')?.shadowRoot?.querySelector('.result-preview')?.complete)"), 20000);
  await sleep(120);
  const stickyStats = await ev(`(() => {
    const img = document.querySelector('[data-foxshot-ui]').shadowRoot.querySelector('.result-preview');
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let midPurple = 0, botPurple = 0;
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (Math.abs(data[i] - 147) <= 18 && Math.abs(data[i+1] - 51) <= 18 && Math.abs(data[i+2] - 234) <= 18) {
          if (y < c.height - 140) midPurple++;
          else botPurple++;
        }
      }
    }
    return { h: img.naturalHeight, midPurple, botPurple };
  })()`);
  assert.equal(stickyStats.midPurple, 0, "inner-scroller sticky bottom bar must not repeat in middle frames");
  assert.ok(stickyStats.botPurple > 500, "inner-scroller sticky bottom bar should still appear once in its natural bottom slot");
  console.log("PASS case 3: inner-scroller sticky bottom bar captured once without repetition, height =", stickyStats.h);
} finally {
  ws?.close();
  child.kill();
  server.close();
  await sleep(120);
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 120 });
}
