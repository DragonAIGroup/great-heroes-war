"""Apply Matchlock to the v159 Golden Rain staging directory."""
from pathlib import Path
import argparse
import hashlib
import subprocess
import zipfile

BASE = "159-b83442e4b8f6"
SCRIPT = Path(__file__).with_name("matchlock.js")
WEB = "Great_Heroes_War_Web_v160.zip"


def change(src, old, new):
    if src.count(old) != 1:
        raise ValueError(f"Expected one v159 anchor {old!r}, found {src.count(old)}")
    return src.replace(old, new, 1)


def renderer(src):
    src = change(src, "const troopRenderer=!loneBoss && this.troops[troop];",
                 """const troopRenderer=!loneBoss && this.troops[troop];
    const fireBand=troop==='gun' && !loneBoss ? matchlockPoses(engine,unit) : null;""")
    src = change(src, "troopRenderer.instances.push(soldier);",
                 """if(fireBand)fireBand(soldier,row,column);
        troopRenderer.instances.push(soldier);""")
    return change(src, "if(e.type==='projectile'&&e.volley){",
                  """if(e.type==='matchlock'){
        drawMatchlock(this,engine,e);
      }else if(e.type==='projectile'&&e.volley){""")


def battle(src):
    # Hook only the existing, successful troop volley callbacks, preserving
    # the actual engine clocks, hit, penetration and cooldown logic.
    src = change(src, "this.spawnProjectile(u, target, 'bullet');",
                 "this.spawnProjectile(u,target,'bullet','gun',false,u.card?.bossModel?null:i%5);")
    src = change(src, "sound=kind==='arrow'?'bow':'gun',volley=false) {",
                 "sound=kind==='arrow'?'bow':'gun',volley=false,gunGroup=null) {")
    src = change(src, "    battleSound(sound);", """    battleSound(sound);
    if(gunGroup!==null && kind==='bullet' && sound==='gun'){
      const aim=Math.atan2(target.y-attacker.y,target.x-attacker.x);
      const duration=1.04;
      this.matchlockSequence=(this.matchlockSequence||0)+1;
      this.effects.push({
        type:'matchlock',shotId:this.matchlockSequence,group:gunGroup,
        gunSlot:attacker.teamSlot,gunSide:attacker.side,
        startX:attacker.x,startY:attacker.y,endX:target.x,endY:target.y,
        facing:Number.isFinite(attacker.facing)?attacker.facing:aim,aim,
        dodging:attacker.dodgeTimer>0,dodge:.635*.34*Math.sin(Math.PI*(attacker.dodgeTimer||0)/.3),
        duration,time:duration,progress:0
      });
      return;
    }""")
    src = change(src, "if(effect.type==='projectile' && effect.volley){",
                 """if(effect.type==='matchlock'){
        drawMatchlockCanvas(ctx,this,effect);
      } else if(effect.type==='projectile' && effect.volley){""")
    src = change(src, "if (effect.type === 'projectile') {",
                 """if (effect.type === 'matchlock') {
        drawMatchlockCanvas(ctx,this,effect,true);
      } else if (effect.type === 'projectile') {""")
    src = change(src, "for(const e of this.effects)if(e.type==='slash' && e.duration>0)",
                 "for(const e of this.effects)if((e.type==='slash'||e.type==='matchlock') && e.duration>0)")
    src = change(src, "const previousCuts=new Map(",
                 """const previousShots=new Map(this.effects.filter(e=>e.type==='matchlock').map(e=>[e.shotId,e]));
    const previousCuts=new Map(""")
    src = change(src, "if(Number.isFinite(copy.facing))copy.facing=-Number(copy.facing);",
                 """if(Number.isFinite(copy.facing))copy.facing=-Number(copy.facing);
      if(copy.type==='matchlock'){
        copy.aim=-copy.aim;
        copy.gunSide=localSide(copy.gunSide);
        copy.dodge=-copy.dodge;
        const previous=previousShots.get(copy.shotId);
        if(previous&&previous.progress>copy.progress){
          copy.progress=previous.progress;
          copy.time=previous.time;
        }
      }""")
    return change(src, "if(e.type==='projectile')battleSound(e.kind==='arrow'?'bow':'gun');",
                  """if(e.type==='matchlock'&&!previousShots.has(e.shotId)&&e.progress*e.duration<.3)battleSound('gun');
      if(e.type==='projectile')battleSound(e.kind==='arrow'?'bow':'gun');""")


def build(root, make_zip=False):
    def read(path):
        return (root / path).read_text(encoding='utf-8')
    fx = SCRIPT.read_bytes().replace(b'\r\n', b'\n')
    tag = '160-' + hashlib.sha256(fx + Path(__file__).read_bytes().replace(b'\r\n',b'\n')).hexdigest()[:12]
    if BASE not in read('index.html') or BASE not in read('service-worker.js'):
        raise ValueError("Expected v159 with Golden Rain")
    updates = {'src/matchlock.js':fx}
    for name, patch, symbols in (('src/live-3d.js',renderer,'matchlockPoses,drawMatchlock'),
                                 ('src/battle.js',battle,'drawMatchlockCanvas')):
        body = patch(read(name))
        updates[name] = ("import {"+symbols+"} from './matchlock.js?build="+tag+"';\n"+body).encode()
    sw = change(read('service-worker.js'),"'./src/golden-rain.js?build="+BASE+"',",
                "'./src/matchlock.js?build="+tag+"',\n  './src/golden-rain.js?build="+BASE+"',")
    updates['service-worker.js']=sw.encode()
    for file in root.rglob('*'):
        if file.is_file() and file.suffix in {'.html','.js','.css','.webmanifest'}:
            name=file.relative_to(root).as_posix()
            data=updates[name] if name in updates else file.read_bytes()
            if BASE.encode() in data:
                updates[name]=data.replace(BASE.encode(),tag.encode())
    for name in ('src/matchlock.js','src/live-3d.js','src/battle.js','service-worker.js'):
        subprocess.run(['node','--input-type=module','--check'],input=updates[name],check=True)
    for name,data in updates.items():
        (root/name).write_bytes(data)
    print('Great Heroes War',tag,'Matchlock + Golden Rain')
    if make_zip:
        path=root/WEB
        with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
            for file in sorted(root.rglob('*')):
                if file.is_file() and file.name not in ('pages-release.json',WEB,'Great_Heroes_War_Web_v159.zip'):
                    archive.write(file,file.relative_to(root).as_posix())
        with zipfile.ZipFile(path) as verify:
            assert verify.testzip() is None and verify.read('src/matchlock.js')==fx
            assert 'src/golden-rain.js' in verify.namelist()
        print(WEB,'verified:',path.stat().st_size,'bytes')
    return tag


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path)
    p.add_argument('--zip',action='store_true')
    options=p.parse_args()
    build(options.root,options.zip)

