#!/bin/zsh
set -euo pipefail
cd "${0:A:h}"
src=".."
: ${BUILD_ROOT:=$PWD/build}
: ${NODE_BIN:=$(command -v node)}
: ${NODE_LICENSE:=$PWD/Node-LICENSE.txt}
[[ -f "$NODE_LICENSE" ]] || { echo "Set NODE_LICENSE to the license of your official Node.js installation."; exit 1; }
product="The Edge Journal"
identifier="com.theedgejournal.mac"
extra=()
if [[ "$1" = "pilot" ]]; then
  product="Edge Journal QA"
  identifier="com.theedgejournal.qa"
  extra=(-D PILOT Pilot.swift)
fi
app="$BUILD_ROOT/$1/$product.app"
out="$app/Contents"
res="$out/Resources"
mkdir -p "$out/MacOS" "$out/Helpers" "$res/Journal/src" "Bull.iconset"
if [[ ! -f "Bull.icns" ]]; then
 for side in 16 32 128 256 512; do
   sips -z $side $side "$src/public/TCC.png" --out "Bull.iconset/icon_${side}x${side}.png" >/dev/null
   sips -z $((side*2)) $((side*2)) "$src/public/TCC.png" --out "Bull.iconset/icon_${side}x${side}@2x.png" >/dev/null
 done
 iconutil -c icns Bull.iconset -o Bull.icns
fi
cp Bull.icns "$res/Bull.icns"
cp "$src"/{server.mjs,subscriptions.mjs} "$res/Journal/"
cp "$src"/src/*.mjs "$res/Journal/src/"
ditto "$src/public" "$res/Journal/public"
cp "$src"/*.txt "$res/"
cp "$NODE_LICENSE" "$res/Node-LICENSE.txt"
cp -c "$NODE_BIN" "$out/Helpers/node" || cp "$NODE_BIN" "$out/Helpers/node"
codesign --verify --strict -R='anchor apple generic and identifier "node" and certificate leaf[subject.OU] = "HX7739G8FX"' "$out/Helpers/node"
swiftc -parse-as-library "$src/Coach.swift" -o "$out/Helpers/Coach"
codesign -f -s - --identifier "$identifier.coach" "$out/Helpers/Coach"
ln -sfn ../../Helpers/Coach "$res/Journal/Coach"
cat > "$res/Journal/boot.mjs" <<'BOOT'
// The parent holds the other end of this pipe only while the app is alive.
process.stdin.on("end", () => process.exit(0))
process.stdin.resume()
await import("./server.mjs")
BOOT
cat > "$out/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>$identifier</string>
<key>CFBundleName</key><string>$product</string>
<key>CFBundleDisplayName</key><string>$product</string>
<key>CFBundleExecutable</key><string>EdgeJournal</string>
<key>CFBundleIconFile</key><string>Bull.icns</string>
<key>CFBundleVersion</key><string>430</string>
<key>CFBundleShortVersionString</key><string>4.3.0</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleDevelopmentRegion</key><string>en</string>
<key>NSHighResolutionCapable</key><true/>
<key>LSMinimumSystemVersion</key><string>26.0</string>
<key>LSApplicationCategoryType</key><string>public.app-category.finance</string>
<key>NSPrincipalClass</key><string>NSApplication</string>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
<key>NSHumanReadableCopyright</key><string>The Edge Journal · Personal Mac edition</string>
</dict></plist>
PLIST
plutil -lint "$out/Info.plist"
swiftc -swift-version 5 -target arm64-apple-macosx26.0 -O main.swift "${extra[@]}" -o "$out/MacOS/EdgeJournal"
codesign --force --sign - --options runtime "$app"
codesign --verify --deep --strict --verbose=2 "$app"

