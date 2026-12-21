"""Card browsing, reversible selected cards and independent registry order choices."""
from pathlib import Path

HERE = Path(__file__).parent

def patch(parts):
    src=parts['app']
    def replace(old, new):
        nonlocal src
        if src.count(old)!=1:
            raise ValueError(f'Expected one library anchor {old!r}, got {src.count(old)}')
        src=src.replace(old,new,1)
    key = 'function filterCommanders(query, faction, ownership, filters={}) {'
    replace(key,(HERE/'collection.js').read_text(encoding='utf8')+'\n'+key)
    replace("""    <div class="printed-detail">${cardImageHtml(card,'printed-detail-face')}<details><summary>View card back</summary>${cardImageHtml(card,'printed-detail-face','back')}</details></div>""",
            """    <div class="printed-detail">${generalFlipHtml(card)}</div>""")
    replace('  const paged = pageSlice(filtered, state.deckPage);',"""  rosterSortControl('deck',$('#deck-result-count').parentElement,renderDeckBuilder);
  const paged = pageSlice(orderRoster(filtered,'deck'),state.deckPage);""")
    replace("  if (!getCommander(state.deckSelectedId)) state.deckSelectedId = paged.items[0]?.id || null;",
            """  if(!paged.items.some(c=>c.id===state.deckSelectedId)){
    state.deckSelectedId=paged.items[0]?.id || null;
    $('#deck-card-pool').scrollTop=0;
  }""")
    replace('    state.deckSelectedId = el.dataset.cardId;',"""    if(state.deckSelectedId===el.dataset.cardId && event.target.closest('.printed-thumb')){
      $('#deck-general-detail .general-flip')?.click();return;
    }
    state.deckSelectedId = el.dataset.cardId;
    $('#deck-general-detail').scrollTop=0;""")
    i=src.index('  const paged = pageSlice(filtered, state.collectionPage);')
    j=src.index("  $('#collection-page-label').textContent",i)
    src=src[:i]+"""  initLibraryRoster();
  const toolbar=$('#library-commanders .library-list-head');
  rosterSortControl('collection',toolbar,renderCollectionCommanders);
  const n=['Factions','Troops','Costs','Eras','Rarities','Ownerships'].reduce((sum,field)=>sum+state['collection'+field].length,0);
  $('#library-filter-button').textContent=n?'Filters ('+n+')':'Filters';
  const paged=pageSlice(orderRoster(filtered,'collection'),state.collectionPage);
  state.collectionPage=paged.page;
  $('#library-player-summary').innerHTML=rosterPlayerSummaryHtml();
  const list=$('#collection-grid');
  const current=paged.items.some(c=>c.id===state.collectionSelectedId);
  if(!current)state.collectionSelectedId=paged.items[0]?.id||null;
  $('#collection-result-count').textContent=filtered.length.toLocaleString()+(filtered.length===1?' general':' generals');
  list.innerHTML=paged.items.map(c=>libraryRosterItem(c,state.collectionSelectedId===c.id)).join('')||'<div class="muted roster-list-empty">No generals match these filters.</div>';
  if(!current)list.scrollTop=0;
  list.onchange=event=>{
    if(event.target.name==='library-choice')selectLibraryCard(event.target.value);
  };
  list.onclick=event=>{
    const thumbnail=event.target.closest('.printed-thumb');
    if(thumbnail && thumbnail.closest('[data-card-id]')?.dataset.cardId===state.collectionSelectedId){
      event.preventDefault();$('#collection-general-detail .general-flip')?.click();
    }
  };
  selectLibraryCard(state.collectionSelectedId);
"""+src[j:]
    replace("""  $('#library-gear-count').textContent=`${ownedWarGearTotal()} / ${WAR_GEAR.length} obtained`;
  $('#library-gear-grid').innerHTML=WAR_GEAR.map(g=>gearTile(g)).join('');""",
            """  rosterSortControl('gear',$('#library-gear-count').parentElement,renderGearLibrary);""")
    replace("$('#library-gear-grid').innerHTML = WAR_GEAR.map(g => gearTile(g)).join('');",
            "$('#library-gear-grid').innerHTML = orderRoster(WAR_GEAR,'gear').map(g => gearTile(g)).join('');")
    replace("  $('#library-doctrine-grid').innerHTML = SCHOOLS.map(s =>",
            """  rosterSortControl('doctrines',$('#library-doctrine-count').parentElement,renderDoctrineLibrary);
  $('#library-doctrine-grid').innerHTML = orderRoster(SCHOOLS,'doctrines').map(s =>""")
    parts['app']=src
    parts['css']+='\n'+(HERE/'collection.css').read_text(encoding='utf8')+'\n'
