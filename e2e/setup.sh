#!/usr/bin/env bash
# Downloads Firefox for the e2e checks into e2e/.cache/. Where Firefox's
# system libraries (GTK, NSS, ALSA, X11) are missing and there is no root to
# install them, as in a development container, the Debian packages are
# downloaded and unpacked into e2e/.cache/sysroot/ instead of installed.
set -euo pipefail

cd "$(dirname "$0")"
cache="$PWD/.cache"
mkdir -p "$cache"

npm ci --no-fund --no-audit
npx @puppeteer/browsers install firefox@stable --path "$cache/browsers"

firefox_directory="$(dirname "$(find "$cache/browsers/firefox" -maxdepth 3 -name firefox -type f | sort | tail -n 1)")"
missing="$(ldd "$firefox_directory/libxul.so" | grep 'not found' | grep -vE 'lib(moz|lgpl|gkcodecs|nss|nspr|plc|plds|smime|ssl)' || true)"
if [ -z "$missing" ]; then
  echo "system libraries for Firefox are present"
  exit 0
fi

echo "unpacking Debian packages for Firefox into $cache/sysroot"
apt_directory="$cache/apt"
mkdir -p "$apt_directory/lists/partial" "$apt_directory/cache/archives/partial" "$apt_directory/debs" "$cache/sysroot"
apt_options=(-o "Dir::State::Lists=$apt_directory/lists" -o "Dir::Cache=$apt_directory/cache" -o "Dir::Cache::Archives=$apt_directory/cache/archives" -o Debug::NoLocking=1 -o "APT::Sandbox::User=$(whoami)")
apt-get "${apt_options[@]}" update >/dev/null
packages="$(apt-cache "${apt_options[@]}" depends --recurse --no-recommends --no-suggests --no-conflicts --no-breaks --no-replaces --no-enhances \
  libgtk-3-0t64 libasound2t64 libx11-xcb1 libdbus-1-3 libxcomposite1 libxcursor1 libxdamage1 libxi6 libxrandr2 libxtst6 fonts-dejavu-core \
  | grep -E '^[a-z0-9]' | sort -u)"
needed=()
for package in $packages; do
  dpkg -s "$package" >/dev/null 2>&1 || needed+=("$package")
done
(cd "$apt_directory/debs" && apt-get "${apt_options[@]}" download "${needed[@]}" >/dev/null)
for package_file in "$apt_directory"/debs/*.deb; do
  dpkg-deb -x "$package_file" "$cache/sysroot"
done

mkdir -p "$cache/fonts"
cat > "$cache/fonts/fonts.conf" <<FONTS
<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>$cache/sysroot/usr/share/fonts</dir>
  <cachedir>$cache/fonts/cache</cachedir>
</fontconfig>
FONTS
echo "unpacked ${#needed[@]} packages"
