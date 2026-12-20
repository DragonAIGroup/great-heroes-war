import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name=>readFileSync(process.argv[2]+'/'+name,'utf8');
const load = name=>import('data:text/javascript;base64,'+Buffer.from(read(name)).toString('base64'));
const {drawMatchlock,drawMatchlockCanvas,matchlockPoses}=await load('src/matchlock.js');
const {drawGoldenRain}=await load('src/golden-rain.js');
const engine={fieldWidth:()=>800, liveProjection:({x,y})=>({x,y,scale:1}),effects:[]};
const renderer={crescents:{mesh:{count:0,data:new Float32Array(14),reserve(n){
 const length=(this.count+n)*7;
 if(this.data.length<length){let b=new Float32Array(length*2);b.set(this.data);this.data=b}
}}},boardToWorld:(_,{x,y})=>[x,0,y]};
const {mesh}=renderer.crescents;
const shot={type:'matchlock',startX:-1.69,startY:0,endX:1.69,endY:0,aim:0,facing:0,gunSlot:1,gunSide:'player',duration:1.04};
const group=(i,age)=>({...shot,group:i,progress:age/shot.duration});
let count=0,peak=0;
const ctx={save(){},restore(){},beginPath(){},arc(x,y,r){assert.ok(Number.isFinite(x+y+r))},fill(){},moveTo(){},lineTo(){},stroke(){count++}};
for(let i=0;i<5;i++)drawMatchlockCanvas(ctx,engine,group(i,.1));
assert.equal(count,49);
for(const [zoom,tilt,angle,len] of [[3.54,24,0,3.38],[.72,50,Math.PI,4.3],[2.8,60,-1.57,2.7],[4,20,1.41,0]]){
 renderer.cameraSettings={tilt,zoom};
 for(let i=0;i<=150;i++){
  mesh.count=0;
  for(let g=0;g<5;g++){
   const age=i/100-.09*g;
   if(age<0||age>=1.04)continue;
   const e=group(g,age);
   drawMatchlock(renderer,engine,{...e,aim:angle,facing:angle,endX:e.startX+len*Math.cos(angle),endY:len*Math.sin(angle)});
  }
  peak=Math.max(peak,mesh.count);
  assert.ok(mesh.count%3===0&&mesh.count*7<=mesh.data.length);
  assert.ok(mesh.data.subarray(0,mesh.count*7).every(Number.isFinite));
  if(i>140)assert.equal(mesh.count,0);
 }
}
engine.effects=[group(0,.1),group(1,.01)];
const u={teamSlot:1,side:'player',card:{troop:'gun'}};
assert.equal(matchlockPoses(engine,{...u,side:'enemy'}),undefined);
assert.equal(matchlockPoses(engine,{...u,teamSlot:2}),undefined);
const animate=matchlockPoses(engine,u);
const soldier=()=>({x:0,z:0,yaw:0,pose:{clip:'Fire',phase:.72}});
const first=soldier(),last=soldier();
animate(first,6,0);animate(last,0,0);
assert.ok(first.pose.phase>.55&&last.pose.phase===.55);
mesh.count=0;
drawGoldenRain(renderer,engine,{...shot,type:'projectile',kind:'arrow',volley:true,progress:1/3});
const saved=mesh.data.slice(0,mesh.count*7);
assert.ok(saved.length);
drawMatchlock(renderer,engine,group(1,.06));
assert.ok(mesh.count*7>saved.length);
assert.deepEqual(mesh.data.subarray(0,saved.length),saved);
const code=read('src/battle.js');
assert.ok(code.includes("this.spawnProjectile(u,target,'bullet','gun',false,u.card?.bossModel?null:i%5)"));
assert.ok(code.includes("this.spawnProjectile(attacker,target,'bullet')"));
assert.ok(code.includes("this.spawnProjectile(u,enemy,'bullet','pistol')"));
assert.ok(code.includes('previousShots.has(e.shotId)'));
assert.ok(read('src/live-3d.js').includes('drawMatchlock(this,engine,e)'));
const sw=read('service-worker.js');
for(const path of ['golden-rain','matchlock'])assert.ok(sw.includes('./src/'+path+'.js?build=160-'));
console.log('Matchlock verified: 49 soldiers across 5 groups, peak',peak,'vertices. Normal, reverse, vertical and point-blank fire, owner isolation, simultaneous bow and gun, Canvas, cleanup, offline cache passed.');
