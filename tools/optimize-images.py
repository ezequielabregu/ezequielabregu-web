#!/usr/bin/env python3
"""Generate the responsive image copies in img/opt/ from the untouched originals.

Needs macOS `sips` and `cwebp` (brew install webp).

Usage (from the repo root):
  python3 tools/optimize-images.py                 regenerate every entry of img/opt/manifest.json
  python3 tools/optimize-images.py KEY [KEY ...]   regenerate only these entries
  python3 tools/optimize-images.py --add KEY SRC   add a new entry and generate it
                                                   (a KEY starting with "thumb-" makes a square
                                                   thumbnail for the works index)

Rules:
  - Everything is converted to sRGB first (Adobe RGB, grey and display profiles included).
  - Images:     WebP at 800, 1400, 2000 and 2560 px wide (only the widths smaller than the
                original, plus the original width up to 2560).
  - Thumbnails: centre-cropped to a square, WebP at 400, 800 and 1200 px (same rule).
  - Fallback:   one JPEG at 800 px (or the original width if smaller).
  - Quality:    WebP q92 with -sharp_yuv, JPEG q90. The site is a portfolio: do not lower it.

After generating, the script prints the srcset for each entry, ready to paste into the HTML.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OPT = os.path.join(ROOT, 'img', 'opt')
MANIFEST = os.path.join(OPT, 'manifest.json')
SRGB = '/System/Library/ColorSync/Profiles/sRGB Profile.icc'
WEBP_Q = '92'
JPEG_Q = '90'
LADDER = (800, 1400, 2000, 2560)
THUMB_LADDER = (400, 800, 1200)
FALLBACK_W = 800
# Entries that keep a fixed set of widths (the home portrait keeps its full width).
FIXED = {'portrait-snapseed': [800, 1400, 2000, 2688]}


def run(*cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def dimensions(path):
    out = subprocess.run(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', path],
                         check=True, capture_output=True, text=True).stdout
    values = [int(line.split(':')[1]) for line in out.splitlines() if 'pixel' in line]
    return values[0], values[1]


def widths_for(key, width):
    if key in FIXED:
        return FIXED[key]
    ladder = THUMB_LADDER if key.startswith('thumb-') else LADDER
    return sorted(set([w for w in ladder if w < width] + [min(width, ladder[-1])]))


def resized(base, base_w, width, tmp):
    if width == base_w:
        return base
    path = os.path.join(tmp, f'{width}.png')
    if not os.path.exists(path):
        run('sips', '--resampleWidth', str(width), base, '--out', path)
    return path


def process(key, entry):
    src = os.path.join(ROOT, entry['src'])
    with tempfile.TemporaryDirectory() as tmp:
        base = os.path.join(tmp, 'base.png')
        run('sips', '-m', SRGB, src, '--out', base, '-s', 'format', 'png')
        src_w, src_h = dimensions(base)
        if key.startswith('thumb-') and src_w != src_h:
            side = min(src_w, src_h)
            run('sips', '--cropToHeightWidth', str(side), str(side), base)   # centred crop
        base_w, _ = dimensions(base)

        webp = []
        for w in widths_for(key, base_w):
            png = resized(base, base_w, w, tmp)
            run('cwebp', '-quiet', '-q', WEBP_Q, '-m', '6', '-sharp_yuv', '-alpha_q', '100',
                png, '-o', os.path.join(OPT, f'{key}-{w}.webp'))
            webp.append({'w': w, 'h': dimensions(png)[1]})

        fb_w = min(base_w, FALLBACK_W)
        fb_file = f'{key}-{fb_w}.jpg'
        run('sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', JPEG_Q,
            resized(base, base_w, fb_w, tmp), '--out', os.path.join(OPT, fb_file))
        fb_h = dimensions(os.path.join(OPT, fb_file))[1]

    result = {'src': entry['src'], 'w': src_w, 'h': src_h, 'alpha': entry.get('alpha', False),
              'webp': webp, 'fallback': {'file': fb_file, 'w': fb_w, 'h': fb_h}}
    if key.startswith('thumb-'):
        result['crop'] = 'square'
    return key, result


def main(argv):
    manifest = json.load(open(MANIFEST))
    if argv[:1] == ['--add']:
        if len(argv) != 3:
            sys.exit('Usage: optimize-images.py --add KEY SRC')
        key, src = argv[1], os.path.relpath(os.path.abspath(argv[2]), ROOT)
        if not os.path.exists(os.path.join(ROOT, src)):
            sys.exit(f'Not found: {src}')
        manifest[key] = {'src': src, 'alpha': src.lower().endswith('.png')}
        keys = [key]
    else:
        keys = argv or list(manifest)
        missing = [k for k in keys if k not in manifest]
        if missing:
            sys.exit('Not in the manifest: ' + ', '.join(missing))

    with ThreadPoolExecutor(max_workers=os.cpu_count()) as pool:
        results = list(pool.map(lambda k: process(k, manifest[k]), keys))
    for key, value in results:
        manifest[key] = value
    with open(MANIFEST, 'w') as f:
        json.dump(dict(sorted(manifest.items())), f, indent=1, ensure_ascii=False)
        f.write('\n')

    for key, value in results:
        srcset = ', '.join(f"/img/opt/{key}-{x['w']}.webp {x['w']}w" for x in value['webp'])
        last = value['webp'][-1]
        print(f'{key}\n  srcset="{srcset}"\n  src="/img/opt/{value["fallback"]["file"]}" '
              f'width="{last["w"]}" height="{last["h"]}"')


if __name__ == '__main__':
    main(sys.argv[1:])
