"""Apply Great Heroes War's v159 bow visuals to the verified v158 web release.

Usage: python bow/build.py path/to/unpacked-v158 [--zip]
Run on a staging directory. Files are verified and syntax checked before writing.
"""
from pathlib import Path
import argparse
import hashlib
import re
import subprocess
import zipfile

BASE = '158-71d2e1f618ab'
SCRIPT = Path(__file__).with_name('golden-rain.js')
WEB = 'Great_Heroes_War_Web_v159.zip'


def replace_one(src, pattern, repl, label):
    hits = list(re.finditer(pattern, src, flags=re.S))
    if len(hits) != 1:
        raise ValueError(f'Expected one {label} in v158, found {len(hits)}')
    hit = hits[0]
    return src[:hit.start()] + repl(hit) + src[hit.end():]


def renderer(src):
    if 'this.crescents.mesh' not in src:
        raise ValueError('Missing v158 effect pass')
    engine = re.search(r'\bdrawTroopActions\s*\(\s*(\w+)\s*\)\s*\{', src)[1]
    return replace_one(src, r"""(if\s*\(\s*(\w+)\.type\s*===\s*['"]projectile['"]\s*&&\s*\2\.volley\s*\)\s*\{)\s*volleyShafts\s*\([^}]+?\}\s*\)\s*;?\s*(?=\}\s*else)""",
                       lambda m: m[1] + '\n        drawGoldenRain(this,' + engine + ',' + m[2] + ');\n      ',
                       '3D volley branch')


def battle(src):
    src = replace_one(src, r"""(if\s*\(\s*(\w+)\.type\s*===\s*['"]projectile['"]\s*&&\s*\2\.volley\s*\)\s*\{)[^{}]*?volleyShafts\s*\([^}]+?\}\s*\)\s*;?\s*ctx\.stroke\(\)\s*;?\s*(?=\}\s*else)""",
                      lambda m: m[1] + '\n        drawGoldenRainCanvas(ctx,this,' + m[2] + ');\n      ',
                      'canvas volley branch')

    def spawn(m):
        # Only the visual object changes. Keep the original event clock, target,
        # sound, buffs, cooldowns and every call to actionHit.
        section = m[0]
        section = replace_one(section, r'(\bconst\s+offset\s*=\s*)([^;]+);',
                              lambda x: x[1] + "volley && kind==='arrow' ? 0 : " + x[2] + ';',
                              'launch offset')
        return replace_one(section, r'(\bconst\s+duration\s*=\s*)([^;]+);',
                           lambda x: x[1] + "volley && kind==='arrow' ? 1.5 : " + x[2] + ';',
                           'projectile visual lifetime')

    return replace_one(src, r"""\bspawnProjectile\s*\(\s*attacker\s*,\s*target\s*,[^(){}]*\bvolley[^(){}]*\)\s*\{.*?this\.effects\.push\(\s*\{\s*type:\s*['"]projectile['"]""", spawn, 'projectile factory')


def build(root, make_zip=False):
    def read(name):
        return (root / name).read_text(encoding='utf-8')
    fx = SCRIPT.read_bytes().replace(b'\r\n', b'\n')
    build_id = '159-' + hashlib.sha256(fx + Path(__file__).read_bytes().replace(b'\r\n', b'\n')).hexdigest()[:12]
    if BASE not in read('index.html') or BASE not in read('service-worker.js'):
        raise ValueError('Expected Great Heroes War ' + BASE)
    changes = {'src/golden-rain.js': fx}
    for name, change, symbol in [('src/live-3d.js', renderer, 'drawGoldenRain'),
                                  ('src/battle.js', battle, 'drawGoldenRainCanvas')]:
        source = change(read(name))
        source = "import {" + symbol + "} from './golden-rain.js?build=" + build_id + "';\n" + source
        changes[name] = source.encode()
    sw = replace_one(read('service-worker.js'), r'\b(?:const|let|var)\s+APP_SHELL\s*=\s*\[',
                     lambda m: m[0] + "\n  './src/golden-rain.js?build=" + build_id + "',", 'offline cache')
    changes['service-worker.js'] = sw.encode()
    for f in root.rglob('*'):
        if f.is_file() and f.suffix in {'.html','.js','.css','.webmanifest'}:
            name = f.relative_to(root).as_posix()
            data = changes[name] if name in changes else f.read_bytes()
            if BASE.encode() in data:
                changes[name] = data.replace(BASE.encode(), build_id.encode())
    for name in ['src/golden-rain.js','src/live-3d.js','src/battle.js','service-worker.js']:
        subprocess.run(['node', '--input-type=module', '--check'],input=changes[name],check=True)
    for name,data in changes.items():
        (root / name).write_bytes(data)
    print(f'Great Heroes War {build_id}: Black Rain, 49 arrows, Golden Fan lighting')
    if make_zip:
        path = root/WEB
        with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as out:
            for f in sorted(root.rglob('*')):
                if f.is_file() and f != path and f.name != 'pages-release.json':
                    out.write(f,f.relative_to(root).as_posix())
        with zipfile.ZipFile(path) as z:
            assert z.testzip() is None
            assert z.read('src/golden-rain.js') == fx
        print(f'{WEB} verified: {path.stat().st_size} bytes')
    return build_id


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root',type=Path)
    parser.add_argument('--zip',action='store_true')
    args = parser.parse_args()
    build(args.root, args.zip)

