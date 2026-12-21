"""Canvas fallback and board visuals for the two boss cues."""


def _once(src, old, new):
    if src.count(old) != 1:
        raise ValueError('Missing or ambiguous Canvas anchor: ' + old)
    return src.replace(old, new, 1)


def crescent(src):
    # Preserve the existing projected radii and angle of the moving sword edge.
    src = _once(src, "ctx.shadowColor='#56bdff';ctx.shadowBlur=8*p.scale;",
                "ctx.shadowColor=e.emberWake?'#ff490b':'#56bdff';ctx.shadowBlur=8*p.scale;")
    src = _once(src, "for(const [radius,width,color] of [[1,.24,",
                """const fire=[[1,.24,'rgba(255,73,7,.85)'],[1,.06,'#fffcbd'],[.91,.024,'#ffb42a'],[.83,.016,'#ff6d18']];
  for(const [radius,width,color] of e.emberWake?fire:[[1,.24,""")
    return _once(src, "ctx.fillStyle='#fff';ctx.translate(cos(tip),sin(tip));", """if(e.emberWake){
    const t=e.progress*e.duration;
    for(const [width,color] of [[.08,'#ff550b'],[.028,'#ffdd56']]){
      ctx.beginPath();ctx.lineWidth=width;ctx.strokeStyle=color;
      for(let i=0;i<=60;i++){
        const u=i/60,a=tip-span*(1-u),r=1-(.08+.115*sin(10*u-22*t))*sin(Math.PI*u);
        ctx.lineTo(cos(a)*r,sin(a)*r);
      }
      ctx.stroke();
    }
    ctx.fillStyle='#ffe184';ctx.shadowBlur=0;
    for(let i=1;i<=20;i++){
      const u=i/21,a=tip-span*(1-u),drift=(i*.618+t*2)%1;
      ctx.beginPath();ctx.arc(cos(a)*(1+drift*.09),sin(a)*(1+drift*.09)-drift*.22,.021*(1-drift),0,TAU);ctx.fill();
    }
  }
  ctx.fillStyle='#fff';ctx.translate(cos(tip),sin(tip));""")


_ECHO = """  drawPhantomEcho(ctx,e,board=false) {
    // Mask the actual Musashi sprite on a small reusable surface so the
    // spectral tint never affects a general or the terrain under the trail.
    if(!this.echoStamp){
      const sheet=document.createElement('canvas');sheet.width=sheet.height=100;
      this.echoStamp=sheet.getContext('2d');
    }
    const stamp=this.echoStamp;
    const unit={card:{id:'wf-event-musashi-boss',bossModel:'tattered-wanderer'}};
    const yaw=e.facing||0,s=e.progress*e.duration,scale=soldierModelScale(unit.card);
    for(let i=0;i<5;i++){
      const f=.189*i,at={x:e.startX+(e.endX-e.startX)*f,y:e.startY+(e.endY-e.startY)*f};
      const k=clamp((s-f*.064+.01)/.034,0,1)*clamp((.29+.078*f-s)/(.125+.018*f),0,1);
      if(!k)continue;
      const p=board?at:this.liveProjection(at),r=board?.91:p.scale*scale;
      const c=i%2?'#9872ff':'#d6caff';
      ctx.save();ctx.translate(p.x,p.y);ctx.scale(r,r);
      ctx.globalAlpha=k*(.76-i*.06);ctx.shadowColor=c;ctx.shadowBlur=4;
      ctx.strokeStyle=c;ctx.lineWidth=1.5;
      ctx.beginPath();ctx.ellipse(0,6,10+4*e.progress,3.5,0,i-s*7,i-s*7+4.87);ctx.stroke();
      if(stamp){
        stamp.clearRect(0,0,100,100);stamp.save();stamp.translate(50,66);
        const pose={clip:'Run',phase:.05+.087*i+.32*s,spread:0,yaw};
        drawModelSoldier(stamp,'sword',unit,2,pose,Math.cos(yaw)<0?-1:1,0);
        stamp.globalCompositeOperation='source-atop';stamp.globalAlpha=.78;
        stamp.fillStyle=c;stamp.fillRect(-50,-66,100,100);stamp.restore();
        ctx.drawImage(stamp.canvas,-25,-33,50,50);
      }
      ctx.restore();
    }
  }

"""


def battle(src):
    src = _once(src,'  renderSpectacleEffects() {',_ECHO+'  renderSpectacleEffects() {')
    for branch,board in (("else if(effect.type==='voidTrail'){",'false'),
                         ("else if (effect.type === 'voidTrail') {",'true')):
        src = _once(src,branch,"""else if(effect.type==='voidTrail' && effect.phantomEcho){
        this.drawPhantomEcho(ctx,effect,"""+board+""");
      } """+branch)
    src = _once(src,'ctx.fillStyle=effect.fill||SWORD_SLASH_TUNING.fill;',
                "ctx.fillStyle=effect.emberWake?'rgba(255,118,23,.10)':effect.fill||SWORD_SLASH_TUNING.fill;")
    src = _once(src,'ctx.strokeStyle = effect.color||SWORD_SLASH_TUNING.color;',
                "ctx.strokeStyle = effect.emberWake?'#ff8a24':effect.color||SWORD_SLASH_TUNING.color;")
    src = _once(src,'ctx.shadowColor=effect.color||SWORD_SLASH_TUNING.color;ctx.shadowBlur=9;',
                'ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=9;')
    ring='ctx.beginPath();ctx.arc(0,0,radius*.82,0,Math.PI*2);ctx.stroke();'
    return _once(src,ring,ring+"""
        if(effect.emberWake){
          ctx.strokeStyle='#fff6ab';ctx.lineWidth=2.5;
          ctx.beginPath();ctx.arc(0,0,radius,-2.5,0);ctx.stroke();
          ctx.fillStyle='#fff4a2';ctx.beginPath();ctx.arc(radius,0,4,0,Math.PI*2);ctx.fill();
        }""")
