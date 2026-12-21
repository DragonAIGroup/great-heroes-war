// Exercise the same progression code embedded by levels.py, without a browser or save service.
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const assert=require('node:assert/strict');
const state={credits:1500,playerProfile:{level:1,xp:0}};
const game={state,isWirelessMode:()=>false,isGuestAccount:()=>false};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'levels.js'),'utf8'),game);
const winner={result:'win',playerCastle:100,enemyCastle:0};
const battle={xpStats:{player:{defeats:7,tactics:5,synergy:3}}};
for(let level=1;level<100;level++){
  const need=300+50*(level-1);
  assert.equal(game.levelXpRequired(level),need);
  assert.equal(game.rankedAllowed(),level>=25);
  assert.equal(game.awardBattleXp({result:'loss'},battle),null);
  assert.equal(game.addPlayerXp(need-1).gold,0);
  const gold=state.credits;
  const reward=game.awardBattleXp(winner,battle);
  assert.equal(reward.level,level+1);
  assert.equal(reward.amount,level===99?1:190);
  assert.equal(reward.xp,level===99?0:189);
  assert.equal(reward.gold,5*need);
  assert.equal(state.credits,gold+reward.gold);
  state.playerProfile.xp=0;
}
assert.equal(game.levelXpRequired(100),0);
assert.equal(game.levelGold(100),0);
assert.equal(game.rankedAllowed(),true);
assert.equal(game.nextLevelText(100),'MAX LEVEL');
const earned=state.credits;
for(let i=0;i<100;i++) assert.equal(game.awardBattleXp(winner,battle),null);
assert.equal(game.addPlayerXp(90000).amount,0);
assert.equal(state.credits,earned);
for(const legacy of [{level:101,xp:8},{level:9999,xp:130},{wins:1234,losses:5,xp:100}]){
  game.initializePlayerProgress(legacy);
  assert.equal(legacy.level,100);
  assert.equal(legacy.xp,0);
}
state.playerProfile={level:98,xp:0};
const jump=game.addPlayerXp(15000);
assert.equal(jump.gold,5*(5150+5200));
assert.equal(jump.amount,10350);
assert.equal(jump.level,100);
assert.equal(jump.xp,0);
console.log('Verified 99 promotions, final Gold, XP overflow, legacy profiles and capped wins.');
