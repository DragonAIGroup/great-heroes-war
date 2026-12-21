import assert from 'node:assert/strict';
const {COMMANDERS:cards,deckStats}=await import(process.argv[2]);
assert.equal(cards.length,820);
const oda=cards.filter(c=>c.traits.includes('Oda Clan'));
assert.equal(oda.length,17);
assert.equal(new Set(oda.map(c=>c.canonical)).size,17);
assert.equal(oda.find(c=>c.sourceCardNo==='VT-021').name,'Matsudaira Takechiyo');
assert.deepEqual(cards.filter(c=>c.boss).map(c=>c.cost),[6,6,6]);
assert.equal(cards.find(c=>c.sourceCardNo==='BOSS-001').name,'Miyamoto Musashi');
assert.equal(cards.find(c=>c.sourceCardNo==='BOSS-002').name,'Sasaki Kojiro');
for(const c of cards){
  assert.equal(c.longBio?.length,2,c.id);
  assert.ok(c.bioLinks?.length,c.id);
}
assert.equal(new Set(cards.map(c=>c.longBio)).size,663);
for(let n=1;n<=8;n++){
  const team=oda.slice(0,n),stats=deckStats(team.map(c=>c.id));
  assert.equal(stats.totalCost,team.reduce((a,c)=>a+Math.max(1,c.cost-(n-1)/2),0));
}
console.log('Verified 820 general cards, 663 biographies, Oda Clan, Takechiyo and bosses');
