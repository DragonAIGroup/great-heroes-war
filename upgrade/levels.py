"""Player progression and ranked access in both builds."""
from pathlib import Path

def asset(suffix):
    return Path(__file__).with_suffix('.'+suffix).read_text(encoding='utf-8').strip()

def patch(parts):
    def replace(old,new,count=1):
        nonlocal src
        if src.count(old)!=count:
            raise ValueError(f'Level patch expected {count} of {old!r}, found {src.count(old)}')
        src=src.replace(old,new)
    def after(anchor,text):
        replace(anchor,anchor+'\n'+text)

    src=parts['battle']
    after('    this.damageStats = { player:0, enemy:0, playerCastle:0, enemyCastle:0 };',"""    this.xpStats = {player:{defeats:0,tactics:0,synergy:0},enemy:{defeats:0,tactics:0,synergy:0}};
    this.xpCombos = {player:new Set(),enemy:new Set()};""")
    replace('  initializeAbilityEffects() {',"""  recordXpCombo(side,key) {
    const combos=this.xpCombos[side];
    combos.add(key);
    this.xpStats[side].synergy=combos.size;
  }

  initializeAbilityEffects() {""")
    after('      this.stackingProfiles[side]=stackingProfile;',"""      // Only active, multi-general effects count. Each distinct effect scores once.
      for (const [effect,entry] of stackingProfile) {
        if (entry.count>=2) this.recordXpCombo(side,'stack:'+effect);
      }
      const withTrait=name=>units.filter(unit=>this.hasAbility(unit,name));
      if (withTrait('Oda Clan').length>=2) this.recordXpCombo(side,'Oda Clan');
      const strength=withTrait('Troop Strength');
      if (strength.some(a=>strength.some(b=>a!==b && a.card.era===b.card.era))) this.recordXpCombo(side,'Troop Strength');
      if (withTrait('Alliance').some(a=>withTrait('Morale Boost').some(b=>a!==b))) this.recordXpCombo(side,'Alliance + Morale Boost');""")
    after('    const permanentlyRemoved=Boolean(u.temporarySummon);',"""    if (u.alive && !permanentlyRemoved) this.xpStats[u.side==='player'?'enemy':'player'].defeats++;""")
    replace('    this.applyTactic(u,tactic,paid);',"""    const alliesBefore=this.alliesOf(u).filter(a=>a!==u && a.alive && !a.temporarySummon)
      .map(a=>({unit:a,buffs:new Set(a.buffTimers),hp:a.hp}));
    this.applyTactic(u,tactic,paid);
    this.xpStats[u.side].tactics++;
    if (alliesBefore.some(({unit,buffs,hp})=>unit.hp>hp || unit.buffTimers.some(b=>!buffs.has(b)))) {
      this.recordXpCombo(u.side,'support:'+tactic.type);
    }""")
    replace('effects:effectSnapshot,damageStats:{...this.damageStats}', 'effects:effectSnapshot,damageStats:{...this.damageStats},guestXp:{...this.xpStats.enemy}')
    replace('    this.damageStats={\n      player:Number(snapshot.damageStats',"""    if (snapshot.guestXp) this.xpStats.player={...snapshot.guestXp};
    this.damageStats={
      player:Number(snapshot.damageStats""")
    parts['battle']=src

    src=parts['app']
    key='function sanitizeBattleRewards(value) {'
    replace(key,asset('js')+'\n\n'+key)
    after("  state.playerProfile.email=player?.email||'';","  initializePlayerProgress(state.playerProfile);")
    for gap,count in [(' ',1),('',2)]:
        replace('Math.max(1,'+gap+'Math.floor((Number(profile.wins || 0) + Number(profile.losses || 0)) / 5) + 1)','playerLevel(profile)',count)
    replace('Math.max(1, Math.floor((wins + losses) / 5) + 1)','playerLevel(profile)')
    replace('  const progress = Math.min(100, ((Number(profile.wins || 0) + Number(profile.losses || 0)) % 5) * 20);',"""  const xp=playerXp(profile), needed=levelXpRequired(level), progress=needed?100*xp/needed:100;
  $('#home-xp-text').textContent=formatXp(xp)+(needed?' / '+needed.toLocaleString():'')+' XP · '+nextLevelText(level);""")
    replace('<dt>Account #</dt>',"""${level>=MAX_PLAYER_LEVEL ? `<dt>XP since LV. 100</dt><dd>${formatXp(playerXp(profile))} XP · MAX LEVEL</dd>` :
      `<dt>XP</dt><dd>${playerXp(profile).toLocaleString()} / ${levelXpRequired(level).toLocaleString()}</dd><dt>Next reward</dt><dd>${nextLevelText(level)}</dd>`}<dt>Account #</dt>""")
    after('function renderDeveloperOptions() {\n  if (!isDeveloperAccount()) return;', '  renderLevelEditor();')

    # Preserve the wallet and progression on late multiplayer responses. Only
    # the account login loads the save. Matchmaking supplies rankings/stats.
    replace('  hydrateAccountGameData(payload.gameData);','  // Match responses can predate a level reward or a pending save.')
    replace('  if (Number.isFinite(Number(player.gold))) state.credits = Number(player.gold);\n','')
    replace("wirelessSession().send({ t:'end', result });","wirelessSession().send({ t:'end', result, guestXp:state.battle?.xpStats?.enemy });")
    replace('result:guestResultName, finalHit:hostResult.finalHit,','result:guestResultName, finalHit:hostResult.finalHit, xpTally:message.guestXp,')
    after('function showResults(result) {',"""  if (!state.battle || state.battle.xpSettled) return;
  state.battle.xpSettled=true;
  result.matchProgress=isWirelessMode()?[state.wireless.localReady,state.wireless.remoteReady].map(
    p=>p&&({level:p.level,maxLevelXp:p.maxLevelXp})):null;
  result.xpReceipt=awardBattleXp(result,state.battle);""")
    after('function renderBattleResultScreen(result,reward,rewardGroup,storyResult,eventResult){','  renderBattleXp(result);')

    after("function renderModes(view='root') {","  if (view==='ranked' && !rankedAllowed()) view='root';")
    key="  $$('[data-mode]').forEach(btn => btn.onclick = () => {"
    replace(key,'  showRankRequirement();\n'+key)
    after('    const id=btn.dataset.mode;', "    if (['menu-ranked','ranked','ranked-wireless'].includes(id) && rankedLocked()) return;")
    for anchor in ["async function renderOnlineMode(kind, message='') {","async function beginOnlineSearch(kind) {"]:
        after(anchor,"  if (kind==='ranked' && rankedLocked()) return;")
    for anchor in ['function enterWirelessWarCouncil() {','function submitWirelessReady() {','function launchWirelessBattle() {','function startBattle() {']:
        after(anchor,"  if (battleRewardGroupForMode(state.selectedMode)==='ranked' && rankedLocked()) return;")
    after('function validateWirelessReadyPayload(payload) {',"""  if (battleRewardGroupForMode(state.selectedMode)==='ranked' && (!rankedAllowed() || !Number.isSafeInteger(payload?.level) || payload.level<RANKED_LEVEL)) {
    return {valid:false,reason:'Both players must be signed in and reach LV. '+RANKED_LEVEL+' for Ranked Battle.'};
  }""")
    replace('    rank:rankForElo(state.playerProfile.elo)',"""    level:isGuestAccount()?0:playerLevel(),
    ...(playerLevel()===MAX_PLAYER_LEVEL?{maxLevelXp:playerXp()}:{}),
    rank:rankForElo(state.playerProfile.elo)""")
    replace('        rank:String(message.payload.rank || rankForElo(message.payload.elo))',"""        level:message.payload.level,
        maxLevelXp:validXp(message.payload.maxLevelXp)?storedXp(message.payload.maxLevelXp):undefined,
        rank:String(message.payload.rank || rankForElo(message.payload.elo))""")
    replace("  $('#placement-mode-label').textContent = 'Wireless Battle';","""  $('#placement-mode-label').textContent=state.selectedMode?.name||'Local Battle';
  $('#placement-mode-label').insertAdjacentHTML('beforeend',
    matchXpSummary(state.wireless.localReady,state.wireless.remoteReady));""")
    parts['app']=src

    src=parts['html']
    start=src.index('<aside class="panel developer-economy-note">')
    end=src.index('</aside>',start)+len('</aside>')
    economy=src[start:end]
    economy=economy.replace('Default W:1 · L:0 · D:0','Default win 0 · loss 0 · draw 0').replace('Default W:100 · L:0 · D:0','Default win 0 · loss 0 · draw 0').replace('Default W:500 · L:-100 · D:0','Default win 20 · loss 0 · draw 0')
    src=src[:start]+src[end:]
    key='<div class="developer-launcher-grid">'
    replace(key,economy+'\n'+asset('html')+'\n'+key)
    after('<div class="reference-xp"><i></i></div>', '<small id="home-xp-text"></small>')
    after('<div id="result-banner" class="result-banner"></div>', '<section id="result-xp" aria-label="Battle XP"></section>')
    parts['html']=src
    parts['css']+='\n'+asset('css')+'\n'

