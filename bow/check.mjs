// Regression test for the live game's effect adapter and draw pass.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const file = name => readFileSync(process.argv[2] + '/' + name, 'utf8');
const source = file('src/golden-rain.js');
const {drawGoldenRain, drawGoldenRainCanvas} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const game = file('src/battle.js');
assert.ok(game.includes('drawGoldenRainCanvas(ctx,this,'));
assert.ok(file('src/live-3d.js').includes('drawGoldenRain(this,'));
assert.ok(file('service-worker.js').includes('./src/golden-rain.js?build=159-'));
const engine = {fieldWidth:()=>800, liveProjection:({x,y})=>({x,y,scale:1})};
const mesh = {count:0,data:new Float32Array(7*128),reserve(n){
  if (this.data.length < 7*(n+this.count)){
    const grown = new Float32Array(7*(this.count+n));
    grown.set(this.data);this.data=grown;
  }
}};
const renderer = {crescents:{mesh},boardToWorld:(_,{x,y})=>[x,0,y]};
const shot = {type:'projectile',kind:'arrow',volley:true,startX:-1.69,startY:0,endX:1.69,endY:0,launchHeight:.196};
const mid = {...shot,progress:1/3};
for(const [zoom,tilt] of [[3.24,26],[.72,50],[2.8,60]]){
  renderer.cameraSettings={zoom,tilt};
  for(const progress of [0,.05,.17,1/3,.57,.64,.68,.75,.88,1]){
    mesh.count=0;
    drawGoldenRain(renderer,engine,{...shot,progress});
    assert.ok(mesh.count<=48000 && mesh.count%3===0);
    assert.equal(mesh.count===0,progress===1);
    assert.ok(mesh.data.subarray(0,mesh.count*7).every(Number.isFinite));
  }
}
mesh.count=0;
drawGoldenRain(renderer,engine,mid);
const first = mesh.data.slice(0,mesh.count*7);
drawGoldenRain(renderer,engine,{...mid,startX:0,endX:0,startY:1.69,endY:-1.69});
assert.equal(mesh.count*7,first.length*2);
assert.deepEqual(mesh.data.subarray(0,first.length),first);
let tips=0;
const ctx = {save(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},restore(){},fill(){},arc(x,y){assert.ok(Number.isFinite(x+y));tips++}};
drawGoldenRainCanvas(ctx,engine,mid);
assert.equal(tips,49);
console.log('Verified 49 arrows, full flight, impact, cleanup, simultaneous volleys, canvas fallback and offline cache.');
