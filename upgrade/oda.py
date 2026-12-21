"""Oda Clan deck costs, boss revisions and matching printed cards."""
from pathlib import Path


def snippet(part):
    return Path(__file__).with_name('oda-'+part+'.js').read_text(encoding='utf8').strip()+'\n'


def once(src,old,new):
    if src.count(old)!=1:
        raise ValueError(f'Expected one Oda patch anchor {old[:95]!r}, got {src.count(old)}')
    return src.replace(old,new,1)


def roster(src):
    end="range:'Self',description,fullDescription:description}});\n}"
    src=once(src,end,end+'\n\n'+snippet('data'))
    src=once(src,'  const totalCost = cards.reduce((sum,c)=>sum+c.cost,0);',"""  const costById = Object.create(null);
  const totalCost = odaFormationCost(cards,costById);
  const odaSavings = cards.reduce((sum,c)=>sum+Number(c.cost||0),0)-totalCost;""")
    src=once(src,'return { cards, totalCost, cardCount:cards.length,','return { cards, totalCost, costById, odaSavings, cardCount:cards.length,')
    # A complete deck may qualify even when one of its prefixes is over budget.
    start=src.index('  const legal = [];',src.index('function legalizeDeckIds('))
    stop=src.index('  return legal;',start)
    src=src[:start]+"""  if (!Array.isArray(ids)) return [];
  const limits={maxCost,maxCards};
  if(ids.length<=maxCards){
    const full=deckStats(ids,limits);
    if(full.valid && full.cardCount===ids.length)return ids.slice();
  }
  const legal=[];
  for(const id of ids){
    if(legal.length>=maxCards)break;
    const candidate=deckStats([...legal,id],limits);
    if(candidate.valid && candidate.cardCount===legal.length+1)legal.push(id);
  }
"""+src[stop:]
    src=once(src,'const totalCost = cards.reduce((sum, card) => sum + Number(card.cost || 0), 0);',
             'const totalCost = odaFormationCost(cards);')
    # Excluding a clan member can raise the cost of the other cards.
    src=once(src,"""  const preferredLegal = legalizeDeckIds(preferredIds, { maxCost, maxCards })
    .filter(id => candidates.some(card => card.id === id));""","""  const preferredLegal = legalizeDeckIds(
    (Array.isArray(preferredIds)?preferredIds:[]).filter(id => candidates.some(card=>card.id===id)),
    {maxCost,maxCards});""")
    src=once(src,'let totalCost = team.reduce((sum, card) => sum + Number(card.cost || 0), 0);',
             'let totalCost = odaFormationCost(team);')
    assert src.count('totalCost + Number(card.cost || 0)')==4
    src=src.replace('totalCost + Number(card.cost || 0)','odaCandidateCost(team,totalCost,card)')
    src=once(src,'const nextCost = Number(next.cost || 0);','const nextCost = odaCandidateCost(team,totalCost,next)-totalCost;')
    src=once(src,'totalCost += Number(next.cost || 0);','totalCost = odaFormationCost(team);')
    return once(src,'totalCost += Number(best.card.cost || 0);','totalCost = odaFormationCost(team);')


def app(src):
    src=once(src,'function rosterGeneralRowHtml(card,',"""function odaDisplayedCost(card,ids=state.deck) {
  if(!card?.traits?.includes('Oda Clan'))return card?.cost;
  const projected=ids.includes(card.id)?ids:[...ids,card.id];
  return deckStats(projected).costById[card.id]??card.cost;
}

function rosterGeneralRowHtml(card,""")
    src=once(src,'<span class="roster-row-meta"><b>${card.cost}</b>',
             '<span class="roster-row-meta"><b>${showAction?odaDisplayedCost(card):card.cost}</b>')
    src=once(src,'function generalDetailHtml(card, showAltArts=false)',
             'function generalDetailHtml(card, showAltArts=false, inDeckBuilder=false)')
    src=once(src,'generalDetailHtml(selected, true);','generalDetailHtml(selected, true, true);')
    src=once(src,'<span>Cost ${card.cost}</span><span>${escapeHtml(troop.name)}</span>',
             '<span>Cost ${inDeckBuilder ? odaDisplayedCost(card) : card.cost}</span><span>${escapeHtml(troop.name)}</span>')
    src=once(src,'<small>${card.cost} Cost</small></button>','<small>${stats.costById[card.id]} Cost</small></button>')
    src=once(src,'${c.cost} cost</small></span><button data-remove=', '${stats.costById[c.id]} cost</small></span><button data-remove=')
    src=once(src,'    cost: state.deckCosts,','    cost: state.deckCosts, odaDeck:true,')
    src=once(src,'costs.some(cost => Number(c.cost) === Number(cost))',
             'costs.some(cost => Number(filters.odaDeck?odaDisplayedCost(c):c.cost) === Number(cost))')
    src=once(src,"msg.textContent = stats.valid ? 'Deck is legal and ready.'",
             "msg.textContent = stats.valid ? (stats.odaSavings>0?`Deck ready. Oda Clan saves ${stats.odaSavings.toFixed(1)} COST.`:'Deck is legal and ready.')")
    src=once(src,'    const legal = [];\n    const names = new Set();\n    let totalCost = 0;','    const legal = [];')
    src=once(src,"""      if (!card || legal.length >= 8 || names.has(card.canonical) || totalCost + card.cost > 9.0001) continue;
      legal.push(id);
      names.add(card.canonical);
      totalCost += card.cost;""","""      if(card && deckStats([...legal,id]).valid)legal.push(id);
      if(legal.length>=8)break;""")
    src=once(src,'if (Number.isFinite(Number(custom.cost))) card.cost =','if (!card.boss && Number.isFinite(Number(custom.cost))) card.cost =')
    src=once(src,'data-workshop-field="cost" type="number" min="0.5" max="4"',
             'data-workshop-field="cost" type="number" min="0.5" max="${card.boss?6:4}" ${card.boss?"readonly":""}')
    src=once(src,'${enemyStats.totalCost.toFixed(1)} / 9 cost','${enemyStats.totalCost.toFixed(1)} / ${state.selectedMode?.eventBattle?14:9} cost')
    return src


def patch(parts):
    parts['data']=roster(parts['data'])
    parts['app']=app(parts['app'])
    art=once(parts['art'],'function buildFace(card,side,printing,art,crop) {',snippet('art')+'\nfunction buildFace(card,side,printing,art,crop) {')
    parts['art']=once(art,'  let svg = saved?.[side] || printedFaceSvg(serial, side);',
                      '  let svg = updateClanPrinting(saved?.[side] || printedFaceSvg(serial, side),card,side);')
    logic=once(parts['conquestLogic'],'team=[];let cost=0;','team=[];')
    parts['conquestLogic']=once(logic,
        'for(const c of pool)if(cost+c.cost<=9&&!team.some(id=>getCommander(id).canonical===c.canonical)){team.push(c.id);cost+=c.cost;if(team.length===8)break;}',
        'for(const c of pool)if(deckStats([...team,c.id]).valid){team.push(c.id);if(team.length===8)break;}')
    cq=once(parts['conquest'],'Cost ${c.cost}</p><p>HP','Cost ${deckStats(chosen).costById[c.id]??c.cost}</p><p>HP')
    parts['conquest']=once(cq,'Cost ${c.cost}</small></span></label>',
        'Cost ${stats.costById[c.id]??(c.traits?.includes("Oda Clan")?deckStats([...chosen,c.id]).costById[c.id]:c.cost)}</small></span></label>')

