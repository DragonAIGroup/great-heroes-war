import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const root=process.argv[2],dir=join(root,'src');
const find=needle=>{
  for(const n of readdirSync(dir,{recursive:true})){
    if(!n.endsWith('.js'))continue;
    const src=readFileSync(join(dir,n),'utf8');
    if(src.includes(needle))return src;
  }
  throw Error('Missing '+needle);
};
const battle=find('class BattleEngine'),live=find('class LiveBattle3DRenderer'),troops=find('class TroopRenderer'),mesh=find('class SilverCrescentMesh');
const version=readFileSync(join(root,'index.html'),'utf8').match(/162-[a-f0-9]{12}/)[0];
assert.ok(readFileSync(join(root,'service-worker.js'),'utf8').includes(version));
assert.match(battle,/bossModel==='ganryu' \? \{emberWake:true\}/);
assert.match(battle,/bossModel==='tattered-wanderer' \? \{\s+phantomEcho:true/);
assert.match(battle,/drawPhantomEcho\(ctx,effect/);
assert.match(battle,/this\.spawnSpearEffect\(u,target,'thrust'\)/);
assert.match(live,/drawEchoes\(this\.viewProjection\)/);
assert.match(troops,/gl\.uniform1f\(u\.echoPass,echo\?1:0\)/);
// Run real mesh generation. Sample the same blade at normal/enhanced range,
// at opposite headings, including compressed depth by the castle wall.
const code=mesh.slice(mesh.indexOf('const TAU = Math.PI*2;'),mesh.indexOf('class SilverCrescentRenderer')).replaceAll('export ','');
const Mesh=new Function('liveDepth','TROOP_SCALE',code+'\nreturn SilverCrescentMesh;')((y,h)=>Math.max(-4.58,Math.min(4.58,(y-h/2)*4.48/270)),.70);
const scene={boardToWorld:(_,v)=>[v.x/800*13.4,0,0]},engine={canvas:{height:760}};
const cold=new Mesh(),hot=new Mesh();
let checks=0;
for(const radius of [94,117.5])for(const facing of [-2.3,.7])for(const y of [380,80]){
  for(const t of [.02,.112,.21,.31,.434,.538,.625,.719,.91,1.029]){
    const e={duration:1.03,progress:t/1.03,x:400,y,radius,facing};
    cold.count=hot.count=0;
    cold.append(scene,engine,e);hot.append(scene,engine,{...e,emberWake:true});
    assert.ok(hot.count*7<=hot.data.length);
    assert.ok(hot.data.subarray(0,hot.count*7).every(Number.isFinite));
    if(t<.08||t>=.719){assert.equal(hot.count,cold.count);continue}
    assert.ok(hot.count>cold.count);
    for(let k=0;k<52*7*6*7;k+=7)for(let axis=0;axis<3;axis++)assert.equal(hot.data[k+axis],cold.data[k+axis]);
    checks++;
  }
}
console.log('Boss cues verified, matching flame and slash paths for',checks,'samples.');
