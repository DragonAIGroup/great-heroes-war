// Great Heroes War • Matchlock (gun choice 01)
// Each confirmed bullet callback lights one band of the formation.
// All particle motion uses effect age, so seeking or pausing produces the same frame.
const {sin,cos,PI,hypot,abs,floor,min,max,exp}=Math, tau=2*PI;
const clamp=x=>min(1,max(0,x)), smooth=(x,a,b)=>{let u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
const rnd=x=>{let n=sin(35.12*x+171.81)*47081.175;return n-floor(n)};
const add=(p,q,s=1)=>[p[0]+q[0]*s,p[1]+q[1]*s,p[2]+q[2]*s];
const mix=(a,b,t)=>a+(b-a)*t, lerp=(p,q,t)=>[mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)];
const rgba=(n,a=.5)=>[(n>>16)/255,(n>>8&255)/255,(n&255)/255,a];
const white=rgba(0xfffbed,.65),gold=rgba(0xffb02c,.51),amber=rgba(0xff6411,.55);
const earth=rgba(0x8e6944,.98),smoke=rgba(0xb6b1a2,1),cream=rgba(0xf9efde,1);
const pellet=rgba(0x261d11,1);
const forward=.34*(4/7)*.635,lateral=.31*(4/7)*.635,k=.635*.54*.4;
const circles={};
function painter(mesh,yaw,tilt,zoom,x,z){
  const c=cos(yaw),s=sin(yaw),st=sin(tilt*PI/180),ct=cos(tilt*PI/180),size=1+1.15*(1-smooth(zoom,.72,2.8));

  mesh.reserve(10000);
  const d=mesh.data;
  function vertex(p,col,k){
    let i=7*mesh.count++;
    d[i]=x+p[0]*c-p[1]*s;d[i+1]=p[2];d[i+2]=z+p[0]*s+p[1]*c;
    d[i+3]=col[0]*k;d[i+4]=col[1]*k;d[i+5]=col[2]*k;d[i+6]=min(1,k*col[3]);
  }
  const screen=(p,x,y)=>[p[0]+x*c-y*s*ct,p[1]-x*s-y*c*ct,p[2]+y*st];
  function disk(p,rx,ry,col,k,n=10,flat=false){
    if(k<.005||rx<=0||ry<=0)return;
    const pts=circles[n]??(circles[n]=Array.from({length:n+1},(_,i)=>[cos(tau*i/n),sin(tau*i/n)]));
    let prev;
    for(const a of pts){
      let q=flat?[p[0]+rx*a[0],p[1]+ry*a[1],p[2]]:screen(p,rx*a[0],ry*a[1]);
      if(prev){vertex(p,col,k);vertex(prev,col,0);vertex(q,col,0)}
      prev=q;
    }
  }
  function glow(p,r,col,k=1){
    r*=size;
    disk(p,r,r,col,k*.32);disk(p,r*.49,r*.49,col,k*.8);disk(p,r*.16,r*.16,white,k*1.25,7);
  }
  function star(p,r,col,k=1){
    glow(p,r*.86,col,k);r*=size;
    disk(p,r*1.48,r*.067,col,k*1.4,4);disk(p,r*.052,r*.7,white,k*1.24,4);
  }
  function ribbon(path,n,r,col,k,flat=false){
    if(k<.004||r<=0)return;
    let pts=[];
    for(let i=0;i<=n;i++)pts.push(path(i/n,i));
    let prev;
    for(let i=0;i<=n;i++){
      const p=pts[i],a=pts[max(0,i-1)],b=pts[min(i+1,n)];
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],u=dx*c-dy*s,v=dz*st-(dx*s+dy*c)*ct;
      const w=r*(p[3]??1)*size/(flat?max(.00001,hypot(dx,dy)):max(.00001,hypot(u,v)));
      const normal=flat?[-dy*w,dx*w,0]:[(-v*c-u*s*ct)*w,(v*s-u*c*ct)*w,u*st*w];
      const now=[add(p,normal),add(p,normal,-1),p,k*(p[4]??1)];
      if(prev)for(let j=0;j<2;j++){
        vertex(prev[j],col,0);vertex(prev[2],col,prev[3]);vertex(p,col,now[3]);
        vertex(prev[j],col,0);vertex(p,col,now[3]);vertex(now[j],col,0);
      }
      prev=now;
    }
  }
  const line=(a,b,r,col,k,tail=0,tip=1)=>ribbon(t=>[...lerp(a,b,t),.45+.55*t,mix(tail,tip,t)],1,r,col,k);
  function sparks(p,age,seed,count,col,spread=1,upward=1,life=.47){
    if(age<0||age>life)return;
    for(let i=0;i<count;i++){
      const val=seed*4.75+i*2.29,ang=tau*rnd(val),v=spread*(.45+1.7*rnd(val+.7)),z=(.14+2.7*rnd(val+.1))*upward;
      const span=life*(.33+.67*rnd(val+.5)),a=1-age/span;
      if(a<=0)continue;
      const pos=t=>[p[0]+v*cos(ang)*t,p[1]+v*sin(ang)*t,max(.01,p[2]+t*(z-4.4*t))];
      const h=pos(age);
      line(pos(max(0,age-.035)),h,.0085,col,1.7*a);
      if(i%3===0)disk(h,.017*size,.017*size,white,a*1.3,6);
    }
  }
  function cloud(p,age,seed,r,col,k,drift=1){
    if(k<.003||age<0)return;
    const v=rnd(seed);
    const q=add(p,[drift*(.16*(1-exp(-age*10))+.12*age),age*(v-.72)*.32,age*(.21+.25*v)]);
    const f=r*(.14+.86*(1-exp(-age*4.5)));
    disk(q,f*1.15,f*.78,col,.7*k,11);
    for(let i=0;i<5;i++){
      const a=i*2.4+seed+age*.98;
      const b=screen(q,cos(a)*f*.52,sin(a)*f*.36);
      const rr=f*(.46+.21*rnd(seed+i));
      disk(b,rr,rr*.93,i===2&&col===smoke?cream:col,.5*k,9);
    }
  }
  return {disk,star,glow,sparks,line,cloud,size};
}
const groupAt=(row,column)=>floor((6-row+column/7)*5/7);
const bands=Array.from({length:5},()=>[]);
for(let i=0;i<49;i++){
  const row=floor(i/7),column=i%7;
  bands[groupAt(row,column)].push({i,x:(row-3)*forward,y:(column-3)*lateral,
      a:rnd(i+.106),b:rnd(i+3.21),u:rnd(i+.73)});
}
const ageOf=e=>clamp(e.progress||0)*e.duration;
function flightFor(span){return min(.36,max(.123,.243*span/3.38))}

// Only change the poses of the firing formation. A new band never appears
// before the battle engine confirms its shot, even if the target disappears.
export function matchlockPoses(engine,unit,poses){
  if(!unit.teamSlot||unit.card?.bossModel||unit.engaged||
     (unit.motionCue?.left>0&&unit.motionCue.kind!=='gun')||unit.aimPose?.ready>0)return;
  const ages=[];
  let newest;
  for(const e of engine.effects||[]){
    if(e.type!=='matchlock'||e.gunSide!==unit.side||e.gunSlot!==unit.teamSlot)continue;
    const age=ageOf(e);
    if(age>=.59)continue;
    newest=e;ages[e.group]=age;
  }
  if(!newest)return;
  const cache=Array.from({length:5},()=>new Map());
  return (soldier,row,column)=>{
    const g=groupAt(row,column),prev=soldier.pose,age=ages[g];
    if(age==null&&(!prev.clip.startsWith('Fire')||g<=newest.group))return;
    const t=age??0;
    if(!cache[g].has(prev)){
      const moving=!!prev.gait;
      const phase=.55+.44*clamp(t/.48);
      const pose={...prev,clip:moving?'FireMoving':'Fire',phase};
      if(prev.clip.startsWith('Fire')){pose.previous=null;pose.blend=1}
      else{pose.previous=prev;pose.blend=1-smooth(t,.34,.59)}
      cache[g].set(prev,pose);
    }
    soldier.pose=cache[g].get(prev);
    if(t<.35)soldier.yaw=newest.aim;
    const kick=.015*smooth(t,0,.024)*(1-smooth(t,.025,.145));
    soldier.x-=kick*cos(soldier.yaw);
    soldier.z-=kick*sin(soldier.yaw);
  };
}

// Local (forward, lateral, height) coordinates. Barrel tip measured from
// the gun model at Fire phase .55. The projectile stays at its release point
// in world space when a moving formation advances.
export function drawMatchlock(renderer,engine,e){
  const band=bands[e.group],age0=ageOf(e);
  if(!band||age0>=1.04)return;
  const [x,,z0]=renderer.boardToWorld(engine,{x:e.startX,y:e.startY},0);
  const [dx,,dz]=renderer.boardToWorld(engine,{x:e.endX,y:e.endY},0);
  const yaw=e.facing,c=cos(yaw),s=sin(yaw);
  const limit=4.62-3*(forward*abs(s)+lateral*abs(c))-.147-(e.dodging?.22:0);
  const z=min(limit,max(-limit,z0));
  const tx=(dx-x)*c+(dz-z)*s,ty=(dz-z)*c-(dx-x)*s,heading=e.aim-yaw;
  const flight=flightFor(hypot(tx,ty));
  const {tilt=50,zoom=.72}=renderer.cameraSettings||{};
  const mesh=renderer.crescents.mesh;
  const {disk,star,glow,sparks,line,cloud,size}=painter(mesh,yaw,tilt,zoom,x,z);
  const mx=k*(1.209*cos(heading)-.068*sin(heading)),my=k*(1.209*sin(heading)+.068*cos(heading));
  const shots=[];
  for(const {x:sx,y:sy,i,a,b,u} of band){
    const age=age0-(.005+.014*b),duration=flight*(1+.09*(a-.5)),hit=age-duration;
    const p=[sx+mx,sy+my+(e.dodge||0),.009+k*1.444];
    const q=[tx+sx+.055*(a-.5),ty+sy+.08*(b-.5),.046+.148*u];
    shots.push({p,q,i,a,b,age,duration,hit});
    if(age<=0)continue;
    cloud(p,age,i+1,.218*(.7+.5*a),smoke,.365*(1-smooth(age,.08,.85+.16*u)),1.15);
    if(hit>0)cloud([q[0],q[1],.03],hit,5+i,.13+.1*a,earth,.47*(1-smooth(hit,.01,.58)),.52);
  }
  for(const {p,q,i,a,b,age,duration,hit} of shots){
    if(age<=0){disk(p,.027*size,.027*size,amber,.88,7);continue}
    if(age<.127){
      const pop=(1-smooth(age,.015,.127))*(.65+.35*a);
      const dst=add(p,[(.117+.095*b)*pop*cos(heading),(.117+.095*b)*pop*sin(heading)+.064*(a-.5),.016*(b-.5)]);
      const rr=.085+.05*b;
      disk([p[0]+.05,p[1],.012],rr*1.6,rr,gold,pop*.36,9,true);
      glow(p,rr,gold,pop);line(p,dst,.036*pop,gold,pop*1.48,1,.01);
      line(p,lerp(p,dst,.8),.013*pop,white,pop*1.7,1,.05);
      if(i%3===0)star(p,.111,gold,.96*pop);
    }
    if(age<.21&&i%3===1)sparks(p,age,i,4,gold,.47,.48,.21);
    if(hit>=0&&hit<.4){
      glow(q,.101*(.6+a),amber,.9*(1-smooth(hit,.001,.129)));
      sparks(q,hit,i+173,5,gold,.74,.64,.38);
    }
    if(hit>=.042)continue;
    const path=t=>{const v=lerp(p,q,t);v[2]+=.1*t*(1-t);return v};
    const hi=clamp(age/duration),lo=clamp((age-.042)/duration);
    if(hi===lo)continue;
    const gain=(1-smooth(hit,0,.042))*(.65+.35*b),head=path(hi);
    line(path(lo),head,.006,gold,1.39*gain,.09,1);
    if(hit<=0){glow(head,.026,gold,1.15);disk(head,.007*size,.007*size,pellet,1,6)}
  }
  if(age0<.96){
    const front=.515-.17*e.group;
    for(let m=-2;m<=2;m++){
      const p=[front,m*.147+(e.dodge||0),.15+.056*rnd(e.group+m)];
      cloud(p,age0,e.group*6+m,.225,cream,.265*(1-smooth(age0,.022,.84)),1.4);
      if(age0<.14)disk(add(p,[.1,0,0]),.225,.1,amber,.57*(1-age0/.14));
    }
  }
}

export function drawMatchlockCanvas(ctx,engine,e,board=false){
  const band=bands[e.group],age0=ageOf(e);
  if(!band||age0>=1.04)return;
  const dx=e.endX-e.startX,dy=e.endY-e.startY;
  const c=cos(e.facing),s=sin(e.facing),scale=Math.max(1,engine.fieldWidth())/13.4;
  const flight=flightFor(hypot(dx,dy)/scale);
  const project=(x,y,h)=>{
    if(board)return [x,y];
    const p=engine.liveProjection({x,y});
    return [p.x,p.y-32*h*p.scale];
  };
  const dot=(p,r,color,alpha)=>{
    if(alpha<=.002)return;
    ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.arc(p[0],p[1],r,0,tau);ctx.fill();
  };
  ctx.save();
  ctx.lineCap='round';
  for(const {x,y,i,a,b,u} of band){
    const age=age0-(.005+.014*b),duration=flight*(1+.09*(a-.5)),hit=age-duration;
    const px=e.startX+scale*(x*c-y*s+k*(1.209*cos(e.aim)-.068*sin(e.aim)));
    const py=e.startY+scale*(x*s+y*c+k*(1.209*sin(e.aim)+.068*cos(e.aim)));
    const qx=e.endX+scale*((x+.055*(a-.5))*c-(y+.08*(b-.5))*s);
    const qy=e.endY+scale*((x+.055*(a-.5))*s+(y+.08*(b-.5))*c);
    const pos=t=>project(mix(px,qx,t),mix(py,qy,t),mix(.207,.046+.148*u,t)+.1*t*(1-t));
    if(age<.115)dot(pos(0),3.2+1.8*a,'#ffda80',1-smooth(age,.014,.115));
    if(age<0)continue;
    if(!board&&age<1){
      const puff=pos(0);puff[0]+=cos(e.aim)*9*age;puff[1]-=16*age;
      dot(puff,3+9*age,'#dfdacd',.145*(1-smooth(age,.055,.87)));
    }
    if(hit<.042){
      const tail=pos(clamp((age-.042)/duration)),head=pos(clamp(age/duration));
      ctx.globalAlpha=.93*(1-smooth(hit,0,.042));ctx.lineWidth=board?1:1.55;
      ctx.strokeStyle='#ffcc5c';ctx.beginPath();ctx.moveTo(...tail);ctx.lineTo(...head);ctx.stroke();
      dot(head,1.5,'#fff9d0',1-smooth(hit,0,.042));
    }
    if(hit>=0&&hit<.34){
      const p=pos(1);
      dot([p[0]+sin(i)*26*hit,p[1]-44*hit+111*hit*hit],1.9,'#ffab37',1-hit/.34);
    }
  }
  ctx.restore();
}
