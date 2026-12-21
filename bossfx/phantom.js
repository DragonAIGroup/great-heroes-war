// Phantom Echo reuses the boss mesh, skinned poses and actual teleport endpoints.
// Echoes are drawn after opaque units, never added to the army or shadow pass.
function appendPhantomEcho(scene,engine,e) {
  const time=e.progress*e.duration;
  if(time<0 || e.progress>=1)return;
  const heroId='wf-event-musashi-boss', hero=bossModels.get(heroId);
  const scale=LIVE_SCENE_SCALE.formation*.54*SOLDIER_SCALE*hero.heightScale;
  const height=LIVE_SCENE_SCALE.formation*.54*SOLDIER_SCALE*BOSS_HEIGHT_RATIO*infantryHeight,limit=4.62-.275*BOSS_HEIGHT_RATIO*TROOP_SCALE;
  const ramp=(t,a,b)=>{const v=clamp3d((t-a)/(b-a),0,1);return v*v*(3-2*v)};
  const start=scene.boardToWorld(engine,{x:e.startX,y:e.startY});
  const end=scene.boardToWorld(engine,{x:e.endX,y:e.endY});
  const dx=end[0]-start[0],dz=end[2]-start[2],dist=Math.hypot(dx,dz);
  const yaw=Number.isFinite(e.facing)?e.facing:Math.atan2(dz,dx);
  const visible=ramp(time,0,.035)*(1-ramp(time,.205,.34));
  if(!visible)return;
  let renderer=scene.bossRenderers.get(heroId);
  if(!renderer){
    renderer=new TroopRenderer(scene,hero.mesh);
    scene.bossRenderers.set(heroId,renderer);
  }
  const mesh=scene.crescents.mesh;
  // At most seven two-band rings and nineteen bristles.
  mesh.reserve(7*24*12+19*6);
  function point(x,y,z,c,a) {
    const k=mesh.count++*7,d=mesh.data;
    d[k]=x;d[k+1]=y;d[k+2]=z;
    d[k+3]=(c>>16)*a/255;d[k+4]=(c>>8&255)*a/255;d[k+5]=(c&255)*a/255;d[k+6]=a*.19;
  }
  const centerZ=f=>clamp3d(start[2]+dz*f,-limit,limit);
  function ring(f,r,w,arc,offset,c,light){
    const x=start[0]+dx*f,z=centerZ(f);
    function at(angle,radius,power){point(x+Math.cos(angle)*radius,.028,z+Math.sin(angle)*radius,c,power)}
    for(let i=0;i<24;i++){
      const a=offset+arc*i/24,b=a+arc/24;
      for(const d of [-w,w]){
        at(a,r,light);at(a,r+d,0);at(b,r,light);
        at(b,r,light);at(a,r+d,0);at(b,r+d,0);
      }
    }
  }
  // Prevent a pile of overlapping bright silhouettes on very short blinks.
  const count=Math.min(5,Math.floor(dist/(height*.42)));
  for(let i=0;i<count;i++){
    const f=i*.945/count,age=time+.087*i;
    const alpha=ramp(time-f*.064,-.01,.024)*(1-ramp(time,.165+.06*f,.29+.06*f));
    if(alpha<.002)continue;
    const k=alpha*(.26-i*.018);
    const tint=i%2?[.39*k,.18*k,k]:[.76*k,.66*k,k];
    const pose={clip:'Run',phase:i>1?.04+.32*age:.51+.24*age,previous:{clip:'Idle',phase:.3+age*.63},blend:.69};
    (renderer.echoes??=[]).push({x:start[0]+dx*f,z:centerZ(f),yaw,pose,scale,tint});
    ring(f,height*(.145+.07*e.progress),height*.036,4.87,i-7*time,0x7a48ff,.97*alpha);
  }
  for(let i=0;i<=1;i++){
    const g=ramp(time-i*.046,0,.052)*(1-ramp(time,.2,.34));
    ring(i,height*(.18+.30*ramp(time-i*.055,0,.26)),height*.068,2*Math.PI,0,0xbf9bff,.83*g);
  }
  const ux=dx/(dist||1),uz=dz/(dist||1);
  for(let i=0;i<19&&count;i++){
    const f=(i*.618034+time*2.3)%1,side=Math.sin(i*216.4)*.11*height;
    const x=start[0]+dx*f+uz*side,z=centerZ(f)-ux*side;
    const y=(.09+.87*(i*.414214%1))*height,l=Math.min(.23*height,dist*.11);
    const w=height*(.004+.007*(i*.28%1));
    for(const sign of [-1,1]){
      point(x+ux*l*.3,y,z+uz*l*.3,0xe1d8ff,0);
      point(x,y,z,0xcebcff,visible*.96);
      point(x-ux*l,y+sign*w*1.9,z-uz*l,0x9365fc,0);
    }
  }
}
