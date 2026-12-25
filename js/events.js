// Frost Legion progression, combat objectives, Frost Moon attempts and event views.
const moonWave20Score=10160,legionQuest='3-7';
function validMoonScore(n){return Number.isSafeInteger(n)&&n>=0&&n<=2147483647}
function multiplier(w,points=null){const wave=Math.min(20,Math.max(0,w??0));return (100+wave*10+Math.max(0,wave-15)*10+(wave===20&&validMoonScore(points)?Math.floor(Math.max(0,points-moonWave20Score)/100):0))/100}
function formatMultiplier(m){return m.toFixed(Math.round(m*100)%10===0?1:2)}
function bestAttempt(st=state){let best={wave:0,points:null,mul:1,index:-1};st.waves.forEach((w,i)=>{if(w===null)return;const points=st.moonScores?.[i]??null,mul=multiplier(w,points);if(best.index===-1||mul>best.mul||mul===best.mul&&(w>best.wave||w===best.wave&&(points??-1)>(best.points??-1)))best={wave:w,points,mul,index:i}});return best}
function best(){return bestAttempt().wave}

function legionCleared(st=state){return st.legionRuns?.some(r=>r?.result==='cleared')||!!st.done[legionQuest]}
function legionActive(st=state){return st.legionRuns?.findIndex(r=>r?.result==='active')??-1}
function legionNext(st=state){return st.legionRuns?.findIndex(r=>r===null)??-1}
const legacySiegePrep=[
 ['beacon','Raise the Winterheart','Prepare the rally point and defensive posts.'],
 ['supply','Stock the expedition','Prepare a legitimate supply cache.'],
 ['battleplan','Rally the defenders','Obtain a Snow Globe and agree on the older siege plan.']
];
const legacySiegeObjectives=[['line','Hold the Winterheart','Defend the agreed area.'],['relay','Complete the resupply relay','Transfer a legitimate healing or buff item between posts during the invasion.']];
const siegePrep=[
 ['stronghold','Prepare the Winterheart stronghold','Build or designate a fortified winter town near world spawn or an invasion-active town. Provide protected fighting positions, valid NPC housing, reachable enemy approaches and safe retreat routes.'],
 ['allies','Rally the town defenders','House at least three combat-capable humanoid town NPCs near the defended area, with clear line of sight and a safe retreat. Dryad support and Nurse assistance are encouraged. Complete the villager combat books if possible; they are optional, not a gate.'],
 ['armory','Stock the seasonal armory','Gather a legitimate Snow Globe and agree on the group’s frost/Christmas weapon list. Prepare legal ammunition and useful healing supplies; check everyone has an eligible weapon or a support job.']
];
const siegeObjectives=[
 ['seasonal','Only winter weapons dealt player damage','Every fighting player used only the approved winter/Christmas-themed damage sources, including minions and mechanisms. Ordinary armor, movement gear and legitimate buffs were allowed.'],
 ['allied','The townsfolk fought beside us','At least two of the stationed NPCs were observed attacking or giving real combat support, and at least one of the original town defenders survived to victory. The group protected their positions. NPC damage is exempt from the seasonal weapons restriction.']
];
const safeKeys=(a,list)=>Array.isArray(a)?list.map(k=>k[0]).filter(k=>a.includes(k)):[];
const runVersion=r=>r?.contractVersion===3?3:r?.contractVersion===2?2:1;
const runObjectives=r=>runVersion(r)===3?siegeObjectives:runVersion(r)===2?legacySiegeObjectives:[];
const legionLimit=r=>runVersion(r)===3?20*60*1000:15*60*1000;
const prepList=st=>st.legionPrepVersion===2||(!st.legionPrepVersion&&st.legionPrep?.some(k=>legacySiegePrep.some(([id])=>id===k)))?legacySiegePrep:siegePrep;
function siegePrepared(st=state){return siegePrep.every(([k])=>st.legionPrep?.includes(k))}
function siegeObjectivesDone(r){return runObjectives(r).every(([k])=>r?.objectives?.includes(k))}
const mechBosses=['The Twins','The Destroyer','Skeletron Prime'];
function legionMilestone(st,kind,now=Date.now(),name=''){
 if(legionActive(st)>=0||legionCleared(st)||legionNext(st)<0||st.waves.some(w=>w!==null))throw Error('The siege progression is already locked.');
 if(kind==='hardmode'){
  if(st.legionHardmodeAt)throw Error('Hardmode is already recorded.');
  st.legionHardmodeAt=new Date(now).toISOString();st.legionAt='';return
 }
 if(kind!=='mechanical'||!mechBosses.includes(name))throw Error('Choose the mechanical boss you defeated.');
 if(!st.legionHardmodeAt||legionNext(st)!==1||!['failed','missed'].includes(st.legionRuns[0]?.result))throw Error('Record the first siege result before unlocking its retry.');
 if(st.legionMechAt)throw Error('A mechanical boss victory is already recorded.');
 st.legionMechAt=new Date(now).toISOString();st.legionMechName=name
}
function legionCanMiss(st=state,now=Date.now()){
 const i=legionNext(st);return !legionCleared(st)&&legionActive(st)===-1&&i>=0&&!st.waves.some(w=>w!==null)&&!!st.legionHardmodeAt&&Date.parse(st.legionHardmodeAt)<=now&&(i===0||!!st.legionMechAt&&Date.parse(st.legionMechAt)<=now)
}
function legionCanAttempt(st=state,now=Date.now()){return legionCanMiss(st,now)&&(!st.deadline||now<Date.parse(st.deadline))}
function legionCanStart(st=state,now=Date.now()){return legionCanAttempt(st,now)&&siegePrepared(st)}
function moonUnlocked(st=state){return legionCleared(st)||legionNext(st)===-1||st.waves.some(w=>w!==null)}
function legionRecord(st,action,now=Date.now()){
 const at=new Date(now).toISOString(),active=legionActive(st),next=legionNext(st);
 if(action==='start'||action==='miss'){
  if(!(action==='miss'?legionCanMiss(st,now):legionCanAttempt(st,now)))throw Error(next===1?'The retry unlocks only after a mechanical boss victory.':'Enter Hardmode and record the milestone first.');
  if(action==='start'&&!siegePrepared(st))throw Error('Complete the three winter-defense preparations first.');
  st.legionRuns[next]={startedAt:action==='start'?at:'',finishedAt:action==='start'?'':at,result:action==='start'?'active':'missed',contractVersion:3,trigger:next===0?'hardmode':'mechanical',objectives:[]};st.legionPrepVersion=3;return
 }
 if(active<0)throw Error('No Frost Legion attempt is active.');
 const r=st.legionRuns[active],elapsed=now-Date.parse(r.startedAt);
 if(action==='clear'&&(elapsed<0||elapsed>legionLimit(r)))throw Error('The siege time limit expired. Record this attempt as failed.');
 if(action==='clear'&&!siegeObjectivesDone(r))throw Error('Confirm the required battle objectives before recording victory.');
 if(action!=='clear'&&action!=='fail')throw Error('Invalid action.');r.result=action==='clear'?'cleared':'failed';r.finishedAt=at
}

function legionChecklist(list,values,attribute,enabled){return '<div class="siege-checklist">'+list.map(([k,title,desc])=>{const checked=values?.includes(k);return '<label class="siege-check '+(checked?'checked':'')+'"><input type="checkbox" '+attribute+'="'+k+'" '+(checked?'checked':'')+' '+(!enabled?'disabled':'')+'><span><strong>'+esc(title)+'</strong><small>'+esc(desc)+'</small></span></label>'}).join('')+'</div>'}
function moonEntry(w,raw){let points=null;if(raw!==''){if(!/^\d+$/.test(raw)||!validMoonScore(Number(raw)))throw Error('Enter a non-negative whole-number Terraria score (up to 2,147,483,647).');points=Number(raw)}if(points!==null&&points>=moonWave20Score)w='20';if(w===''){if(points!==null)throw Error('Select the reached wave, or clear the score to remove the attempt.');return {wave:null,points:null}}const wave=Number(w);if(!Number.isInteger(wave)||wave<0||wave>20)throw Error('Select a wave from 0–20.');if(wave===20&&points!==null&&points<moonWave20Score)throw Error('Wave 20 requires at least 10,160 points. Check the in-game result.');return {wave,points}}

function frostMoon(){const a=bestAttempt();return '<section class="panel"><div class="section-title"><h2>☾ The Longest Night</h2><p>Three official Frost Moon attempts. Record the highest wave reached and total event points displayed at dawn. The strongest single attempt multiplies all collected Christmas Spirit.</p></div><div class="moon-banner"><div><div class="eyebrow">Best attempt</div><div class="metric-value">'+(hasData()?a.index<0?'Not attempted':'Wave '+a.wave:'Not visible')+'</div><small>'+(hasData()&&a.points!==null?a.points.toLocaleString()+' Terraria points':'Highest wave reached')+'</small></div><div style="text-align:right"><div class="eyebrow">Multiplier</div><div class="metric-value">'+(hasData()?formatMultiplier(a.mul)+'×':'1.0× and up')+'</div></div></div>'+(!moonUnlocked()?'<p class="event-notice">The finale unlocks after the Siege of Wintergate is won or both siege attempts are used. A failed siege costs the quest reward, not the campaign.</p>':'')+'<div class="attempts">'+state.waves.map((w,i)=>{const pts=state.moonScores[i];return '<div class="attempt"><h3>Official attempt '+(i+1)+'</h3>'+(canEdit()&&moonUnlocked()?'<form class="moon-form" data-moon-attempt="'+i+'"><label>Highest wave reached<select name="wave"><option value="">Not attempted</option>'+Array.from({length:21},(_,j)=>'<option value="'+j+'" '+(w===j?'selected':'')+'>Wave '+j+'</option>').join('')+'</select></label><label>Terraria event points<input name="points" type="number" min="0" step="1" placeholder="Optional · e.g. 15160" value="'+(pts??'')+'"></label><label>Memory of the battle<textarea name="memory" maxlength="1000" placeholder="What happened during this attempt?">'+esc(state.moonNotes[i]||'')+'</textarea></label><div class="actionrow"><button class="primary" type="submit">Save attempt</button>'+ (w!==null?'<button type="button" class="danger" data-legion-action="moon-reset-'+i+'">Clear attempt</button>':'')+'</div><p class="event-message" role="status"></p></form>':'<div class="attempt-value">'+(hasData()?(w===null?'Not attempted':'Wave '+w):'Private')+'</div>')+(hasData()&&w!==null?'<p class="attempt-result">'+formatMultiplier(multiplier(w,pts))+'×'+(pts!==null?' · '+pts.toLocaleString()+' points':' · wave only')+'</p>':'')+'</div>'}).join('')+'</div><div class="line"></div><h3>Frost Moon multiplier milestones</h3><div class="wave-grid" style="margin-top:12px">'+[0,5,10,15,20].map(w=>'<div class="wave-card"><small>Wave '+w+'</small><br><b>'+formatMultiplier(multiplier(w))+'×</b></div>').join('')+'</div><div class="rules-group"><h3>Beyond Wave 20</h3><p class="muted">Wave 20 is the final wave. Reaching it requires 10,160 cumulative game points. Keep fighting until dawn: every additional full 100 Terraria points adds 0.01× to the 3.5× multiplier, with no cap. For example, 15,160 points = 4.0×; 25,160 points = 5.0×. Agree on difficulty before each official run and keep the same chosen difficulty across all three runs for a fair comparison. Terraria awards different event points at different difficulties.</p><p class="fine" style="margin-top:8px">Enter the score reported at dawn, not the website’s Christmas Spirit. Earlier wave-only entries retain their existing multipliers. Your logged results and optional battle notes appear in the Chronicle. Keep finale screenshots in your relevant quest submissions. <a href="https://terraria.wiki.gg/wiki/Frost_Moon" target="_blank" rel="noopener">Frost Moon wiki</a></p></div></section>'}
function legionStatusText(st=state,now=Date.now()){if(legionCleared(st))return st.legionRuns?.some(r=>r?.result==='cleared')?'Victory!':'Victory recorded';const i=legionActive(st);if(i>=0){const remaining=Math.max(0,Math.ceil((Date.parse(st.legionRuns[i].startedAt)+legionLimit(st.legionRuns[i])-now)/1000));return remaining===0?'Time expired':Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')}if(legionNext(st)<0)return 'Attempts exhausted';if(st.waves.some(w=>w!==null))return 'Frost Moon recorded';if(st.deadline&&now>=Date.parse(st.deadline))return 'Campaign ended';if(!st.legionHardmodeAt||Date.parse(st.legionHardmodeAt)>now)return 'Awaiting Hardmode';if(legionNext(st)===1&&!st.legionMechAt)return 'Awaiting a mechanical boss';return legionNext(st)===0?'First siege unlocked':'Retry unlocked'}
function updateLegionClock(){if(tab!=='Frost Legion')return;const n=el('legionClock');if(!n)return;n.textContent=hasData()?legionStatusText():'Private';const i=legionActive(),active=i>=0?state.legionRuns[i]:null,expired=active&&Date.now()>Date.parse(active.startedAt)+legionLimit(active);n.dataset.urgency=expired?'urgent':'normal';const start=el('legionStart'),miss=el('legionMiss'),clear=el('legionClear');if(start)start.disabled=!canEdit()||!legionCanStart();if(miss)miss.disabled=!canEdit()||!legionCanMiss();if(clear)clear.disabled=!canEdit()||!active||expired||!siegeObjectivesDone(active)}
// Corrections are scoped to this event and use the existing revision-checked
// campaign save. No unrelated quest, roster, album or season data is changed.
function lastLegionAttempt(st=state){
 for(let i=st.legionRuns.length-1;i>=0;i--)if(st.legionRuns[i])return i;
 return -1
}
function hasLegionRecord(st=state){return !!(st.legionAt||st.legionHardmodeAt||st.legionMechAt||st.legionPrep.length||st.legionRuns.some(Boolean)||st.done[legionQuest]||st.submissions[legionQuest])}
function planLegionCorrection(st,mode){
 if(st.waves.some(w=>w!==null))throw Error('Clear all recorded Frost Moon attempts first; correcting the siege may lock the finale again.');
 if(!['undo','reset'].includes(mode))throw Error('Unknown siege correction.');
 if(!hasLegionRecord(st))throw Error('There is no Frost Legion progress to reset.');
 const next=clone(st),last=lastLegionAttempt(st);
 if(mode==='undo'){
  if(last<0)throw Error('No recorded siege attempt to undo.');
  next.legionRuns[last]=null;
  if(last===0){next.legionMechAt='';next.legionMechName=''}
  // Old-format prep cannot be reused for a new-format siege.
  if(next.legionPrepVersion===2&&!next.legionRuns.some(r=>runVersion(r)===2&&['active','cleared'].includes(r?.result))){next.legionPrep=[];next.legionPrepAt={};next.legionPrepVersion=3}
 }else{
  next.legionAt='';next.legionHardmodeAt='';next.legionMechAt='';next.legionMechName='';
  next.legionRuns=[null,null];next.legionPrep=[];next.legionPrepAt={};next.legionPrepVersion=3
 }
 const lostVictory=!next.legionRuns.some(r=>r?.result==='cleared'),hadPhoto=lostVictory&&!!st.submissions[legionQuest];
 if(lostVictory){
  delete next.done[legionQuest];delete next.credits[legionQuest];delete next.notes[legionQuest];delete next.submissions[legionQuest]
 }
 return {next,extras:hadPhoto?{proof:{album:next.albumId,key:legionQuest,remove:true}}:{},removesVictory:lostVictory&&!!(st.done[legionQuest]||st.submissions[legionQuest])}
}
function planMoonCorrection(st,index){
 if(!Number.isInteger(index)||index<0||index>2||st.waves[index]===null)throw Error('There is no recorded result for this attempt.');
 const next=clone(st);next.waves[index]=null;next.moonScores[index]=null;next.moonAt[index]='';next.moonNotes[index]='';return next
}
function legionCorrectionControls(){
 if(!canEdit()||!hasLegionRecord())return '';
 const blocked=state.waves.some(w=>w!==null),last=lastLegionAttempt();
 return '<details class="siege-rules" style="margin:16px 0"><summary>⚙ Correct / reset Frost Legion</summary><div class="siege-chapter" style="margin-top:10px"><h3>Correct a test or mistaken event entry</h3><p class="fine">These actions affect the shared current season. Undo removes only the latest attempt; reset clears both attempts, Hardmode/mechanical milestones and preparation checks. If victory is removed, the Snowman Uprising quest, points, credit and its journal evidence are also removed. All other quests and players stay intact. Use corrections only with group agreement.</p>'+(blocked?'<p class="event-notice">Clear the recorded Frost Moon results before correcting the Legion, so the finale stays consistent with its unlock rules.</p><button type="button" data-open-tab="Frost Moon">Go to Frost Moon</button>':'<div class="actionrow" style="margin-top:10px">'+(last>=0?'<button type="button" class="secondary" data-legion-action="undo">Undo latest attempt ('+(last+1)+')</button>':'')+'<button type="button" class="danger" data-legion-action="reset">Reset Frost Legion</button></div>')+'</div></details>'
}
function frostLegion(){
 const next=legionNext(),active=legionActive(),run=active>=0?state.legionRuns[active]:null,victory=state.legionRuns.find(r=>r?.result==='cleared'),cleared=legionCleared(),proof=!!state.done[legionQuest],locked=state.legionRuns.some(Boolean)||cleared||state.waves.some(w=>w!==null),prep=prepList(state),prepCount=state.legionPrep.length,displayRun=run||victory,version=displayRun?runVersion(displayRun):3,objectives=version===2?legacySiegeObjectives:version===1?[]:siegeObjectives;
 return '<section class="panel"><div class="section-title"><div class="eyebrow">Midwinter group event</div><h2>⛄ The Siege of Wintergate</h2><p>The snowmen have come to steal the holiday. Your townsfolk are the defenders; your builders, scouts, apothecaries and seasonal weapon specialists are their reinforcements.</p></div><div class="moon-banner legion-banner"><div><div class="eyebrow">'+(run?'Siege timer':'Frost Legion status')+'</div><div class="event-clock" id="legionClock">'+(hasData()?esc(legionStatusText()):'Private')+'</div><small>'+(hasData()?'Progression-based · no fixed date':'Sign in to see the shared progression')+'</small></div><div style="text-align:right"><div class="eyebrow">Midboss quest</div><div class="metric-value">+'+catalog[legionQuest].points+' CS</div><small>'+(hasData()&&proof?'Quest completed':'Victory evidence required')+'</small></div></div>'+legionCorrectionControls()+
 '<div class="siege-chapter"><div class="siege-heading"><div><span class="siege-kicker">Milestones</span><h3>The road to Wintergate</h3></div><span class="siege-pill">In-game progression</span></div><div class="progress-road">'+
 '<article class="milestone '+(state.legionHardmodeAt?'achieved':'')+'"><div class="milestone-symbol">'+(state.legionHardmodeAt?'✓':'Ⅰ')+'</div><div><h3>Enter Hardmode</h3><p>Defeat the Wall of Flesh. With the stronghold and seasonal loadouts ready, acquire a legitimate Snow Globe and fight your first official siege before defeating any mechanical boss.</p>'+(hasData()&&state.legionHardmodeAt?'<small>Recorded '+esc(new Date(state.legionHardmodeAt).toLocaleString())+'</small>':canEdit()&&!run&&!cleared&&next>=0&&!state.waves.some(w=>w!==null)?'<button class="primary" type="button" data-legion-action="hardmode">Record Hardmode unlocked</button>':'')+'</div></article>'+
 '<article class="milestone '+(state.legionMechAt?'achieved':'')+'"><div class="milestone-symbol">'+(state.legionMechAt?'✓':'Ⅱ')+'</div><div><h3>First mechanical boss · retry only</h3><p>If your initial siege fails, clear any remaining invasion without points, defeat one of the three mechanical bosses, then summon a fresh Frost Legion for your second attempt before the Frost Moon.</p>'+(hasData()&&state.legionMechAt?'<small>'+esc(state.legionMechName)+' · '+esc(new Date(state.legionMechAt).toLocaleString())+'</small>':canEdit()&&state.legionHardmodeAt&&next===1&&!run&&!cleared&&['failed','missed'].includes(state.legionRuns[0]?.result)&&!state.waves.some(w=>w!==null)?'<div class="actionrow"><label>Defeated boss<select id="legionMechBoss"><option value="">Select boss</option>'+mechBosses.map(n=>'<option>'+esc(n)+'</option>').join('')+'</select></label><button class="primary" data-legion-action="mechanical" type="button">Record first mech victory</button></div>':'<small>'+ (cleared?'Not needed after a victory.':'Available after the first failed or forfeited siege.')+'</small>')+'</div></article></div><p class="fine">These milestones are group attestations, not automatic Terraria tracking. Prepare the base and winter arsenal in pre-Hardmode; opening Presents for a Snow Globe and any final legal supplies may be done immediately after the transition.</p></div>'+

 '<div class="siege-chapter"><div class="siege-heading"><div><span class="siege-kicker">Preparation</span><h3>Raise the Winterheart</h3></div><span class="siege-pill">'+(hasData()?prepCount+' / 3 ready':'3 objectives')+'</span></div><p class="muted">Create a battle-ready winter town, recruit residents and stock the armory. These are shared preparations, not extra points; Architect, Explorer, Toymaker and Alchemist quests may recognize distinct parts of the work.</p>'+legionChecklist(prep,hasData()?state.legionPrep:[],'data-legion-prep',canEdit()&&!run&&!cleared&&!state.waves.some(w=>w!==null)&&next>=0)+'</div>'+
 '<div class="siege-chapter"><div class="siege-heading"><div><span class="siege-kicker">Combat contract</span><h3>Fight with holiday spirit</h3></div><span class="siege-pill">'+(version===3?'20':'15')+' minutes · 2 attempts</span></div><p class="muted">'+(version===3?'Players may only deal damage with approved winter or Christmas weapons. Station NPCs in positions where their natural attacks and buffs can reach enemies; the group protects and supports the defenders.':'A previously started or completed siege is displayed with its original contract.')+'</p>'+
 '<div class="weapon-guide"><div><h3>Allowed examples</h3><p>Ice Blade, Ice Boomerang, Candy Cane Sword, Snowball Cannon, Red Ryder, Flinx Staff, Frostbrand, Ice Sickle, Frost Staff, Flower of Frost, Amarok, Cool Whip, and the placed Snowball Launcher.</p></div><div><h3>How to support the town</h3><p>Position NPCs behind safe cover without blocking attacks, use the Dryad’s natural blessing and Nurse’s support where practical, and protect the wounded. The two Advanced Combat Techniques books permanently strengthen villagers and are optional pre-siege upgrades.</p></div></div>'+
 '<details class="siege-rules"><summary>Full seasonal weapon rules</summary><ul class="event-steps"><li>Agree the approved winter/holiday weapon list before summoning. A weapon qualifies by its actual icy or Christmas theme, not merely because it has blue dye. The list is not limited to the examples; use legitimate equivalents available before the Frost Moon.</li><li>The normal ammunition used by an approved firearm is allowed (no duplicated consumable ammo). Ordinary armor, buffs, tools for building, healing and movement are unrestricted. Player-caused damage from nonseasonal minions, mounts, damaging accessory effects, traps or weapons is not permitted; snowball launchers are allowed. NPC attacks are exempt.</li><li>NPCs fight with their own attacks; you cannot equip them with player weapons. Combat books and naturally unlocked boss progression strengthen town NPCs. The win requires observing actual NPC participation, not counting a precise number of NPC kills.</li></ul></details>'+
 legionChecklist(objectives,hasData()?(displayRun?.objectives||[]):[],'data-legion-objective',canEdit()&&!!run&&runVersion(run)>=2)+
 '<div class="attempts legion-attempts" style="margin-top:15px">'+[0,1].map(i=>{const r=state.legionRuns[i],result=r?({active:'In progress',cleared:'Victory',failed:'Failed',missed:'Missed'}[r.result]):i===1?'Makeup if needed':'Not attempted';return '<article class="attempt"><h3>'+(i===0?'Official siege':'Makeup siege')+'</h3><div class="attempt-value">'+(hasData()?result:'Private')+'</div>'+(hasData()&&r?.startedAt?'<p class="fine">Started: '+esc(new Date(r.startedAt).toLocaleString())+'</p>':'')+(hasData()&&r?.finishedAt?'<p class="fine">Recorded: '+esc(new Date(r.finishedAt).toLocaleString())+'</p>':'')+'</article>'}).join('')+'</div>'+
 (canEdit()&&!cleared?'<div class="actionrow" style="margin-top:16px">'+(run?'<button class="primary" id="legionClear" data-legion-action="clear">Record victory</button><button class="danger" data-legion-action="fail">Record failed attempt</button>':next>=0?'<button class="primary" id="legionStart" data-legion-action="start">Start '+(next===0?'official':'makeup')+' siege</button><button class="danger" id="legionMiss" data-legion-action="miss">Forfeit this attempt</button>':'')+'</div>':'')+
 (hasData()&&!cleared&&!run&&!siegePrepared()?'<p class="fine">Start unlocks after the appropriate progression milestone and all three preparations. Prepare before Hardmode.</p>':'')+'<p class="event-message" id="legionMessage" role="status"></p></div>'+
 '<div class="siege-chapter"><div class="siege-heading"><div><span class="siege-kicker">After the siege</span><h3>Honor the village defenders</h3></div><span class="siege-pill">'+(proof?'Recorded':cleared?'Victory':'Locked until victory')+'</span></div><p class="muted">Save seasonal loadouts, NPCs participating in battle and the victory/group at the Winterheart. Tell the Chronicle who fought, how the stronghold performed, and which NPC was the unlikely hero.</p>'+
 (version!==3&&cleared?'<p class="fine">A previously recorded siege retains its original evidence requirements.</p>':'')+
 (canEdit()&&cleared?'<div class="actionrow" style="margin-top:12px"><button class="primary" data-submission="'+legionQuest+'">'+(proof?'Edit victory story':'Submit victory story · +'+catalog[legionQuest].points+' CS')+'</button></div>':'')+'</div>'+
 '<details class="siege-rules"><summary>Progression and victory conditions</summary><ol class="event-steps"><li>Immediately after entering Hardmode, prepare the Snow Globe and hold the official siege before any mechanical boss is defeated. Use a legitimately obtained Snow Globe with at least one player at 200 maximum health. Obtain it from presents opened in Hardmode. No skipping ahead to upgrade from mechanical-boss loot.</li><li>Start the shared website timer when the Legion actually arrives. Choose difficulty as a group; do not alter difficulty, time or spawn rate during an official attempt, and no God Mode. Use the appropriate contract for the run.</li><li>New-format victories require the full invasion defeated within 20 real minutes, the seasonal weapon restriction maintained, and the NPC participation/survival objectives confirmed. Earlier active runs keep their original 15-minute limit.</li><li>If the first attempt fails or is forfeited, finish any still-active invasion without campaign credit, then defeat any one mechanical boss. The single retry must be a fresh invasion using another legitimate Snow Globe, before the first official Frost Moon and campaign deadline. Win or exhaust both attempts to unlock the finale. Losing forfeits the quest reward, not the campaign.</li><li>Submit at least three genuine screenshots for a new-format victory (loadouts, NPC participation, victory). The website records the group’s attestations and does not read Terraria game state.</li></ol><p class="fine">Mechanics: <a href="https://terraria.wiki.gg/wiki/Frost_Legion" target="_blank" rel="noopener">Frost Legion</a> · <a href="https://terraria.wiki.gg/wiki/Advanced_Combat_Techniques" target="_blank" rel="noopener">NPC combat book</a> · <a href="https://terraria.wiki.gg/wiki/Advanced_Combat_Techniques:_Volume_Two" target="_blank" rel="noopener">Volume Two</a></p></details></section>'
}


async function handleLegionAction(action){if(!canEdit()||!cloud)return;try{
 if(action==='undo'||action==='reset'){
  const plan=planLegionCorrection(state,action),last=lastLegionAttempt();
  const label=action==='undo'?'Undo official Frost Legion attempt '+(last+1)+'? This removes its result and timer.':'Reset the entire Frost Legion event? This clears both attempts, preparation checks and the two progression milestones.';
  const warning=plan.removesVictory?' The Snowman Uprising completion, credited points and attached victory journal (if any) will also be deleted.':'';
  if(!confirm(label+warning+' Other quests and players are not changed. This updates the shared kingdom.'))return;
  const ok=await cloud.save(plan.next,plan.extras);
  if(ok)winterToast(action==='undo'?'Latest attempt undone':'Frost Legion reset','Shared campaign updated. Other quests are unchanged.');
  return
 }
 if(/^moon-reset-[0-2]$/.test(action)){
  const index=Number(action.slice(-1)),next=planMoonCorrection(state,index);
  if(!confirm('Clear Frost Moon attempt '+(index+1)+'? Its wave, points and battle notes will be removed and the best multiplier recalculated. Other quests and attempts are unchanged.'))return;
  const ok=await cloud.save(next);if(ok)winterToast('Frost Moon attempt cleared','The shared multiplier has been recalculated.');return
 }
 const next=clone(state);
 if(action==='hardmode'){if(!confirm('Confirm the Wall of Flesh was defeated and Hardmode has begun. The first siege must happen before defeating a mechanical boss.'))return;legionMilestone(next,'hardmode');cloud.save(next);return}
 if(action==='mechanical'){const name=el('legionMechBoss')?.value;if(!mechBosses.includes(name))throw Error('Choose the mechanical boss you defeated.');if(!confirm('Confirm '+name+' was defeated after the first siege and any previous invasion has ended.'))return;legionMilestone(next,'mechanical',Date.now(),name);cloud.save(next);return}
 if(action==='start'&&!confirm('Start the 20-minute seasonal siege timer? Confirm the Frost Legion has arrived, your NPC defenders are stationed, and all preparations are complete.'))return;
 if(action==='miss'&&!confirm('Forfeit this official siege attempt? This uses one attempt and grants no victory points.'))return;
 if(action==='fail'&&!confirm('Record this siege as failed? Finish any remaining invasion without official credit before progressing.'))return;
 if(action==='clear'&&!confirm('Confirm that the entire Frost Legion has been defeated and the required siege objectives were completed within the time limit.'))return;
 legionRecord(next,action);cloud.save(next)
 }catch(err){const target=el('legionMessage')||el('saveNote');target.textContent=err.message;updateLegionClock()}}

