#!/usr/bin/env bash
# Copies the app's PUBLIC settings from .env.local into the EAS "preview" environment, for `eas build --profile preview`.
# Only EXPO_PUBLIC_* values go to EAS (they end up inside the app anyway). Server keys in .env.local
# (HOROSCOPE_ENGINE_KEY, HOROSCOPE_ENGINE_URL) are never sent. Values are not printed.
set -euo pipefail
cd "$(dirname "$0")/.."
get() { grep -E "^$1=" .env.local | head -1 | cut -d= -f2- | tr -d "\"'"; }
put() {
  local name="$1" value="$2" visibility="$3"
  [ -n "$value" ] || { echo "Missing $name in .env.local" >&2; exit 1; }
  npx -y eas-cli@latest env:create --environment preview --name "$name" --value "$value" \
    --visibility "$visibility" --type string --scope project --non-interactive --force >/dev/null
  echo "✓ $name"
}
put EXPO_PUBLIC_SUPABASE_URL "$(get EXPO_PUBLIC_SUPABASE_URL)" plaintext
put EXPO_PUBLIC_SUPABASE_ANON_KEY "$(get EXPO_PUBLIC_SUPABASE_ANON_KEY)" sensitive
put EXPO_PUBLIC_USE_SUPABASE 1 plaintext
put EXPO_PUBLIC_USE_HOROSCOPE_ENGINE 1 plaintext
echo "Done. Next: npx eas-cli@latest build -p android --profile preview"
