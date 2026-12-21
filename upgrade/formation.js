// Preferences belong to the saved deck. The formation is a temporary working copy.
function fmPreferences(list) {
  return Array.from({length:LOADOUT_SLOT_COUNT}, (_,i)=>{
    const item=list?.[i];
    return {
      schoolId:SCHOOLS.some(s=>s.id===item?.schoolId)?item.schoolId:'unit',
      gearId:WAR_GEAR.some(g=>g.id===item?.gearId)?item.gearId:'revival-tea-cup'
    };
  });
}

let fmSession=null;
function fmDeck() { return fmSession?.ids || state.deck; }
function fmStart(slot) {
  const pref=state.loadoutPreferences[slot];
  state.selectedGear=ownedGearCount(pref.gearId)>0 ? pref.gearId
    : ownedGearCount('revival-tea-cup')>0 ? 'revival-tea-cup'
    : WAR_GEAR.find(g=>ownedGearCount(g.id)>0)?.id || 'revival-tea-cup';
  state.selectedSchool=pref.schoolId;
  fmSession={
    ids:[...(slot===state.activeLoadoutSlot ? state.deck : state.loadouts[slot])],
    slot,page:0,query:'',selectedOnly:false,locked:false
  };
}

// Small vector emblems for equipment classes and doctrines.
function fmCrest(item) {
  const motifs={
    unit:'M8 27V5l16 6-16 6M13 20l11-4v10l-11-3Z',
    morale:'M16 3c5 10-5 8 2 15 4-2 4-5 4-7 12 16-10 23-15 11-2-6 3-10 4-11 0 5 1 5 2 6-2-7 4-7 3-14Z',
    castle:'M5 26h22M7 26V15h18v11M4 15h24L16 8ZM8 8h16l-8-5ZM12 26v-6h8v6M9 19v1M23 19v1',
    troop:'M8 27V14m0 0L6 12l2-6 2 6ZM16 27V11m0 0-3-3 3-6 3 6ZM24 27V14m0 0-2-2 2-6 2 6Z',
    assault:'M6 26 26 6l-3 8-5-5 8-3M6 6l3 8 5-5-8-3 20 20M6 21l5 5M21 26l5-5',
    defense:'M16 3 5 8v8q0 8 11 13 11-5 11-13V8ZM16 8v15m-6-10h12',
    mobility:'M5 8h22L15 23l-6-5h8l4-5H7M6 25h6',
    cup:'M5 12h22q-1 12-11 12T5 12ZM10 27h12M13 4q-4 2 0 5m6-5q-4 2 0 5',
    jewel:'M4 12l7-7h10l7 7-12 15ZM4 12h24M16 27l-6-15 6-7 6 7Z',
    bow:'M5 6q20-1 21 20ZM4 28 26 6m-6 0h6v6M6 22v4h4',
    weapon:'M5 27l8-8M6 16l10 10M10 20 21 7l6-2-2 6-13 11',
    horse:'M9 27c12-11 1-6 0-6l-4-4L16 6V3c10 4 11 15 11 24ZM13 12v1m-6 2 6 5m8-10 3 4-2 3 3 4'
  };
  const tag=item.name+' '+item.category;
  const motif=motifs[item.id] || motifs[/tea cup/i.test(tag)?'cup':/armor/i.test(tag)?'defense':
    /horse/i.test(tag)?'horse':/bow/i.test(tag)?'bow':/soul/i.test(tag)?'morale':
    /spear/i.test(tag)?'troop':/weapon/i.test(tag)?'weapon':/banner/i.test(tag)?'unit':'jewel'];
  return `<svg class="fm-crest" width="40" height="40" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="${motif}"/></svg>`;
}

function fmSupport(preferred) {
  const host=$(preferred?'#fm-preferences':'#fm-selection');
  const pref=state.loadoutPreferences[preferred?state.activeLoadoutSlot:fmSession.slot];
  const schoolId=preferred ? pref.schoolId : state.selectedSchool;
  const gearId=preferred ? pref.gearId : state.selectedGear;
  const depleted=WAR_GEAR.find(g=>g.id===pref.gearId&&!ownedGearCount(g.id));
  const gear=WAR_GEAR.filter(g=>ownedGearCount(g.id)>0);
  function picker(items,chosen,isGear) {
    const selected=items.find(item=>item.id===chosen)||WAR_GEAR.find(g=>g.id===chosen);
    const title=(preferred?'Preferred ':'')+(isGear?'War Gear':'Doctrine');
    const name=host.id+(isGear?'-gear':'-school');
    const warn=isGear&&depleted&&(preferred || gearId==='revival-tea-cup');
    return `<details class="fm-picker${isGear?' fm-gear':''}">
      <summary>${fmCrest(selected)}<span><small>${title}</small><strong>${escapeHtml(selected.name)}</strong>
      ${warn?`<em>${preferred?'Out of stock':escapeHtml(depleted.name)+' unavailable'}</em>`:''}</span></summary>
      <div class="fm-menu" role="radiogroup" aria-label="${title}">
      ${items.map(item=>`<label class="fm-choice${item.id===chosen?' fm-chosen':''}">
        <input type="radio" name="${name}" data-fm-key="${isGear?'gearId':'schoolId'}" value="${escapeHtml(item.id)}" ${item.id===chosen?'checked':''}>
        ${fmCrest(item)}<span><strong>${escapeHtml(item.name)}</strong>
        ${isGear?`<small>${escapeHtml(item.category)} · ${escapeHtml(item.rarity)} · ${item.reusable?'Reusable':`Owned ×${ownedGearCount(item.id)}`}</small>`:''}
        <span>${escapeHtml(item.description||'')}</span>
        ${isGear?'':`<span class="fm-forms">${item.forms.map((f,i)=>`<span><b>${(i+1)*100}% · ${escapeHtml(f.name)}</b> ${escapeHtml(f.description||f.effect)}</span>`).join('')}</span>`}
        </span></label>`).join('')}
      ${isGear?'<button type="button" class="ghost" data-fm-shop>Open Gear Shop</button>':''}</div>
    </details>`;
  }
  host.innerHTML=picker(gear,gearId,true)+picker(SCHOOLS,schoolId,false);
  host.onchange=event=>{
    const input=event.target;
    const key=input.dataset.fmKey;
    if(!key||(!preferred&&fmSession.locked))return;
    if(preferred){
      pref[key]=input.value;
      saveProgress();
    }else if(key==='schoolId')state.selectedSchool=input.value;
    else state.selectedGear=input.value;
    fmSupport(preferred);
    host.querySelector(key==='gearId'?'.fm-gear summary':'.fm-picker:not(.fm-gear) summary').focus({preventScroll:true});
  };
  for(const d of host.querySelectorAll('details')){
    d.onclick=event=>{
      if(event.target.matches('input[type="radio"][checked]'))d.open=false;
    };
    d.ontoggle=()=>{
      if(!d.open)return;
      const menu=d.querySelector('.fm-menu'), active=d.querySelector('.fm-chosen');
      if(active)menu.scrollTop=active.offsetTop-7;
      if(menu.getBoundingClientRect().bottom>window.innerHeight)d.scrollIntoView({block:'start',behavior:'instant'});
    };
    d.onkeydown=event=>{
      if(event.key!=='Escape')return;
      d.open=false;
      d.querySelector('summary').focus({preventScroll:true});
      event.stopPropagation();
    };
  }
  host.querySelector('[data-fm-shop]').onclick=()=>{renderGearShop();showScreen('gear-shop');};
}

document.addEventListener('click',event=>{
  for(const d of document.querySelectorAll('.fm-picker[open]')){
    if(!d.contains(event.target))d.open=false;
  }
},true);

function fmLock(locked) {
  fmSession.locked=locked;
  $('#fm-selection').inert=locked;
  $('#fm-council').classList.toggle('fm-locked',locked);
  $('#fm-council').querySelectorAll('.fm-header button,.fm-header select,[data-fm-remove],[data-fm-card]').forEach(el=>el.disabled=locked);
}

function fmInfo(c,ds) {
  const effective=ds.costById?.[c.id]??(c.traits?.includes('Oda Clan')?deckStats([...fmDeck(),c.id]).costById?.[c.id]:null)??c.cost;
  const cost=effective<c.cost?`<s>${c.cost}</s> → ${effective}`:effective;
  return `<small>${escapeHtml(c.sourceCardNo||'')} · ${escapeHtml(c.rarity||'')} · ${escapeHtml(TROOP_TYPES[c.troop]?.name||c.troop)} · <b>${cost} Cost</b></small>`;
}

function fmOptions(ds) {
  const {query,selectedOnly,locked}=fmSession;
  const list=selectedOnly?ds.cards:COMMANDERS.filter(c=>availableGeneral(c.id)).sort(compareGeneralCardNumber);
  const matches=query ? list.filter(c=>(searchableCommanderText(c)+' '+(TROOP_TYPES[c.troop]?.name||'').toLowerCase()).includes(query)) : list;
  const size=24, pages=Math.max(1,Math.ceil(matches.length/size));
  const page=fmSession.page=Math.max(0,Math.min(pages-1,fmSession.page));
  $('#fm-count').textContent=matches.length+(selectedOnly?' selected':' available');
  $('#fm-page').textContent=(page+1)+' / '+pages;
  $('#fm-selected').setAttribute('aria-pressed',String(selectedOnly));
  $('#fm-previous').disabled=!page;
  $('#fm-next').disabled=page===pages-1;
  $('#fm-page').parentElement.hidden=pages===1;
  $('#fm-options').innerHTML=matches.slice(page*size,(page+1)*size).map((card,i)=>{
    const c={...card,printing:battlePrinting(card)};
    const selected=fmDeck().includes(c.id), key='fm-g-'+i;
    const thumb=selected ? generalFlipHtml(c) : `<label for="${key}">${cardImageHtml(c,'printed-thumb')}</label>`;
    return `<div class="fm-candidate${selected?' fm-chosen':''}"><input type="checkbox" id="${key}" data-fm-card="${escapeHtml(c.id)}" ${selected?'checked':''} ${locked?'disabled':''}>
      <div class="fm-thumb">${thumb}</div>
      <label for="${key}"><strong>${escapeHtml(c.name)}</strong>${fmInfo(c,ds)}</label></div>`;
  }).join('')||'<p class="fm-empty">No matching generals.</p>';
}

function fmGeneral(c,ds) {
  const abilities=[...(c.traitsDetailed||[]),...(c.stackingAbilities||[])];
  return `<article class="fm-general">
    <div class="fm-portrait">${generalFlipHtml({...c,printing:battlePrinting(c)})}</div>
    <div class="fm-detail">
      <h4>${escapeHtml(c.name)}</h4>${fmInfo(c,ds)}
      <div class="fm-stats"><b>HP ${c.maxHp}</b><b>STR ${c.strength}</b><b>INT ${c.intellect}</b></div>
      <small>${escapeHtml(c.era||'')} · ${escapeHtml(FACTIONS[c.faction]?.name||c.faction)}</small>
      <button type="button" class="ghost" data-fm-remove="${escapeHtml(c.id)}" aria-label="Remove ${escapeHtml(c.name)}">Remove</button>
    </div>
    <div class="fm-effects">
      ${abilities.map(a=>`<p><strong>${escapeHtml(a.name)}</strong> ${escapeHtml(completeAbilityDescription(c,a))}</p>`).join('')}
      ${c.tactic?`<p><strong>${escapeHtml(c.tactic.name)} · ${c.tactic.morale??0} Morale</strong> ${escapeHtml(completeTacticDescription(c))}</p>`:''}
    </div></article>`;
}

function fmError(message) {
  const v=$('#prebattle-validation');
  v.className='message error';
  v.textContent=message;
}

function fmRenderTeam() {
  const ids=fmDeck(), ds=deckStats(ids);
  fmOptions(ds);
  $('#fm-counts').innerHTML=`<b>${ds.cardCount} / 8</b> Generals <b class="${ds.totalCost>9?'fm-over':''}">${ds.totalCost.toFixed(1)} / 9</b> Cost`;
  $('#fm-team-mode').textContent='This battle only';
  $('#prebattle-deck').innerHTML=ds.cards.map(c=>fmGeneral(c,ds)).join('')+
    (teamStackingAbilitySummary(ds.cards).length?teamStackingAbilitiesHtml(ds.cards,'team-stacking-abilities prebattle-stacking-abilities'):'')
    || '<p class="fm-empty">Choose a general to see their card, abilities and tactic.</p>';
  const network=isWirelessMode(), locked=network&&Boolean(state.wireless.localReady);
  fmLock(locked);
  const story=activeStoryMission();
  const error=!ds.cardCount?'Choose at least one general.':
    ds.totalCost>9?'Reduce your cost to 9 or less.':
    ds.cardCount>8?'Choose up to eight generals.':
    ds.uniqueNames<ds.cardCount?'Choose one version of each general.':
    !ds.valid?'This boss cannot fight with the other selected generals.':
    !ids.every(availableGeneral)?'Remove any generals you no longer own or rent.':
    story&&!campaignDeckReady(story.campaign,ids)?`Include ${story.campaign.requiredNames.join(' and ')} for this mission.`:
    network&&!(state.wireless.connected&&state.wireless.verified)?'Connection lost. Reconnect to continue.':'';
  if(error)fmError(error);
  else{
    const v=$('#prebattle-validation');
    v.className='message success';
    v.textContent=locked?'Ready. Waiting for your opponent…':(state.selectedMode?.name||'Battle')+' · Ready to deploy';
  }
  const begin=$('#begin-battle');
  begin.disabled=Boolean(error)||locked;
  begin.textContent=locked?'Waiting for Opponent…':network?'Ready':'Position Generals';
}

function fmToggle(id,input) {
  if(fmSession.locked)return;
  const ids=fmDeck(), at=ids.indexOf(id);
  const c=getCommander(id);
  if(at>=0)ids.splice(at,1);
  else{
    const same=ids.map(getCommander).find(g=>g?.canonical===c?.canonical);
    if(same||ids.length>=8){
      if(input)input.checked=false;
      fmError(same?`Remove ${same.name} before adding another version.`:'Remove a general before selecting a ninth.');
      return;
    }
    ids.push(id);
  }
  const scroll=$('#fm-options').scrollTop, focused=input&&input===document.activeElement;
  fmRenderTeam();
  $('#fm-options').scrollTop=scroll;
  if(focused)document.getElementById(input.id)?.focus({preventScroll:true});
  if(at<0){
    const team=$('#prebattle-deck');
    const last=team.querySelector('article:last-of-type');
    if(last)team.scrollTop=last.offsetTop;
  }
}

function renderPrebattle(keep=false) {
  if(!fmSession||(!keep&&document.body.dataset.screen!=='prebattle'))fmStart(state.activeLoadoutSlot);
  $('#fm-loadout').innerHTML=state.loadouts.map((ids,i)=>
    `<option value="${i}">Loadout ${i+1} · ${(i===state.activeLoadoutSlot?state.deck:ids).length} generals</option>`).join('');
  $('#fm-loadout').value=fmSession.slot;
  $('#fm-loadout').onchange=event=>{fmStart(Number(event.target.value));renderPrebattle(true);};
  $('#fm-reset').onclick=()=>{fmStart(fmSession.slot);renderPrebattle(true);};
  $('#prebattle-edit-deck').onclick=()=>{
    if(state.activeLoadoutSlot!==fmSession.slot)state.deck=[...state.loadouts[fmSession.slot]];
    state.deckSlotSelection=state.activeLoadoutSlot=fmSession.slot;
    state.deckReturnScreen='prebattle';
    renderDeckBuilder();
    showScreen('deck');
  };
  fmSupport(false);
  const refresh=()=>{
    fmOptions(deckStats(fmDeck()));
    $('#fm-options').scrollTop=0;
  };
  $('#fm-search').value=fmSession.query;
  $('#fm-search').oninput=event=>{
    fmSession.query=event.target.value.trim().normalize('NFKC').toLowerCase();
    fmSession.page=0;
    refresh();
  };
  $('#fm-selected').onclick=()=>{fmSession.selectedOnly=!fmSession.selectedOnly;fmSession.page=0;refresh();};
  $('#fm-previous').onclick=()=>{fmSession.page--;refresh();};
  $('#fm-next').onclick=()=>{fmSession.page++;refresh();};
  $('#fm-options').onchange=event=>{
    const input=event.target;
    if(input.dataset.fmCard)fmToggle(input.dataset.fmCard,input);
  };
  $('#prebattle-deck').onclick=event=>{
    const remove=event.target.closest('[data-fm-remove]');
    if(remove)fmToggle(remove.dataset.fmRemove);
  };
  fmRenderTeam();
  $('#fm-options').scrollTop=$('#prebattle-deck').scrollTop=0;
}
