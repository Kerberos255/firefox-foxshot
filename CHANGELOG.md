# Changelog

## 1.4.4

- Redesign the standalone Settings tab into a flush, balanced two-column desktop workspace (`984px`) with unified external section headers across all five cards (`Appearance`, `Capture`, `Shortcuts`, `Live preview`, and `In-capture shortcuts`), a unified Reset Defaults action in the header, and equal-height row alignment with subtle dividers.
- Add an interactive live capture preview showing FoxShot's spotlight cutout selection frame, 8 resize handles, size badge, frosted toolbar theme switching, and sticky-header suppression behavior in real time.

## 1.4.3

- Open FoxShot Settings in a dedicated standalone tab (`open_in_tab: true`) instead of embedding inside Firefox `about:addons`, eliminating the forced dark canvas frame behind transparent embedded options pages and enabling instant full-page light/dark theme switching.
- Redesign the standalone Settings tab with an optically centered layout, FoxShot brand header with live version badge and subtle save confirmation, minimalist row icons, keyboard arrow-key navigation for the theme switcher, cross-tab setting sync, a compact 2×2 in-capture shortcut reference card (with automatic `⌘` keycaps on macOS), and a local-only privacy footer.

## 1.4.2

- Redesign the embedded Settings page into a single compact, native-blending card for Firefox `about:addons`, removing the duplicate header and verbose descriptions, showing a high-contrast Save highlight only when the shortcut changes, and moving the Firefox shortcut manager entry to a secondary link.
- Improve full-page and scrolling capture performance and peak memory usage by decoding each captured frame once and reading only adjacent overlap strips during visual seam calibration.
- Cache the live mosaic layer and reuse the offscreen mask canvas so dragging rectangles, arrows, or brush strokes after adding mosaic strokes stays smooth without full-layer redraws; disconnect `ResizeObserver` and release canvas buffers cleanly on close.
- Add `Enter` to complete scrolling capture, `Ctrl+C`/`Cmd+C` and `Ctrl+S`/`Cmd+S` in region capture and result previews, lock page wheel scrolling during region capture, protect existing annotations from accidental clicks outside the selection border, and refresh long-capture layout on window resize.
- Polish the minimalist fox-ear camera SVG icons for exact top-edge alignment and symmetry, deepen primary capture action button contrast, slim down the long-capture status pill, and prune unused code and locale keys.

## 1.4.1

- Allow scrolling screenshots to continue dragging past the bottom of an inner scroll container once it reaches the end, seamlessly capturing non-scrolling bottom input bars and footers in the stitched PNG.
- Keep the bottom long-capture handle and floating toolbar accessible when the selection reaches the bottom edge of the viewport, and forward mouse-wheel scrolling to the active scroll container during range selection.
- Improve floating-overlay suppression inside nested scroll containers: detect `position: sticky` bars pinned to an inner container's padded content box and hide non-scrolling sibling overlays painted above the scroll container during mid-capture frames without affecting ordinary page content.
- Add end-to-end browser regression tests for inner-scroller bottom extension, non-scrolling footer stitching, wheel forwarding, and inner sticky footers.

## 1.4

- Redesign the region-capture, scrolling-capture, and preview annotation toolbars with frosted glass surfaces, uniform linear SVG icons (including a floppy-disk save icon), a FoxShot orange accent, and an on-demand secondary attribute bar for stroke/text size and curated color swatches.
- Replace native `window.prompt()` text annotation dialogs with an in-place text editor supporting live color/size updates, `Shift+Enter` line breaks, `Enter` commit, and `Esc` cancel.
- Upgrade mosaic annotation to real-time WYSIWYG pixelation on both region capture and full/long result previews, with global grid alignment across overlapping strokes, single-click dab support, instant undo restoration, and a high-contrast checkerboard fallback.
- Support `Enter` and double-click inside the region selection to copy and finish; toggle an active annotation tool off to return directly to selection dragging.
- Refresh the toolbar popup into a compact Bento layout (primary region-capture card with split shortcut keycaps + side-by-side full-page and scrolling tiles) with concise copy.
- Add an Appearance theme preference (`System` / `Light` / `Dark`, defaulting to `System`) in Settings that applies live across the settings page, popup, capture toolbars, and preview overlay.

## 1.3

- Capture in front of open modal dialogs, including dialogs inside open Shadow DOM, without closing the original dialog.
- Prioritize foreground modal scroll containers for full-page and scrolling screenshots; preserve the modal, content, and original scroll position after capture.
- Support top-layer popovers without dismissing existing page popovers, and retain ordinary-page capture behavior.
- Refresh the capture popup and options page with responsive mode cards, light/dark themes, and keyboard-accessible controls.
- Show the user's actual configured shortcut in the popup and prevent duplicate capture requests while starting.
- Add browser regression tests for modal captures, popup/options interactions, light/dark styling, and Escape cancellation.

## 1.2

- Fix intermittent horizontal seams, missing text rows, and duplicated content in long and full-page screenshots by visually registering overlapping Firefox capture frames instead of trusting scroll coordinates alone.
- Increase capture overlap and calibrate adjacent frames against actual image pixels, including cases where the captured bitmap drifts from the reported scroll position.
- Improve long-capture reliability on pages using `scroll-snap`, smooth scrolling, sticky headers, and nested scroll containers, restoring the page's original scroll behavior afterward.
- Avoid blank bands caused by pinned `position: sticky` elements during stitched captures.
- Add real-Firefox regression coverage for root/nested scrolling, sticky seams, scroll snap, and deliberate 13 px capture drift.

## 1.1

- Lock the underlying page while full-page and scrolling screenshot previews are open so only the FoxShot preview scrollbar remains.
- Default previews to a slightly inset fit-to-width view, with a `100%` / `适应宽度` toggle.
- Add rectangle, ellipse, arrow, pen, text, mosaic, undo, and redo tools directly to full-page and scrolling screenshot previews.
- Copy/save from the preview now composites annotations into the final PNG.
- Ignore visible fixed and currently pinned sticky overlays during stitched capture by default; add a Settings toggle to preserve them when needed.
- Restore page scrolling and temporarily hidden floating elements after capture/preview closes.
- Improve the scrolling-capture range hint contrast for easier reading while extending the lower edge.

## 1.0

- Initial public test release.
- Region screenshot with post-selection resizing/moving and local annotations: rectangle, ellipse, arrow, brush, text, and freehand mosaic.
- Annotation toolbar stays anchored to the selection; selection uses clearer move/resize/forbidden cursors.
- Full-page screenshot uses deterministic fixed-step visible capture and stitching, including detected nested scroll containers.
- Scrolling screenshot uses a locked-start interaction: drag the lower edge downward and the page auto-scrolls near the edge; the drag defines the range, then FoxShot captures that range deterministically.
- Full-page and scrolling screenshots automatically copy the completed PNG to the clipboard while keeping a preview open.
- PNG saving uses Blob/Object URLs for reliable Firefox downloads across all capture modes.
- Clipboard image writes use Firefox's extension `browser.clipboard.setImageData()` API.
- Default region shortcut is `Alt+Shift+A` and remains configurable in settings; an older `Alt+A` default is migrated without overwriting custom shortcuts.
- Avoids Firefox off-screen `rect` capture after real-browser testing exposed `SecurityError: The operation is insecure`.
- Avoids screenshot canvas-to-canvas composition and uses CORS-safe screenshot image loading to reduce Firefox WebExtension canvas security failures.
