"""Per-deck defaults and live battle selection, shared by web and Android."""
from pathlib import Path

def text(name):
    return Path(__file__).with_name('formation.' + name).read_text(encoding='utf8').strip()+'\n'

def once(src,old,new):
    if src.count(old)!=1: raise ValueError('Formation anchor missing or ambiguous: '+old)
    return src.replace(old,new,1)

def patch(parts):
    html=parts['html']
    left=html.index('<div class="reference-deck-support-row">')
    right=html.index('<section class="panel reference-deck-cards">',left)
    html=html[:left]+'<div class="reference-deck-support-row fm-support" id="fm-preferences"></div>\n'+html[right:]
    left=html.index('<div class="prebattle-grid">')
    right=html.index('<div class="prebattle-footer">',left)
    html=html[:left]+text('html')+html[right:]
    parts['html']=once(html,'<h2>Doctrine, formation and war gear</h2>','<h2>Battle Formation</h2>')
    parts['css']+='\n'+text('css')
    app=parts['app']
    for old,new in [
      ('loadouts: normalizeLoadouts(legacyLoadouts),','loadouts: normalizeLoadouts(legacyLoadouts),\n      loadoutPreferences:fmPreferences(parsed.loadoutPreferences),'),
      ('loadouts:normalizeLoadouts(null),','loadouts:normalizeLoadouts(null),\n      loadoutPreferences:fmPreferences(),'),
      ('loadouts: progress.loadouts,','loadouts: progress.loadouts,\n  loadoutPreferences:progress.loadoutPreferences,'),
      ('loadouts: state.loadouts,','loadouts: state.loadouts,\n      loadoutPreferences:state.loadoutPreferences,'),
      ('if(Array.isArray(data.loadouts)){','if(Array.isArray(data.loadoutPreferences)) state.loadoutPreferences=fmPreferences(data.loadoutPreferences);\n  if(Array.isArray(data.loadouts)){'),
      ('function renderDeckMenu() {','function renderDeckMenu() {\n  state.deckSlotSelection=state.activeLoadoutSlot;\n  fmSupport(true);'),
      ('function campaignDeckReady(campaign) {\n  const cards = state.deck.map','function campaignDeckReady(campaign,ids=state.deck) {\n  const cards = ids.map'),
    ]: app=once(app,old,new)
    for start,end in [('function submitWirelessReady() {','function maybeBeginWirelessPlacement() {'),
                      ('function openPlacementStep() {','function resetPlayerFormation() {')]:
        a,b=app.index(start),app.index(end)
        block=app[a:b].replace('state.deck','fmDeck()').replace('campaignDeckReady(story.campaign)','campaignDeckReady(story.campaign,fmDeck())')
        if 'fmDeck()' not in block: raise ValueError('No deck in '+start)
        if 'submitWirelessReady() {' in start:
            block=once(block,'state.wireless.localReady = payload;',"""state.wireless.localReady = payload;
  fmLock(true);""")
        app=app[:a]+block+app[b:]
    a=app.index('function leavePlacementStep() {')
    b=app.index('function renderPrebattle() {',a)
    c=app.index('function bannerPoolSummary(',b)
    app=app[:a]+once(app[a:b],"showScreen('prebattle');","renderPrebattle(true);showScreen('prebattle');")+text('js')+'\n'+app[c:]
    parts['app']=app
