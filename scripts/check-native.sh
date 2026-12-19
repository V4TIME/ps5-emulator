#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
jdk="${JAVA_HOME:-/opt/tools/jdk-17.0.21+9}"
mkdir -p /tmp/opencode
out="$(mktemp -d /tmp/opencode/gta6-native-test.XXXXXX)"
"$jdk/bin/javac" -d "$out" \
  "$root/android/app/src/main/java/com/v4time/ps5emulator/AssetRange.java" \
  "$root/android/app/src/main/java/com/v4time/ps5emulator/FollowLinkPolicy.java" \
  "$root/scripts/AssetRangeTest.java" \
  "$root/scripts/FollowLinkPolicyTest.java"
"$jdk/bin/java" -cp "$out" com.v4time.ps5emulator.AssetRangeTest
"$jdk/bin/java" -cp "$out" com.v4time.ps5emulator.FollowLinkPolicyTest
