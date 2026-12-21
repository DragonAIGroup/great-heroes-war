"""Apply Great Heroes War upgrades to the verified v162 web or embedded release."""
import argparse, hashlib, json, re, subprocess, zipfile
from pathlib import Path
import oda, levels, collection, formation

HERE = Path(__file__).resolve().parent
VERSION = (HERE/'VERSION').read_text(encoding='utf8').strip()
assert VERSION.isdecimal()
WEB = f'Great_Heroes_War_Web_v{VERSION}.zip'
ANCHORS = {
    'app': 'function renderDeckBuilder(',
    'art': 'function buildFace(card,side,printing,art,crop)',
    'data': 'function legalizeDeckIds(',
    'battle': 'class BattleEngine',
    'conquest': 'function conquestInterface(',
    'conquestLogic': 'function isConquestAiTeamLegal('
}

def patch(parts):
    subprocess.run(['node',HERE/'check-levels.cjs'],check=True)
    for feature in (oda,levels,collection,formation):
        feature.patch(parts)
    assert parts['app'].count('VS Wireless') == 1
    for k in ('html','app','data'):
        parts[k]=parts[k].replace('VS Wireless','VS Local').replace('Wireless Battle','Local Battle')
    assert parts['html'].count('</head>')==1
    parts['html']=parts['html'].replace('</head>', f'<style id="ghw{VERSION}-ui">\n'+parts['css']+'\n</style>\n</head>')
    bios=json.loads((HERE/'biographies.json').read_text(encoding='utf8'))
    assert len(bios)==663
    for name,record in bios.items():
        assert len(record['p'])==2 and all(len(s)>55 for s in record['p']),name
        assert record['links'] and all(l['url'].startswith('https://') and l['title'] for l in record['links']),name
    blob=json.dumps(bios,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    # Independent of display name, translated card number and alternate art.
    init="""
{
  const biographies = """+blob+""";
  for(const card of COMMANDERS){
    const entry=biographies[card.bioResearchedName || card.name];
    if(entry){card.longBio=entry.p;card.bioLinks=entry.links;}
  }
}
"""
    anchor='\nreturn {FACTIONS:FACTIONS'
    src=parts['data']
    parts['data']=src.replace(anchor,init+anchor) if anchor in src else src+'\n'+init
    for key in ANCHORS:
        subprocess.run(['node','--input-type=module','--check'],input=parts[key].encode(),check=True)

def build(root,make_zip=False):
    tag=VERSION+'-'+hashlib.sha256(b''.join(f.read_bytes() for f in sorted(HERE.iterdir()) if f.is_file())).hexdigest()[:12]
    paths={'html':root/'index.html'}
    base=re.search(rb'162-[a-f0-9]{12}',paths['html'].read_bytes())[0]
    if base not in (root/'service-worker.js').read_bytes(): raise ValueError('Wrong service worker')
    files=list((root/'src').rglob('*.js'))
    for key,anchor in ANCHORS.items():
        matches=[f for f in files if anchor.encode() in f.read_bytes()]
        if len(matches)!=1: raise ValueError(f'{key} matched {matches}')
        paths[key]=matches[0]
    assert len(set(paths.values()))==len(paths)
    parts={key:p.read_text(encoding='utf8') for key,p in paths.items()}
    parts['css']=''
    patch(parts)
    for k,p in paths.items():p.write_bytes(parts[k].encode())
    for f in root.rglob('*'):
        if f.is_file() and f.suffix in {'.html','.js','.css','.webmanifest'}:
            data=f.read_bytes()
            if base in data:f.write_bytes(data.replace(base,tag.encode()))
    subprocess.run(['node','--input-type=module','--check'],input=(root/'service-worker.js').read_bytes(),check=True)
    # Load the real ES module graph, verifying the entire roster and data patches.
    test=(HERE/'verify.mjs').read_text(encoding='utf8')
    subprocess.run(['node','--input-type=module','-',paths['data'].resolve().as_uri()],
        input=test.encode(),check=True)
    if make_zip:
        with zipfile.ZipFile(root/WEB,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
            for f in sorted(root.rglob('*')):
                if f.is_file() and f.name!='pages-release.json' and not f.name.startswith('Great_Heroes_War_Web_v'):
                    z.write(f,f.relative_to(root).as_posix())
        with zipfile.ZipFile(root/WEB) as z:
            assert z.testzip() is None
            for f in paths.values():assert z.read(f.relative_to(root).as_posix())==f.read_bytes()
    print('Great Heroes War',tag,'Library, formation, progression and Oda Clan')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root',type=Path)
    parser.add_argument('--zip',action='store_true')
    args=parser.parse_args()
    build(args.root,args.zip)
