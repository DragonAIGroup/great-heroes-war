// Patch just one printing per person, after translations, team auras and
// card numbers are final. Collections and alternate art keep their stable IDs.
const odaClanCards = [
  ['AZ-005','織田信長'], ['AZ-004','織田信勝'], ['AZ-109','織田信忠'],
  ['AZ-001','池田恒興'], ['AZ-003','太田牛一'], ['AZ-008','佐久間信盛'],
  ['AZ-009','佐々成政'], ['AZ-010','柴田勝家'], ['AZ-022','森可成'],
  ['AZ-023','山内一豊'], ['AZ-060','帰蝶'], ['AZ-034','羽柴秀長'],
  ['AZ-033','丹羽長秀'], ['AZ-032','滝川一益'], ['AZ-026','明智光秀'],
  ['VT-021','松平元康'], ['AZ-098','羽柴秀吉']
];
for (const [serial,identity] of odaClanCards) {
  const card=COMMANDERS.find(c=>c.sourceCardNo===serial && c.originalName===identity);
  if (!card) continue;
  const own=[...card.traitsDetailed],auras=[...(card.stackingAbilities||[])];
  // Keep the first abilities in printed order. Replace only the last one.
  if(own.length+auras.length>1) (auras.length?auras:own).pop();
  own.push({
    name:'Oda Clan',
    description:'In decks and formations, −0.5 COST per other Oda Clan general. Minimum 1.',
    fullDescription:'During deck building and battle formation, reduce this general’s COST by 0.5 for each other general with Oda Clan, to a minimum of 1. The printed COST still applies during combat.'
  });
  card.traitsDetailed=own;
  card.traits=own.map(a=>a.name);
  card.stackingAbilities=auras;
  if (serial==='AZ-003') card.nameAliases=[...new Set([...(card.nameAliases||[]),'Ota Gyuichi'])];
  if (serial==='VT-021') {
    // Retain the old name for searches and the research key for the Library.
    card.nameAliases=[...new Set([...(card.nameAliases||[]),card.name,card.originalName,card.kanaName])];
    card.name=card.englishName='Matsudaira Takechiyo';
    card.originalName='松平竹千代';
    card.kanaName='まつだいらたけちよ';
    if(card.bio?.startsWith('Matsudaira Motoyasu was Ieyasu'))card.bio='Matsudaira Takechiyo spent two years in Oda custody. In 1549 the Oda exchanged the future Tokugawa Ieyasu for Oda Nobuhiro.';
  }
}
for (const [serial,name,original] of [
  ['BOSS-001','Miyamoto Musashi','宮本武蔵'],
  ['BOSS-002','Sasaki Kojiro','佐々木小次郎'],
  ['BOSS-003']
]) {
  const boss=COMMANDERS.find(c=>c.boss && c.sourceCardNo===serial);
  if(!boss)continue;
  boss.cost=6;
  if(name){
    boss.nameAliases=[...new Set([...(boss.nameAliases||[]),boss.name,boss.originalName])];
    boss.name=boss.englishName=name;
    boss.originalName=original;
  }
}

function odaClanHolder(card) { return card.traits?.includes('Oda Clan'); }

// Evaluate the whole lineup each time. A new clan member also lowers the
// cost of its existing peers, so adding its cost to the old total is wrong.
function odaFormationCost(cards, costById=null) {
  let holders=0,total=0;
  for(const card of cards)if(odaClanHolder(card))holders++;
  const discount=Math.max(0,holders-1)*.5;
  for(const card of cards){
    const base=Number(card.cost)||0;
    const cost=odaClanHolder(card)?Math.max(1,base-discount):base;
    if(costById)costById[card.id]=cost;
    total+=cost;
  }
  return total;
}

function odaCandidateCost(team,total,card){
  return odaClanHolder(card)?odaFormationCost([...team,card]):total+Number(card.cost||0);
}
