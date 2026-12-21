// Both selected-card views share one reversible physical-card control.
function generalFlipHtml(card) {
  if (!card) return '';
  const name=escapeHtml(card.name||'General');
  const front=cardImageHtml(card,'general-flip-front');
  const back=cardImageHtml(card,'general-flip-back','back');
  if(!front || !back)return front||back;
  return '<button type="button" class="general-flip" data-flip-name="'+name+'" aria-label="'+name+' · Show back" aria-pressed="false">'+
    '<span class="general-flip-frame" aria-hidden="true">'+front+back+'</span>'+
    '<span class="general-flip-hint"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h12v14H6z M2 12c0 4 18 4 20 0 M19 10l3 2-3 3"/></svg><span>Show back</span></span></button>';
}
document.addEventListener('click',event=>{
  const button=event.target.closest?.('button.general-flip');
  if(!button || button.dataset.turning)return;
  const back=button.getAttribute('aria-pressed')!=='true';
  const caption=back?'Show front':'Show back';
  const frame=button.querySelector('.general-flip-frame');
  const thumb=button.closest('#collection-general-detail')?$('#collection-grid .selected .printed-thumb'):null;
  const swap=()=>{
    if(thumb && button.isConnected){
      thumb.src=frame.querySelector(back?'.general-flip-back':'.general-flip-front').src;
      thumb.alt=button.dataset.flipName+(back?' card back':' card front');
    }
    button.setAttribute('aria-pressed',String(back));
    button.setAttribute('aria-label',button.dataset.flipName+' · '+caption);
    button.querySelector('.general-flip-hint span').textContent=caption;
  };
  if(!frame.animate || document.body.classList.contains('reduce-motion') ||
     window.matchMedia('(prefers-reduced-motion: reduce)').matches){swap();return;}
  // Swap at the edge-on frame. This avoids WebView's blank backface bug
  // and keeps the back lettering upright in either direction.
  const angle=back?89:-89;
  const edge=n=>'perspective(840px) rotateY('+n+'deg)';
  const turn=(from,to,duration,easing)=>{
    const frames=[{transform:edge(from)},{transform:edge(to)}];
    if(thumb && button.isConnected)thumb.animate(frames,{duration,easing});
    return frame.animate(frames,{duration,easing});
  };
  button.dataset.turning='true';
  const done=()=>delete button.dataset.turning;
  const outgoing=turn(0,angle,180,'ease-in');
  outgoing.oncancel=done;
  outgoing.onfinish=()=>{
    swap();
    const incoming=turn(-angle,0,220,'ease-out');
    incoming.onfinish=done;
    incoming.oncancel=done;
  };
});

const rosterOrderFields={
  number:'Card number',name:'Name',cost:'Cost',rarity:'Rarity',strength:'Strength',
  intellect:'Intellect',maxHp:'HP',morale:'Tactic morale',era:'Era',faction:'Faction',
  troop:'Troop type',copies:'Copies owned',original:'Default order',category:'Category'
};
const rosterOrders={};
const rosterCollator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
function rosterOrderKeys(scope) {
  return scope==='gear'?['original','name','category','rarity','copies']:
    scope==='doctrines'?['original','name']:Object.keys(rosterOrderFields).slice(0,12);
}
function rosterOrder(scope) {
  if(!rosterOrders[scope]){
    const fields=rosterOrderKeys(scope);
    let saved;
    try{saved=JSON.parse(localStorage.getItem('ghw-sort-'+scope))}catch{}
    rosterOrders[scope]=fields.includes(saved?.by)?{by:saved.by,desc:saved.desc===true}:{by:fields[0],desc:false};
  }
  return rosterOrders[scope];
}
function orderRoster(items,scope) {
  const {by,desc}=rosterOrder(scope),direction=desc?-1:1;
  if(by==='original')return desc?[...items].reverse():items;
  if(by==='number')return desc?[...items].reverse():items; // filterCommanders already sorts card numbers.
  function value(c) {
    switch(by){
      case 'copies':return scope==='gear'?ownedGearCount(c.id):ownedCount(c.id);
      case 'cost':return scope==='deck' && typeof odaDisplayedCost==='function'?odaDisplayedCost(c):Number(c.cost);
      case 'faction':return FACTIONS[c.faction]?.name||c.faction;
      case 'troop':return TROOP_TYPES[c.troop]?.name||c.troop;
      case 'morale':return Number(c.tactic?.morale)||0;
      case 'rarity':return Object.keys(RARITIES).indexOf(c.rarity);
      default:return c[by]??'';
    }
  }
  // Compute dynamic costs exactly once per matching general before pagination.
  return items.map(c=>({card:c,key:value(c)}))
    .sort((a,b)=>direction*(typeof a.key==='number'&&typeof b.key==='number'?a.key-b.key:rosterCollator.compare(a.key,b.key)))
    .map(entry=>entry.card);
}
function rosterSortControl(scope,target,render){
  const id=scope+'-sort';
  let button=document.getElementById(id);
  if(!button){
    button=document.createElement('button');
    button.className='ghost roster-sort-control';
    button.type='button';button.id=id;button.setAttribute('aria-haspopup','dialog');
    target.append(button);
    button.onclick=()=>{
      const order=rosterOrder(scope),dialog=document.createElement('dialog');
      dialog.className='roster-order-dialog';dialog.setAttribute('aria-labelledby','order-title');
      dialog.innerHTML='<form method="dialog"><h3 id="order-title">Sort '+(scope==='gear'?'war gear':scope==='doctrines'?'doctrines':'generals')+'</h3>'+
        '<div class="roster-order-options">'+rosterOrderKeys(scope).map(field=>
          '<label><input type="radio" name="field" value="'+field+'" '+(order.by===field?'checked':'')+'><span>'+rosterOrderFields[field]+'</span></label>').join('')+
        '</div><div class="roster-order-direction"><label><input type="radio" name="direction" value="asc" '+(!order.desc?'checked':'')+'>Ascending</label>'+
        '<label><input type="radio" name="direction" value="desc" '+(order.desc?'checked':'')+'>Descending</label></div>'+
        '<div class="roster-order-actions"><button value="cancel" class="ghost">Cancel</button><button value="apply" class="primary-button">Apply</button></div></form>';
      document.body.append(dialog);
      dialog.onclose=()=>{
        const selection=new FormData(dialog.querySelector('form'));
        dialog.remove();
        if(dialog.returnValue!=='apply')return;
        order.by=selection.get('field');order.desc=selection.get('direction')==='desc';
        try{localStorage.setItem('ghw-sort-'+scope,JSON.stringify(order))}catch{}
        if(scope==='deck'||scope==='collection'){
          state[scope+'Page']=1;state[scope+'SelectedId']=null;
          $(scope==='deck'?'#deck-card-pool':'#collection-grid').scrollTop=0;
        }
        render();
      };
      dialog.showModal();
    };
  }
  const {by,desc}=rosterOrder(scope);
  button.title='Sort by '+rosterOrderFields[by]+(desc?' descending':' ascending');
  button.setAttribute('aria-label',button.title);
  button.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h9M3 10h6M3 15h3M15 4v12m-3-3 3 3 3-3"/></svg> Sort'+
    (by===rosterOrderKeys(scope)[0]&&!desc?'':'<small>'+rosterOrderFields[by]+(desc?' ↓':' ↑')+'</small>');
}
function initLibraryRoster(){
  const list=$('#library-commanders .roster-list-panel');
  if($('#library-filter-button'))return;
  const panel=$('#library-commanders .roster-filter-panel'),header=list.querySelector('.panel-title-row');
  const search=panel.querySelector('.roster-search-row');
  const summary=$('#library-player-summary');
  const filters=document.createElement('dialog');
  filters.id='library-filter-dialog';filters.className='roster-order-dialog';
  filters.setAttribute('aria-labelledby','library-filter-title');
  filters.innerHTML='<h3 id="library-filter-title">Filter generals</h3><div class="roster-order-actions"><button type="button" class="ghost">Clear filters</button><button type="button" class="primary-button">Done</button></div>';
  const actions=filters.querySelector('.roster-order-actions');
  actions.before(panel);document.body.append(filters);
  const toolbar=document.createElement('div');toolbar.className='library-toolbar';
  toolbar.append(search);
  list.before(toolbar);
  const button=document.createElement('button');
  button.type='button';button.id='library-filter-button';button.className='ghost';
  button.setAttribute('aria-haspopup','dialog');button.onclick=()=>filters.showModal();
  toolbar.append(button);
  actions.firstElementChild.onclick=()=>{
    for(const field of ['Factions','Troops','Costs','Eras','Rarities','Ownerships'])state['collection'+field]=[];
    state.collectionPage=1;populateCollectionFilterOptions();renderCollectionCommanders();
    filters.querySelectorAll('details').forEach(el=>el.open=false);
  };
  actions.lastElementChild.onclick=()=>filters.close();
  const account=summary.closest('.roster-left-column');
  const info=document.createElement('details');
  info.className='library-account';
  info.innerHTML='<summary>Player record</summary>';info.append(summary);
  filters.insertBefore(info,actions);
  account.remove();
  $('#collection-search').placeholder='Name, card number, tactic or ability';
  $('#collection-search').setAttribute('aria-label','Search generals');
  $('#collection-grid').classList.add('cq-deck-list');
  $('#collection-grid').setAttribute('role','radiogroup');
  header.classList.add('library-list-head');
}
function libraryRosterItem(c,selected){
  const n=ownedCount(c.id),choice=selected?' checked':'';
  return '<label class="library-general-option'+(selected?' selected':'')+'" data-card-id="'+escapeHtml(c.id)+'">'+
    '<input name="library-choice" type="radio" value="'+escapeHtml(c.id)+'"'+choice+'>'+
    cardImageHtml({...c,printing:battlePrinting(c)},'printed-thumb')+
    '<span><b>'+escapeHtml(c.name)+'</b><small>'+escapeHtml([c.sourceCardNo,c.era,c.rarity,'Cost '+c.cost].filter(Boolean).join(' · '))+
    '</small><small>'+escapeHtml(TROOP_TYPES[c.troop]?.name||c.troop)+' · '+(n?'Owned ×'+n:state.rentals[c.id]===1?'Rental':'Unowned')+'</small></span></label>';
}
function libraryBio(card){
  const paragraphs=Array.isArray(card.longBio)?card.longBio:[card.bioFull||card.bio];
  const links=(Array.isArray(card.bioLinks)?card.bioLinks:[]).filter(x=>x?.url&&/^https?:\/\//i.test(x.url));
  if(!paragraphs.some(Boolean))return '';
  return '<section class="library-biography"><h4>Biography</h4>'+paragraphs.filter(Boolean).map(p=>'<p>'+escapeHtml(p)+'</p>').join('')+
    (links.length?'<details><summary>Sources</summary>'+links.map(x=>'<a target="_blank" rel="noopener noreferrer" href="'+escapeHtml(x.url)+'">'+escapeHtml(x.title||x.url)+'</a>').join('')+'</details>':'')+'</section>';
}
function libraryDetail(card) {
  if(!card)return '<div class="roster-detail-empty"><strong>No matching generals</strong><span>Try a different search or clear the filters.</span></div>';
  const c={...card,printing:battlePrinting(card)};
  const alt=alternateArtSerials(card.sourceCardNo).length?
    '<button type="button" class="ghost" data-alt-card="'+escapeHtml(card.sourceCardNo)+'" data-general-id="'+escapeHtml(card.id)+'" data-general-name="'+escapeHtml(card.name)+'">View Alt Arts</button>':'';
  const abilities=[...(card.traitsDetailed||[]),...(card.stackingAbilities||[])];
  const abilityCopy=abilities.map(a=>'<li><strong>'+escapeHtml(a.name)+'</strong>'+effectCopyHtml(completeAbilityDescription(card,a),a.description)+'</li>').join('');
  return '<article class="cq-general-window library-window">'+
    '<div class="library-card-column"><div class="printed-detail">'+generalFlipHtml(c)+'</div>'+alt+'</div>'+
    '<div class="library-general-data"><div class="library-serial">'+escapeHtml(c.printing||card.sourceCardNo)+' · '+escapeHtml(RARITIES[card.rarity]?.name||card.rarity)+'</div>'+
    '<h3>'+generalNameHtml(card)+'</h3><p>'+escapeHtml([card.era,FACTIONS[card.faction]?.name,TROOP_TYPES[card.troop]?.name].filter(Boolean).join(' · '))+'</p>'+
    '<dl class="library-values">'+[['Cost',card.cost],['HP',card.maxHp],['STR',card.strength],['INT',card.intellect]].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+escapeHtml(v)+'</dd></div>').join('')+'</dl>'+
    '<div class="library-owned">'+(ownedCount(card.id)?'Owned ×'+ownedCount(card.id):state.rentals[card.id]===1?'Rental · 1 battle':'Unowned')+'</div></div></article>'+
    libraryBio(card)+
    '<section class="library-powers"><h4>Abilities</h4><ul class="roster-effect-list">'+(abilityCopy||'<li>No additional abilities.</li>')+'</ul></section>'+
    '<section class="library-powers"><h4>Tactic · '+escapeHtml(card.tactic?.name||'None')+' · '+escapeHtml(card.tactic?.morale??0)+' Morale</h4>'+effectCopyHtml(completeTacticDescription(card),card.tactic?.description)+'</section>'+
    (/musashi/i.test(String(card.name||''))?'<section class="library-powers"><h4>Five Rings</h4><p>'+escapeHtml(fiveRingsDescription())+'</p></section>':'');
}
function selectLibraryCard(id) {
  const card=getCommander(id),detail=$('#collection-general-detail');
  const previous=detail.querySelector('.general-flip[aria-pressed=true] .general-flip-front');
  if(previous && id!==state.collectionSelectedId){
    const thumb=$('#collection-grid .selected .printed-thumb');
    if(thumb && thumb.closest('[data-card-id]').dataset.cardId===state.collectionSelectedId){
      thumb.src=previous.src;thumb.alt=previous.alt;
    }
  }
  state.collectionSelectedId=id;
  for(const row of $$('#collection-grid [data-card-id]')){
    const selected=row.dataset.cardId===id;
    row.classList.toggle('selected',selected);
    row.querySelector('input').checked=selected;
  }
  detail.innerHTML=libraryDetail(card);detail.scrollTop=0;
  if(card&&isDeveloperAccount()){
    const edit=document.createElement('button');
    edit.type='button';edit.className='ghost';edit.dataset.editCrop='';
    edit.textContent='Adjust card art';edit.onclick=()=>editLibraryArt(card);
    detail.querySelector('.printed-detail').after(edit);
  }
}
