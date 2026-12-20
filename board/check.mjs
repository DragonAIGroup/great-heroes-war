import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const dir=join(process.argv[2],'src'), read=file=>readFileSync(join(dir,file),'utf8');
const layout=readdirSync(dir,{recursive:true}).find(n=>n.endsWith('.js')&&read(n).includes('function layoutCommandCards('));
const {layoutCommandCards}=await import('data:text/javascript;base64,'+Buffer.from(read(layout)).toString('base64'));
const battle=read('battle.js');
assert.match(battle,/LIVE_SCENE_SCALE,\s*LiveBattle3DRenderer/);
assert.match(battle,/commandFootprint\(u/);
assert.match(battle,/commandLabels\(alive/);
assert.match(battle,/161-[a-f0-9]{12}/);
assert.ok(!battle.includes('layout.compact'));
assert.match(read('live-3d.js'),/formation:\.635/);
for(const w of [320,680,1201,2000]){
 const foot={id:1,x:w/2,y:380,w:.7874*w/13.4,h:.8636*540/8.96};
 const cavalry={...foot,id:2,w:.8509*w/13.4,h:1.000125*540/8.96};
 for(const axis of ['x','y']){
  const key=axis==='x'?'w':'h';
  const spacing=(foot[key]+cavalry[key])/2;
  const near={...cavalry,[axis]:foot[axis]+spacing-1};
  const a=layoutCommandCards([foot,near],w,760);
  assert.ok(Math.abs(a.points.get(2)[axis]-foot[axis]-spacing)<1e-6);
  const far={...near,[axis]:near[axis]+2};
  assert.equal(layoutCommandCards([foot,far],w,760,a).points.get(2)[axis],far[axis]);
 }
 for(const [x,y] of [[0,0],[w/2,380],[w,760],[w/2,110]]){
  const units=Array.from({length:16},(_,id)=>({...((id%2)?cavalry:foot),id,x,y}));
  const a=layoutCommandCards(units,w,760);
  assert.equal(a.scale,1);
  assert.equal(a.points.size,units.length);
  assert.deepEqual(layoutCommandCards(units,w,760,a).points,a.points);
  for(const p of a.points.values()){
   assert.ok(p.x-p.w/2>=-1e-6&&p.x+p.w/2<=w+1e-6&&p.y-p.h/2>=56-1e-6&&p.y+p.h/2<=692+1e-6);
   for(const q of a.points.values())if(p!==q){
    assert.ok(Math.abs(p.x-q.x)>=(p.w+q.w)/2-1e-6||Math.abs(p.y-q.y)>=(p.h+q.h)/2-1e-6);
   }
  }
 }
}
console.log('Verified command cards at four widths, mixed sizes, touching edges and dense stacks.');

