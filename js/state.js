// Shared campaign state, validation, normalization and kingdom scoring.
const defaultSeason='Christmas '+new Date().getFullYear();
const fresh=()=>({albumId:'initial',season:defaultSeason,done:{},players:[],waves:[null,null,null],moonScores:[null,null,null],moonAt:['','',''],moonNotes:['','',''],startAt:'',deadline:'',legionAt:'',legionHardmodeAt:'',legionMechAt:'',legionMechName:'',legionRuns:[null,null],legionPrep:[],legionPrepAt:{},legionPrepVersion:3,notes:{},credits:{},submissions:{}});
const el=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tabs=[['Kingdom','♜'],['Quests','✦'],['Players','♟'],['Frost Legion','⛄'],['Frost Moon','☾'],['Chronicle','▣'],['Rules','▤'],['Settings','⚙']];

let state=fresh(),tab='Kingdom',role=0,filter='all',difficultyFilter='all',access='connecting',currentEmail='',authorized=false,busy=false,cloud=null;
const canEdit=()=>access==='live'&&authorized&&!busy;
const hasData=()=>authorized;
const clone=x=>JSON.parse(JSON.stringify(x));
const isRecord=x=>x&&typeof x==='object'&&!Array.isArray(x);

const validAlbum=x=>typeof x==='string'&&/^(initial|[a-zA-Z0-9_-]{1,80})$/.test(x);
const validPhoto=x=>typeof x==='string'&&x.length<=maxPhotoChars&&/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(x);
const validDate=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const creditArray=x=>Array.isArray(x)?[...new Set(x.filter(v=>typeof v==='string'))].slice(0,100):typeof x==='string'&&x?[x]:[];
function normalize(x){if(!isRecord(x))throw Error('Invalid campaign data.');const out=fresh();
 if(!isRecord(x.done)||!Array.isArray(x.players)||!Array.isArray(x.waves)||x.waves.length!==3||x.waves.some(w=>w!==null&&(!Number.isInteger(w)||w<0||w>20)))throw Error('Invalid campaign data.');
 out.albumId=validAlbum(x.albumId)?x.albumId:'initial';out.season=typeof x.season==='string'&&x.season.trim()?x.season.trim().slice(0,80):defaultSeason;
 for(const k of keyList){if(x.done[k]===true)out.done[k]=true;if(isRecord(x.notes)&&typeof x.notes[k]==='string')out.notes[k]=x.notes[k].slice(0,2000);if(isRecord(x.credits)){const list=creditArray(x.credits[k]);if(list.length)out.credits[k]=list}const m=x.submissions?.[k];if(isRecord(m)&&Number.isInteger(m.count)&&m.count>=1&&m.count<=maxPhotos&&validDate(m.at)){out.submissions[k]={count:m.count,at:m.at,firstAt:validDate(m.firstAt)?m.firstAt:m.at,dateBasis:m.dateBasis==='completed'?'completed':'saved',objective:typeof m.objective==='string'?m.objective.slice(0,1000):previousQuestDescriptions[k]||catalog[k].description,captions:Array.from({length:m.count},(_,i)=>typeof m.captions?.[i]==='string'?m.captions[i].slice(0,400):''),titles:Array.from({length:m.count},(_,i)=>typeof m.titles?.[i]==='string'?m.titles[i].slice(0,60):''),places:Array.from({length:m.count},(_,i)=>typeof m.places?.[i]==='string'?m.places[i].slice(0,60):''),journal:m.journal===true,names:Array.isArray(m.names)?m.names.filter(n=>typeof n==='string').map(n=>n.slice(0,50)).slice(0,100):[]}}}
 const ids=new Set();for(const p of x.players){if(!isRecord(p)||typeof p.id!=='string'||typeof p.name!=='string'||!p.name.trim()||!roles.some(r=>r[0]===p.role)||ids.has(p.id))throw Error('Invalid player in campaign data.');ids.add(p.id);out.players.push({id:p.id,name:p.name.slice(0,50),role:p.role,secondaryRole:roles.some(r=>r[0]===p.secondaryRole)&&p.secondaryRole!==p.role?p.secondaryRole:''})}
 out.waves=[...x.waves];out.moonScores=out.waves.map((w,i)=>w===null?null:validMoonScore(x.moonScores?.[i])?x.moonScores[i]:null);
 for(let i=0;i<3;i++)if(out.moonScores[i]!==null){if(out.moonScores[i]>=moonWave20Score)out.waves[i]=20;else if(out.waves[i]===20)out.moonScores[i]=null}
 out.moonAt=out.waves.map((w,i)=>w!==null&&validDate(x.moonAt?.[i])?x.moonAt[i]:'');out.moonNotes=out.waves.map((w,i)=>w!==null&&typeof x.moonNotes?.[i]==='string'?x.moonNotes[i].slice(0,1000):'');out.legionPrepVersion=x.legionPrepVersion===3?3:(x.legionRuns||[]).some(r=>r?.contractVersion===2&&['active','cleared'].includes(r.result))?2:3;out.legionPrep=safeKeys(x.legionPrep,out.legionPrepVersion===2?legacySiegePrep:siegePrep);for(const k of out.legionPrep)if(validDate(x.legionPrepAt?.[k]))out.legionPrepAt[k]=x.legionPrepAt[k];
 out.deadline=validDate(x.deadline)?x.deadline:'';out.startAt=validDate(x.startAt)?x.startAt:'';out.legionAt=validDate(x.legionAt)?new Date(x.legionAt).toISOString():'';out.legionHardmodeAt=validDate(x.legionHardmodeAt)?new Date(x.legionHardmodeAt).toISOString():'';out.legionMechAt=out.legionHardmodeAt&&validDate(x.legionMechAt)&&Date.parse(x.legionMechAt)>=Date.parse(out.legionHardmodeAt)&&mechBosses.includes(x.legionMechName)?new Date(x.legionMechAt).toISOString():'';out.legionMechName=out.legionMechAt?x.legionMechName:'';
 out.legionRuns=Array.from({length:2},(_,i)=>{const r=x.legionRuns?.[i];if(!isRecord(r)||!['active','cleared','failed','missed'].includes(r.result))return null;const startedAt=validDate(r.startedAt)?new Date(r.startedAt).toISOString():'',finishedAt=validDate(r.finishedAt)?new Date(r.finishedAt).toISOString():'';if(r.result!=='missed'&&!startedAt)return null;if(r.result!=='active'&&!finishedAt)return null;if(r.result==='cleared'&&(Date.parse(finishedAt)<Date.parse(startedAt)||Date.parse(finishedAt)-Date.parse(startedAt)>legionLimit(r)))return {startedAt,finishedAt,result:'failed',contractVersion:runVersion(r),trigger:['hardmode','mechanical'].includes(r.trigger)?r.trigger:'',objectives:safeKeys(r.objectives,runObjectives(r))};return {startedAt,finishedAt,result:r.result,contractVersion:runVersion(r),trigger:['hardmode','mechanical'].includes(r.trigger)?r.trigger:'',objectives:safeKeys(r.objectives,runObjectives(r))}});
 return out}
function contributorNames(st,k){const saved=st.submissions?.[k]?.names;if(saved?.length)return saved;return creditArray(st.credits?.[k]).map(id=>st.players.find(p=>p.id===id)?.name).filter(Boolean)}
function total(i){return roles[i][3].reduce((a,q,j)=>a+(state.done[i+'-'+j]?q[2]:0),0)}
function score(){return roles.reduce((a,r,i)=>a+total(i),0)}

function deadlineUrgency(ms){return ms<=3*86400000?'urgent':ms<=7*86400000?'week':'normal'}
function localDateTime(value){if(!validDate(value))return '';const d=new Date(value);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}

const ranks=[[Math.round(maxPoints*10/3/250)*250,'S+ · Legendary Winter Kingdom'],[Math.round(maxPoints*2.5/250)*250,'S · Christmas Utopia'],[Math.round(maxPoints*5/3/250)*250,'A · Frozen Empire'],[maxPoints,'B · Winter Wonderland'],[Math.round(maxPoints*.5/250)*250,'C · Prosperous Christmas Village'],[Math.round(maxPoints/6/250)*250,'D · Festive Settlement'],[0,'E · Humble Winter Camp']];
function rank(n){return ranks.find(r=>n>=r[0])[1]}
function summarize(st,cat=catalog){const cs=Object.entries(cat).reduce((n,[k,q])=>n+(st.done[k]?q.points:0),0),{wave,points,mul}=bestAttempt(st),final=Math.round(cs*mul);return {cs,wave,points,mul,final,rank:rank(final),completed:Object.keys(cat).filter(k=>st.done[k]).length,available:Object.keys(cat).length,maximum:Object.values(cat).reduce((n,q)=>n+q.points,0)}}
