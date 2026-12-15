/* SPDX-License-Identifier: MIT */
"use strict";

const uiLang = browser.i18n?.getUILanguage?.();
if (uiLang) document.documentElement.lang = uiLang;

for (const node of document.querySelectorAll("[data-i18n]")) {
  const text = browser.i18n.getMessage(node.dataset.i18n);
  if (text) node.textContent = text;
}

const pageTitle = browser.i18n.getMessage("optionsTitle");
if (pageTitle) document.title = pageTitle;

if (/\bMac/i.test(navigator.platform || navigator.userAgent || "")) {
  for (const mod of document.querySelectorAll(".kbd-mod")) mod.textContent = "⌘";
}

const versionBadge = document.getElementById("app-version");
const manifestVersion = browser.runtime?.getManifest?.()?.version;
if (versionBadge && manifestVersion) {
  versionBadge.textContent = `v${manifestVersion}`;
  versionBadge.hidden = false;
}

const COMMAND = "capture-region";
const DEFAULT_SHORTCUT = "Alt+Shift+A";
const input = document.getElementById("shortcut");
const saveButton = document.getElementById("save");
const status = document.getElementById("status");
const saveToast = document.getElementById("save-toast");
const hideFloatingInput = document.getElementById("hideFloatingElements");
const themeSwitcher = document.getElementById("theme-switcher");
const themeButtons = [...document.querySelectorAll("#theme-switcher button[data-theme-value]")];
const miniBrowser = document.getElementById("mini-browser");
const previewThemePill = document.getElementById("preview-theme-pill");
const previewSummary = document.getElementById("preview-summary");
let savedShortcut = "";
let toastTimer = null;

const themeLabel = browser.i18n.getMessage("themeLabel");
if (themeSwitcher && themeLabel) themeSwitcher.setAttribute("aria-label", themeLabel);

function flashSavedToast(messageKey = "settingsSaved") {
  if (!saveToast) return;
  saveToast.textContent = browser.i18n.getMessage(messageKey) || (messageKey === "settingsReset" ? "已恢复默认设置" : "已保存");
  saveToast.classList.add("is-visible");
  saveToast.setAttribute("aria-hidden", "false");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    saveToast.classList.remove("is-visible");
    saveToast.setAttribute("aria-hidden", "true");
  }, 1800);
}

function syncSaveState() {
  if (!saveButton || !input) return;
  saveButton.classList.toggle("is-dirty", input.value.trim() !== savedShortcut);
}

function normalizeTheme(value) {
  return value === "light" || value === "dark" ? value : "system";
}

function syncPreview() {
  const theme = normalizeTheme(document.documentElement.dataset.theme);
  const hideFloating = hideFloatingInput ? hideFloatingInput.checked : true;
  if (miniBrowser) miniBrowser.dataset.hideFloating = hideFloating ? "true" : "false";
  if (previewThemePill) {
    const pillKey = theme === "light" ? "themeLight" : theme === "dark" ? "themeDark" : "themeSystem";
    const fallback = theme === "light" ? "浅色" : theme === "dark" ? "深色" : "跟随系统";
    previewThemePill.textContent = browser.i18n.getMessage(pillKey) || fallback;
  }
  if (previewSummary) {
    const key = hideFloating ? "previewSummaryHide" : "previewSummaryKeep";
    const fallback = hideFloating
      ? "长截与整页拼接时，自动隐藏悬浮顶栏与浮层"
      : "长截与整页拼接时，保留网页原有悬浮顶栏";
    previewSummary.textContent = browser.i18n.getMessage(key) || fallback;
  }
}

function applyThemePreference(theme) {
  const normalized = normalizeTheme(theme);
  if (normalized === "light" || normalized === "dark") {
    document.documentElement.dataset.theme = normalized;
  } else {
    delete document.documentElement.dataset.theme;
  }
  for (const btn of themeButtons) {
    const active = btn.dataset.themeValue === normalized;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-checked", active ? "true" : "false");
  }
  syncPreview();
}

async function selectTheme(theme) {
  const next = normalizeTheme(theme);
  const current = normalizeTheme(document.documentElement.dataset.theme);
  if (next === current) return;
  applyThemePreference(next);
  await browser.storage.local.set({ uiTheme: next });
  flashSavedToast();
}

async function loadCaptureSettings() {
  const settings = await browser.storage.local.get({
    hideFloatingElements: true,
    uiTheme: "system"
  });
  hideFloatingInput.checked = settings.hideFloatingElements !== false;
  applyThemePreference(settings.uiTheme);
}

hideFloatingInput?.addEventListener("change", async () => {
  syncPreview();
  await browser.storage.local.set({ hideFloatingElements: hideFloatingInput.checked });
  flashSavedToast();
});

for (const btn of themeButtons) {
  btn.addEventListener("click", () => {
    void selectTheme(btn.dataset.themeValue);
  });
}

themeSwitcher?.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  const currentIdx = themeButtons.findIndex((btn) => btn === document.activeElement);
  if (currentIdx < 0) return;
  event.preventDefault();
  const delta = event.key === "ArrowRight" ? 1 : -1;
  const nextBtn = themeButtons[(currentIdx + delta + themeButtons.length) % themeButtons.length];
  nextBtn.focus();
  void selectTheme(nextBtn.dataset.themeValue);
});

browser.storage?.onChanged?.addListener?.((changes, area) => {
  if (area !== "local") return;
  if (changes.uiTheme) applyThemePreference(changes.uiTheme.newValue);
  if (changes.hideFloatingElements && hideFloatingInput) {
    hideFloatingInput.checked = changes.hideFloatingElements.newValue !== false;
    syncPreview();
  }
});

function setStatus(text, error = false) {
  status.textContent = text;
  status.classList.toggle("error", error);
}

function keyName(event) {
  if (/^[a-z]$/i.test(event.key)) return event.key.toUpperCase();
  if (/^[0-9]$/.test(event.key)) return event.key;
  if (/^F(?:[1-9]|1[0-9])$/.test(event.key)) return event.key.toUpperCase();
  const names = {
    " ": "Space", ",": "Comma", ".": "Period",
    Home: "Home", End: "End", PageUp: "PageUp", PageDown: "PageDown",
    Insert: "Insert", Delete: "Delete", ArrowUp: "Up", ArrowDown: "Down",
    ArrowLeft: "Left", ArrowRight: "Right"
  };
  return names[event.key] || null;
}

input.addEventListener("focus", () => {
  input.classList.add("recording");
  setStatus(browser.i18n.getMessage("pressShortcut"));
});

input.addEventListener("blur", () => input.classList.remove("recording"));

input.addEventListener("keydown", (event) => {
  event.preventDefault();
  event.stopPropagation();
  if (event.key === "Escape") {
    input.blur();
    setStatus("");
    return;
  }
  if (event.key === "Backspace") {
    input.value = "";
    syncSaveState();
    setStatus(browser.i18n.getMessage("shortcutClearedHint"));
    return;
  }
  const key = keyName(event);
  if (!key) {
    setStatus(browser.i18n.getMessage("invalidShortcut"), true);
    return;
  }
  const parts = [];
  if (event.ctrlKey) parts.push("Ctrl");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  if (event.metaKey) parts.push("Command");
  if (!parts.some((item) => item !== "Shift") && !/^F\d+$/.test(key)) {
    setStatus(browser.i18n.getMessage("shortcutNeedsModifier"), true);
    return;
  }
  parts.push(key);
  input.value = parts.join("+");
  syncSaveState();
  setStatus(browser.i18n.getMessage("shortcutReady"));
});

async function loadShortcut() {
  const commands = await browser.commands.getAll();
  const command = commands.find((item) => item.name === COMMAND);
  savedShortcut = command?.shortcut || "";
  input.value = savedShortcut;
  syncSaveState();
  return savedShortcut;
}

saveButton.addEventListener("click", async () => {
  try {
    const requested = input.value.trim();
    await browser.commands.update({ name: COMMAND, shortcut: requested });
    await browser.storage.local.set({ shortcutInitialized: true, shortcutDefaultVersion: 2 });
    const actual = await loadShortcut();
    if (requested && !actual) {
      setStatus(browser.i18n.getMessage("shortcutConflict"), true);
    } else {
      setStatus(browser.i18n.getMessage("shortcutSaved"));
      flashSavedToast();
    }
  } catch (error) {
    setStatus(`${browser.i18n.getMessage("shortcutSaveFailed")} ${error?.message || error}`, true);
  }
});

document.getElementById("manage-shortcuts")?.addEventListener("click", async () => {
  try {
    if (browser.commands.openShortcutSettings) {
      await browser.commands.openShortcutSettings();
    } else {
      setStatus(browser.i18n.getMessage("shortcutManagerUnavailable"), true);
    }
  } catch (error) {
    setStatus(`${browser.i18n.getMessage("shortcutManagerUnavailable")} ${error?.message || error}`, true);
  }
});

document.getElementById("reset").addEventListener("click", async () => {
  try {
    hideFloatingInput.checked = true;
    applyThemePreference("system");
    if (browser.commands.reset) await browser.commands.reset(COMMAND);
    await browser.commands.update({ name: COMMAND, shortcut: DEFAULT_SHORTCUT });
    await browser.storage.local.set({
      hideFloatingElements: true,
      uiTheme: "system",
      shortcutInitialized: true,
      shortcutDefaultVersion: 2
    });
    const actual = await loadShortcut();
    if (!actual) setStatus(browser.i18n.getMessage("shortcutConflict"), true);
    else {
      setStatus("");
      flashSavedToast("settingsReset");
    }
  } catch (error) {
    setStatus(`${browser.i18n.getMessage("shortcutSaveFailed")} ${error?.message || error}`, true);
  }
});

Promise.all([loadShortcut(), loadCaptureSettings()]).catch((error) => setStatus(String(error?.message || error), true));
