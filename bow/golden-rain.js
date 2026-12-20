// Great Heroes War • Black Rain trajectories with Golden Fan lighting.
// This is a visual effect. One projectile is still one bow action, including in replays.
const tick = x => Math.max(0, Math.min(1, x));
function fade(x, lo, hi) {
  const t = tick((x - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
}
const mix = (a,b,t) => a+(b-a)*t;
const jitter = n => {const a=Math.sin(n*121.987+15.87)*4677.715;return a-Math.floor(a)};
const TAU = Math.PI*2;
const pitch = .635 * 4 / 7;
const rows = .34 * pitch, files = .31 * pitch;
const swarm = Array.from({length:49}, (_,i) => {
  const row=Math.floor(i/7)-3, col=i%7-3;
  const n=jitter(i+.125), v=jitter(i+.71), z=jitter(i+.3), a=jitter(i+.58);
  return {i,row,col,n,v,z,a,release:.4+(row+3)*.007+.006*n,land:1.29+(row+3)*.021+.051*z};
});

// Local coordinates are forward, across, height. The endpoints stay attached
// to the two formations even for reversed, diagonal and point-blank shots.
function rainPath(f,t,span,height) {
  const arc=4*t*(1-t);
  return [
    span*(t-.5)+f.row*rows+mix(.095,(f.v-.5)*.09,t)+arc*(.56*(f.v-.5)+.06*f.row),
    f.col*files+mix(.002,(f.a-.5)*.102,t)+arc*(.25*f.col/3+.24*(f.a-.5)),
    mix(height,.025+f.n*.11,t)+arc*(.88+.62*(f.n-.5)+.03*f.row)
  ];
}
const rgba = (x,a) => [(x>>16)/255,(x>>8&255)/255,(x&255)/255,a];
const gold=rgba(16753436,.54), white=rgba(16776175,.61), dark=rgba(1117718,1);
const wood=rgba(5907982,1), underside=rgba(2504008,1), steel=rgba(14808575,.98);
const ivory=rgba(16771793,1), dust=rgba(11240013,.92);
const plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const circles = [4,6,7,8,9,11].reduce((m,sides)=>{
  m[sides]=Array.from({length:sides+1},(_,i)=>[Math.cos(TAU*i/sides),Math.sin(TAU*i/sides)]);
  return m;
},{});

// Draw into the existing premultiplied-color effect pass. No textures,
// particle objects on the engine, per-arrow draw calls or extra game timers.
export function drawGoldenRain(renderer,engine,effect) {
  const start=renderer.boardToWorld(engine,{x:effect.startX,y:effect.startY},0);
  const end=renderer.boardToWorld(engine,{x:effect.endX,y:effect.endY},0);
  const dx=end[0]-start[0], dz=end[2]-start[2], span=Math.hypot(dx,dz);
  const yaw=Math.atan2(dz,dx), cs=Math.cos(yaw), sn=Math.sin(yaw);
  const cx=(start[0]+end[0])*.5, cz=(start[2]+end[2])*.5;
  const {tilt=50,zoom=.72}=renderer.cameraSettings||{};
  const ct=Math.cos(tilt*Math.PI/180), st=Math.sin(tilt*Math.PI/180);
  const size=1+1.08*(1-fade(zoom,.72,2.8));
  const height=(effect.launchHeight||.196)+.01;
  const time=.4+1.5*tick(effect.progress||0);
  const pos=(f,t)=>rainPath(f,t,span,height);
  const mesh=renderer.crescents.mesh;
  // One reserve per volley, preserving any earlier sword, spear and cavalry effects.
  mesh.reserve(48000);
  const data=mesh.data;
  let cursor=mesh.count*7;
  function vertex(p,color,gain=1) {
    data[cursor++]=cx+p[0]*cs-p[1]*sn;
    data[cursor++]=p[2];
    data[cursor++]=cz+p[0]*sn+p[1]*cs;
    data[cursor++]=color[0]*gain;
    data[cursor++]=color[1]*gain;
    data[cursor++]=color[2]*gain;
    data[cursor++]=Math.min(1,color[3]*gain);
  }
  function disc(p,rx,ry,color,alpha,sides=9,flat=false) {
    if(alpha<=.002)return;
    const ring=circles[sides];
    let last;
    for(let i=0;i<=sides;i++){
      const x=ring[i][0]*rx, y=ring[i][1]*ry;
      const q=flat?[p[0]+x,p[1]+y,p[2]]:[p[0]+cs*x-sn*st*y,p[1]-sn*x-cs*st*y,p[2]+ct*y];
      if(i){vertex(p,color,alpha);vertex(last,color,0);vertex(q,color,0)}
      last=q;
    }
  }
  function glow(p,r,color,a) {
    disc(p,r,r,color,a*.38);
    disc(p,.42*r,.42*r,color,a*.58);
    disc(p,.138*r,.138*r,white,a*.9,7);
  }
  function normal(dir) {
    const x=dir[0]*cs-dir[1]*sn,y=dir[2]*ct-(dir[0]*sn+dir[1]*cs)*st;
    const k=1/Math.max(.00001,Math.hypot(x,y));
    return [(-y*cs-x*sn*st)*k,(y*sn-x*cs*st)*k,x*ct*k];
  }
  // A ribbon can have several concentric light layers with the same spine.
  function trail(path,steps,layers,flat=false) {
    const points=Array.from({length:steps+1},(_,i)=>path(i/steps));
    const normals=points.map((p,i)=>{
      const d=plus(points[Math.min(steps,i+1)],points[Math.max(0,i-1)],-1);
      if(!flat)return normal(d);
      const k=1/Math.max(.00001,Math.hypot(d[0],d[1]));
      return [-d[1]*k,d[0]*k,0];
    });
    for(const [width,color,alpha] of layers) {
      if(alpha<.002)continue;
      let prev,side0,side1,last;
      for(let i=0;i<=steps;i++){
        const p=points[i],w=width*(p[3]??1),a=alpha*(p[4]??1);
        const left=plus(p,normals[i],w),right=plus(p,normals[i],-w);
        if(i){
          for(let s=0;s<2;s++) {
            const edge=s?side1:side0;
            vertex(edge,color,0);vertex(prev,color,last);vertex(p,color,a);
            vertex(edge,color,0);vertex(p,color,a);vertex(s?right:left,color,0);
          }
        }
        prev=p;side0=left;side1=right;last=a;
      }
    }
  }
  const flight=[],landed=[];
  for(const f of swarm) {
    const elapsed=time-f.release,t=elapsed/(f.land-f.release);
    const flash=fade(elapsed,-.16,0)*(1-fade(elapsed,.006,.125));
    if(flash>0)glow(pos(f,0),.105*size,gold,flash*.92);
    if(t<0||time>f.land+.46)continue;
    const p=pos(f,tick(t));
    if(t<1){
      flight.push({f,p,t});
      disc([p[0],p[1],.018],.081,.019,dark,.48/(1+2*p[2]),6,true);
    }else landed.push({f,p});
  }
  const light=fade(time,.4,.56)*(1-fade(time,1.28,1.48));
  if(light>.001)for(let i=42;i<49;i++){
    const f=swarm[i],t=(time-f.release)/(f.land-f.release);
    if(t<=0)continue;
    const a=light*.88;
    trail(b=>[...pos(f,mix(Math.max(0,t-.44),Math.min(1,t),b)),.14+.91*b,b**1.35],22,
      [[.018*3.25*size,gold,.27*a],[.018*.86*size,gold,.91*a],[.018*.235*size,white,1.2*a]]);
  }
  for(const {p,f,t} of flight){
    const head=t-.019;
    if(head<=0)continue;
    const tail=Math.max(0,head-.39*(.86+.24*f.n));
    trail(b=>[...pos(f,mix(tail,head,b)),.1+.9*b,b**1.5*(1.04-.22*f.z)],13,
      [[.031*size,gold,.35],[.0076*size,white,.68]]);
    glow(p,.061*size,gold,.59);
  }
  function shaft(f,p,t,alpha,embedded=false) {
    const dir=plus(p,pos(f,t-.003),-1);
    const len=Math.max(.0001,Math.hypot(...dir));
    const axis=dir.map(v=>v/len),cross=normal(axis),w=(.9+.17*f.v)*size;
    const pt=(x,y=0)=>plus(plus(p,axis,(x<-.14?x-.023:x)*w),cross,y*w);
    const tri=(a,b,c,color)=>{vertex(a,color,alpha);vertex(b,color,alpha);vertex(c,color,alpha)};
    const quad=(a,b,c,d,color)=>{tri(a,b,c,color);tri(c,d,a,color)};
    const band=(a,b,r,color)=>quad(pt(a,-r),pt(b,-r),pt(b,r),pt(a,r),color);
    band(-.23,-.032,.0057,dark);
    quad(pt(-.218),pt(-.035),pt(-.035,.0032),pt(-.218,.0032),wood);
    quad(pt(-.21,.0035),pt(-.04,.0035),pt(-.04,.0049),pt(-.21,.0049),f.v>.44?ivory:gold);
    band(-.158,-.15,.0062,gold);band(-.056,-.049,.0064,gold);
    for(const k of [1,-1]){
      quad(pt(-.229,k*.0175),pt(-.187,k*.015),pt(-.159,k*.003),pt(-.212),dark);
      quad(pt(-.222,k*.016),pt(-.19,k*.014),pt(-.166,k*.004),pt(-.21,k*.004),k===1?white:underside);
      if(!embedded){
        tri(pt(.012),pt(-.048,.017*k),pt(-.036),dark);
        tri(pt(.006),pt(-.041,.014*k),pt(-.033),k===1?steel:underside);
      }
    }
    if(!embedded){
      disc(pt(.006),.015*size,.009*size,white,.82,7);
      const spark=Math.sin(17*time+f.i*4.2);
      if(spark>.83){
        const tip=pt(.008),r=.036*size,a=(spark-.83)*5.6;
        disc(tip,r*1.26,r*.062,white,a,4);disc(tip,r*.057,r*.67,white,a,4);
        glow(tip,r*.52,white,a);
      }
    }
  }
  const depth=p=>ct*(p[0]*sn+p[1]*cs)+st*p[2];
  flight.sort((a,b)=>depth(a.p)-depth(b.p));
  for(const {p,f,t} of flight)shaft(f,p,t,fade(t,0,.043));
  for(const {p,f} of landed) {
    const age=time-f.land,flash=1-fade(age,.009,.145);
    if(f.n<.67)shaft(f,p,1,(1-fade(age,.19,.44))*.87,true);
    const a=fade(age,0,.089)*(1-fade(age,.11,.39));
    if(a>0){
      disc([p[0]+.19*age,p[1],p[2]+age*.32],.052+age*.26,.05+age*.16,dust,.52*a,11);
      disc([p[0],p[1],.014],.063+.28*age,.055+.19*age,dark,.29*a,8,true);
    }
    if(flash>0)glow(p,.153*size,gold,flash*1.14);
    for(let j=0;j<4;j++){
      const seed=f.i*4+j,angle=jitter(seed+.09)*TAU,life=.17+jitter(seed+.32)*.17;
      if(age>=life)continue;
      const speed=.38+jitter(seed+.44)*.91,lift=.74+1.05*jitter(seed+17.4);
      trail(b=>{
        const t=Math.max(0,age-.036*(1-b));
        return [p[0]+Math.cos(angle)*t*speed,p[1]+Math.sin(angle)*t*speed,
          Math.max(.01,p[2]+t*(lift-5*t)),.17+b,b];
      },2,[[.0077*size,f.i%3===0?white:gold,1.46*(1-age/life)]]);
    }
  }
  const age=time-1.32;
  if(age>0&&age<.58){
    const r=1-(1-tick(age/.58))**3,a=(1-r)*fade(age,0,.062);
    trail(b=>[span*.5+Math.cos(TAU*b)*.83*r,Math.sin(TAU*b)*.83*r,.056],42,
      [[.086,gold,a*1.2],[.017,white,a*1.43]],true);
  }
  mesh.count=cursor/7;
}

// Canvas fallback keeps the same release order, distribution and 49 endpoints.
export function drawGoldenRainCanvas(ctx,engine,effect) {
  const dx=effect.endX-effect.startX,dy=effect.endY-effect.startY;
  const angle=Math.atan2(dy,dx),cs=Math.cos(angle),sn=Math.sin(angle);
  const scale=Math.max(1,engine.fieldWidth())/13.4;
  const span=Math.hypot(dx,dy)/scale, time=.4+1.5*tick(effect.progress||0);
  const cx=(effect.startX+effect.endX)/2,cy=(effect.startY+effect.endY)/2;
  const point=(f,t)=>{
    const [x,y,h]=rainPath(f,t,span,(effect.launchHeight||.196)+.01);
    const p=engine.liveProjection({x:cx+scale*(x*cs-y*sn),y:cy+scale*(x*sn+y*cs)});
    return [p.x,p.y-h*32*p.scale];
  };
  ctx.save();
  ctx.lineCap='round';
  for(const f of swarm){
    const t=(time-f.release)/(f.land-f.release);
    if(t<0||time>f.land+.16)continue;
    const [x,y]=point(f,Math.min(t,1));
    ctx.shadowColor='#ffae1c';ctx.shadowBlur=5;ctx.strokeStyle='#ffbf46';
    if(t>=1){
      ctx.beginPath();ctx.arc(x,y,1+32*(time-f.land),0,TAU);
      ctx.lineWidth=1.5;ctx.globalAlpha=1-(time-f.land)/.16;ctx.stroke();ctx.globalAlpha=1;
      continue;
    }
    ctx.beginPath();
    for(let i=0;i<=8;i++){
      const [a,b]=point(f,Math.max(0,t-.39*(1-i/8)*(.86+.24*f.n)));
      if(!i)ctx.moveTo(a,b);else ctx.lineTo(a,b);
    }
    ctx.lineWidth=2.4;ctx.globalAlpha=.55;ctx.stroke();
    ctx.lineWidth=.75;ctx.globalAlpha=1;ctx.strokeStyle='#fffcef';ctx.stroke();
    const [tx,ty]=point(f,t-.008),a=Math.atan2(y-ty,x-tx);
    ctx.shadowBlur=0;ctx.strokeStyle='#110e16';ctx.lineWidth=1.65;
    ctx.beginPath();ctx.moveTo(x-11*Math.cos(a),y-11*Math.sin(a));ctx.lineTo(x,y);ctx.stroke();
    ctx.fillStyle='#fff6bb';ctx.beginPath();ctx.arc(x,y,1.55,0,TAU);ctx.fill();
  }
  ctx.restore();
}
