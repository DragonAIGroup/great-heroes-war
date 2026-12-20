"""Apply live formation footprints to the v160 command board."""
import argparse, hashlib, re, subprocess, zipfile
from pathlib import Path

HERE=Path(__file__).resolve().parent
WEB='Great_Heroes_War_Web_v161.zip'

def code(name):
    return (HERE/name).read_text(encoding='utf8').rstrip()+'\n'

def change(src,old,new):
    if src.count(old)!=1:
        raise ValueError(f'Expected a single v160 anchor {old!r}, got {src.count(old)}')
    return src.replace(old,new,1)

def replace_range(src,start,end,new):
    first=src.index(start)
    last=src.index(end,first+len(start))
    return src[:first]+new+src[last:]

def battle(src):
    imported=re.search(r'\bLiveBattle3DRenderer\s*,\s*formationLayout\b',src)
    if not imported:
        raise ValueError('Missing formation imports')
    src=src[:imported.start()]+'LIVE_SCENE_SCALE,'+src[imported.start():]
    src=replace_range(src,'      const cardScale=this.commandLayout().scale;', '      // Respawn markers',
        """      const exactCardHit=cardPoint && Math.abs(p.x-cardPoint.x)<=cardPoint.w/2 &&
        Math.abs(p.y-cardPoint.y)<=cardPoint.h/2;

""")
    src=change(src,'if (!exactCardHit && active?.alive && this.directionControlHit(active, p, e.pointerType)) {',
        """if (active?.alive && (!exactCardHit || cardHit===active) &&
          this.directionControlHit(active,p,e.pointerType,exactCardHit)) {""")
    src=replace_range(src,'  commandLayout() {','  fallbackPan(){',code('commands.js')+'\n')
    src=replace_range(src,'    const uiScale=clamp(Math.sqrt(scale.x*scale.y),1,layout.compact',
        '    const rightX=-sin,rightY=cos;',"""    const uiScale=Math.min(clamp(Math.sqrt(scale.x*scale.y),1,1.5),Math.min(card.w,card.h)/24);
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const cardEdgeDistance=Math.min(card.w/2/Math.max(Math.abs(cos),COLLISION_EPSILON),
                                    card.h/2/Math.max(Math.abs(sin),COLLISION_EPSILON));
    const halfLength=5.5*uiScale,halfWidth=4.5*uiScale;
    const outside=cardEdgeDistance+9*uiScale;
    const x=card.x+cos*outside,y=card.y+sin*outside,r=7*uiScale;
    // Don't hide the direction handle underneath the next general.
    const inset=x<r || x>layout.w-r || y<66+r || y>layout.h-68-r ||
      [...layout.points.values()].some(q=>q!==card&&Math.abs(x-q.x)<q.w/2+r&&Math.abs(y-q.y)<q.h/2+r);
    const centerDistance=inset?cardEdgeDistance-r:outside;
    const centerX=card.x+cos*centerDistance,centerY=card.y+sin*centerDistance;
""")
    src=change(src,'      uiScale,\n      centerX,','      uiScale,inset,\n      centerX,')
    src=change(src,"directionControlHit(u, p, pointerType='mouse') {","directionControlHit(u, p, pointerType='mouse',onCard=false) {")
    src=change(src,'    return cssDistance<=(touch?27:15);',"""    if(onCard)return g.inset && Math.hypot(p.x-g.centerX,p.y-g.centerY)<=4.75*g.uiScale;
    return cssDistance<=(touch?16:10);""")
    src=change(src,'    alive.sort((a,b)=>center(a).y-center(b).y).forEach(u=>this.drawUnit(u,layout));',
        """    const labels=this.commandLabels(alive,layout,active);
    alive.sort((a,b)=>center(a).y-center(b).y).forEach(u=>this.drawUnit(u,layout,labels.get(u.id)));""")
    src=change(src,'if(Math.hypot(card.x-u.x,card.y-u.y)>CARD_SPRITE_WIDTH/2){',
         'if(Math.abs(card.x-u.x)>card.w/2 || Math.abs(card.y-u.y)>card.h/2){')
    src=replace_range(src,"    ctx.fillRect(-58, -preview.labelYOffset, 116, 20);","    ctx.restore();","")
    return replace_range(src,'  drawUnit(u,layout=this.commandLayout()) {','  drawSelectedDirectionControl(u) {',code('cards.js')+'\n')

def build(root,make_zip):
    data=lambda name:(root/name).read_text(encoding='utf8')
    base=re.search(r'160-[a-f0-9]{12}',data('index.html'))[0]
    if base not in data('service-worker.js') or not (root/'src/matchlock.js').exists():
        raise ValueError('Expected Matchlock v160')
    digest=hashlib.sha256(''.join(code(n) for n in ('build.py','commands.js','layout.js','cards.js')).encode()).hexdigest()
    tag='161-'+digest[:12]
    layout,=[p for p in (root/'src').rglob('*.js') if b'function layoutCommandCards(' in p.read_bytes()]
    layout.write_bytes(code('layout.js').encode())
    (root/'src/battle.js').write_bytes(battle(data('src/battle.js')).encode())
    for file in root.rglob('*'):
        if file.is_file() and file.suffix in {'.html','.js','.css','.webmanifest'}:
            original=file.read_bytes()
            if base.encode() in original:
                file.write_bytes(original.replace(base.encode(),tag.encode()))
    for file in (layout,root/'src/battle.js',root/'service-worker.js'):
        subprocess.run(['node','--input-type=module','--check'],input=file.read_bytes(),check=True)
    if make_zip:
        with zipfile.ZipFile(root/WEB,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
            for file in sorted(root.rglob('*')):
                if file.is_file() and file.name!='pages-release.json' and not file.name.startswith('Great_Heroes_War_Web_v'):
                    archive.write(file,file.relative_to(root).as_posix())
        with zipfile.ZipFile(root/WEB) as verify:
            assert verify.testzip() is None
            assert verify.read('src/battle.js')==(root/'src/battle.js').read_bytes()
            assert {'src/matchlock.js','src/golden-rain.js'}<=set(verify.namelist())
    print('Great Heroes War',tag,'command board',layout.name)
    return tag

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path)
    p.add_argument('--zip',action='store_true')
    options=p.parse_args()
    build(options.root,options.zip)
