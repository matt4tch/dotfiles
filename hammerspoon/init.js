const applications = {
  r: "com.superlogical.rex",
  b: "com.apple.Safari",
  f: "com.apple.finder",
};

let latestRequest = 0;

function findTarget(bundleID, accepts = () => true) {
  const app = hs.application.matchingBundleID(bundleID);
  if (!app?.isRunning) return null;
  const focused = app.focusedWindow;
  if (focused?.isStandard && accepts(focused)) return { app, win: focused };
  const main = app.mainWindow;
  const win = main?.isStandard && accepts(main) ? main : app.allWindows.find(w => w.isStandard && accepts(w));
  return win ? { app, win } : null;
}

// Try immediately. Poll only while macOS is launching or focusing.
async function waitFor(request, read, seconds) {
  const deadline = hs.timer.absoluteTime() + seconds * 1e9;
  while (request === latestRequest) {
    const value = read();
    if (value) return value;
    if (hs.timer.absoluteTime() >= deadline) throw new Error("Timed out waiting for the window");
    await new Promise(resolve => hs.timer.doAfter(0.025, resolve));
  }
  return null;
}

function reveal({ app, win }) {
  if (app.isHidden) app.unhide();
  if (win.isMinimized) win.isMinimized = false;
}

async function switchTo(bundleID, withPreview = false) {
  const request = ++latestRequest;
  const browserID = "org.qutebrowser.qutebrowser";
  const preview = withPreview && findTarget(browserID, w => w.title?.includes("[Typst Preview]"));
  if (withPreview && !preview) {
    hs.notify.show("Typst preview", "Start a preview in Neovim with <leader>ts or <leader>tS.");
    return;
  }
  let target = findTarget(bundleID);
  if (!target) {
    if (!await hs.application.launchOrFocus(bundleID)) throw new Error("Could not open app");
    target = await waitFor(request, () => findTarget(bundleID), 10);
    if (!target || request !== latestRequest) return;
  }

  const { app, win } = target;
  if (preview && (win.isFullscreen || preview.win.isFullscreen)) {
    hs.notify.show("Typst preview", "Leave native full screen in both windows to use the split.");
    return;
  }
  reveal(target);
  if (preview) {
    reveal(preview);
    preview.win.raise();
  }
  if (!(app.isActive && win.isFocused) && !win.focus()) throw new Error("Could not focus window");
  if (!win.isFullscreen) {
    const frame = win.screen?.frame;
    const current = win.frame;
    if (frame && preview) {
      const { x, y, w, h } = frame;
      const left = Math.round(w * 0.6);
      if (!win.moveAndResize(new HSRect(x, y, left, h), 0) ||
          !preview.win.moveAndResize(new HSRect(x + left, y, w - left, h), 0)) {
        throw new Error("Could not arrange Rex and the preview");
      }
    } else if (frame && !["x", "y", "w", "h"].every(key => current?.[key] === frame[key])) {
      if (!win.moveAndResize(frame, 0)) console.warn("Could not fill the screen for " + bundleID);
    }
  }

  // Hide the previous app only after focus transfers. A newer shortcut takes precedence.
  await waitFor(request, () => app.isActive, 1);
  if (request !== latestRequest || !app.isActive) return;
  for (const other of hs.application.runningApplications()) {
    if (other.kind === "standard" && other.bundleID && other.bundleID !== bundleID &&
        !(preview && other.bundleID === browserID) && !other.isHidden) {
      other.hide();
    }
  }
}

if (!hs.hotkey.bind(["ctrl", "alt"], "p", () => {
  switchTo(applications.r, true).catch(error => console.error("Typst preview: " + error));
})) console.error("Could not bind Control-Option-p");

for (const [key, bundleID] of Object.entries(applications)) {
  const shortcut = hs.hotkey.bind(["ctrl", "alt"], key, () => {
    switchTo(bundleID).catch(error => console.error(bundleID + ": " + error));
  });
  if (!shortcut) console.error("Could not bind Control-Option-" + key);
}
