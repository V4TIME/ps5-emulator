"""Offline Android v1.9 gate. Print one JSON report, including on failure."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from zipfile import ZIP_STORED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_APK = ROOT / 'android/app/build/outputs/apk/debug/app-debug.apk'
CERTIFICATE = 'c32eab9666db3cd9c2ae98e6932f04ed082d989b73a13e8dfd20d864e1326f51'
WEB = 'assets/www/'
WASM = 'crates/console-core/target/wasm32-unknown-unknown/release/console_core.wasm'
VIDEOS = {
    'ps5-startup.mp4': 'f5d7cd1525398495a878169d32edbad3ed1802a4a85a11a3df92477abb1149c9',
    'transitions/loading.mp4': 'faf1ff225c2a72283278beb237a5a37b4547e5dc59df33ba320a622db8173850',
    'transitions/loading-page.mp4': 'ffb0d843591a0cbfe2b3a6a10f6ac65a5f9aa282a05cf45adacfa66b25e9ea93',
}
PUBLIC = {*VIDEOS, 'instagram-logo.png', 'gta6-logo.png', 'site.webmanifest',
          'favicon-32.png', 'favicon-64.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'}
SOURCES = {
    **{name: f'public/{name}' for name in PUBLIC},
    'console.wasm': WASM,
    'assets/bg-desktop.jpg': 'src/assets/bg-desktop.jpg',
    'assets/cover.jpg': 'src/assets/cover.jpg',
    'assets/inter-400.woff2': 'src/assets/fonts/inter-400.woff2',
    'assets/inter-600.woff2': 'src/assets/fonts/inter-600.woff2',
}
GENERATED = {'index.html', 'assets/index.js', 'assets/index.css'}
LAUNCHERS = {
    f'res/mipmap-{dpi}-v4/ic_launcher.png': f'android/app/src/main/res/mipmap-{dpi}/ic_launcher.png'
    for dpi in ('mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi')
}


def sdk_tool(variable, *paths):
    if os.environ.get(variable):
        return Path(os.environ[variable]).resolve(strict=True)
    for path in paths:
        if path and path.is_file():
            return path
    raise FileNotFoundError(f'No local tool found; set {variable}')


def inspect_android(apk, report):
    errors = report['errors']
    sdk = os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT')
    aapt = sdk_tool('AAPT2_BIN', ROOT / 'android-sdk/build-tools/35.0.0/aapt2',
                    Path(sdk) / 'build-tools/35.0.0/aapt2' if sdk else None,
                    Path('/home/kali/tools/aapt2-bin/aapt2'))
    signer = sdk_tool('APKSIGNER_BIN', aapt.with_name('apksigner'),
                      Path('/opt/tools/sdk/build-tools/36.0.0/apksigner'))
    result = subprocess.run([signer, 'verify', '--verbose', '--print-certs', apk],
                            capture_output=True, text=True, timeout=90)
    certs = re.findall(r'^Signer #\d+ certificate SHA-256 digest: (\S+)$', result.stdout, re.M)
    verified = result.returncode == 0 and 'Verifies' in result.stdout.splitlines()
    report['signature'] = {'verified': verified, 'certificateSha256': certs[0] if len(certs) == 1 else None,
                           'output': result.stdout, 'stderr': result.stderr}
    if not verified or certs != [CERTIFICATE] or 'Number of signers: 1' not in result.stdout.splitlines():
        errors.append('Expected a valid APK signature from only the pinned v1.8 preview certificate')

    def dump(*args):
        result = subprocess.run([aapt, 'dump', *args], capture_output=True, text=True, timeout=90)
        if result.returncode:
            raise ValueError(f'aapt2 dump {args[0]} failed: {result.stderr.strip()}')
        return result.stdout

    badging = dump('badging', apk)
    xml = dump('xmltree', apk, '--file', 'AndroidManifest.xml')
    identity = re.search(r"^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", badging, re.M)
    if not identity:
        raise ValueError('Cannot read package/version from compiled manifest')
    package, code, version = identity.groups()
    permissions = [line.strip() for line in (badging + '\n' + xml).splitlines()
                   if 'uses-permission' in line or 'E: permission ' in line]
    orientations = re.findall(r':screenOrientation\(0x0101001e\)=(\S+)', xml)
    report.update(package=package, versionCode=int(code), version=version,
                  permissions=permissions, screenOrientations=orientations)
    if (package, version, code) != ('com.v4time.ps5emulator', '1.9', '10'):
        errors.append('Expected com.v4time.ps5emulator v1.9 (versionCode 10)')
    if permissions:
        errors.append('Compiled manifest must request no permissions')
    if (orientations != ['6'] or xml.count('E: activity ') != 1 or
            "launchable-activity: name='com.v4time.ps5emulator.MainActivity'" not in badging):
        errors.append('Expected one launchable MainActivity locked to sensorLandscape (6)')


def inspect_zip(apk, report):
    errors = report['errors']
    report.update(zipIntegrity=False, assets={}, unexpected=[], nestedArchives=[])
    seen = set()
    with ZipFile(apk) as archive:
        names = archive.namelist()
        unique = len(set(names)) == len(names)
        if not unique:
            errors.append('Duplicate ZIP entry names')
        for required in ('AndroidManifest.xml', 'classes.dex', 'resources.arsc', *LAUNCHERS):
            if required not in names:
                errors.append(f'Missing Android entry: {required}')
        for entry in archive.infolist():
            path = entry.filename
            data = archive.read(entry)  # Read every entry through EOF to verify its CRC.
            if path != entry.orig_filename or '\\' in path or '..' in path.split('/'):
                errors.append(f'Invalid ZIP path: {entry.orig_filename!r}')
            if path.lower().endswith('.apk') or data.startswith(b'PK\x03\x04'):
                report['nestedArchives'].append(path)
            if entry.is_dir():
                if data:
                    errors.append(f'Unexpected data in directory: {path}')
                continue
            if path in LAUNCHERS:
                if data != (ROOT / LAUNCHERS[path]).read_bytes():
                    errors.append(f'Launcher image differs from source: {path}')
                continue
            if not path.startswith(WEB):
                if not re.fullmatch(r'AndroidManifest\.xml|classes\d*\.dex|resources\.arsc|'
                                    r'META-INF/com/android/build/gradle/app-metadata\.properties', path):
                    report['unexpected'].append(path)
                continue

            name = path[len(WEB):]
            # Vite adds content hashes to imports, not to explicitly emitted files.
            role = re.sub(r'^assets/(bg-desktop|cover|inter-400|inter-600|index)-[\w-]+(\.\w+)$',
                          r'assets/\1\2', name)
            if role not in SOURCES and role not in GENERATED:
                report['unexpected'].append(path)
                continue
            if role in seen:
                errors.append(f'Duplicate bundled asset: {role}')
            seen.add(role)
            source = SOURCES.get(role, f'dist-app/{name}')
            digest = hashlib.sha256(data).hexdigest()
            stored = entry.compress_type == ZIP_STORED
            match = bool(data) and (ROOT / source).is_file() and data == (ROOT / source).read_bytes()
            report['assets'][name] = {'sha256': digest, 'size': len(data), 'stored': stored,
                                      'source': source, 'matchesSource': match}
            if not match:
                errors.append(f'Missing, empty or byte-mismatched asset: {name} vs {source}')
            if role in VIDEOS and (not stored or digest != VIDEOS[role]):
                errors.append(f'Expected original uncompressed clip: {name}')
            if role == 'console.wasm' and (len(data) <= 8 or not data.startswith(b'\0asm\1\0\0\0')):
                errors.append('Invalid WebAssembly v1 header or empty module')
        report['zipIntegrity'] = unique

    # Vite deduplicates the byte-identical Inter font files into a single import.
    fonts = {'assets/inter-400.woff2', 'assets/inter-600.woff2'}
    missing = (SOURCES.keys() | GENERATED) - seen - fonts
    if not seen.intersection(fonts):
        missing.add('Inter font')
    if missing:
        errors.append('Missing bundled assets: ' + ', '.join(sorted(missing)))
    if report['unexpected']:
        errors.append('Non-allowlisted APK entries: ' + ', '.join(report['unexpected']))
    if report['nestedArchives']:
        errors.append('Embedded APK or archive found')


def main():
    apk = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_APK
    report = {'artifact': str(apk), 'errors': []}
    try:
        if len(sys.argv) > 2:
            raise ValueError('Usage: python3 scripts/check-live-artifact.py [APK]')
        apk = apk.resolve(strict=True)
        before = apk.stat()
        report.update(size=before.st_size, sha256=hashlib.sha256(apk.read_bytes()).hexdigest())
        inspect_zip(apk, report)
        inspect_android(apk, report)
        after = apk.stat()
        if (not os.path.samestat(before, after) or after.st_ctime_ns != before.st_ctime_ns or
                hashlib.sha256(apk.read_bytes()).hexdigest() != report['sha256']):
            report['errors'].append('APK changed during verification')
    except Exception as exc:
        report['errors'].append(f'{type(exc).__name__}: {exc}')
    report['ok'] = not report['errors']
    print(json.dumps(report, indent=2))
    return 0 if report['ok'] else 1


if __name__ == '__main__':
    sys.exit(main())
