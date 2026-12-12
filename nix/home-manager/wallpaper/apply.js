ObjC.import("AppKit");

function run([directory, saverDirectory]) {
  const files = ObjC.deepUnwrap(
    $.NSFileManager.defaultManager.contentsOfDirectoryAtPathError(directory, null)
  ).filter(name => name.endsWith(".jpg")).sort();
  if (!files.length) throw new Error("No city wallpapers in " + directory);

  // Use the local calendar date, including across daylight-saving transitions.
  const today = new Date();
  const day = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000;
  const url = $.NSURL.fileURLWithPath(directory + "/" + files[day % files.length]);
  // The Photos screen saver watches a real folder containing only today's image.
  const folder = $.NSURL.fileURLWithPathIsDirectory(saverDirectory, true);
  const error = Ref();
  if (!$.NSFileManager.defaultManager.createDirectoryAtURLWithIntermediateDirectoriesAttributesError(
    folder, true, $.NSDictionary.dictionary, error
  )) throw new Error(ObjC.unwrap(error[0].localizedDescription));
  const photo = $.NSData.dataWithContentsOfURL(url);
  if (!photo || !photo.writeToURLAtomically(folder.URLByAppendingPathComponent("Today.jpg"), true)) {
    throw new Error("Could not publish today's screen saver photo");
  }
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
