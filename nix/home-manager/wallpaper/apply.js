ObjC.import("AppKit");

function run([directory]) {
  const files = ObjC.deepUnwrap(
    $.NSFileManager.defaultManager.contentsOfDirectoryAtPathError(directory, null)
  ).filter(name => name.endsWith(".jpg")).sort();
  if (!files.length) throw new Error("No city wallpapers in " + directory);

  // Use the local calendar date, including across daylight-saving transitions.
  const today = new Date();
  const day = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000;
  const url = $.NSURL.fileURLWithPath(directory + "/" + files[day % files.length]);
  const screens = $.NSScreen.screens;
  for (let i = 0; i < screens.count; i++) {
    const error = Ref();
    if (!$.NSWorkspace.sharedWorkspace.setDesktopImageURLForScreenOptionsError(
      url, screens.objectAtIndex(i), $({}), error
    )) {
      throw new Error(ObjC.unwrap(error[0].localizedDescription));
    }
  }
}
