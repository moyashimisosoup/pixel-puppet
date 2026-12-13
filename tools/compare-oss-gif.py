"""Opt-in independent OSS check. Requires existing Pillow and ImageMagick 7; no installs or network."""
import json, sys, subprocess, pathlib, shutil
from PIL import Image, __version__ as pillow_version

def normalize(raw):
    result = bytearray(raw)
    for i in range(0, len(result), 4):
        if result[i+3] == 0:
            result[i:i+3] = b'\0\0\0'
    return bytes(result)

def require(ok, label):
    if not ok:
        raise RuntimeError(str(label))

def verify_pillow(file, c, expected):
    with Image.open(file) as im:
        require(im.size == (c['width'], c['height']), (file, 'dimensions'))
        require(im.n_frames == len(expected), (file, 'frame count'))
        require(im.info.get('loop') == (0 if c['loop'] else None), (file, 'loop', im.info))
        for i, data in enumerate(expected):
            im.seek(i)
            require(im.info['duration'] == c['delays'][i], (file, i, 'delay'))
            require(normalize(im.convert('RGBA').tobytes()) == data, (file, i, 'RGBA'))

def main(root):
    # Consume only the fixed synthetic fixture output, not arbitrary paths.
    cases = json.loads((root / 'expected.json').read_text())
    require([c['name'] for c in cases] == ['small-loop', 'large-once', 'black-loop'], 'unexpected fixture set')
    magick = shutil.which('magick')
    require(magick, 'ImageMagick 7 executable magick required')
    print('Pillow', pillow_version)
    print(subprocess.check_output([magick, '-version'], text=True).splitlines()[0])
    for c in cases:
        file = root / (c['name'] + '.gif')
        pal = [bytes.fromhex(x[1:]) for x in c['palette']]
        expected = [b''.join(pal[i] for i in f) for f in c['pixels']]
        verify_pillow(file, c, expected)
        data = subprocess.check_output([magick, str(file.resolve()), '-coalesce', '-depth', '8', 'rgba:-'])
        require(normalize(data) == b''.join(expected), (file, 'ImageMagick RGBA'))
        delays = list(map(int, subprocess.check_output([magick, 'identify', '-format', '%T\n', str(file.resolve())], text=True).splitlines()))
        require([10*d for d in delays] == c['delays'], (file, 'ImageMagick timing'))
        ims = []
        for f in c['pixels']:
            im = Image.frombytes('P', (c['width'], c['height']), bytes(f))
            im.putpalette(b''.join(p[:3] for p in pal))
            ims.append(im)
        other = root / (c['name'] + '-pillow.gif')
        kwargs = {'loop': 0} if c['loop'] else {}
        with other.open('xb') as out:
            ims[0].save(out, format='GIF', save_all=True, append_images=ims[1:], duration=c['delays'], disposal=2, transparency=0, optimize=False, **kwargs)
        verify_pillow(other, c, expected)
        print(c['name'], 'frames', len(expected), 'pixels', c['width']*c['height']*len(expected), 'delays', c['delays'], 'Puppet', file.stat().st_size, 'Pillow', other.stat().st_size, 'Pillow roundtrip PASS / Pillow decode PASS / ImageMagick decode PASS')
    print('PASS: synthetic-only; external editors not exercised')

if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('usage: python tools/compare-oss-gif.py FIXTURE_DIRECTORY')
    main(pathlib.Path(sys.argv[1]))
