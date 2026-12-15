import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(import.meta.dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));

assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.version, "1.4.4");
assert.equal(manifest.name, "__MSG_extensionName__");
assert.ok(manifest.permissions.includes("activeTab"));
assert.ok(manifest.permissions.includes("scripting"));
assert.ok(manifest.permissions.includes("downloads"));
assert.ok(manifest.permissions.includes("clipboardWrite"));
assert.ok(manifest.permissions.includes("storage"));
assert.deepEqual(manifest.browser_specific_settings.gecko.data_collection_permissions.required, ["none"]);
assert.ok(!manifest.permissions.includes("<all_urls>"));
assert.ok(!manifest.permissions.includes("tabs"));
assert.equal(manifest.commands["capture-region"].suggested_key.default, "Alt+Shift+A");
assert.equal(manifest.options_ui.page, "options/options.html");
assert.equal(manifest.options_ui.open_in_tab, true);

for (const file of [
  "background.js",
  "content/capture.js",
  "popup/popup.html",
  "popup/popup.js",
  "popup/popup.css",
  "options/options.html",
  "options/options.js",
  "options/options.css",
  "icons/icon.svg",
  "icons/icon-dark.svg",
  "icons/icon-light.svg",
  "_locales/zh_CN/messages.json",
  "_locales/en_US/messages.json",
  "PRIVACY.md",
  "LICENSE"
]) {
  assert.ok(fs.existsSync(path.join(root, file)), `missing ${file}`);
}

const localeMaps = Object.fromEntries(
  ["zh_CN", "en_US"].map((locale) => [
    locale,
    JSON.parse(fs.readFileSync(path.join(root, `_locales/${locale}/messages.json`), "utf8"))
  ])
);
assert.deepEqual(Object.keys(localeMaps.zh_CN).sort(), Object.keys(localeMaps.en_US).sort(), "zh_CN and en_US locale keys must match");

const source = ["background.js", "content/capture.js", "popup/popup.js", "options/options.js"]
  .map((file) => fs.readFileSync(path.join(root, file), "utf8"))
  .join("\n");
assert.ok(!/\b(fetch|XMLHttpRequest|WebSocket)\b/.test(source), "runtime source should not use remote network APIs");
assert.ok(!/[A-Z]:\\/.test(source), "runtime source should not contain Windows absolute paths");
assert.ok(!/api[_-]?key|password\s*=|bearer\s+[a-z0-9._-]+/i.test(source), "possible secret-like string found");


const captureSource = fs.readFileSync(path.join(root, "content/capture.js"), "utf8");
assert.match(captureSource, /setPointerCapture/, "selection interactions should use pointer capture");
assert.match(captureSource, /ui\.shadow\.addEventListener\("pointerup"/, "pointerup should be handled at the shadow-root level");
assert.match(captureSource, /settleScroller/, "capture should use stable scroll settling");
assert.match(captureSource, /scroll-snap-type/, "capture should disable scroll snap while stitching");
assert.match(captureSource, /overflow-anchor/, "capture should disable scroll anchoring while stitching");
assert.match(captureSource, /seekScrollerWithoutGap/, "capture should reject forward scroll overshoot gaps");
assert.match(captureSource, /scrollControls,\s*originBadge/, "long capture should retain temporary scroll controls for cleanup");
assert.match(captureSource, /applyCaptureScrollControls\(scrollControls\)/, "long selection should neutralize page scroll snapping");
assert.match(captureSource, /calibrateFramePlacements/, "stitching should visually calibrate adjacent capture frames");
assert.match(captureSource, /framePixelDiffScore/, "stitching should compare overlap pixels when aligning seams");
assert.match(captureSource, /findScrollerAt/, "capture should detect nested scroll containers");
assert.match(captureSource, /RED_FORBIDDEN_CURSOR/, "selection UI should provide a visible forbidden cursor outside the selection");
assert.match(captureSource, /pixelateStroke/, "mosaic should be implemented as a brush stroke");
const backgroundSource = fs.readFileSync(path.join(root, "background.js"), "utf8");
assert.match(backgroundSource, /browser\.commands\.onCommand/, "region shortcut command handler missing");
assert.match(backgroundSource, /initializeShortcut/, "shortcut initialization/migration missing");

assert.ok(!backgroundSource.includes("foxshot.captureRect"), "off-screen rect capture should not be used");
assert.match(backgroundSource, /browser\.clipboard\.setImageData/, "Firefox image clipboard API missing");
assert.match(backgroundSource, /URL\.createObjectURL/, "PNG saving should use Blob/Object URLs");
assert.match(backgroundSource, /new Blob/, "PNG saving should convert image data to a Blob");
assert.match(captureSource, /image\.crossOrigin = "anonymous"/, "screenshot images should use CORS-safe loading");
assert.match(captureSource, /frames\.push/, "stitching should retain original screenshot frames");
assert.ok(!captureSource.includes("chunks.push(chunk)"), "stitching should avoid canvas-to-canvas segment composition");
assert.ok(!captureSource.includes("captureRectWithoutUI"), "direct off-screen rect capture helper should be removed");
assert.match(captureSource, /runLongAutoScroll/, "drag-to-extend auto-scroll interaction missing");
assert.ok(!captureSource.includes("手动滚动"), "legacy manual scroll capture UI should be removed");
assert.ok(!captureSource.includes("自动滚动并采集"), "legacy automatic sampling UI should be removed");
assert.match(captureSource, /lockResultPageScroll/, "result preview should lock the underlying page scrollbar");
assert.match(captureSource, /unlockResultPageScroll/, "result preview should restore page scrolling on close");
assert.match(captureSource, /scrollbar-gutter:stable/, "preview should reserve a stable gutter for its own scrollbar");
assert.match(captureSource, /result-preview fit-width/, "preview should default to fit-to-width mode");
assert.match(captureSource, /button\("100%"/, "preview should provide an original-size toggle");

assert.match(captureSource, /result-annotations/, "full/long result preview should have an annotation overlay");
assert.match(captureSource, /buildResultAnnotationTools/, "full/long result preview annotation toolbar missing");
assert.match(captureSource, /buildResultDataUrl/, "copy/save should compose result annotations into the PNG");
assert.match(captureSource, /renderAnnotationList/, "result annotations should share the native PNG annotation renderer");
assert.match(captureSource, /hideVisibleFloatingElements/, "stitched capture should hide visible fixed/sticky overlays");
assert.match(captureSource, /stickyIsPinned/, "sticky overlays should only be hidden while pinned");
assert.match(captureSource, /hideFloatingElements: true/, "floating-element suppression should default on");
const optionsHtml = fs.readFileSync(path.join(root, "options/options.html"), "utf8");
const optionsJs = fs.readFileSync(path.join(root, "options/options.js"), "utf8");
assert.match(optionsHtml, /hideFloatingElements/, "settings toggle for floating elements missing");
assert.match(optionsJs, /hideFloatingElements/, "settings logic for floating elements missing");
assert.match(optionsHtml, /sectionAppearance/, "settings appearance section heading missing");
assert.match(optionsHtml, /theme-switcher/, "settings theme switcher missing");
assert.match(optionsJs, /uiTheme/, "settings theme preference persistence missing");
assert.match(captureSource, /createAttributeSubBar/, "secondary annotation attribute sub-bar missing");
assert.match(captureSource, /openInlineTextEditor/, "in-place text annotation editor missing");
assert.ok(!captureSource.includes("window.prompt("), "native window.prompt should be replaced by in-place text input");
assert.match(captureSource, /buildMosaicCacheFromImage/, "real-time pixel mosaic cache missing");
assert.match(captureSource, /paintMosaicPoints/, "real-time incremental mosaic painter missing");
assert.ok(!captureSource.includes('rgba(255,255,255,.72)'), "legacy low-contrast white mosaic preview stroke should be removed");
assert.match(captureSource, /longMaxExtraBottom/, "inner-scroller bottom extension helper missing");
assert.match(captureSource, /findNonScrollingOverlayOverScroller/, "inner-scroller sibling overlay detector missing");
assert.match(captureSource, /addEventListener\("wheel"/, "long-capture wheel forwarding listener missing");
assert.match(captureSource, /mosaicLayerKey/, "mosaic dirty-state cache helper missing");
assert.match(captureSource, /cleanupLongSession/, "shared long-session cleanup helper missing");
assert.match(captureSource, /FOREGROUND_SELECTOR/, "foreground surface selector missing");

console.log("FoxShot smoke checks passed");
