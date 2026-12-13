"""Check the finished APK without running Android or opening a listening server."""
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED
from PIL import Image
import hashlib
import io
import json
import os
import re
import socket
import struct
import subprocess
import sys
import tempfile

if sys.flags.optimize:
    raise SystemExit("Python optimization disables artifact assertions; rerun without -O or PYTHONOPTIMIZE")

root = Path(__file__).resolve().parent.parent
apk = root / "public/ps5-emulator.apk"
apk_bytes = apk.read_bytes()
checks = []
FOLLOW_URL = "https://www.instagram.com/anandha.apk?avpt=Nm1vM3Zwc3JwMm0z"
source_hashes = {
    "gta6-home.jpg": "6a35c07196bd6207b6613c0aeace849631aeebbc6b1d784d65896049529b2809",
    "gta6-logo.jpg": "604f78c85fa13763f7fbd214e246fc58c1b77861d1bee760cafe1bd73273e33e",
    "gta6-opening.mp4": "b4d3e88d8e1e358a8ac19fdca6aaa018a5a21139bf10044b5401586d615e7848",
    "ps5-startup.mp4": "f5d7cd1525398495a878169d32edbad3ed1802a4a85a11a3df92477abb1149c9",
    "gta6-logo.png": "3d14208e046027d009513a2d636076fd9831be924ee56a2e5e9ef11d5c1b7f20",
    "instagram-logo.png": "28fd5e981d1b7ced3a0898712dbc5f149a0a078f3b6c50ab9c991a319d683033",
}
branding_sources = {
    "gta6-logo.jpg": ("a764b6e86fca47aa9d8ba0a14fd12a3b9e4a044fb4e48d5d4d48a66416f12476", (735, 812)),
    "instagram-logo.jpg": ("9dfbee6a86b62894fbf623f2a9799f9d59b2d496133e52f4d88a6b70944c9c07", (225, 225)),
}
browser_icons = {
    "icon-512.png": 512,
    "icon-192.png": 192,
    "apple-touch-icon.png": 180,
    "favicon-64.png": 64,
    "favicon-32.png": 32,
}


def check(ok, message):
    assert ok, message
    checks.append(message)
    print("PASS", message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def mp4_boxes(data, start=0, end=None):
    end = len(data) if end is None else end
    position = start
    while position < end:
        assert position + 8 <= end, "Truncated MP4 box"
        size, kind = struct.unpack_from(">I4s", data, position)
        header = 8
        if size == 1:
            assert position + 16 <= end, "Truncated extended MP4 box"
            size = struct.unpack_from(">Q", data, position + 8)[0]
            header = 16
        elif size == 0:
            size = end - position
        assert size >= header and position + size <= end, "Invalid MP4 box length"
        yield kind, position + header, position + size
        position += size


def movie_seconds(data):
    for kind, start, end in mp4_boxes(data):
        if kind != b"moov":
            continue
        for child, payload, limit in mp4_boxes(data, start, end):
            if child != b"mvhd":
                continue
            assert payload + 4 <= limit, "Truncated movie header"
            version = data[payload]
            assert version in (0, 1), "Unsupported movie header version"
            offset, layout = (12, ">II") if version == 0 else (20, ">IQ")
            assert payload + offset + struct.calcsize(layout) <= limit, "Truncated movie duration"
            timescale, duration = struct.unpack_from(layout, data, payload + offset)
            assert timescale > 0 and duration > 0, "Invalid movie duration"
            return duration / timescale
    raise AssertionError("MP4 movie header missing")


def rgba_png(data, name):
    with Image.open(io.BytesIO(data)) as image:
        assert image.format == "PNG" and image.mode == "RGBA", f"{name}: expected real RGBA PNG"
        alpha = image.getchannel("A")
        histogram = alpha.histogram()
        area = image.width * image.height
        assert histogram[0] >= max(4, area // 100), f"{name}: transparent exterior missing"
        assert histogram[255] >= area // 10, f"{name}: visible artwork missing"
        bounds = alpha.getbbox()
        assert bounds and bounds[0] > 0 and bounds[1] > 0, f"{name}: artwork touches canvas edge"
        assert bounds[2] < image.width and bounds[3] < image.height, f"{name}: artwork touches canvas edge"
        return image.copy()


check(apk_bytes == (root / "android/app/build/outputs/apk/debug/app-debug.apk").read_bytes(),
      "downloadable APK equals Gradle output")
with ZipFile(io.BytesIO(apk_bytes)) as archive:
    check(archive.testzip() is None, "APK ZIP integrity")
    native_code = b"\n".join(archive.read(name) for name in archive.namelist()
                             if re.fullmatch(r"classes\d*\.dex", name))
    check(b"GTA6EmulatorApp/1.8" in native_code, "compiled native code contains the v1.8 app identity")
    check(all(token in native_code for token in [b"onRenderProcessGone", b"onReceivedSslError",
              b"setAllowFileAccessFromFileURLs", b"setAllowUniversalAccessFromFileURLs",
              b"setJavaScriptCanOpenWindowsAutomatically", b"setSupportMultipleWindows",
              b"setWebContentsDebuggingEnabled"]),
          "compiled native code includes renderer cleanup and security settings (all DEX files inspected)")
    check(FOLLOW_URL.encode() in native_code,
          "compiled native code pins the exact approved Instagram profile URL")
    check(all(token in native_code for token in [b"FollowLinkPolicy", b"isForMainFrame", b"hasGesture", b"isRedirect",
              b"android.intent.action.VIEW", b"android.intent.category.BROWSABLE",
              b"ActivityNotFoundException", b"SecurityException", b"makeText"]),
          "compiled native code includes guarded external-follow handling and unavailable-app feedback")
    bundled = {name[11:]: archive.read(name) for name in archive.namelist()
               if name.startswith("assets/www/") and not name.endswith("/")}
    built = {str(p.relative_to(root / "dist-app")): p.read_bytes()
             for p in (root / "dist-app").rglob("*") if p.is_file()}
    check(bundled == built, "every bundled web file equals dist-app; no missing/extra files")
    check(not any(name.endswith(".apk") for name in bundled), "APK contains no recursive APK")
    for name, digest in source_hashes.items():
        check(bundled[name] == (root / "public" / name).read_bytes(), f"unchanged bundled source: {name}")
        check(sha(bundled[name]) == digest, f"bundled source matches pinned SHA-256: {name}")
    for name in ["gta6-opening.mp4", "ps5-startup.mp4"]:
        check(archive.getinfo(f"assets/www/{name}").compress_type == ZIP_STORED,
              f"video is uncompressed for native asset access: {name}")
    transitions = json.loads((root / "reviews/transitions.json").read_text())
    transition_assets = transitions["assets"]
    transition_files = {item["file"] for item in transition_assets}
    required_transitions = {
        "transitions/loading.mp4", "transitions/loading-page.mp4", "transitions/text-page.mp4",
        "transitions/navigation-dynamic-to-compass.mp4", "transitions/navigation-compass-to-always.mp4",
        "transitions/navigation-always-to-compass.mp4", "transitions/navigation-compass-to-dynamic.mp4",
        "transitions/text-small-to-medium.mp4", "transitions/text-medium-to-large.mp4",
        "transitions/text-large-to-xlarge.mp4", "transitions/text-medium-to-small.mp4",
        "transitions/text-large-to-medium.mp4", "transitions/text-xlarge-to-large.mp4",
    }
    check(transition_files == required_transitions, "transition inventory retains all 13 independently required roles")
    check(len(transition_files) == len(transition_assets), "transition inventory has no duplicate asset paths")
    check({name for name in bundled if name.startswith("transitions/")} == transition_files,
          "APK contains exactly the available inventoried transition media, no missing-clip placeholder")
    for item in transition_assets:
        name = item["file"]
        check(name.startswith("transitions/") and ".." not in name.split("/"), f"bounded transition path: {name}")
        check(bundled[name] == (root / "public" / name).read_bytes()
              and len(bundled[name]) == item["bytes"] and sha(bundled[name]) == item["sha256"],
              f"packaged transition matches original/derived identity and bytes: {name}")
        check(archive.getinfo(f"assets/www/{name}").compress_type == ZIP_STORED,
              f"transition MP4 uncompressed for native asset/range access: {name}")
        check(abs(movie_seconds(bundled[name]) - item["duration"]) < 0.002,
              f"packaged transition retains its pinned media duration: {name}")
        position = bundled[name].find(b"avcC")
        check(position >= 0 and bundled[name][position + 4] == 1,
              f"transition contains native-compatible H.264 configuration: {name}")
        if item["origin"] == "locally-derived-reverse":
            check(item["source"] in transition_files
                  and item["decodedSourceFrameComparisons"] == item["videoFrames"] > 0,
                  f"reverse provenance records every source-frame comparison: {name}")
    check(archive.getinfo("assets/www/ps5-startup.mp4").file_size == len(bundled["ps5-startup.mp4"]) == 1108956,
          "startup clip has the exact latest supplied 1,108,956-byte length")
    for name, size in [("gta6-logo.png", (648, 491)), ("instagram-logo.png", (173, 173))]:
        image = rgba_png(bundled[name], name)
        check(image.size == size, f"bundled {name} has meaningful transparent/visible RGBA pixels and expected dimensions")
    for name, size in browser_icons.items():
        actual = rgba_png(bundled[name], name)
        source = rgba_png((root / "public" / name).read_bytes(), name)
        check(actual.size == source.size == (size, size) and actual.tobytes() == source.tobytes(),
              f"bundled browser icon matches every RGBA channel and preserves transparency: {name}")
    for density, size in [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)]:
        actual = rgba_png(archive.read(f"res/mipmap-{density}-v4/ic_launcher.png"), density)
        source = rgba_png((root / f"android/app/src/main/res/mipmap-{density}/ic_launcher.png").read_bytes(), density)
        check(actual.size == source.size == (size, size) and actual.tobytes() == source.tobytes(),
              f"packaged launcher icon matches every derived RGBA channel and preserves transparency: {density}")

vault = Path("/tmp/opencode/lodak-photos")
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
for name, (digest, size) in branding_sources.items():
    path = root / "scripts/fixtures/branding-source" / name
    check(sha(path.read_bytes()) == digest, f"raw branding fixture matches supplied JPEG SHA-256: {name}")
    with Image.open(path) as source:
        check(source.format == "JPEG" and source.mode == "RGB" and source.size == size,
              f"raw branding fixture preserves the original nontransparent JPEG: {name}")
subprocess.run([sys.executable, str(root / "scripts/prepare-branding.py"), "--check"], check=True)
check(True, "both transparent PNGs reproduce from pinned supplied JPEGs without repainting interior artwork")
subprocess.run([sys.executable, str(root / "scripts/make-icons.py"), "--check"], check=True)
check(True, "all 10 launcher/browser icons contain the supplied transparent logo without RGB flattening or cropping")

video = (root / "public/gta6-opening.mp4").read_bytes()
seconds = movie_seconds(video)
check(seconds > 0, "read original MP4 movie duration using bounded v0/v1 boxes")
check(abs(seconds - 82.416) < 0.02, f"recording duration {seconds:.6f}s")
position = video.find(b"avcC")
check(position >= 0 and video[position + 5] == 100, "recording codec is original H.264 High profile")
startup_seconds = movie_seconds(bundled["ps5-startup.mp4"])
check(abs(startup_seconds - 7.549) < 0.001, f"supplied PS5 startup duration {startup_seconds:.6f}s")
original_startup = Path("/tmp/opencode/gta6-new-ps5-intro.mp4")
if original_startup.exists():
    check(bundled["ps5-startup.mp4"] == original_startup.read_bytes(), "bundled startup equals the confirmed local supplied clip")
else:
    print("INFO Original startup download unavailable; audited source SHA-256 used")

manifest = (root / "android/app/src/main/AndroidManifest.xml").read_text()
check('screenOrientation="sensorLandscape"' in manifest, "native landscape lock configured")
check("android.permission.INTERNET" not in manifest, "offline native manifest requests no Internet permission")
check("uses-permission" not in manifest, "no declared native device permissions")
gradle = (root / "android/app/build.gradle").read_text()
java = (root / "android/app/src/main/java/com/v4time/ps5emulator/MainActivity.java").read_text()
follow_java = (root / "android/app/src/main/java/com/v4time/ps5emulator/FollowLinkPolicy.java").read_text()
package = json.loads((root / "package.json").read_text())
lock = json.loads((root / "package-lock.json").read_text())
check("versionCode 9" in gradle and "versionName '1.8'" in gradle and "GTA6EmulatorApp/1.8" in java
      and package["version"] == lock["version"] == lock["packages"][""]["version"] == "1.8.0",
      "package/lock/native version metadata agree on v1.8, code 9")
check(re.search(r"\bnoCompress\s+['\"]mp4['\"]", gradle), "Gradle keeps all bundled MP4 assets uncompressed")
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
check('"https".equalsIgnoreCase(uri.getScheme())' in java and "APP_HOST.equalsIgnoreCase(uri.getHost())" in java
      and "uri.getUserInfo() == null" in java and "(uri.getPort() == -1 || uri.getPort() == 443)" in java,
      "native asset origin remains exact HTTPS host/port without userinfo")
check('if (isAppOrigin(uri) && "GET".equals(request.getMethod()))' in java
      and "return serveAsset(uri, request.getRequestHeaders());" in java and "return notFound();" in java,
      "native resource interception serves only bundled-origin GET requests")
check(re.search(r'\bstatic\s+final\s+String\s+FOLLOW_URL\s*=\s*"' + re.escape(FOLLOW_URL) + r'"\s*;', follow_java),
      "native source pins the exact user-approved follow URL including its query")
follow_method = re.search(r"\bboolean\s+allows\([^)]*\)\s*\{([^{}]*)\}", follow_java)
follow_policy = re.sub(r"\s+", "", follow_method.group(1)) if follow_method else ""
check(follow_policy == 'returnmainFrame&&gesture&&!redirect&&"GET".equals(method)&&FOLLOW_URL.equals(url);',
      "native follow policy statically requires main frame, gesture, nonredirect GET and exact URI")
override = re.search(r"\bboolean\s+shouldOverrideUrlLoading\([^)]*\)\s*\{(.*?)\n      \}", java, re.S)
override_code = re.sub(r"\s+", "", override.group(1)) if override else ""
check("Uriuri=request.getUrl();if(isAppOrigin(uri))returnfalse;" in override_code
      and "if(FollowLinkPolicy.allows(uri.toString(),request.isForMainFrame(),request.hasGesture(),request.isRedirect(),request.getMethod())){" in override_code
      and override_code.count("returnfalse;") == 1 and override_code.endswith("returntrue;"),
      "native navigation permits bundled origin, handles only approved follow intent, and blocks other external navigation")
check("Intent.ACTION_VIEW" in override_code and "Intent.CATEGORY_BROWSABLE" in override_code
      and override_code.count("startActivity(") == 1
      and "catch(ActivityNotFoundException|SecurityException" in override_code
      and "Toast.makeText(" in override_code and "window.__gtaResume" in override_code,
      "approved follow opens a browsable ACTION_VIEW with missing-handler feedback (device execution untested)")
check("window.__gtaPause" in java and "pauseTimers" not in java,
      "native wrapper requests React suspension without explicit pauseTimers (delivery needs device verification)")
check("window.__gtaResume" in java and "setOnApplyWindowInsetsListener" in java
      and "WindowInsets.Type.displayCutout()" in java,
      "native source reconciles resumed playback and protects cutout/system-bar insets (device execution untested)")
pause_method = re.search(r"\bvoid\s+onPause\(\)\s*\{(.*?)\n  \}", java, re.S)
pause_code = re.sub(r"\s+", "", pause_method.group(1)) if pause_method else ""
check(re.search(r"private\s+boolean\s+webWasPaused(?:\s*=\s*false)?\s*;", java)
      and "if(web!=null){webWasPaused=true;web.evaluateJavascript(" in pause_code
      and pause_code.index("webWasPaused=true;") < pause_code.index("web.onPause();"),
      "native pause arms a default-false reconciliation flag before pausing the existing WebView")
resume_method = re.search(r"\bvoid\s+onResume\(\)\s*\{(.*?)\n  \}", java, re.S)
resume_code = re.sub(r"\s+", "", re.sub(r"//[^\n]*", "", resume_method.group(1))) if resume_method else ""
check(b"webWasPaused" in native_code
      and resume_code == ('super.onResume();if(web!=null){web.onResume();if(webWasPaused){'
                          'webWasPaused=false;web.evaluateJavascript('
                          '"window.__gtaPause&&window.__gtaPause();window.__gtaResume&&window.__gtaResume();",null);'
                          '}}hideSystemBars();'),
      "native source consumes/resets the compiled pause flag before JS reconciliation, never on initial resume (device ordering untested)")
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
signer_candidates = [os.environ.get("APKSIGNER_BIN"), str(Path(aapt).with_name("apksigner")),
                     "/opt/tools/sdk/build-tools/36.0.0/apksigner"]
signer = next((candidate for candidate in signer_candidates if candidate and Path(candidate).is_file()), None)
if not signer:
    raise SystemExit("APKSIGNER_BIN is not set and no apksigner executable was found")
signing_certificate = "c32eab9666db3cd9c2ae98e6932f04ed082d989b73a13e8dfd20d864e1326f51"
with tempfile.TemporaryDirectory(prefix="gta6-artifact-snapshot-", dir="/tmp/opencode") as directory:
    frozen_apk = Path(directory) / "candidate.apk"
    frozen_apk.write_bytes(apk_bytes)
    badging = subprocess.check_output([aapt, "dump", "badging", str(frozen_apk)], text=True)
    check("name='com.v4time.ps5emulator' versionCode='9' versionName='1.8'" in badging,
          "compiled APK package/version metadata matches v1.8, code 9")
    check("minSdkVersion:'24'" in badging and "targetSdkVersion:'35'" in badging,
          "compiled APK SDK levels 24/35")
    check("uses-permission" not in badging, "compiled APK requests no device/network permissions")
    xml = subprocess.check_output([aapt, "dump", "xmltree", str(frozen_apk), "--file", "AndroidManifest.xml"], text=True)
    check(re.search(r":usesCleartextTraffic\([^)]*\)=false\b", xml),
          "compiled application explicitly rejects cleartext traffic")
    check("screenOrientation(0x0101001e)=6" in xml, "compiled Activity uses sensorLandscape")
    signature = subprocess.check_output([signer, "verify", "--verbose", "--print-certs", str(frozen_apk)], text=True)
    check(re.search(r"^Signer #1 certificate SHA-256 digest: " + signing_certificate + r"$", signature, re.M),
          "APK signature verifies with the pinned debug-preview signing certificate")
    check(frozen_apk.read_bytes() == apk_bytes, "external metadata/signature tools inspected the captured APK bytes")
check(apk.read_bytes() == apk_bytes, "APK bytes unchanged throughout external manifest/signature checks")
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
    "artifact": str(apk), "version": "1.8", "versionCode": 9, "size": len(apk_bytes),
    "sha256": sha(apk_bytes), "webFileCount": len(bundled), "recordingSeconds": seconds,
    "signature": {"verified": True, "certificateSha256": signing_certificate, "output": signature},
    "startupSeconds": startup_seconds, "approvedFollowURL": FOLLOW_URL,
    "assets": {name: sha(bundled[name]) for name in source_hashes},
    "brandingSources": {name: digest for name, (digest, _) in branding_sources.items()},
    "checks": checks,
    "limits": ["Static native checks do not execute Android AssetManager/WebView or follow intents",
               "RGBA asset checks do not establish OEM launcher shape/appearance", "Pinned debug signature is not production signing"],
}
out = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/opencode/gta6-final-artifact.json")
out.write_text(json.dumps(report, indent=2) + "\n")
print(f"PASS {len(checks)} artifact checks; SHA-256 {report['sha256']}")
