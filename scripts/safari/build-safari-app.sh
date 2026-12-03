#!/usr/bin/env bash
set -euo pipefail

# Build and convert MCP SuperAssistant G into a macOS Safari Web Extension Xcode project.
# Usage (on macOS with Xcode installed):
#   bash scripts/safari/build-safari-app.sh                 # convert pre-built dist/ or build first
#   bash scripts/safari/build-safari-app.sh --build         # also compile the .app via xcodebuild
#   bash scripts/safari/build-safari-app.sh --open          # open the generated Xcode project
#   bash scripts/safari/build-safari-app.sh --skip-web      # reuse existing dist/ without rebuilding JS

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
APP_NAME="MCP SuperAssistant G"
BUNDLE_ID="${SAFARI_BUNDLE_ID:-io.github.andrewngcanton-gif.mcp-superassistant-g}"
OUT_DIR="${SAFARI_XCODE_DIR:-$ROOT_DIR/safari/xcode}"
DIST_DIR="${SAFARI_DIST_DIR:-$ROOT_DIR/dist}"

SKIP_WEB=false
DO_BUILD=false
DO_OPEN=false
ALL_PLATFORMS=false

for arg in "$@"; do
  case "$arg" in
    --skip-web) SKIP_WEB=true ;;
    --build) DO_BUILD=true ;;
    --open) DO_OPEN=true ;;
    --all-platforms) ALL_PLATFORMS=true ;;
    -h|--help)
      sed -n '3,9p' "$0"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "Error: Generating and compiling the Safari App wrapper requires macOS with Xcode." >&2
  echo "The Safari WebExtension bundle is already built at: $DIST_DIR" >&2
  exit 1
fi

if ! command -v xcrun >/dev/null 2>&1; then
  echo "Error: xcrun not found. Install Xcode and run 'xcode-select --install'." >&2
  exit 1
fi

if [[ "$SKIP_WEB" == false ]]; then
  echo "[1/3] Building Safari WebExtension bundle (pnpm build:safari)..."
  (cd "$ROOT_DIR" && pnpm build:safari)
fi

if [[ ! -f "$DIST_DIR/manifest.json" ]]; then
  echo "Error: $DIST_DIR/manifest.json not found. Run 'pnpm build:safari' first." >&2
  exit 1
fi

mkdir -p "$OUT_DIR"

PLATFORM_FLAG="--macos-only"
if [[ "$ALL_PLATFORMS" == true ]]; then
  PLATFORM_FLAG=""
fi

echo "[2/3] Converting WebExtension into Xcode project at $OUT_DIR..."
# shellcheck disable=SC2086
xcrun safari-web-extension-converter "$DIST_DIR" \
  $PLATFORM_FLAG \
  --project-location "$OUT_DIR" \
  --app-name "$APP_NAME" \
  --bundle-identifier "$BUNDLE_ID" \
  --swift \
  --force \
  --no-open

echo "[3/3] Enabling NSAllowsLocalNetworking in Info.plist files for local MCP proxy (localhost:3006)..."
while IFS= read -r -d '' plist; do
  /usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity dict" "$plist" 2>/dev/null || true
  /usr/libexec/PlistBuddy -c "Delete :NSAppTransportSecurity:NSAllowsLocalNetworking" "$plist" 2>/dev/null || true
  /usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity:NSAllowsLocalNetworking bool true" "$plist"
  echo "  Patched ATS in: $plist"
done < <(find "$OUT_DIR/$APP_NAME" -name "Info.plist" -print0)

XCODEPROJ="$OUT_DIR/$APP_NAME/$APP_NAME.xcodeproj"
echo "Xcode project ready: $XCODEPROJ"

if [[ "$DO_BUILD" == true ]]; then
  echo "Building macOS app with xcodebuild..."
  xcodebuild \
    -project "$XCODEPROJ" \
    -scheme "$APP_NAME" \
    -configuration Release \
    -derivedDataPath "$OUT_DIR/DerivedData" \
    CODE_SIGN_IDENTITY="-" \
    AD_HOC_CODE_SIGNING_ALLOWED=YES \
    build
  echo "Built app at: $OUT_DIR/DerivedData/Build/Products/Release/$APP_NAME.app"
fi

if [[ "$DO_OPEN" == true ]]; then
  open "$XCODEPROJ"
fi
