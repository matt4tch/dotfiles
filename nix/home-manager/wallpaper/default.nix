{ config, lib, pkgs, ... }:
let
  # Landscape photos from Slava Stepanov's https://slavastepanov.ru/russiancities
  photos = builtins.fromJSON (builtins.readFile ./photos.json);
  gallery = pkgs.linkFarm "russian-city-wallpapers" (map (photo: {
    # Sorting by a digest gives both Macs the same shuffled rotation.
    name = "${builtins.hashString "sha256" photo.id}.jpg";
    path = pkgs.fetchurl {
      name = "russian-cities-${photo.id}.jpg";
      inherit (photo) url hash;
    };
  }) photos);
in
{
  launchd.agents.city-wallpaper = lib.mkIf pkgs.stdenv.hostPlatform.isDarwin {
    enable = true;
    config = {
      Label = "com.matt4tch.city-wallpaper";
      ProgramArguments = [
        "/usr/bin/osascript"
        "-l"
        "JavaScript"
        "${./apply.js}"
        "${gallery}"
        "${config.home.homeDirectory}/Pictures/Daily Russian City"
      ];
      LimitLoadToSessionType = "Aqua";
      RunAtLoad = true;
      StartCalendarInterval = { Hour = 0; Minute = 0; };
    };
  };
}
