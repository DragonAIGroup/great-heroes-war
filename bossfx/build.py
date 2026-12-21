"""Apply Great Heroes War v162 boss effects to the existing v161 sources."""
import argparse, hashlib, re, subprocess, zipfile
from pathlib import Path
import canvas

HERE=Path(__file__).resolve().parent
WEB='Great_Heroes_War_Web_v162.zip'

def code(name):
    return (HERE/name).read_text(encoding='utf8').strip()+'\n'

def change(src,old,new):
    if src.count(old)!=1:
        raise ValueError(f'Expected a single v161 anchor {old!r}, got {src.count(old)}')
    return src.replace(old,new,1)

def battle(src):
    # Keep the effects attached to the original action cues. No second attack,
    # aim lookup, extra hit, timed callback or new cooldown.
    src=change(src,"type: 'slash', slashId: ++this.slashSequence, windup,",
        """type: 'slash', slashId: ++this.slashSequence, windup,
      ...(attacker.card?.bossModel==='ganryu' ? {emberWake:true} : {}),""")
    src=change(src,"type:'voidTrail',startX:oldPoint.x,",
        """type:'voidTrail',
      ...(unit.card?.bossModel==='tattered-wanderer' ? {
        phantomEcho:true,facing:unit.facing,echoId:this.echoSequence=(this.echoSequence||0)+1
      } : {}),
      startX:oldPoint.x,""")
    src=change(src,"""    this.spawnImpactEffect(oldPoint,'rgba(157, 112, 255, 0.8)');
    this.spawnImpactEffect(unit,'rgba(225, 204, 255, 0.98)');""","""    if(unit.card?.bossModel!=='tattered-wanderer'){
      this.spawnImpactEffect(oldPoint,'rgba(157, 112, 255, 0.8)');
      this.spawnImpactEffect(unit,'rgba(225, 204, 255, 0.98)');
    }""")
    src=change(src,"    this.spawnImpactEffect(target, impactColor, troop==='sword');",
        """    const model=attacker.card?.bossModel;
    const special=label==='Circular sword slash' && (model==='ganryu' ||
      (model==='tattered-wanderer' && this.effects.some(e=>e.phantomEcho && !e.progress && e.endX===attacker.x && e.endY===attacker.y)));
    this.spawnImpactEffect(target,special?(model==='ganryu'?'#ffb83d':'#be9aff'):impactColor,troop==='sword',special);""")
    src=change(src,"bladeContact=false) {","bladeContact=false,bossSpark=false) {")
    src=change(src,"type: 'impact', bladeContact,","type: 'impact', bladeContact,...(bossSpark?{bossSpark:true}:{}),")
    src=change(src,"(e.type==='slash'||e.type==='matchlock') && e.duration>0",
              "(e.type==='slash'||e.type==='matchlock'||e.phantomEcho) && e.duration>0")
    src=change(src,"    const previousCuts=new Map(",
              """    const previousEchoes=new Map(this.effects.filter(e=>e.phantomEcho).map(e=>[e.echoId,e]));
    const previousCuts=new Map(""")
    src=change(src,"      if(copy.type==='matchlock'){","""      if(copy.phantomEcho){
        const old=previousEchoes.get(copy.echoId);
        if(old && old.progress>copy.progress){copy.progress=old.progress;copy.time=old.time;}
      }
      if(copy.type==='matchlock'){""")
    return canvas.battle(src)

def troops(src):
    # Shared artist mesh and GPU palette. Keep per-echo light in the existing
    # instance tint. The fragment shader skips texture sampling during this pass.
    src=change(src,"      varying vec3 base, accent;","""      varying vec3 base, accent;
      varying float rim;""")
    src=change(src,"        vec3 N=normalize(basis*n);","""        vec3 N=normalize(basis*n);
        vec3 view=vec3(camera[0][3],camera[1][3],camera[2][3]);
        float edgeFactor=1.-min(1.,abs(dot(N,view)));
        rim=edgeFactor*edgeFactor*edgeFactor;""")
    src=change(src,"      varying vec3 base,accent;","""      varying vec3 base,accent;
      uniform float echoPass;
      varying float rim;""")
    src=change(src,"        vec3 albedo=mix(base,texture2D(colorMap,texCoord).rgb,textured);",
        """        if(echoPass>.5){
          gl_FragColor=vec4(accent*(.60+1.75*rim)*(.67+.50*light),accent.b*.69);
          return;
        }
        vec3 albedo=mix(base,texture2D(colorMap,texCoord).rgb,textured);""")
    src=change(src,"'joints[0]','colorMap','textured'","'joints[0]','colorMap','textured','echoPass'")
    src=change(src,"  draw(camera) {","""  drawEchoes(camera) {
    if(!this.echoes?.length)return;
    const gl=this.gl;
    const troops=this.instances;
    this.instances=this.echoes;
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    try{this.draw(camera,true)}
    finally{
      this.instances=troops;
      gl.depthMask(true);gl.disable(gl.BLEND);
    }
  }

  draw(camera,echo=false) {""")
    return change(src,"    gl.uniform1i(u.colorMap,0);","""    gl.uniform1i(u.colorMap,0);
    gl.uniform1f(u.echoPass,echo?1:0);""")

def renderer(src):
    src=change(src,"const bossLayout=Object.freeze(",code('phantom.js')+"\nconst bossLayout=Object.freeze(")
    src=change(src,"}else if(e.type==='impact'){","""}else if(e.type==='impact' && e.bossSpark){
        // The normal block burst sits above the silhouettes. Put these hits at sword height.
        const m=this.crescents.mesh;
        m.reserve(12*6);
        m.height=engine.canvas.height;m.y=e.y;m.radius=13;m.x=world(e.x,e.y)[0];m.rx=13*13.4/Math.max(1,engine.fieldWidth());
        const color=e.color==='#ffb83d'?0xff8014:0xa179ff;
        for(let i=0;i<12;i++){
          const a=i*2.39996,dx=Math.cos(a),dz=Math.sin(a);
          const h=.08+.27*(i*.382%1),r=.22+t*(.62+.27*Math.sin(i*71));
          for(const sign of [-1,1]){
            m.vertex(dx*(r-.41),.14+h*(t-.27),dz*(r-.41),color,0,0);
            m.vertex(dx*r,.14+h*t,dz*r,0xfffafa,1-t,.35);
            m.vertex(dx*r-sign*dz*.055,.14+h*t+.01,dz*r+sign*dx*.055,color,.9*(1-t),.31);
          }
        }
      }else if(e.type==='impact'){""")
    src=change(src,"}else if(e.type==='voidTrail'){","""}else if(e.type==='voidTrail' && e.phantomEcho){
        appendPhantomEcho(this,engine,e);
      }else if(e.type==='voidTrail'){""")
    src=change(src,"} else if(effect.type==='voidTrail'){","} else if(effect.type==='voidTrail' && !effect.phantomEcho){")
    return change(src,"    for(const renderer of troops)renderer.draw(this.viewProjection);",
        """    for(const renderer of troops)renderer.draw(this.viewProjection);
    this.bossRenderers.get('wf-event-musashi-boss')?.drawEchoes(this.viewProjection);""")

def crescent(src):
    src=change(src,'const stride = 7;',code('ember.js')+'\nconst stride = 7;')
    src=change(src,'profile,alpha,wave,steps,t) {','profile,alpha,wave,steps,t,coil=false) {')
    src=change(src,"""      const r=radius+wave*sin(3*a+4*t)*.055;
      const y=height+rise*(2*u-1)+wave*.08*cos(2*a-5*t);""","""      let r=radius+wave*sin(3*a+4*t)*.055;
      let y=height+rise*(2*u-1)+wave*.08*cos(2*a-5*t);
      if(coil){
        const endFade=sin(Math.PI*u)*saturate(span);
        r+=.085*sin(10*u-t*22)*endFade;
        y+=.146*sin(9*u-t*15)*endFade;
      }""")
    src=change(src,'  spray(x,y,z,age) {','  spray(x,y,z,age,fire=false) {')
    a=src.index("    for(const s of sparks) {")
    b=src.index("  append(scene,engine,e) {",a)
    src=src[:a]+src[a:b].replace('s.color','color').replace("      if(by<=.015)continue;","""      if(by<=.015)continue;
      const color=fire?(s.glow?0xff5a00:0xffd34a):s.color;""")+src[b:]
    src=change(src,'    this.reserve(8192);',"""    // The fire coil, flames and their embers use this same draw call.
    const fire=!!e.emberWake;
    this.reserve(fire?14400:8192);""")
    src=change(src,'TROOP_SCALE,blade,opacity,.36,52,t);','TROOP_SCALE,fire?emberBlade:blade,opacity,.36,52,t);')
    src=change(src,'.021,.014,glints,opacity*','.021,.014,fire?emberGlints:glints,opacity*')
    src=change(src,'      this.star(cos(tip),.42*TROOP_SCALE',"""      if(fire)appendEmberWake(this,tip,span,opacity,t);
      else this.star(cos(tip),.42*TROOP_SCALE""")
    src=change(src,'this.spray(x,.24*TROOP_SCALE,z,t-.258);','this.spray(x,.24*TROOP_SCALE,z,t-.258,fire);')
    src=change(src,'z,.54,0xc2efff,flash,.42);','z,.54,fire?0xffb229:0xc2efff,flash,.42);')
    return canvas.crescent(src)

def build(root,make_zip):
    base=re.search(r'161-[a-f0-9]{12}',(root/'index.html').read_text(encoding='utf8'))[0]
    if base.encode() not in (root/'service-worker.js').read_bytes():
        raise ValueError('Expected v161 service worker')
    tag='162-'+hashlib.sha256(''.join(code(n) for n in ('build.py','canvas.py','ember.js','phantom.js')).encode()).hexdigest()[:12]
    files=list((root/'src').rglob('*.js'))
    edits={}
    for anchor,edit in [(b'class SilverCrescentMesh',crescent),(b'class TroopRenderer',troops),
                        (b'class LiveBattle3DRenderer',renderer),(b'class BattleEngine',battle)]:
        target,=[p for p in files if anchor in p.read_bytes()]
        src=edits.get(target) or target.read_text(encoding='utf8')
        edits[target]=edit(src)
    for target,content in edits.items():
        target.write_bytes(content.encode())
    for file in root.rglob('*'):
        if file.is_file() and file.suffix in {'.html','.js','.css','.webmanifest'}:
            data=file.read_bytes()
            if base.encode() in data:
                file.write_bytes(data.replace(base.encode(),tag.encode()))
    for file in [*edits,root/'service-worker.js']:
        subprocess.run(['node','--input-type=module','--check'],input=file.read_bytes(),check=True)
    if make_zip:
        with zipfile.ZipFile(root/WEB,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
            for f in sorted(root.rglob('*')):
                if f.is_file() and f.name!='pages-release.json' and not f.name.startswith('Great_Heroes_War_Web_v'):
                    z.write(f,f.relative_to(root).as_posix())
        with zipfile.ZipFile(root/WEB) as z:
            assert z.testzip() is None
            for f in edits:assert z.read(f.relative_to(root).as_posix())==f.read_bytes()
    print('Great Heroes War',tag,'Phantom Echo and Ember Wake')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root',type=Path)
    parser.add_argument('--zip',action='store_true')
    args=parser.parse_args()
    build(args.root,args.zip)
