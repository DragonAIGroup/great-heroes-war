// One progression track for every battle and the verified developer controls.
const RANKED_LEVEL = 25;
const MAX_PLAYER_LEVEL = 100;
function playerLevel(profile=state.playerProfile) {
  const level=Number(profile?.level);
  if (Number.isSafeInteger(level) && level>=1) return Math.min(level,MAX_PLAYER_LEVEL);
  // Older saves only displayed a level derived from the ranked record.
  const games=(Number(profile?.wins)||0)+(Number(profile?.losses)||0);
  return Number.isSafeInteger(games) ? Math.min(MAX_PLAYER_LEVEL,Math.max(1,Math.floor(games/5)+1)) : 1;
}
function levelXpRequired(level) { return level>=MAX_PLAYER_LEVEL ? 0 : 300+50*(level-1); }
function levelGold(level) { return Math.round(1500*levelXpRequired(level)/levelXpRequired(1)); }
// Save normal XP as numbers and exceptionally large totals as exact JSON decimal strings.
function storedXp(value) {
  const n=BigInt(value);
  return n<=BigInt(Number.MAX_SAFE_INTEGER)?Number(n):n.toString();
}
function validXp(value) {
  return typeof value==='number' ? Number.isSafeInteger(value)&&value>=0 :
    typeof value==='string' && /^\d+$/.test(value);
}
function formatXp(value) {
  return typeof value==='string'?BigInt(value).toLocaleString():value.toLocaleString();
}
function playerXp(profile=state.playerProfile) {
  if (playerLevel(profile)===MAX_PLAYER_LEVEL) {
    return validXp(profile?.xp)?storedXp(profile.xp):0;
  }
  const xp=Number(profile?.xp);
  return Number.isSafeInteger(xp) ? Math.max(0,Math.min(xp,levelXpRequired(playerLevel(profile))-1)) : 0;
}
function initializePlayerProgress(profile) {
  const oldLevel=Number(profile.level);
  // Restore progress above 100 from the original uncapped 300 + 50*(LV-1) curve.
  if (Number.isSafeInteger(oldLevel) && oldLevel>MAX_PLAYER_LEVEL) {
    const steps=BigInt(oldLevel-MAX_PLAYER_LEVEL);
    profile.xp=storedXp(BigInt(playerXp(profile))+steps*(BigInt(5250)+BigInt(25)*(steps-BigInt(1))));
  }
  profile.level=playerLevel(profile);
  profile.xp=playerXp(profile);
}
function xpBadge(xp) {
  return 'LV. '+MAX_PLAYER_LEVEL+' · '+formatXp(xp)+' XP';
}
function matchXpSummary(local,remote) {
  const label=(side,p)=>p && (p.level===MAX_PLAYER_LEVEL||p.level===0) && validXp(p.maxLevelXp)
    ? '<span>'+side+' · '+xpBadge(p.maxLevelXp)+'</span>':'';
  const lines=label('You',local)+label('Opponent',remote);
  return lines?'<span class="level-comparison">'+lines+'</span>':'';
}
function nextLevelText(level) {
  if (level>=MAX_PLAYER_LEVEL) return 'MAX LEVEL';
  return 'LV. '+(level+1)+'  +'+levelGold(level).toLocaleString()+' Gold';
}
function addPlayerXp(amount) {
  const profile=state.playerProfile;
  const before=playerLevel(profile);
  if (before===MAX_PLAYER_LEVEL) {
    profile.level=before;
    profile.xp=storedXp(BigInt(playerXp(profile))+BigInt(amount));
    return {before,level:before,xp:profile.xp,gold:0,amount};
  }
  let level=before, xp=playerXp(profile)+amount, gold=0;
  while (level<MAX_PLAYER_LEVEL && xp>=levelXpRequired(level)) {
    xp-=levelXpRequired(level);
    gold+=levelGold(level);
    level++;
  }
  // Keep every point beyond the final threshold, without another promotion.
  profile.level=level;
  profile.xp=xp;
  if (gold) state.credits=(Number(state.credits)||0)+gold;
  return {before,level,xp,gold,amount};
}
function awardBattleXp(result,battle) {
  if (result.result!=='win' || result.surrendered || state.activeConquestBattle?.resolved) return null;
  const profile=state.playerProfile;
  const match=isWirelessMode() && state.wireless.matchId;
  if (match) {
    const seen=Array.isArray(profile.recentXpMatches)?profile.recentXpMatches:[];
    if (seen.includes(match)) return null;
    profile.recentXpMatches=[...seen.slice(-31),match];
  }
  const tally=result.xpTally || battle.xpStats?.player || {};
  const count=(value,cap)=>Math.min(cap,Math.max(0,Math.floor(Number(value)||0)));
  const defeats=5*count(tally.defeats,7);
  const tactics=4*count(tally.tactics,5);
  const lead=count(Math.round((result.playerCastle-result.enemyCastle)/5),20);
  const combos=5*count(tally.synergy,3);
  const receipt=addPlayerXp(100+defeats+tactics+lead+combos);
  return {...receipt,defeats,tactics,lead,combos};
}
function renderBattleXp(result) {
  const receipt=result.xpReceipt;
  const level=playerLevel(), xp=playerXp(), needed=levelXpRequired(level);
  const capped=level===MAX_PLAYER_LEVEL;
  const details=receipt ?
    'Win +100 · Generals +'+receipt.defeats+' · Tactics +'+receipt.tactics+' · Castle lead +'+receipt.lead+' · Combos +'+receipt.combos :
    result.result==='win'?'XP already awarded':'Only victories earn XP';
  const promotion=receipt?.gold ?
    '<strong class="level-promotion">Level up! LV. '+receipt.before+' → '+level+' · +'+receipt.gold.toLocaleString()+' Gold'+
    (receipt.before<RANKED_LEVEL && level>=RANKED_LEVEL && !isGuestAccount()?' · Ranked unlocked':'')+'</strong>':'';
  const comparison=result.matchProgress ? matchXpSummary(...result.matchProgress) : '';
  $('#result-xp').innerHTML=promotion+
    '<div><b>+'+(receipt?.amount||0)+' XP</b> · '+details+'</div>'+
    (capped?'<div><b>'+xpBadge(xp)+'</b> · MAX LEVEL</div>':
    '<progress max="'+needed+'" value="'+xp+'" aria-label="XP to next level"></progress>'+
    '<div>LV. '+level+' · '+xp.toLocaleString()+' / '+needed.toLocaleString()+' XP &nbsp; · &nbsp; '+nextLevelText(level)+'</div>')+
    (comparison?'<div class="level-before">At match start'+comparison+'</div>':'');
}
function rankedAllowed() { return !isGuestAccount() && playerLevel()>=RANKED_LEVEL; }
function rankedLocked() {
  if (rankedAllowed()) return false;
  alert('Ranked Battle requires a signed-in account at LV. '+RANKED_LEVEL+'.');
  return true;
}
function showRankRequirement() {
  const card=$('#mode-grid [data-mode="menu-ranked"]');
  if (!card || rankedAllowed()) return;
  card.disabled=true;
  const info=document.createElement('small');
  info.textContent=(isGuestAccount()?'Sign in · ':'')+'Unlocks at LV. '+RANKED_LEVEL;
  card.append(info);
}
function renderLevelEditor() {
  const input=$('#developer-player-level'), gauge=$('#developer-player-xp');
  const total=$('#developer-max-xp');
  const status=$('#developer-level-status');
  if (!input || !gauge || !isDeveloperAccount()) return;
  input.max=String(MAX_PLAYER_LEVEL);
  function preview() {
    const level=input.valueAsNumber;
    const valid=Number.isSafeInteger(level)&&level>=1&&level<=MAX_PLAYER_LEVEL&&input.checkValidity();
    const capped=level===MAX_PLAYER_LEVEL;
    $('#developer-apply-level').disabled=!valid;
    $('#developer-apply-level').textContent='Apply LV & XP';
    gauge.disabled=!valid||capped;
    gauge.hidden=capped;
    total.hidden=!capped;
    total.disabled=!capped;
    $('#developer-level-hint').hidden=!valid||capped;
    if (!valid) {
      $('#developer-xp-output').textContent='—';
      $('#developer-next-level').textContent='Enter a whole level from 1 to '+MAX_PLAYER_LEVEL+'.';
      return;
    }
    const needed=levelXpRequired(level);
    gauge.max=String(needed);
    if (capped) {
      const ok=validXp(total.value);
      $('#developer-xp-output').textContent='XP since LV. '+MAX_PLAYER_LEVEL;
      $('#developer-apply-level').disabled=!ok;
      $('#developer-next-level').textContent=ok?'Wins still earn XP at LV. 100. Level-up rewards end here.':'Enter a nonnegative whole number for XP.';
      return;
    }
    const xp=gauge.valueAsNumber;
    $('#developer-xp-output').textContent=xp.toLocaleString()+' / '+needed.toLocaleString()+' XP';
    $('#developer-next-level').textContent=nextLevelText(level);
    $('#developer-apply-level').textContent=xp===needed?'Apply & level up':'Apply LV & XP';
  }
  function refresh() {
    input.value=playerLevel();
    total.value=playerLevel()===MAX_PLAYER_LEVEL?String(playerXp()):'0';
    gauge.max=levelXpRequired(playerLevel());
    gauge.value=playerXp();
    preview();
  }
  input.oninput=()=>{ status.textContent=''; preview(); };
  gauge.oninput=input.oninput;
  total.oninput=input.oninput;
  $('#developer-apply-level').onclick=()=>{
    if (!isDeveloperAccount() || !input.checkValidity()) return;
    const level=input.valueAsNumber;
    const xp=level===MAX_PLAYER_LEVEL?total.value:gauge.valueAsNumber;
    if (!Number.isSafeInteger(level) || level<1 || level>MAX_PLAYER_LEVEL || !validXp(xp) || (level<MAX_PLAYER_LEVEL && xp>levelXpRequired(level))) return;
    state.playerProfile.level=level;
    state.playerProfile.xp=0;
    const receipt=addPlayerXp(level===MAX_PLAYER_LEVEL?storedXp(xp):xp);
    if (receipt.gold) $('#developer-credit-balance-input').value=Math.floor(state.credits);
    refresh();
    saveProgress();
    renderReferenceHome();
    status.textContent='LV. '+receipt.level+' · '+formatXp(receipt.xp)+' XP saved'+
      (receipt.gold?' · Level up! +'+receipt.gold.toLocaleString()+' Gold':'')+'.';
  };
  status.textContent='';
  refresh();
}

