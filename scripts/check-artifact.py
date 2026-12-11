"""Check the finished APK without running Android or opening a listening server."""
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED
from PIL import Image, ImageChops
import hashlib
import io
import json
import os
import re
import socket
import struct
import subprocess
import sys

root = Path(__file__).resolve().parent.parent
apk = root / "public/ps5-emulator.apk"
checks = []


def check(ok, message):
    assert ok, message
    checks.append(message)
    print("PASS", message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


check(apk.read_bytes() == (root / "android/app/build/outputs/apk/debug/app-debug.apk").read_bytes(),
      "downloadable APK equals Gradle output")
with ZipFile(apk) as archive:
    check(archive.testzip() is None, "APK ZIP integrity")
    native_code = b"\n".join(archive.read(name) for name in archive.namelist()
                             if re.fullmatch(r"classes\d*\.dex", name))
    check(b"GTA6EmulatorApp/1.6" in native_code, "compiled native code contains the v1.6 app identity")
    check(all(token in native_code for token in [b"onRenderProcessGone", b"onReceivedSslError",
              b"setAllowFileAccessFromFileURLs", b"setAllowUniversalAccessFromFileURLs",
              b"setJavaScriptCanOpenWindowsAutomatically", b"setSupportMultipleWindows",
              b"setWebContentsDebuggingEnabled"]),
          "compiled native code includes renderer cleanup and security settings (all DEX files inspected)")
    bundled = {name[11:]: archive.read(name) for name in archive.namelist()
               if name.startswith("assets/www/") and not name.endswith("/")}
    built = {str(p.relative_to(root / "dist-app")): p.read_bytes()
             for p in (root / "dist-app").rglob("*") if p.is_file()}
    check(bundled == built, "every bundled web file equals dist-app; no missing/extra files")
    check(not any(name.endswith(".apk") for name in bundled), "APK contains no recursive APK")
    for name in ["gta6-home.jpg", "gta6-logo.jpg", "gta6-opening.mp4"]:
        check(bundled[name] == (root / "public" / name).read_bytes(), f"unchanged bundled source: {name}")
    check(archive.getinfo("assets/www/gta6-opening.mp4").compress_type == ZIP_STORED,
          "video is uncompressed for native asset access")
    for density in ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]:
        actual = Image.open(io.BytesIO(archive.read(f"res/mipmap-{density}-v4/ic_launcher.png"))).convert("RGB")
        source = Image.open(root / f"android/app/src/main/res/mipmap-{density}/ic_launcher.png").convert("RGB")
        check(actual.size == source.size and ImageChops.difference(actual, source).getbbox() is None,
              f"packaged launcher icon matches supplied-logo derivation: {density}")

vault = Path("/tmp/opencode/lodak-photos")
source_hashes = {
    "gta6-home.jpg": "6a35c07196bd6207b6613c0aeace849631aeebbc6b1d784d65896049529b2809",
    "gta6-logo.jpg": "604f78c85fa13763f7fbd214e246fc58c1b77861d1bee760cafe1bd73273e33e",
    "gta6-opening.mp4": "b4d3e88d8e1e358a8ac19fdca6aaa018a5a21139bf10044b5401586d615e7848",
}
for name, digest in source_hashes.items():
    check(sha((root / "public" / name).read_bytes()) == digest,
          f"supplied source SHA-256 matches audited original: {name}")
if vault.exists():
    for name, photo in [("gta6-home.jpg", "photo-6.jpg"), ("gta6-logo.jpg", "photo-7.jpg")]:
        check((root / "public" / name).read_bytes() == (vault / photo).read_bytes(), f"original Lodak bytes: {name}")
else:
    print("INFO Original photo vault unavailable; audited source SHA-256 used")
original_video = Path("/tmp/opencode/gta6-opening-id5.mp4")
if original_video.exists():
    check((root / "public/gta6-opening.mp4").read_bytes() == original_video.read_bytes(), "original retrieved recording bytes")
else:
    print("INFO Original video vault unavailable; audited source SHA-256 used")
check(Image.open(root / "public/gta6-home.jpg").size == (1280, 751), "home source dimensions 1280x751")
subprocess.run([sys.executable, str(root / "scripts/make-icons.py"), "--check"], check=True)
check(True, "all 10 launcher/browser icons derive from the supplied logo")

video = (root / "public/gta6-opening.mp4").read_bytes()
position = video.find(b"mvhd")
check(position >= 0 and video[position + 4] == 0, "read original MP4 v0 movie header")
timescale, duration = struct.unpack_from(">II", video, position + 16)
seconds = duration / timescale
check(abs(seconds - 82.416) < 0.02, f"recording duration {seconds:.6f}s")
position = video.find(b"avcC")
check(position >= 0 and video[position + 5] == 100, "recording codec is original H.264 High profile")

manifest = (root / "android/app/src/main/AndroidManifest.xml").read_text()
check('screenOrientation="sensorLandscape"' in manifest, "native landscape lock configured")
check("android.permission.INTERNET" not in manifest, "offline native manifest requests no Internet permission")
check("uses-permission" not in manifest, "no declared native device permissions")
gradle = (root / "android/app/build.gradle").read_text()
java = (root / "android/app/src/main/java/com/v4time/ps5emulator/MainActivity.java").read_text()
package = json.loads((root / "package.json").read_text())
lock = json.loads((root / "package-lock.json").read_text())
check("versionCode 7" in gradle and "versionName '1.6'" in gradle and "GTA6EmulatorApp/1.6" in java
      and package["version"] == lock["version"] == lock["packages"][""]["version"] == "1.6.0",
      "package/lock/native version metadata agree on v1.6, code 7")
for code in ["setAllowFileAccess(false)", "setAllowContentAccess(false)",
             "setAllowFileAccessFromFileURLs(false)", "setAllowUniversalAccessFromFileURLs(false)",
             "setJavaScriptCanOpenWindowsAutomatically(false)", "setSupportMultipleWindows(false)",
             "MIXED_CONTENT_NEVER_ALLOW"]:
    check(code in java, f"native security setting: {code}")
check("setWebContentsDebuggingEnabled(isDebuggable)" in java
      and "(getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0" in java,
      "native source limits WebView debugging to debuggable packages")
check(re.search(r"onReceivedSslError\([^)]*\)\s*\{\s*//[^\n]*\n\s*handler\.cancel\(\);\s*\}", java),
      "native source cancels invalid TLS certificates")
check(re.search(r"onRenderProcessGone\([^)]*\)\s*\{\s*"
                r"if \(root != null\) root\.removeView\(view\);\s*"
                r"if \(web == view\) web = null;\s*view\.destroy\(\);\s*finish\(\);\s*return true;\s*\}", java),
      "native source detaches and destroys lost renderer before closing Activity (device execution untested)")
check("return !isAppOrigin(request.getUrl())" in java and "uri.getUserInfo() == null" in java,
      "native navigation restricted to exact bundled HTTPS origin")
check("window.__gtaPause" in java and "pauseTimers" not in java,
      "native wrapper requests React suspension without explicit pauseTimers (delivery needs device verification)")
check('"\\\"handled\\\"".equals(value)' in java, "native Back checks exact handled response")
check("OnBackInvokedCallback" in java and "registerOnBackInvokedCallback" in java
      and "enableOnBackInvokedCallback" in manifest,
      "Android 13+ predictive Back is routed to the same React-aware handler")
check("if (web != null) web.setVisibility(View.VISIBLE);" in java
      and "exitFullscreen();\n    if (web != null) {\n      root.removeView(web);\n      web.destroy();" in java,
      "native source guards late fullscreen cleanup and detaches WebView before destruction")
configured_aapt = os.environ.get("AAPT2_BIN")
sdk_root = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
aapt_candidates = [
    configured_aapt,
    str(root / "android-sdk/build-tools/35.0.0/aapt2"),
    f"{sdk_root}/build-tools/35.0.0/aapt2" if sdk_root else None,
    "/home/kali/tools/aapt2-bin/aapt2",
]
aapt = next((candidate for candidate in aapt_candidates if candidate and Path(candidate).is_file()), None)
if not aapt:
    raise SystemExit("AAPT2_BIN is not set and no aapt2 executable was found")
badging = subprocess.check_output([aapt, "dump", "badging", str(apk)], text=True)
check("name='com.v4time.ps5emulator' versionCode='7' versionName='1.6'" in badging,
      "compiled APK package/version metadata matches v1.6, code 7")
check("minSdkVersion:'24'" in badging and "targetSdkVersion:'35'" in badging,
      "compiled APK SDK levels 24/35")
check("uses-permission" not in badging, "compiled APK requests no device/network permissions")
xml = subprocess.check_output([aapt, "dump", "xmltree", str(apk), "--file", "AndroidManifest.xml"], text=True)
check(re.search(r":usesCleartextTraffic\([^)]*\)=false\b", xml),
      "compiled application explicitly rejects cleartext traffic")
check("screenOrientation(0x0101001e)=6" in xml, "compiled Activity uses sensorLandscape")
build_script = (root / "scripts/build-apk.sh").read_text()
check("./node_modules/.bin/vite" in build_script and "npx" not in build_script
      and "--offline" in build_script and "-Pandroid.builder.sdkDownload=false" in build_script,
      "APK build uses installed Vite and Gradle offline with SDK downloads disabled")
for port in [5173, 4173, 4175, 8765]:
    with socket.socket() as connection:
        connection.settimeout(1)
        check(connection.connect_ex(("127.0.0.1", port)) != 0, f"no website listening on port {port}")

active = "\n".join(value.decode() for name, value in bundled.items() if name.endswith(".js"))
check(not re.search(r"AIza[\w-]{25,}|sk-[\w-]{24,}|\d{8,12}:[\w-]{25,}", active),
      "no common API/bot credential patterns in active JavaScript")
report = {
    "artifact": str(apk), "version": "1.6", "versionCode": 7, "size": apk.stat().st_size,
    "sha256": sha(apk.read_bytes()), "webFileCount": len(bundled), "recordingSeconds": seconds,
    "assets": {name: sha((root / "public" / name).read_bytes()) for name in ["gta6-home.jpg", "gta6-logo.jpg", "gta6-opening.mp4"]},
    "checks": checks,
    "limits": ["Static native checks do not execute Android AssetManager/WebView", "APK signature verified separately with apksigner"],
}
out = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/opencode/gta6-final-artifact.json")
out.write_text(json.dumps(report, indent=2) + "\n")
print(f"PASS {len(checks)} artifact checks; SHA-256 {report['sha256']}")
