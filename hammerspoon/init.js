const applications = {
  r: "com.superlogical.rex",
  b: "com.apple.Safari",
  f: "com.apple.finder",
};

let latestRequest = 0;

function findTarget(bundleID) {
  const app = hs.application.matchingBundleID(bundleID);
  if (!app?.isRunning) return null;
  const focused = app.focusedWindow;
  if (focused?.isStandard) return { app, win: focused };
  const main = app.mainWindow;
  const win = main?.isStandard ? main : app.allWindows.find(w => w.isStandard);
  return win ? { app, win } : null;
}

// Try immediately. Poll only while macOS is launching, focusing, or leaving full screen.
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

async function switchTo(bundleID) {
  const request = ++latestRequest;
  let target = findTarget(bundleID);
  if (!target) {
    if (!await hs.application.launchOrFocus(bundleID)) throw new Error("Could not open app");
    target = await waitFor(request, () => findTarget(bundleID), 10);
    if (!target || request !== latestRequest) return;
  }

  const { app, win } = target;
  if (app.isHidden) app.unhide();
  if (win.isMinimized) win.isMinimized = false;
  if (win.isFullscreen) {
    win.isFullscreen = false;
    await waitFor(request, () => !win.isFullscreen, 3);
    if (request !== latestRequest) return;
  }
  if (!(app.isActive && win.isFocused) && !win.focus()) throw new Error("Could not focus window");
  const frame = win.screen?.frame;
  const current = win.frame;
  if (frame && !["x", "y", "w", "h"].every(key => current?.[key] === frame[key])) {
    if (!win.moveAndResize(frame, 0)) console.warn("Could not fill the screen for " + bundleID);
  }

  // Hide the previous app only after focus transfers. A newer shortcut takes precedence.
  await waitFor(request, () => app.isActive, 1);
  if (request !== latestRequest || !app.isActive) return;
  for (const other of hs.application.runningApplications()) {
    if (other.kind === "standard" && other.bundleID && other.bundleID !== bundleID && !other.isHidden) {
      other.hide();
    }
  }
}

for (const [key, bundleID] of Object.entries(applications)) {
  const shortcut = hs.hotkey.bind(["ctrl", "alt"], key, () => {
    switchTo(bundleID).catch(error => console.error(bundleID + ": " + error));
  });
  if (!shortcut) console.error("Could not bind Control-Option-" + key);
}
