'use strict';
const CAT=['生活','学习','工作','其它'],COLOR=['#196788','#515aa3','#245bb5','#54657c'],KEY='dayleaf.web.old',CICO=['coffee','book','case','star'];
const QN=['重要且紧急','重要不紧急','紧急不重要','不紧急不重要'],QC=['#b64546','#2b61c2','#976018','#63748c'];
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const dateOf=x=>new Date(x+'T12:00:00'),move=(x,n)=>{let a=dateOf(x);a.setDate(a.getDate()+n);return day(a)},monday=d=>move(d,-((dateOf(d).getDay()+6)%7));
const diff=(a,b)=>Math.round((dateOf(a)-dateOf(b))/86400000),days=['一','二','三','四','五','六','日'],md=d=>+d.slice(5,7)+'月'+(+d.slice(8))+'日',periodStr=d=>d.slice(0,4)+' 年'+(d.length>4?' '+(+d.slice(5,7))+' 月':'');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const clip=(n,a,b)=>Math.max(a,Math.min(b,n));
function init(d){
const s={v:1,weights:[3,4,4,2],tasks:[],plans:[],habits:[],logs:[],timer:null};
return s}
function urgent(t,d){return t.q===0||t.q===2||!!(t.due&&diff(t.due,d)<=2)}
function quad(t,d){return (t.q>=2?2:0)+(urgent(t,d)?0:1)}
function reason(t,d){
 if(t.due){const m=diff(t.due,d);if(m<0)return '已过期 '+(-m)+' 天';if(m===0)return '今天截止';if(m===1)return '明天截止';if(m===2)return '后天截止'}
 return QN[quad(t,d)]
}
function rank(s,t,d){
 const soon=t.due?diff(t.due,d):Infinity;
 const lag=soon<0?Math.min(8,-soon):0;
 const urgency=soon<=0?150+lag:soon<=2?48-soon*6:soon<=7?10-soon:0;
 return (t.pin===d?10000:0)+[68,38,30,0][quad(t,d)]+s.weights[t.cat]*10+urgency+(t.from?clip(diff(d,t.from),0,7):0)
}
function queue(s,d){return s.tasks.filter(t=>includeTask(t,s)&&!t.done&&(!t.from||t.from<=d)&&(!t.defer||t.defer<=d)).sort((a,b)=>rank(s,b,d)-rank(s,a,d)||(a.due||'9999').localeCompare(b.due||'9999'))}
function splitTime(ts,end,id){
 let parts=[];
 for(let start=ts;start<end;){
  let dt=new Date(start);dt.setHours(24,0,0,0);const next=Math.min(+dt,end);
  if(next<=start)break;
  parts.push({id:uid(),habit:id,date:day(new Date(start)),seconds:(next-start)/1000,kind:'timer',start,end:next});start=next
 }
 return parts
}
function elapsedAt(timer,d,now=Date.now()){
 let a=+new Date(d+'T00:00:00'),b=+new Date(move(d,1)+'T00:00:00');
 return Math.max(0,Math.min(b,now)-Math.max(timer.start,a))/1000
}
function total(s,h,d,week=false,now=Date.now()){
 const a=week?monday(d):d,b=week?move(a,6):a;
 let v=s.logs.reduce((n,l)=>n+(l.habit===h.id&&l.date>=a&&l.date<=b?(h.type==='time'?l.seconds:1):0),0);
 if(h.type==='time'&&s.timer?.habit===h.id)for(let x=a;x<=b;x=move(x,1))v+=elapsedAt(s.timer,x,now);
 return v
}
function stats(h,d){
 let raw=total(S,h,d,true),n=h.type==='time'?raw/3600:raw;
 return{n,raw,ratio:Math.min(n/h.target,1),ready:n>=h.target,left:Math.max(0,h.target-n)}
}
function valid(s){
 const str=v=>typeof v==='string'&&v.length<=4000,id=x=>typeof x==='string'&&/^[a-z\d_-]{1,80}$/i.test(x), date=x=>x===''||/^\d{4}-\d\d-\d\d$/.test(x)&&day(dateOf(x))===x;
 const arr=(a,check)=>Array.isArray(a)&&new Set(a.map(x=>x.id)).size===a.length&&a.every(x=>id(x.id)&&check(x));
 const base=x=>str(x.title)&&x.title.trim()&&[0,1,2,3].includes(x.cat);
 return s&&(s.v===1||s.v===2)&&Array.isArray(s.weights)&&s.weights.length===4&&s.weights.every(v=>Number.isInteger(v)&&v>0&&v<=5)&&
 arr(s.plans,p=>base(p)&&/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(p.period)&&date(p.done))&&
 arr(s.tasks,t=>base(t)&&(t.activity==null||t.activity===''||id(t.activity))&&(t.monthly==null||typeof t.monthly==='boolean')&&(t.monthDay==null||Number.isInteger(t.monthDay)&&t.monthDay>=0&&t.monthDay<=31)&&(!t.monthly||t.due)&&(t.againOf==null||id(t.againOf))&&str(t.note)&&Number.isInteger(t.q)&&t.q>=0&&t.q<=3&&[t.from,t.due,t.done,t.defer||'',t.pin||''].every(date)&&(!t.plan||s.plans.some(p=>p.id===t.plan)))&&
 arr(s.habits,h=>base(h)&&['time','check'].includes(h.type)&&Number.isFinite(h.target)&&h.target>0&&h.target<=(h.type==='time'?168:7))&&
 arr(s.logs,l=>s.habits.some(h=>h.id===l.habit)&&date(l.date)&&l.date&&Number.isFinite(l.seconds)&&l.seconds>=0)&&(!s.timer||Number.isFinite(s.timer.start)&&s.timer.start>0&&s.timer.start<253370000000000&&s.habits.some(h=>h.id===s.timer.habit&&h.type==='time'))&&(s.v===1||focusValid(s))
}

// All timed activities share the same work budget. Check marks have no duration.
// The original storage entry and check-in history remain separate.
const V2KEY='dayleaf.web.data.v2';
const BASE_TRACK=[
 {key:'paper',label:'写作项目',short:'写作',hue:'#336FE4',ico:'book',goal:'grad'},
 {key:'career',label:'求职与面试',short:'求职',hue:'#099E89',ico:'case',goal:'job'},
 {key:'exam',label:'备考学习',short:'备考',hue:'#8B60D8',ico:'study',goal:'step1'},
 {key:'lab',label:'项目实践',short:'实践',hue:'#E59032',ico:'lab'},
 {key:'courses',label:'日常事务',short:'事务',hue:'#65829E',ico:'school'},
 {key:'paidwork',label:'全职工作',short:'全职',hue:'#CB5A80',ico:'case'}
];
let TRACK=BASE_TRACK;
const FULL_WEEK='1111111';
const dayMask=r=>r.workMask??FULL_WEEK;
const countDays=mask=>typeof mask==='string'&&/^[01]{7}$/.test(mask)?mask.split('1').length-1:0;
const workDayHours=(r,index)=>dayMask(r)[index]==='1'?r.budget/countDays(dayMask(r)):0;
const defRule=()=>({at:'1900-01-01',budget:45,split:[50,30,20,0,0,0],fixed:[0,0,0,10,10,0]});
const goodHue=v=>typeof v==='string'&&/^#[0-9a-fA-F]{6}$/.test(v);
const slots=n=>Array.from({length:n},(_,i)=>i);
const zeros=n=>Array(n).fill(0);
const isFlex=(i,list=TRACK)=>list[i]?.mode==='flex';
const activeTracks=(mode,list=TRACK)=>slots(list.length).filter(i=>!list[i].removed&&(!mode||list[i].mode===mode));
function basicCatalog(){
 return BASE_TRACK.map((t,i)=>({label:t.label,hue:t.hue,mode:i<3?'flex':'fixed',removed:false}))
}
function tracksFor(s){
 const catalog=s.focus.catalog||basicCatalog();
 return catalog.map((item,i)=>{
  const built=BASE_TRACK[i],label=item.label;
  return {...item,key:built?.key||s.focus.ids[i],goal:built?.goal||'timed_'+s.focus.ids[i],
   ico:built?.ico||(item.mode==='flex'?'book':item.mode==='fixed'?'case':'time'),
   short:built&&label===built.label?built.short:label}
 })
}
function upgradeTracks(s){
 const f=s.focus;if(f.catalog)return;
 f.catalog=basicCatalog();
 for(const r of f.rules){
   if(r.split.length===3&&r.fixed.length===3){
    r.split=r.split.concat([0,0,0]);r.fixed=[0,0,0].concat(r.fixed)
   }
 }
}
const sum=a=>a.reduce((t,n)=>t+n,0), rounded=(n,k=2)=>String(+n.toFixed(k));
const pc=(a,b)=>b>0?rounded(a*100/b,1)+'%':'—';
const shortDay=d=>+d.slice(5,7)+'/'+(+d.slice(8));
const simpleTime=sec=>{const v=Math.max(0,Math.floor(sec+1e-5));return v>=3600?Math.floor(v/3600)+'小时'+(Math.floor(v/60)%60?Math.floor(v/60)%60+'分':''):v>=60?Math.floor(v/60)+'分钟':v>0?v+'秒':'0分钟'};
const tinyTime=v=>v>=60?clock(v).slice(0,-3):v>0?Math.max(1,Math.floor(v))+'秒':'0:00';
const activeIndex=(id,s=S)=>s.focus.ids.indexOf(id);
const trackOf=(index,s=S)=>s.habits.find(h=>h.id===s.focus.ids[index]);
const prodId=(i,s=S)=>s.focus.ids[i];
const definedDate=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&x>='1900-01-01'&&day(dateOf(x))===x;
const fitsRule=(r,n=TRACK.length)=>r&&definedDate(r.at)&&r.at===monday(r.at)&&Number.isFinite(r.budget)&&r.budget>0&&r.budget<=168&&
 countDays(dayMask(r))>0&&r.budget<=24*countDays(dayMask(r))&&
 [r.split,r.fixed].every(a=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isFinite(x)&&x>=0))&&
 (Math.abs(sum(r.split)-100)<1e-6||sum(r.split)===0)&&sum(r.fixed)<=r.budget+1e-6;
function focusValid(s){
 const f=s.focus;
 if(!f||!shortcutsValid(f.shortcuts)||!Array.isArray(f.ids)||f.ids.length<BASE_TRACK.length||new Set(f.ids).size!==f.ids.length||
 !f.ids.every(id=>s.habits.some(h=>h.id===id&&h.type==='time'))||!Array.isArray(f.rules)||!f.rules.length)return false;
 if(f.catalog===undefined){
  if(f.ids.length!==BASE_TRACK.length||!f.rules.every(r=>fitsRule(r,3)))return false
 }else{
  const cat=f.catalog;
  if(!Array.isArray(cat)||cat.length!==f.ids.length||!cat.every(t=>t&&typeof t.label==='string'&&t.label.trim()&&t.label.length<=48&&goodHue(t.hue)&&['flex','fixed','free','personal'].includes(t.mode)&&typeof t.removed==='boolean'&&(t.prior==null||Number.isFinite(t.prior)&&t.prior>=0&&t.prior<=(t.mode==='flex'?100:168))))return false;
  if(cat.some(t=>t.previous!=null&&(!Array.isArray(t.previous)||!t.previous.every(p=>p&&definedDate(p.at)&&typeof p.one==='boolean'&&Number.isFinite(p.amount)&&p.amount>=0&&p.amount<=(t.mode==='flex'?100:168)))))return false;
  if(!f.rules.every(r=>fitsRule(r,cat.length)&&cat.every((t,i)=>(t.mode==='flex'||!r.split[i])&&(t.mode==='fixed'||!r.fixed[i]))))return false;
  if([s.timer,f.paused].some(x=>x&&cat[f.ids.indexOf(x.habit)]?.removed))return false
 }
 if(!f.rules.some(r=>r.at==='1900-01-01'&&!r.one))return false;
 if(f.paused&&(s.timer||!f.ids.includes(f.paused.habit)||!Number.isFinite(f.paused.carry)||f.paused.carry<0))return false;
 if(s.timer&&s.timer.carry!=null&&(!Number.isFinite(s.timer.carry)||s.timer.carry<0))return false;
 return true
}
function calendarRule(d,s=S){
 let wk=monday(d), pick=null;
 for(const r of s.focus.rules)if(r.at<=wk&&(!r.one||r.at===wk)&&(!pick||r.at>pick.at||(r.at===pick.at&&r.one)))pick=r;
 return pick||defRule()
}
const targets=r=>r.split.map((x,i)=>r.fixed[i]+Math.max(0,r.budget-sum(r.fixed))*x/100);
function syncTargets(s,d){
 const hours=targets(calendarRule(d,s));
 s.focus.ids.forEach((id,i)=>{let h=trackOf(i,s);h.target=hours[i]||1;h.archive=false;h.title=s.focus.catalog[i].label})
}
function setRule(rule){
 let f=S.focus;
 if(!fitsRule(rule,S.focus.ids.length))throw Error('invalid rule');
 f.rules=f.rules.filter(r=>!(r.at===rule.at&&(!rule.one||r.one)));
 f.rules.push(rule);syncTargets(S,nowDay)
}
// All historical references follow the combined track. Keep log IDs and timestamps.
function combineActivities(s,source,target){
 const f=s.focus,from=f.ids[source],to=f.ids[target];
 for(const record of s.logs)if(record.habit===from)record.habit=to;
 for(const active of [s.timer,f.paused])if(active?.habit===from)active.habit=to;
 for(const task of s.tasks)if(task.activity===from)task.activity=to;
 for(const plan of s.plans)if(plan.track==='timed_'+from)plan.track='timed_'+to;
 if(f.shortcuts)for(const set of f.shortcuts.saved)set.weights=set.weights.filter(([id])=>id!==from);
 for(const r of f.rules){r.fixed.splice(source,1);r.split.splice(source,1)}
 f.ids.splice(source,1);f.catalog.splice(source,1);
 s.habits=s.habits.filter(h=>h.id!==from)
}
function unifyTimedWork(s){
 const f=s.focus,school=f.catalog[4],name=BASE_TRACK[4].label;
 const available=label=>!f.catalog.some(t=>t.label===label);
 if(!f.sectionsRevision){
  if(f.catalog[0].label==='论文与毕业'&&available('论文'))f.catalog[0].label='论文';
 }
 if(f.sectionsRevision!==2){
  if(['学校事务','课程与 TA'].includes(school.label)&&available(name))school.label=name;
  const source=f.catalog.findIndex((t,i)=>i>=BASE_TRACK.length&&t.mode==='personal'&&t.label==='生活必办');
  if(source>=0&&school.label===name&&!school.removed)combineActivities(s,source,4);
  f.sectionsRevision=2
 }
 // Keep renamed and additional categories as counted, unreserved timers.
 for(const t of f.catalog)if(t.mode==='personal')t.mode='free';
 for(const h of s.habits){
  if(h.type!=='time'||f.ids.includes(h.id))continue;
  let label=h.title.trim().slice(0,32),n=1;
  while(!available(label))label=h.title.trim().slice(0,24)+' ('+(++n)+')';
  f.ids.push(h.id);f.catalog.push({label,mode:'free',hue:'#5688B6',removed:!!h.archive&&s.timer?.habit!==h.id});
  for(const r of f.rules){r.fixed.push(0);r.split.push(0)}
 }
}
function isWorkId(id,s=S){return activeIndex(id,s)>=0}
function prepareFocus(s,d){
 if(!valid(s))throw Error('Unrecognized data');
 if(s.v===2){
  upgradeTracks(s);
  // Upgrade only a 40-hour baseline from the week the redesigned app is opened.
  // Earlier weeks and user-set alternatives keep their original targets.
  if(!s.focus.calendarRevision){
   const wk=monday(d);
   const ongoing=s.focus.rules.filter(r=>r.at<=wk&&!r.one).sort((a,b)=>b.at.localeCompare(a.at))[0];
   if(ongoing?.budget===40){
    if(ongoing.at===wk)ongoing.budget=45;
    else s.focus.rules.push({...ongoing,at:wk,budget:45,split:ongoing.split.slice(),fixed:ongoing.fixed.slice()});
   }
   for(const r of s.focus.rules)if(r.at===wk&&r.one&&r.budget===40)r.budget=45;
   s.focus.calendarRevision=1;
  }
  unifyTimedWork(s);syncTargets(s,d);if(!valid(s))throw Error('Invalid migration');return s
 }
 const template=defRule();
 const ids=BASE_TRACK.map((p,i)=>{
  let existing=i===3?s.habits.find(h=>h.id==='lab'&&h.type==='time'):null;
  if(existing){
   if(existing.archive)template.fixed[3]=0;
   else if(existing.target<=30)template.fixed[3]=existing.target;
   return existing.id
  }
  const id=s.habits.some(h=>h.id===p.key)?uid():p.key;
  s.habits.push({id,title:p.label,type:'time',cat:[1,2,1,2,1,2][i],target:1});return id
 });
 s.focus={ids,catalog:basicCatalog(),calendarRevision:1,rules:[template],paused:null,hidePresets:s.tasks.some(t=>t.seed&&!t.done)};s.v=2;
 for(const p of s.plans)if(p.seed&&['jan','feb'].includes(p.id))p.track='grad';

 unifyTimedWork(s);syncTargets(s,d);if(!valid(s))throw Error('Invalid initialization');return s
}
function weeklyData(d,s=S,now=Date.now()){
 const list=tracksFor(s),wk=monday(d),end=move(wk,6),dates=days.map((_,i)=>move(wk,i)),values=dates.map(()=>zeros(list.length));
 const ix=new Map(s.focus.ids.map((id,i)=>[id,i])),di=new Map(dates.map((x,i)=>[x,i]));
 for(const l of s.logs){
  if(l.date<wk||l.date>end||!ix.has(l.habit))continue;
  values[di.get(l.date)][ix.get(l.habit)]+=l.seconds
 }
 if(s.timer&&ix.has(s.timer.habit))dates.forEach((dt,i)=>values[i][ix.get(s.timer.habit)]+=elapsedAt(s.timer,dt,now));
 const r=calendarRule(wk,s),planned=targets(r).map(n=>n*3600),actual=list.map((_,i)=>sum(values.map(v=>v[i]))),daily=values.map(sum);
 const flex=slots(list.length).filter(i=>isFlex(i,list)),free=sum(flex.map(i=>planned[i])),used=sum(flex.map(i=>actual[i])),total=sum(daily);
 const reserved=sum(r.fixed.map((n,i)=>isFlex(i,list)?0:Math.max(n*3600,actual[i])));
 const capacity=free===0?0:Math.max(0,r.budget*3600-reserved),left=Math.max(0,capacity-used);
 const shown=slots(list.length).filter(i=>planned[i]>0||actual[i]>0||s.timer?.habit===prodId(i,s)||s.focus.paused?.habit===prodId(i,s));
 return {wk,end,dates,values,daily,actual,r,planned,free,used,total,capacity,left,shown,flex}
}
// A one-hour look-ahead is only a ranking heuristic. Sessions have no time limit.
function suggest(w,s=S){
 if(w.left<1)return {order:[],carry:false};
 const horizon=Math.min(w.used+3600,w.capacity);
 const scored=w.r.split.map((p,i)=>({i,p,score:horizon*p/100-w.actual[i]}))
 .filter(({i,p})=>!s.focus.catalog?.[i]?.removed&&p>0&&w.actual[i]<w.capacity*p/100-.001)
 .sort((a,b)=>b.score-a.score||b.p-a.p||a.i-b.i);
 let carry=false;
 if(w.used===0&&scored.length>1){
  const prior=weeklyData(move(w.wk,-7),s);
  if(prior.used>=4*3600&&prior.r.split.every((x,i)=>x===w.r.split[i])){
   const behind=scored.map(x=>({...x,gap:x.p/100-prior.actual[x.i]/prior.used})).sort((a,b)=>b.gap-a.gap)[0];
   if(behind.gap>=.05-1e-8){
    const ix=scored.findIndex(x=>x.i===behind.i);scored.unshift(...scored.splice(ix,1));carry=true
   }
  }
 }
 return {order:scored.map(x=>x.i),carry}
}
function recentMean(){
 const last=[1,2].map(n=>weeklyData(move(monday(nowDay),-7*n)));
 if(last.some(w=>w.daily.filter(v=>v>=60).length<3))return null;
 return Math.round(sum(last.map(w=>w.total))/3600)/2
}
function projectTotals(i,period){
 const id=prodId(i),logs=S.logs.filter(l=>l.habit===id&&l.date.startsWith(period));
 let seconds=sum(logs.map(l=>l.seconds)),dates=new Set(logs.map(l=>l.date));
 if(S.timer?.habit===id)for(const piece of splitTime(S.timer.start,Date.now(),id)){
  if(piece.date.startsWith(period)){seconds+=piece.seconds;dates.add(piece.date)}
 }
 return {seconds,days:dates.size}
}


function includeTask(t,s=S){return !s.focus?.hidePresets||!t.seed||!!t.done||!!t.pin||!!t.defer}
function includePlan(p){return !S.focus.hidePresets||!p.seed||p.id!=='explore'||p.done||S.tasks.some(t=>t.plan===p.id&&includeTask(t))}

// Weekly calendar. The vertical scale is civil time in the device's time zone.
// Only records with known boundaries acquire coordinates.
let calDemo=false,reportMode='week',calLarge=false;
const padTime=n=>String(n).padStart(2,'0');
const timePoint=(ms,seconds=false)=>{const d=new Date(ms);return padTime(d.getHours())+':'+padTime(d.getMinutes())+(seconds?':'+padTime(d.getSeconds()):'')};
const clockAt=ms=>timePoint(ms);
const minsAt=ms=>{const d=new Date(ms);return d.getHours()*60+d.getMinutes()+d.getSeconds()/60+d.getMilliseconds()/60000};
const labelMinutes=n=>{n=clip(Math.floor(n+.00001),0,1440);return padTime(Math.floor(n/60))+':'+padTime(n%60)};
const isClocked=l=>Number.isFinite(l?.start)&&Number.isFinite(l?.end)&&l.end>l.start&&Number.isFinite(+new Date(l.start))&&Number.isFinite(+new Date(l.end));
const dayLimits=dt=>[+new Date(dt+'T00:00:00'),+new Date(move(dt,1)+'T00:00:00')];
const yPos=n=>rounded(n/1440*100,6)+'%';
function demoWeek(){
 const base='2027-01-04',logs=[];
 const blocks=[
 [[0,9,11.5],[3,13,15.5],[4,16,18],[2,19.5,20.5]],
 [[1,9.5,12],[4,13.5,15.5],[0,16,18.5]],
 [[3,8.5,11],[4,13,15],[0,15.5,18],[2,20,21.5]],
 [[0,9,11.5],[3,12.5,15],[4,15.5,17.5],[1,19,21]],
 [[4,9.5,11.5],[3,13,15.5],[1,16,17.5]],
 [[0,11,13.5],[2,15,16.5]],[[1,10,11.5],[2,17.5,18.5]]
 ];
 blocks.forEach((a,j)=>a.forEach(([i,b,e])=>{
 const date=move(base,j),ms=dayLimits(date)[0];logs.push({id:'demo'+logs.length,habit:prodId(i),date,kind:'timer',seconds:(e-b)*3600,start:ms+b*3600000,end:ms+e*3600000})
 }));
 const w=weeklyData(base,{focus:{ids:S.focus.ids.slice(0,BASE_TRACK.length),rules:[defRule()]},timer:null,logs});
 w.example=true;w.segments=logs;return w
}
function todayLivePiece(dt,now=Date.now()){
 const timer=S.timer;
 if(!timer||activeIndex(timer.habit)<0)return null;
 const [a,b]=dayLimits(dt),start=Math.max(a,timer.start),end=Math.min(b,now);
 return end>start?{id:'live',habit:timer.habit,date:dt,start,end,kind:'timer',seconds:(end-start)/1000,running:true}:null
}
function dateLogs(w,dt,now=Date.now()){
 const a=(w.example?w.segments:S.logs).filter(l=>l.date===dt&&activeIndex(l.habit)>=0);
 const live=w.example?null:todayLivePiece(dt,now);if(live)a.push(live);
 return a.sort((a,b)=>(a.start??Infinity)-(b.start??Infinity))
}
// Split a continuous interval at time-zone transitions. Real totals stay elapsed time.
function wallParts(l){
 if(!isClocked(l))return [];
 const start=l.start,end=l.end;
 const off=t=>new Date(t).getTimezoneOffset();
 const part=(a,b)=>{
 const lo=minsAt(a),hi=Math.min(1440,lo+(b-a)/60000);return {l,lo,hi}
 };
 if(off(start)===off(end-1))return [part(start,end)];
 let a=start,b=end-1;
 while(b-a>1){const mid=Math.floor((a+b)/2);if(off(mid)===off(start))a=mid;else b=mid}
 return [part(start,b),part(b,end)].filter(x=>x.hi>x.lo)
}
// Give colliding wall-time blocks separate lanes, including short sessions and repeated hours.
function lanes(logs,large){
 const items=logs.flatMap(wallParts).sort((a,b)=>a.lo-b.lo||a.hi-b.hi);
 let cluster=[],ends=[],limit=0;
 function close(){for(const v of cluster)v.cols=ends.length;cluster=[];ends=[]}
 for(const v of items){
  if(v.lo>=limit)close();
  const to=Math.max(v.hi,v.lo+(large?5:13));let k=ends.findIndex(end=>end<=v.lo);
  if(k<0)k=ends.length;v.lane=k;ends[k]=to;cluster.push(v);limit=Math.max(limit,to)
 }
 close();return items
}
function weekBlock(v,demo){
 const {l,lo,hi,cols,lane}=v,i=activeIndex(l.habit),t=demo?BASE_TRACK[i]:TRACK[i],mins=hi-lo;
 const time=mins<1?timePoint(l.start,true)+'–'+(hi>=1440?'24:00:00':timePoint(l.end,true)):labelMinutes(lo)+'–'+labelMinutes(hi);
 const title=[t.label,time,clock(l.seconds),l.running?'计时中':l.note||''].filter(Boolean).join(' · ');
 const tiny=mins<(calLarge?15:40),full=mins>=(calLarge?35:99);
 const cls='weekblock '+(tiny?'brief':full?'roomy':'slim')+(l.running?' liveblock':'');
 const style=`--hue:${t.hue};--ink:${trackInk(t.hue)};top:${hi===1440&&tiny?'auto;bottom:0':yPos(lo)};height:${yPos(mins)};left:calc(${lane*100/cols}% + 2px);width:calc(${100/cols}% - 4px)`;
 const content=`<b>${esc(t.short)}${l.running?' · 计时中':''}</b><small>${time}</small>${l.note&&mins>=(calLarge?57:160)?'<em>'+esc(l.note)+'</em>':''}`;
 const attrs=`class="${cls}" style="${style}" title="${esc(title)}" aria-label="${esc(md(l.date)+' '+title)}"`;
 if(demo)return `<div ${attrs}>${content}</div>`;
 return `<button type="button" ${attrs} data-do="${l.running?'active':'editlog'}" data-id="${esc(l.id)}">${content}</button>`
}
function renderBlocks(logs,demo=false){return lanes(logs,calLarge).map(x=>weekBlock(x,demo)).join('')}
function weekGrid(w){
 const demo=!!w.example;
 const groups=w.dates.map(dt=>dateLogs(w,dt));
 const isNow=dt=>!demo&&dt===nowDay;
 const daysHead=w.dates.map((dt,j)=>{
 const content=`<span>周${days[j]}<em>${shortDay(dt)}</em></span><small data-daytotal="${j}">${w.daily[j]?tinyTime(w.daily[j]):'—'}</small>`;
 return `<button type="button" class="calhead ${isNow(dt)?'todaycol':''} ${!demo&&dt===selectedDate?'selectedcol':''}" ${demo?'tabindex="-1"':dt>nowDay?'disabled':'data-do="seeDay" data-id="'+dt+'"'} title="${md(dt)} · ${clock(w.daily[j])}">${content}</button>`
 }).join('');
 const axis=Array.from({length:25},(_,i)=>`<span class="ticklabel" style="top:${yPos(i*60)}">${padTime(i)}:00</span>`).join('');
 const lanesHTML=w.dates.map((dt,j)=>{
 const past=!demo&&dt<=nowDay;
 const cells=Array.from({length:24},(_,h)=>{
 const editable=past&&(dt<nowDay||h<=new Date().getHours());
 const text=md(dt)+' '+padTime(h)+':00 补录';
 return editable?`<button class="hourcell" type="button" tabindex="-1" data-do="slot" data-id="${dt}T${padTime(h)}" title="${text}" aria-label="${text}"></button>`:'<span class="hourcell"></span>'
 }).join('');
 return `<div class="calcol ${isNow(dt)?'todaycol':''} ${j>=5?'endcol':''}" data-col="${dt}"><div class="hours">${cells}</div><div class="placed" id="blocks-${dt}">${renderBlocks(groups[j],demo)}</div>${isNow(dt)?'<i id="nowrule" aria-hidden="true" style="top:'+yPos(minsAt(Date.now()))+'"></i>':''}</div>`
 }).join('');
 const unknown=groups.flat().filter(l=>!isClocked(l));
 const backlog=unknown.length?`<section class="unplaced"><div><b>仅记时长 · ${unknown.length} 段</b><small>补上起止时间后就能显示在周历里。</small></div><div>${unknown.map(l=>btn('editlog',miniLabel(activeIndex(l.habit))+' '+shortDay(l.date)+' · '+tinyTime(l.seconds),l.id,'looseitem')).join('')}</div></section>`:'';
 return `<section class="calendarcard ${calLarge?'calbig':''}">
 <div class="calmeta"><div class="keyline">${w.shown.map(i=>'<span>'+miniLabel(i,demo)+'</span>').join('')}</div>
 <div class="caleffort">${demo?'示例':'当周总工时'} <strong data-sum="all">${tinyTime(w.total)}</strong> / ${w.r.budget} 小时</div></div>
 <div class="calviewport"><div class="calwidth">
 <div class="calrow calheaders"><div class="corner">${icon('time',16)}</div>${daysHead}</div>
 <div class="calrow calbody"><div class="calaxis">${axis}</div>${lanesHTML}</div>
 </div></div>${backlog}</section>`
}


function reportView(){
 const w=calDemo?demoWeek():weeklyData(week);
 if(!calDemo&&(!w.dates.includes(selectedDate)||selectedDate>nowDay))selectedDate=w.dates.filter(d=>d<=nowDay).pop()||week;
 const picker=`<div class="period">${ico('rweek','left',-1,'上一周',17)}<b>${periodLabel(w)}</b>${week<monday(nowDay)?ico('rweek','right',1,'下一周',17):'<button class="icon" disabled aria-label="下一周">'+icon('right',17)+'</button>'}</div>`;
 const calendar=reportMode==='week';
 const controls=calDemo?`<div class="samplehead">${icon('calendar',18)}示例周历 · 1 月 4 日至 10 日</div>`:
 `<div class="calpick">${picker}${btn('rweek','本周',0,'smallbtn')}</div>`;
 const right=`<div class="calmodes">${calendar?btn('calzoom',calLarge?'缩小':'放大','','subbtn'):''}${!calDemo?tabs([['week',icon('calendar',16)+'周历'],['summary',icon('chart',16)+'汇总']],reportMode,'reportMode'):''}</div>`;
 const header=pageTitle('时间统计',calDemo?'这是模拟的 45 小时，不会保存到你的记录。':calendar?'点空白时段补录，点色块编辑，点日期看当天明细。':'按天汇总投入，比较计划与实际时间。',calDemo?btn('exitdemo',icon('left',15)+'返回我的记录','','primary'):(calendar?btn('weekdemo','看示例','','subbtn viewdemo'):'')+manualBtn(selectedDate)+budgetBtn());
 const detail=calDemo?'':`<section class="card detailpanel"><div class="cardhead"><h3>${stamp(selectedDate)} · 周${days[w.dates.indexOf(selectedDate)]}</h3>${manualBtn(selectedDate)}</div><div id="daydetail">${dayContent(w,selectedDate)}</div></section>`;
 const body=calendar?weekGrid(w):`<div class="workgrid rpt">${chartPanel(w,true)}<section class="card compare"><div class="cardhead"><h3>计划与实际</h3>${tabs([['all','全部时间'],['flex','自主时间']],compareFlex?'flex':'all','compareMode')}</div><div id="compare">${ratioTable(w)}</div></section></div>`;
 return `<div class="reportpage">${header}<div class="caltools">${controls}${right}</div>${body}${detail}</div>`
}
function updateTimeRule(){
 const line=$('#nowrule');if(line?.style)line.style.top=yPos(minsAt(Date.now()))
}
function updateLiveCalendar(w,now){
 const timer=S.timer;if(!timer||calDemo||activeIndex(timer.habit)<0)return;
 w.dates.forEach((dt,j)=>{
 if(dayLimits(dt)[1]<=timer.start||dt>nowDay)return;
 const root=$('#blocks-'+dt),head=$('[data-daytotal="'+j+'"]');
 if(head)head.textContent=w.daily[j]?tinyTime(w.daily[j]):'—';
 if(!root||root.contains(document.activeElement))return;
 const html=renderBlocks(dateLogs(w,dt,now));
 if(root._priorHTML!==html){root.innerHTML=html;root._priorHTML=html}
 })
}
function calendarAction(act,id){
 switch(act){
 case 'reportMode':reportMode=id;calDemo=false;render();break;
 case 'calzoom':{
   calLarge=!calLarge;render();
   const pane=$('.calviewport'),target=$('.calbody');
   if(calLarge&&pane&&target?.clientHeight){
    const w=calDemo?demoWeek():weeklyData(week);
    const earliest=Math.min(540,...w.dates.flatMap(dt=>dateLogs(w,dt).filter(isClocked).map(l=>minsAt(l.start))));
    pane.scrollTop=Math.max(0,(Math.floor(earliest/60)-1)*target.clientHeight/24);
    if(!calDemo){const j=w.dates.indexOf(selectedDate);pane.scrollLeft=Math.max(0,(j+.5)*(pane.scrollWidth-54)/7-pane.clientWidth/2+54)}
   }
   break
  }
 case 'weekdemo':if(modal.open)modal.close();view='report';reportMode='week';calDemo=true;render();window.scrollTo(0,0);break;
 case 'exitdemo':calDemo=false;render();break;
 case 'slot':{
  const d=id.slice(0,10),h=+id.slice(11);
  if(!definedDate(d)||d>nowDay||h<0||h>23||calDemo)return true;
  timeForm(weeklyData(d).shown[0]??0,d,null,h);break
 }
 default:return false
 }
 return true
}


function parseTimeDate(dt,x){
 if(!definedDate(dt)||typeof x!=='string'||!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(x))return NaN;
 const t=+new Date(dt+'T'+x);
 return day(new Date(t))===dt&&timePoint(t,x.length>5)===x?t:NaN
}
function rangeInfo(f,l){
 const next=f.tomorrow==='yes',endDate=next?move(f.date,1):f.date;
 if(!f.begin||!f.finish)return {error:'请填写开始和结束时间。只知道时长时，可以选「仅时长」。'};
 // Preserve subsecond precision and the original UTC offset of unchanged timer boundaries.
 const at=(d,t,source)=>Number.isFinite(source)&&day(new Date(source))===d&&timePoint(source,t.length>5)===t?source:parseTimeDate(d,t);
 const a=at(f.date,f.begin,l?.start),b=at(endDate,f.finish,l?.end);
 if(!Number.isFinite(a)||!Number.isFinite(b))return {error:'该日期的时刻无效，请检查是否处于夏令时切换时段。'};
 if(b<=a)return {error:'结束应晚于开始。跨过午夜时请勾选「次日结束」。'};
 if(next&&f.finish.slice(0,5)>f.begin.slice(0,5))return {error:'一次最多补录一天。请确认结束日期。'};
 if(b>Date.now())return {error:'只能记录已结束的时段，不能提前计入未来时间。'};
 const hit=S.logs.find(x=>x.id!==l?.id&&activeIndex(x.habit)>=0&&isClocked(x)&&a<x.end&&x.start<b);
 if(hit)return {error:'与 '+md(hit.date)+' 的「'+TRACK[activeIndex(hit.habit)].label+'」'+recordedTime(hit)+' 重叠，请核对时间。'};
 if(S.timer&&activeIndex(S.timer.habit)>=0&&b>S.timer.start)return {error:'与正在进行的计时重叠。请先结束计时或调整时段。'};
 return {a,b,seconds:(b-a)/1000}
}
function keepPieces(f,l){
 const i=+f.index;
 if(!TRACK[i]||(TRACK[i].removed&&l?.habit!==prodId(i))||!definedDate(f.date)||f.date>nowDay)return '请检查方向和日期。';
 const habit=prodId(i),note=String(f.note??l?.note??'').trim().slice(0,100);
 let pieces=[],seconds=0;
 if(f.entry==='range'){
  const x=rangeInfo(f,l);if(x.error)return x.error;
  seconds=x.seconds;
  if(l&&l.start===x.a&&l.end===x.b)pieces=[{...l,habit,note}];
  else pieces=splitTime(x.a,x.b,habit).map(p=>({...p,kind:'manual',note}))
 }else{
  const n=(+f.hh||0)*3600+(+f.mm||0)*60+(+f.ss||0);
  if(!Number.isInteger(n)||n<1||n>86400)return '请输入 1 秒到 24 小时之间的时长。';
  seconds=n;pieces=[{id:uid(),date:f.date,habit,kind:'manual',seconds,note}]
 }
 for(const p of pieces){
  const w=weeklyData(p.date),inc=w.daily[w.dates.indexOf(p.date)]-(l?.date===p.date?l.seconds:0);
  const [a,b]=dayLimits(p.date);
  if(inc+p.seconds>(b-a)/1000+.001)return md(p.date)+'的记录超过当天总时长，请检查是否重复。'
 }
 mutate(()=>{
  if(l){pieces[0].id=l.id;S.logs.splice(S.logs.indexOf(l),1,...pieces)}
  else S.logs.push(...pieces);
  if(view==='report'){calDemo=false;week=monday(f.date);selectedDate=f.date}
 },'已保存 · '+TRACK[i].label+' '+duration(seconds)+(pieces.length>1?'，已按日期拆分':''))
}
function timeForm(i=0,dt=nowDay,l=null,hour=null){
 const w=weeklyData(dt),active=w.shown,exact=isClocked(l),useRange=exact||!l;
 const all=TRACK.map((t,j)=>[j,t.label+(t.removed?'（已删除）':t.mode==='free'||active.includes(j)?'':'（未分配）')]).filter(([j])=>!TRACK[j].removed||l?.habit===prodId(j));
 if(!all.length)return openTrackEditor();
 if(!all.some(([j])=>j===i))i=all.find(([j])=>active.includes(j))?.[0]??all[0][0];
 const val=l?Math.round(l.seconds):0;
 let start='',end='',next=false;
 if(exact){
  start=timePoint(l.start,true);end=timePoint(l.end,true);
  next=day(new Date(l.start))!==day(new Date(l.end));
 }else if(hour!==null){
  start=padTime(hour)+':00';
  if(dt<nowDay||hour<new Date().getHours()){end=padTime((hour+1)%24)+':00';next=hour===23}
 }
 const timeAttrs=exact?'step="1"':'step="60"';
 formDialog(l?'修改记录':'补录时间',
 select('方向','index',all,i)+field('日期','date',dt,'date','min="1900-01-01" max="'+nowDay+'" required')+
 choices('记录方式','entry',[['range','起止时间'],['length','仅时长']],useRange?'range':'length')+
 `<fieldset id="clockFields" ${useRange?'':'hidden disabled'}>
 ${pair(field('开始','begin',start,'time',timeAttrs),field('结束','finish',end,'time',timeAttrs))}
 <div class="overnight"><label><input type="checkbox" name="tomorrow" value="yes" ${next?'checked':''}> 次日结束</label><b id="durationHint"></b></div>
 <p class="hint">按本机时间显示，跨午夜会分成两天的记录。${l&&!exact?'保存后会替换原来的时长，不会重复计算。':''}</p></fieldset>
 <fieldset id="onlyLength" ${useRange?'hidden disabled':''}><div class="durationfields">${field('小时','hh',Math.floor(val/3600),'number','min="0" max="24" step="1" inputmode="numeric"')}${field('分钟','mm',Math.floor(val/60)%60,'number','min="0" max="59" step="1" inputmode="numeric"')}${field('秒','ss',val%60,'number','min="0" max="59" step="1" inputmode="numeric"')}</div>
 <p class="hint">${exact?'此操作会移除原起止时刻。':''}只计入总时长，不占周历的具体时段。</p></fieldset>`+
 field('备注（可选）','note',l?.note||'','text','maxlength="100" placeholder="例如，修改论文讨论部分"'),
 f=>keepPieces(f,l),l?'保存修改':'保存记录',l?btn('dellog','删除',l.id,'danger'):'');
 const form=modal.querySelector('form');
 function preview(){
  if(!form?.elements?.entry)return;
  const range=form.elements.entry.value==='range';
  $('#clockFields').disabled=$('#clockFields').hidden=!range;
  $('#onlyLength').disabled=$('#onlyLength').hidden=range;
  const err=modal.querySelector('.error');if(err)err.hidden=true;
  if(!range)return;
  const f=Object.fromEntries(new FormData(form));
  const t=definedDate(f.date)&&f.begin&&f.finish?rangeInfo(f,l):null;
  $('#durationHint').textContent=t&&!t.error?'共 '+clock(t.seconds):'';
 }
 form.onchange=preview;form.oninput=preview;preview()
}



const I={
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
 list:'M9 6h12M9 12h12M9 18h12M2 6l1.5 1.5L6 4.5M2 12l1.5 1.5 2.5-3M2 18l1.5 1.5 2.5-3',
 flag:'M5 21V4c5-5 8 4 15-1v11c-7 5-10-4-15 1',
 check:'M4 12l5 5L20 6',plus:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18L18 6',
 chart:'M4 20V9m8 11V4m8 16V12',time:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
 settings:'M4 7h9m5 0h2M4 17h2m5 0h9M18 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M11 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
 shuffle:'M3 6h3.5c5 0 6 12 11 12H21m-4-4 4 4-4 4M3 18h3.5c2 0 2.5-1 3.5-3m4-6c1-2 1.8-3 4-3h3m-4-4 4 4-4 4',
 calendar:'M4 5h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 3v4m8-4v4M3 10h18m-14 4h1m4 0h1m3 0h1M7 17h1m4 0h1',
 coffee:'M3 8h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 9h2a3 3 0 1 1 0 6h-2M6 3v2m4-2v2m4-2v2M4 21h14',
 case:'M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 12q10 5 20 0M12 13v3',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
 lab:'M9 3h6M10 3v6L4 19a1.5 1.5 0 0 0 1.3 2h13.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7 14q2-1 5 0t5 0',
 play:'M6 4l13 8-13 8Z',stop:'M5 5h14v14H5Z',
 more:'M5 12h.2M12 12h.2M19 12h.2',right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',
 focus:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 12h.01',
 history:'M3 5v5h5M3 10a9 9 0 1 1 1 7M12 7v5l4 2',
 edit:'M14 5l5 5M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z',down:'M5 9l7 7 7-7',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 spark:'M11 3Q12 12 20 13Q12 14 11 22Q10 14 2 13Q10 12 11 3ZM19 2v6m-3-3h6',
 leaf:'M5 20C-1 9 12 3 21 3c0 11-4 19-16 17Zm-2 2 12-12',
 walk:'M14 5a1.6 1.6 0 1 1 .01 0M6 13l2-4 5-1 3 5 4 1M13 8l-2 7 4 2 1 5M11 15l-2 4-4 2',
 text:'M3 5h12M9 3v2m3 0c0 5-4 10-9 12m2-9c1 3 4 6 7 7m0 6 5-12 5 12m-8-4h6',
 pin:'m14 2 8 8-3 1-4 4-1 5-5-5-6 6 6-6-5-5 5-1 4-4z',search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
 trash:'M3 6h18M6 6l1 15h10l1-15m-9 0V3h6v3m-5 4v7m4-7v7'
};
const icon=(k,z=18)=>`<svg class="ico" aria-hidden="true" width="${z}" height="${z}" viewBox="0 0 24 24" fill="${['play','stop'].includes(k)?'currentColor':'none'}" stroke="currentColor" stroke-width="${k==='more'?3.3:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${I[k]}"/></svg>`;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const btn=(act,label,id='',cl='plain',hint='')=>`<button type="button" class="${cl}" data-do="${act}" data-id="${esc(id)}" ${hint?'title="'+esc(hint)+'" aria-label="'+esc(hint)+'"':''}>${label}</button>`;
const ico=(act,k,id,hint,sz=18,cl='')=>btn(act,icon(k,sz),id,'icon '+cl,hint);
const tag=(cat)=>`<span class="tag c${cat}">${CAT[cat]}</span>`;
const clock=sec=>[Math.floor(sec/3600),Math.floor(sec/60)%60,Math.floor(sec%60)].map(n=>String(n).padStart(2,'0')).join(':');
const fmt=v=>String(Math.floor(v*100+1e-7)/100);
const span=sec=>{sec=Math.max(0,Math.round(sec));return sec>=3600?Math.floor(sec/3600)+' 小时'+(Math.floor(sec/60)%60?' '+Math.floor(sec/60)%60+' 分':''):sec>=60?Math.floor(sec/60)+' 分钟':sec+' 秒'};
const timestamp=()=>Date.now();
let nowDay=day(),view='today',filter='open',mode='list',category='',search='',pageNo=0,period='annual',yr=+nowDay.slice(0,4),month=nowDay.slice(0,7),week=monday(nowDay),planPage=0,logPage=0,habPage=0,swap=[],undo=null,msgTimer,modeStore=true,memError=false;
let S,skipFocus=0,selectedDate=nowDay;
try{
 const raw=localStorage.getItem(V2KEY)||localStorage.getItem(KEY);
 S=prepareFocus(raw?JSON.parse(raw):init(nowDay),nowDay);
 localStorage.setItem(V2KEY,JSON.stringify(S))
}catch(e){if(!S||!validSafe(S)||S.v!==2)S=prepareFocus(init(nowDay),nowDay);modeStore=false}
function validSafe(s){try{return valid(s)}catch{return false}}
const find=(id,arr=S.tasks)=>arr.find(t=>t.id===id);
const modal=$('#modal');
function toast(str,canUndo=false){
 clearTimeout(msgTimer);$('#snack').innerHTML=esc(str)+(canUndo?btn('undo','撤销'):'');$('#snack').classList.add('show');msgTimer=setTimeout(()=>$('#snack').classList.remove('show'),5000)
}
function save(){try{if(!modeStore)throw Error();localStorage.setItem(V2KEY,JSON.stringify(S));memError=false}catch{memError=true}LeafCloud.changed()}
function mutate(fn,msg,canUndo=true){
 undo=canUndo?JSON.stringify(S):null;fn();skipFocus=0;swap=swap.filter(id=>!!find(id)&&!find(id).done);save();if(modal.open)modal.close();render();if(weekBack)resumeWeekly();if(msg)toast(msg,!!undo);
}
function pageTitle(title,detail,actions){
 return `<div class="pagehead"><div><h1>${title}</h1><div class="subtitle">${detail}</div></div><div class="actions">${actions||''}</div></div>`
}
const newTask=()=>btn('new',icon('plus',19)+'添加任务','','primary');
const navs=[['today','sun','今天'],['report','chart','时间统计'],['plans','flag','长期计划'],['tasks','list','任务清单']];
function render(){
 TRACK=tracksFor(S);
 $('#nav').innerHTML=navs.map(([id,k,s])=>btn('page',icon(k,19)+s,id,view===id?'selected':'')).join('');
 $('#settings').innerHTML=icon('settings',21);
 let err=(!modeStore||memError)?'<div class="warning">此环境未能保存数据。请先在设置里导出备份，并用允许本地存储的浏览器打开。</div>':'';
 $('#main').innerHTML=err+({today:home,report:reportView,tasks:tasksView,plans:plansView,history:historyView})[view]();
 if(view==='today')bindFreeZone();
 tick()
}
function isToday(t){return !!t.done&&t.done===nowDay}
function checklist(t,short=false){
 let done=!!t.done,future=t.from>nowDay||t.defer>nowDay,active=t.pin===nowDay&&!future;
 let date=done?md(t.done)+' 完成':future?md([t.from,t.defer||''].sort().pop())+' 开始':t.due?(diff(t.due,nowDay)<=2?reason(t,nowDay):md(t.due)):'';
 const plan=find(t.plan,S.plans);
 return `<div class="taskline ${done?'isdone':''}">${btn('toggle',icon('check',14),t.id,'roundcheck',done?'恢复任务':'标为完成')}<button class="taskname" data-do="edit" data-id="${t.id}"><span>${active?icon('pin',15):''}${esc(t.title)}</span>${!short&&(date||plan)?'<small>'+esc([date,plan?.title].filter(Boolean).join(' · '))+'</small>':''}</button>${relevantTasks(t)}${!done?`<span style="color:${QC[quad(t,nowDay)]}" class="priority" title="${QN[quad(t,nowDay)]}" aria-label="${QN[quad(t,nowDay)]}">${icon('flag',16)}</span>`:''}${ico('options','more',t.id,'任务选项')}</div>`
}
function weekStrip(h){
 const wk=monday(nowDay);
 return '<div class="weekstrip">'+days.map((d,i)=>{
 const dt=move(wk,i),v=total(S,h,dt);
 const label=v?(h.type==='time'?(v<60?span(v):clock(v).slice(0,5)):icon('check',14)):dt<=nowDay?icon('plus',13):'–';
 return '<button class="'+(dt===nowDay?'current':'')+'" data-do="daylog" data-id="'+h.id+'" data-date="'+dt+'" title="'+md(dt)+(h.type==='time'?' 补录工时':' 打卡或撤销')+'" '+(dt>nowDay||h.archive?'disabled':'')+'><small>周'+d+'</small><b>'+label+'</b></button>'
 }).join('')+'</div>'
}
function tick(){
 if(nowDay!==day()){
  const reopenBalance=modal.open&&$('#restInfo')?.dataset?.meter;
  nowDay=day();week=monday(nowDay);selectedDate=nowDay;swap=[];skipFocus=0;syncTargets(S,nowDay);render();
  if(reopenBalance)describeFreeTime();return
 }
 if(view==='report'&&reportMode==='week'&&!calDemo)updateTimeRule();
 if(view==='today'||modal.open&&$('#restInfo')?.dataset?.meter)updateFreeTime(Date.now());
 const timer=S.timer,hold=S.focus.paused,running=$('#running');
 running.hidden=!timer&&!hold;
 if(!timer&&!hold)return;
 const now=Date.now(),sec=timer?Math.max(0,(now-timer.start)/1000)+(timer.carry||0):hold.carry;
 const text=clock(sec);
 running.innerHTML=icon(timer?'time':'pause',15)+text;
 $$('[data-elapsed]').forEach(el=>el.textContent=text);
 if(timer&&activeIndex(timer.habit)>=0)refreshNumbers(now)
}
function empty(t){return `<div class="empty">${icon('leaf',22)}${esc(t)}</div>`}
function pager(page,num,size,act,mini=false){
 let N=Math.ceil(num/size);if(N<=1)return '';
 return `<div class="pager ${mini?'tiny':''}">${page?ico(act,'left',page-1,'上一页',16):''}${page+1} / ${N}${page<N-1?ico(act,'right',page+1,'下一页',16):''}</div>`
}


function tabs(map,sel,act){return `<div class="tabs">${map.map(([id,label])=>btn(act,label,id,sel===id?'active':'')).join('')}</div>`}
function options(arr,value){return arr.map(([id,name])=>`<option value="${esc(id)}" ${String(id)===String(value)?'selected':''}>${esc(name)}</option>`).join('')}
function filteredTasks(){
 const wait=t=>t.from>nowDay||t.defer>nowDay;
 let items=filter==='open'?queue(S,nowDay):filter==='later'?S.tasks.filter(t=>!t.done&&wait(t)).sort((a,b)=>(a.defer||a.from).localeCompare(b.defer||b.from)):filter==='done'?S.tasks.filter(t=>t.done).reverse().sort((a,b)=>b.done.localeCompare(a.done)):S.tasks.filter(t=>!t.done).sort((a,b)=>rank(S,b,nowDay)-rank(S,a,nowDay));
 items=items.filter(t=>includeTask(t)&&(category===''||t.cat===+category)&&(t.title+' '+t.note+' '+itemTrackName(t)+' '+(find(t.plan,S.plans)?.title||'')).toLowerCase().includes(search.trim().toLowerCase()));
 return items
}
function pagedTasks(){
 const items=filteredTasks();
 const grid=mode==='quad'&&filter!=='done';
 if(!grid){
 pageNo=clip(pageNo,0,Math.max(0,Math.ceil(items.length/8)-1));
 return `<div class="card listcard">${items.slice(pageNo*8,pageNo*8+8).map(t=>checklist(t)).join('')||empty('这里还没有任务')}${pager(pageNo,items.length,8,'tpage')}</div>`}
 let groups=QN.map((_,i)=>items.filter(t=>quad(t,nowDay)===i));
 return `<div class="grid">${groups.map((g,i)=>`<section class="card qbox"><div class="cardhead"><h3 style="color:${QC[i]}">${icon('flag')} ${QN[i]} <b class="count">${g.length}</b></h3>${ico('quadrant','plus',i,'添加任务')}</div>${g.slice(0,4).map(t=>checklist(t,true)).join('')||empty('暂无任务')}${g.length>4?btn('qall','查看这组全部 '+g.length+' 项',i,'subbtn'):''}</section>`).join('')}</div>`
}
function tasksView(){
 return pageTitle('任务清单','按紧急程度、重要性和分类权重排序',jobLinks()+newTask())+
 `<div class="tools">${tabs([['open','待办'],['later','稍后'],['all','全部未完成'],['done','已完成']],filter,'filter')}<div class="toolsright"><label class="search">${icon('search',17)}<input id="search" placeholder="搜索任务" aria-label="搜索任务" value="${esc(search)}"></label><select id="catfilter" aria-label="按分类筛选">${options([['','全部分类'],...CAT.map((x,i)=>[i,x])],category)}</select>${filter!=='done'?tabs([['list',icon('list',17)+'列表'],['quad',icon('grid',16)+'四象限']],mode,'mode'):''}</div></div><div id="result">${pagedTasks()}</div>`
}
function periodPicker(textval,action){return `<div class="period">${ico(action,'left','-1','上一个周期',16)}<b>${textval}</b>${ico(action,'right','1','下一个周期',16)}</div>`}
const curPeriod=()=>period==='annual'?String(yr):month;
const planTasks=id=>S.tasks.filter(t=>t.plan===id&&includeTask(t));
function plansView(){
 let p=curPeriod(),plans=S.plans.filter(x=>x.period===p&&includePlan(x));
 planPage=clip(planPage,0,Math.max(0,Math.ceil(plans.length/6)-1));
 return pageTitle('长期计划','按年或月记录方向，查看对应的累计时间。',btn('newplan',icon('plus')+'新建计划','','primary'))+`<div class="tools">${tabs([['annual','年计划'],['monthly','月计划']],period,'period')}${periodPicker(periodStr(p),'shiftperiod')}</div>
 <div class="grid plans">${plans.slice(planPage*6,planPage*6+6).map(p=>{
 const linked=TRACK.findIndex(x=>x.goal&&x.goal===(p.track??p.id));if(linked>=0)return focusPlanCard(p,linked);let a=planTasks(p.id),n=a.filter(t=>t.done).length,next=a.filter(t=>!t.done).sort((x,y)=>(x.defer||x.from).localeCompare(y.defer||y.from))[0];
 return `<section class="card goal"><div class="cardhead">${tag(p.cat)}${ico('editplan','edit',p.id,'编辑计划')}</div>${btn('plan',esc(p.title),p.id,'goalname')}
 <div class="meterline"><span>${p.done?'已完成':a.length?n+' / '+a.length+' 项完成':'待添加行动'}</span><b>${p.done?100:a.length?Math.round(n/a.length*100):0}%</b></div><div class="progress blue"><div style="width:${p.done?100:a.length?n/a.length*100:0}%"></div></div>
 <div class="nextstep">${p.done?'计划已完成':next?'下一步 · '+esc(next.title):a.length?'步骤已完成，可以结束计划。':'写下第一件能动手做的事。'}</div><div class="actions">${p.done?'':btn('step',icon('plus',16)+'添加行动',p.id,'smallbtn')}${btn('plan','查看计划'+icon('right',14),p.id,'subbtn')}</div></section>`
 }).join('')||`<div class="card emptypanel">${empty('这段时间还没有计划')}${btn('newplan','写下一个目标','','primary')}</div>`}</div>${pager(planPage,plans.length,6,'ppage')}`
}
function recordedTime(l){
 if(!isClocked(l))return '';
 return clockAt(l.start)+' – '+(day(new Date(l.end))!==day(new Date(l.start))?'24:00':clockAt(l.end))
}
function logline(l){
 let h=find(l.habit,S.habits);return `<div class="logline"><span class="logdate">${md(l.date)}</span><strong>${esc(h?.title||'已归档')}${recordedTime(l)?'<time>'+esc(recordedTime(l))+'</time>':''}</strong><small>${l.kind==='timer'?'计时':l.kind==='check'?'打卡':'手动'}</small><span>${l.kind==='check'?icon('check',16):span(l.seconds)}</span>${ico('editlog',l.kind==='check'?'trash':'edit',l.id,l.kind==='check'?'撤销打卡':'编辑记录',17)}</div>`
}
function historyView(){
 const a=S.logs.filter(l=>activeIndex(l.habit)<0&&monday(l.date)===week).reverse().sort((a,b)=>b.date.localeCompare(a.date));
 logPage=clip(logPage,0,Math.max(0,Math.ceil(a.length/7)-1));
 let hlist=S.habits.filter(h=>activeIndex(h.id)<0&&(!h.archive||a.some(l=>l.habit===h.id)));
 return pageTitle('其他记录','这里按天打卡。所有计时任务都计入总工时，可在时间统计查看。',btn('newhabit',icon('plus')+'添加打卡','','primary'))+`<div class="tools">${periodPicker(week.slice(0,4)+' 年 '+md(week)+' – '+md(move(week,6)),'week')}<div class="actions">${btn('thisweek','本周','','smallbtn')}${btn('archives','已归档','','subbtn')}</div></div>
 <section class="card matrix"><div class="matrixbody"><div class="matrixrow"><strong>每周目标</strong>${days.map((d,i)=>`<div class="${move(week,i)===nowDay?'accent':''}">周${d}<small>${+move(week,i).slice(8)} 日</small></div>`).join('')}<strong>合计</strong></div>
 ${hlist.map(h=>{let a=stats(h,week);return `<div class="matrixrow"><button data-do="habit" data-id="${h.id}">${esc(h.title)}<small>${h.target} ${h.type==='time'?'小时':'天'} / 周 ${h.archive?'· 归档':''}</small></button>${days.map((_,i)=>{const dt=move(week,i),v=total(S,h,dt);return `<button data-do="daylog" data-id="${h.id}" data-date="${dt}" aria-label="${md(dt)+' '+esc(h.title)}" ${dt>nowDay||h.archive?'disabled':''} class="daycell ${v?'filled':''}">${v?h.type==='time'?(v<60?span(v):clock(v).slice(0,5)):icon('check',17):dt>nowDay?'–':icon('plus',14)}</button>`}).join('')}<div class="accent">${h.type==='time'?(a.raw>0&&a.raw<60?span(a.raw):fmt(a.n)+' h'):a.n+' 天'}</div></div>`}).join('')}</div>${!hlist.length?empty('还没有打卡'):''}</section>
 <div class="grid history"><section class="card"><div class="cardhead"><h3>${week===monday(nowDay)?'本周':'当周'}明细</h3>${week<=monday(nowDay)?btn('manual',icon('plus',16)+'补录','','subbtn'):''}</div>${a.slice(logPage*7,logPage*7+7).map(l=>logline(l)).join('')||empty('本周还没有记录')}${pager(logPage,a.length,7,'lpage')}</section>
 <section class="card"><div class="cardhead"><h3>${week===monday(nowDay)?'本周':'当周'}完成</h3>${btn('completed','全部完成记录','','subbtn')}</div>${S.tasks.filter(t=>t.done&&monday(t.done)===week).reverse().slice(0,5).map(t=>checklist(t,true)).join('')||empty('完成的任务会出现在这里')}</section></div>`
}


function show(title,body,submitter){
 if(modal.open)modal.close();
 modal.innerHTML=`<div class="headflex"><h2 class="mtitle" id="mtitle">${esc(title)}</h2>${ico('close','close','','关闭',20)}</div>`+body;
 modal.showModal();modal.scrollTop=0;
 const form=modal.querySelector('form');if(form)form.onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(form));let err=submitter(f);if(typeof err==='string'){const el=modal.querySelector('.error');if(el){el.hidden=false;el.textContent=err;el.scrollIntoView({block:'nearest'})}}}
}
function formDialog(title,html,submitter,ok='保存',other=''){
 show(title,`<form>${html}<p class="error" hidden role="alert"></p><div class="foot">${other}${btn('close','取消','','secondary')}<button class="primary" type="submit">${ok}</button></div></form>`,submitter)
}
function confirmBox(title,p,fn,ok='确认',danger=false){show(title,`<p>${esc(p)}</p><div class="foot" style="margin-top:20px">${btn('close','取消','','secondary')}<button class="${danger?'danger':'primary'}" id="yes" style="margin:0">${ok}</button></div>`);$('#yes').onclick=fn}
const field=(label,name,value='',type='text',attrs='')=>`<label class="field">${label}<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}></label>`,
 select=(label,name,items,sel)=>`<label class="field">${label}<select name="${name}">${options(items,sel)}</select></label>`,
 choices=(label,name,arr,val,cat=false)=>`<div class="field">${label}<div class="choices">${arr.map(([k,s])=>`<label><input type="radio" name="${name}" value="${k}" ${String(val)===String(k)?'checked':''}><span class="${cat?'c'+k:''}">${cat?icon(CICO[k],15):''}${s}</span></label>`).join('')}</div></div>`,
 chooseCat=v=>choices('分类','cat',CAT.map((s,i)=>[i,s]),v,true),
 pair=(a,b)=>`<div class="pair">${a}${b}</div>`;
function taskForm(id='',q=1,pid='',activity=''){
 const t=id?find(id):null,plan=find(pid,S.plans);
 const project=t?.activity??(activity||''),index=activeIndex(project);
 const pick=S.plans.filter(p=>(includePlan(p)&&!p.done)||p.id===t?.plan).map(p=>[p.id,periodStr(p.period)+' · '+p.title]);
 const pDate=plan?(plan.period.length===4?plan.period+'-01-01':plan.period+'-01'):'';
 formDialog(t?'编辑任务':index>=0?'添加待办 · '+TRACK[index].label:'添加任务',(!t?quickTaskExamples(index):'')+field('要做什么','title',t?.title,'text','required maxlength="100" placeholder="'+(index===4?'例如，提交毕业申请或交房租':'例如，核对论文第一张表')+'" autofocus')+
 `<label class="field">从哪一步开始（可选）<textarea name="note" rows="2" maxlength="1000" placeholder="写一句下次可以照做的话">${esc(t?.note)}</textarea></label>`+
 chooseCat(t?.cat??plan?.cat??(index>=0?trackOf(index).cat:category?+category:0))+
 select('四象限','q',QN.map((n,i)=>[i,n]),t?.q??q)+
 pair(field('开始日期（可选）','from',t?.from??(pDate>nowDay?pDate:''),'date','min="1900-01-01" max="9999-12-31"'),field('截止日期（可选）','due',t?.due,'date','min="1900-01-01" max="9999-12-31"'))+
 '<label class="repeatcheck"><input type="checkbox" name="monthly" value="yes" '+(t?.monthly?'checked':'')+'>每月重复<span>勾选完成后生成下月待办，提前 7 天显示</span></label>'+
 pair(trackMenuOptions(project),select('关联计划','plan',[['','独立任务'],...pick],t?.plan||pid))+
 `<p class="hint">日期可以留空。距离截止日不超过两天时，任务自动转为紧急。${t?.defer>nowDay?' 此任务已推迟至 '+md(t.defer)+'，保存会取消推迟。':''}</p>`,
 f=>{if(!f.title.trim())return '写下要做的事。';if(f.from&&f.due&&f.due<f.from)return '截止日不能早于开始日。';
 if(f.monthly==='yes'&&!definedDate(f.due))return '每月重复需要填写第一次的截止日期。';
 const data={title:f.title.trim(),note:f.note.trim(),cat:+f.cat,q:+f.q,due:f.due,from:f.from,plan:f.plan,defer:'',activity:f.activity??project,monthly:f.monthly==='yes',monthDay:f.due===t?.due&&t?.monthDay?t.monthDay:(f.due?+f.due.slice(-2):0)};
 mutate(()=>{if(t){Object.assign(t,data,{seed:false});if(data.from>nowDay)t.pin=''}else S.tasks.unshift({...data,id:uid(),done:''});swap=[];pageNo=0;const p=find(f.plan,S.plans);if(p&&!t?.done)p.done=''},t?'已保存修改':f.from>nowDay?'已加入稍后清单':'任务已添加')},t?'保存修改':'添加任务',t?btn('delete','删除',id,'danger'):'')
}
function taskMenu(t){
 let can=!t.done&&t.from<=nowDay;
 show(t.title,`<div class="hintbox">${esc([CAT[t.cat],QN[quad(t,nowDay)],t.due?'截止 '+t.due:'',find(t.plan,S.plans)?.title].filter(Boolean).join(' · '))}${t.note?'<br>'+esc(t.note):''}</div><div class="menu" style="margin-top:12px">${btn('edit',icon('edit')+'编辑任务',t.id)}${!t.done?btn('pin',icon('pin')+(t.pin===nowDay?'取消置顶':can?'今天置顶':'提前到今天做'),t.id)+(can&&!(t.defer>nowDay)?btn('tomorrow',icon('calendar')+'明天再看',t.id):'')+btn('reason',icon('settings')+'查看排序依据',t.id):''}${btn('toggle',icon('check')+(t.done?'恢复任务':'标记完成'),t.id)}${btn('delete',icon('trash')+'删除任务',t.id)}</div>`)
}
function planForm(id){
 const p=find(id,S.plans),pv=p?.period||curPeriod(),year=pv.length===4;
 formDialog(p?'编辑计划':'新建计划',field('计划名称','title',p?.title,'text','required maxlength="90" placeholder="想完成什么？" autofocus')+
 choices('周期','level',[['y','年计划'],['m','月计划']],year?'y':'m')+`<div id="dp"></div>`+chooseCat(p?.cat??1)+select('累计哪个方向的时间','track', [['','不关联计时'],...TRACK.filter(t=>!t.removed||t.goal===(p?.track??p?.id)).map(t=>[t.goal,t.label+(t.removed?'（已删除）':'')])],p?.track??p?.id??'')+
 (p?'':field('第一步（可选）','first','','text','maxlength="100" placeholder="留空即可只写大方向"')+field('第一步的开始日期（可选）','start','','date','min="1900-01-01" max="9999-12-31"')+'<p class="hint">可以只保存目标。关联的时间会按年或月汇总，不会重复计入周总量。</p>'),
 f=>{
 if(!f.title.trim())return '请填写计划名称。';
 let when=f.when;if(!/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(when)||+when.slice(0,4)<1900||(f.level==='y')!==(when.length===4))return '请填写正确的年份或月份。';
 mutate(()=>{let pl={title:f.title.trim(),period:when,cat:+f.cat,track:f.track||''};
 if(p)Object.assign(p,pl,{seed:false});else{pl.id=uid();pl.done='';S.plans.unshift(pl);
 const from=f.start||(when.length===4?when+'-01-01':when+'-01');
 if(f.first?.trim())S.tasks.unshift({id:uid(),title:f.first.trim(),q:1,cat:pl.cat,note:'',from,due:'',done:'',plan:pl.id})}
 period=when.length===4?'annual':'monthly';yr=+when.slice(0,4);month=when.length===4?when+'-01':when;planPage=0
 },p?'已保存计划':'已添加计划')
 },p?'保存修改':'创建计划',p?btn('delplan','删除计划',p.id,'danger'):'');
 const switcher=()=>{let isy=modal.querySelector('[name=level]:checked').value==='y';$('#dp').innerHTML=isy?field('年份','when',pv.slice(0,4),'number','min="1900" max="9999" required'):field('月份','when',year?pv+'-01':pv,'month','min="1900-01" max="9999-12" required')};switcher();$$('[name=level]').forEach(i=>i.onchange=switcher)
}
let detailPage=null;
function taskPages(title,items,lead='',emptyText='暂时没有任务',tail=''){
 const draw=(page=0)=>{
 const rows=items.slice(page*6,page*6+6).map(t=>checklist(t)).join('')||empty(emptyText);
 show(title,lead+rows+pager(page,items.length,6,'detailpage')+tail);
 };
 detailPage=draw;draw()
}
function planDetail(id){
 const p=find(id,S.plans),items=planTasks(id).sort((a,b)=>Number(!!a.done)-Number(!!b.done)||(a.from||'').localeCompare(b.from||''));
 taskPages(p.title,items,`<p>${periodStr(p.period)} · ${CAT[p.cat]} · 已完成 ${items.filter(x=>x.done).length} / ${items.length} 项</p>
 <div class="actions" style="margin:18px 0;flex-wrap:wrap">${btn('editplan',icon('edit',16)+'编辑',id,'smallbtn')}${!p.done?btn('step',icon('plus',16)+'添加行动',id,'smallbtn'):''}${btn('finishplan',p.done?'重新开启':'完成计划',id,'smallbtn')}</div>`,'可按需补充行动')
}
function habitForm(id){
 const h=find(id,S.habits);
 if(h?.type==='time')return openTrackEditor(activeIndex(id));
 formDialog(h?'编辑打卡':'添加打卡',field('名称','title',h?.title,'text','required maxlength="50" placeholder="例如，每日阅读" autofocus')+
 field('每周目标（天）','target',h?.target??5,'number','min="1" max="7" step="1" required')+
 chooseCat(h?.cat??0)+'<p class="hint">按天记录完成情况，每天可打卡一次。需要记录用时，可在首页添加计时任务。</p>',
 f=>{if(!f.title.trim())return '请填写名称。';const data={title:f.title.trim(),cat:+f.cat,target:+f.target,type:'check'};
 mutate(()=>{if(h)Object.assign(h,data,{seed:false});else S.habits.unshift({...data,id:uid()});habPage=0},h?'已保存打卡目标':'已添加打卡')
 },'保存',h?btn('archive',h.archive?'恢复打卡':'归档',id,'danger'):'')
}
function habitDetail(id){
 const h=find(id,S.habits),time=h.type==='time',a=stats(h,nowDay),on=S.timer?.habit===id;
 show(h.title,`<div class="form"><div class="hintbox"><div class="row"><span>本周已记录</span>${ico('edithabit','edit',h.id,'编辑打卡')}</div><div class="statshead">${time?span(a.raw):a.n+' 天'} <small>/ ${h.target} ${time?'小时':'天'}</small></div>
 <div class="progress blue" style="margin:12px 0"><div data-bar="${id}" style="width:${a.ratio*100}%"></div></div>${a.ready?'本周已达标':time?'本周还差 '+span(Math.ceil(a.left*3600)):'本周还差 '+a.left+' 天'} · 今日 ${time?span(total(S,h,nowDay)):total(S,h,nowDay)?'已打卡':'还没打卡'}</div>${weekStrip(h)}
 ${on?'<div><span class="digits" data-elapsed></span><p>计时中，结束后将按实际日期分段保存。</p></div>':''}
 <div class="actions">${time?btn('timer',on?'结束并保存':'开始计时',id,'primary'):btn('checkin',total(S,h,nowDay)?'撤销今日打卡':'今日打卡',id,'primary')}${btn('manual',time?'补录工时':'补打卡',id,'secondary')}</div>
 <div><strong>最近的记录</strong>${S.logs.filter(l=>l.habit===id).reverse().sort((x,y)=>y.date.localeCompare(x.date)).slice(0,5).map(l=>logline(l)).join('')||empty('还没有记录')}</div>${btn('page','打开每周记录','history','subbtn')}</div>`);tick()
}
function logForm(id,dt=nowDay,l=null){
 const h=find(id,S.habits)||S.habits.find(x=>activeIndex(x.id)<0&&!x.archive);
 if(!h){habitForm();return}
 const isTime=h.type==='time',sec=l?Math.round(l.seconds):0;
 let items=S.habits.filter(a=>activeIndex(a.id)<0&&(!a.archive||a.id===h.id)).map(h=>[h.id,h.title]);
 formDialog(l?'修改记录':isTime?'补录工时':'补打卡',
 select('打卡项目','habit',items,h.id)+field('记录日期','date',dt,'date','min="1900-01-01" max="'+nowDay+'" required')+
 `<div id="duration"></div>${l&&recordedTime(l)?'<p class="hint">原始时段 '+esc(recordedTime(l))+'。修改后按手动工时保存，仅保留日期和时长。</p>':''}`,
 f=>{let item=find(f.habit,S.habits),tm=item.type==='time',seconds=tm?(+f.hh||0)*3600+(+f.mm||0)*60+(+f.ss||0):0;
 if(tm&&(!seconds||seconds>86400))return '请填写 1 秒到 24 小时之间的时长。';
 if(!tm&&total(S,item,f.date))return '这一天已经打过卡了。';
 if(tm&&total(S,item,f.date)+seconds-(l&&l.date===f.date?l.seconds:0)>86400.001)return '这一天累计超过 24 小时，请检查是否重复。';
 const data={date:f.date,habit:item.id,seconds,kind:tm?'manual':'check'};
 mutate(()=>{if(l){Object.assign(l,data);delete l.start;delete l.end}else S.logs.push({...data,id:uid()});if(view==='history'){week=monday(f.date);logPage=0}},'已保存 '+md(f.date)+' 的记录')
 },'保存记录',l?btn('dellog','删除',l.id,'danger'):'');
 const sel=modal.querySelector('select');if(l){sel.onchange=()=>sel.value=h.id;sel.closest('label').hidden=true}
 function change(){const hh=find(sel.value,S.habits);$('#duration').innerHTML=hh.type==='time'?`<div class="pair">${field('小时','hh',Math.floor(sec/3600),'number','min="0" max="24" inputmode="numeric"')}${field('分钟','mm',Math.floor(sec/60)%60,'number','min="0" max="59" inputmode="numeric"')}</div>${l?field('秒','ss',sec%60,'number','min="0" max="59"'):'<p class="hint" style="margin-top:10px">只补录还未计入的时长。例如 1 小时 30 分钟会增加 1.5 小时。</p>'}`:'<p>一天可记一次打卡。</p>'}
 if(!l)sel.onchange=change;change()
}


function settings(){
 formDialog('任务清单排序',`<p>仅用于任务清单，不影响首页的时间分配。权重范围为 1 到 5，数值越大越优先。</p>
 ${CAT.map((c,i)=>`<label class="range">${tag(i)}<input aria-label="${c}权重" type="range" min="1" max="5" step="1" name="w${i}" value="${S.weights[i]}"><b>${S.weights[i]}</b></label>`).join('')}
 <div class="settingsbox"><strong>数据和备份</strong><p style="margin:7px 0 12px">${modeStore&&!memError?'更换设备时可以使用多端同步，也可导出备份。':'浏览器存储不可用，关闭前请导出备份。'}计时和打卡仅供自己记录。</p>
 <div class="actions">${btn('export','导出备份','','smallbtn')}${btn('import','导入备份','','smallbtn')}${btn('clean','移除预设','','smallbtn')}</div></div>
 <p>仅移除旧版未修改的预设，已有记录保留。</p>`,
 f=>mutate(()=>{S.weights=CAT.map((_,i)=>+f['w'+i]);swap=[]},'已按新权重排序'),'保存权重',btn('defaultweights','恢复默认','','subbtn push'));
 $$('input[type=range]').forEach(i=>i.oninput=()=>i.nextElementSibling.textContent=i.value)
}
function backup(){
 const a=document.createElement('a');const url=URL.createObjectURL(new Blob([JSON.stringify(S,null,2)],{type:'application/json'}));a.href=url;a.download='Dayleaf-'+nowDay+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)
}
$('#pick').onchange=async e=>{
 let file=e.target.files[0];if(!file)return;e.target.value='';
 try{if(file.size>1e7)throw Error();let v=JSON.parse(await file.text());if(!valid(v))throw Error();v=prepareFocus(v,nowDay);
 confirmBox('用备份替换当前数据？','备份里有 '+v.tasks.length+' 项任务、'+v.plans.length+' 个计划、'+v.logs.length+' 条记录。导入会覆盖现有内容。'+(v.timer?'备份中有正在进行的计时，请注意核实。':''),
 ()=>{mutate(()=>{S=v;view='today';swap=[]},'已恢复备份')},'确认导入',true)
 }catch{show('无法导入','<p>请选择一叶导出的 JSON 文件。当前内容已保留。</p>')}
};
function checkin(h,d=nowDay){
 const l=S.logs.find(l=>l.habit===h.id&&l.date===d);
 mutate(()=>{if(l)S.logs=S.logs.filter(v=>v.id!==l.id);else S.logs.push({id:uid(),date:d,habit:h.id,kind:'check',seconds:0})},l?'已撤销这次打卡':'已打卡 · '+h.title)
}
function timerFor(h){
 if(S.timer?.habit===h.id)return finishTrack();
 const i=activeIndex(h.id);if(i>=0)return startTrack(i)
}
function action(act,id,el){
 if(act==='cloud')return LeafCloud.panel();
 if(focusAction(act,id))return;
 let t=find(id),p=find(id,S.plans),h=find(id,S.habits),l=find(id,S.logs);
 if(act==='close'){modal.close();return}
 if(act==='page'){calDemo=false;if(id==='report')reportMode='week';if(modal.open)modal.close();view=id;pageNo=0;logPage=0;if(view==='tasks'){filter='open';category='';search=''}if(view==='history'||view==='report'){week=monday(nowDay);selectedDate=nowDay}render();window.scrollTo(0,0);return}
 switch(act){
 case 'undo':if(undo){S=JSON.parse(undo);undo=null;swap=[];save();render();toast('已撤销')}return;
 case 'swap':swap.push(id);render();return;
 case 'pin':{const pin=t.pin!==nowDay;
 mutate(()=>{S.tasks.forEach(x=>x.pin='');if(pin){t.pin=nowDay;t.defer='';t.seed=false;if(t.from>nowDay)t.from=nowDay;view='today'}swap=[]},pin?'已置顶到今天':'已取消置顶');if(pin)scrollTo(0,0);return}
 case 'tomorrow':mutate(()=>{t.defer=move(nowDay,1);t.pin='';t.seed=false},'明天会重新出现');return;
 case 'toggle':{let done=!!t.done;
 mutate(()=>{markTask(t);swap=[]},done?'已恢复任务':t.monthly?'已完成，下月待办已安排':'已完成 · '+t.title.slice(0,20));return}
 case 'options':return taskMenu(t);
 case 'new':return taskForm();
 case 'edit':return taskForm(id);
 case 'quadrant':return taskForm('',+id);
 case 'step':return taskForm('',1,id);
 case 'reason':return show('为什么先做这件事？',`<div class="form"><div class="hintbox">${esc(t.title)}<br>${reason(t,nowDay)} · ${CAT[t.cat]}权重 ${S.weights[t.cat]} / 5</div><p>重要且紧急的任务优先。遇到同等重要的事，会优先推荐权重更高的分类。到期和过期的任务会排到前面。你也可以手动置顶一件事。</p>${btn('oldsettings','调整分类权重','','secondary')}</div>`);
 case 'delete':return confirmBox('删除这项任务？',t.title,()=>mutate(()=>S.tasks=S.tasks.filter(i=>i.id!==id),'任务已删除'),'删除',true);
 case 'completed':
 if(id==='today')return taskPages('今日已完成',S.tasks.filter(isToday).reverse(),'','你今天完成的任务会出现在这里',btn('completed','全部完成记录'+icon('right',16),'','subbtn'));
 view='tasks';filter='done';pageNo=0;category=search='';if(modal.open)modal.close();render();window.scrollTo(0,0);return;
  case 'filter':filter=id;pageNo=0;break;
 case 'mode':mode=id;pageNo=0;break;
 case 'tpage':pageNo=+id;break;
 case 'hpage':habPage=+id;break;
 case 'ppage':planPage=+id;break;
 case 'lpage':logPage=+id;break;
 case 'qall':return taskPages(QN[id],filteredTasks().filter(t=>quad(t,nowDay)===+id));
 case 'detailpage':return detailPage?.(+id);
  case 'period':period=id;planPage=0;break;
 case 'shiftperiod':if(period==='annual'){yr=clip(yr+Number(id),1900,9999);month=yr+month.slice(4)}
 else{let d=dateOf(month+'-01');d.setMonth(d.getMonth()+Number(id));if(d.getFullYear()<=9999&&d.getFullYear()>=1900){month=day(d).slice(0,7);yr=d.getFullYear()}}planPage=0;break;
 case 'newplan':return planForm();
 case 'plan':return planDetail(id);
 case 'editplan':return planForm(id);
 case 'delplan':return confirmBox('删除计划？','只删除计划，下面的行动都会保留为独立任务。',()=>mutate(()=>{S.plans=S.plans.filter(x=>x.id!==id);S.tasks.filter(t=>t.plan===id).forEach(t=>t.plan='')},'已删除计划'),'删除',true);
 case 'finishplan':if(!p.done&&planTasks(id).some(x=>!x.done))return confirmBox('还有未完成的行动','结束这个计划会同时将其中未完成的行动标记为完成。',()=>mutate(()=>{p.done=nowDay;planTasks(id).filter(t=>!t.done).forEach(t=>markTask(t,true))},'已完成计划与行动'),'一起完成');
 return mutate(()=>p.done=p.done?'':nowDay,'计划已更新');
 case 'newhabit':return habitForm();
 case 'edithabit':return habitForm(id);
 case 'habit':return habitDetail(id);
 
 case 'checkin':return checkin(h);
 case 'timer':return timerFor(h);
 case 'cancelclock':mutate(()=>S.timer=null,'已放弃本次计时');return logForm(id);
 case 'manual':return logForm(id,view==='history'&&week<monday(nowDay)?week:nowDay);
 case 'daylog':if(h.type==='time')return logForm(id,el.dataset.date);return checkin(h,el.dataset.date);
 case 'editlog':if(activeIndex(l.habit)>=0)return timeForm(activeIndex(l.habit),l.date,l);if(l.kind!=='check')return logForm(l.habit,l.date,l);
 case 'dellog':return confirmBox('删除这条记录？',md(l.date)+' · '+find(l.habit,S.habits).title,()=>mutate(()=>{S.logs=S.logs.filter(x=>x.id!==l.id)},'已删除记录'),'删除',true);
 case 'week':week=move(week,+id*7);logPage=0;break;
 case 'thisweek':week=monday(nowDay);logPage=0;break;
 case 'archive':if(S.timer?.habit===id)return habitDetail(id);
 return mutate(()=>h.archive=!h.archive,h.archive?'已恢复打卡':'已归档，可在记录页恢复');
 case 'archives':return show('已归档打卡','<div class="menu">'+(S.habits.filter(h=>h.archive).map(h=>btn('archive',esc(h.title)+' · 恢复',h.id)).join('')||empty('暂无归档'))+'</div>');
 
 case 'defaultweights':$$('input[type=range]').forEach((v,i)=>{v.value=[3,4,4,2][i];v.oninput()});return;
 case 'export':return backup();
 case 'import':if(S.timer||S.focus.paused)return show('正在计时','<p>请先结束当前计时，保存这次记录后再导入。</p><div class="foot">'+btn('active','查看计时','','primary')+'</div>');$('#pick').click();return;
 case 'clean':return confirmBox('移除预设内容？','移除未改过的预设待办、空计划和没有记录的预设打卡。你自己添加或编辑过的内容、已完成任务和工时会保留。',()=>mutate(()=>{
 S.tasks=S.tasks.filter(t=>!t.seed||t.done);S.plans=S.plans.filter(p=>!p.seed||p.done||planTasks(p.id).length||['grad','job','step1','school2027'].includes(p.id));
 S.habits=S.habits.filter(h=>activeIndex(h.id)>=0||!h.seed||h.archive||S.timer?.habit===h.id||S.logs.some(l=>l.habit===h.id));swap=[];
 },'已移除预设内容'),'移除预设',true);
 default:return
 }
 render()
}
document.addEventListener('click',e=>{let b=e.target.closest('[data-do]');if(b&&!b.disabled)action(b.dataset.do,b.dataset.id,b)});
modal.addEventListener('click',e=>{if(e.target!==modal)return;let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){if(!resumeWeekly())modal.close()}});
document.addEventListener('change',e=>{if(e.target.id==='catfilter'){category=e.target.value;pageNo=0;$('#result').innerHTML=pagedTasks()}});
document.addEventListener('input',e=>{if(e.target.id==='search'){search=e.target.value;pageNo=0;$('#result').innerHTML=pagedTasks()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();if(!modal.open)render()}});
window.addEventListener('storage',e=>LeafCloud.otherTab(e));
$('#main').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='search')e.target.blur()});



Object.assign(I,{
 study:'M3 5h18v14H3zM6 12h3l2-4 3 8 2-4h2',
 school:'M2 9l10-5 10 5-10 5L2 9m4 3v5q6 5 12 0v-5m4-3v7',
 pause:'M7 5h2v14H7zM15 5h2v14h-2z',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5m0-9v.4',
 addtime:'M20 9a8.5 8.5 0 1 0-10 11M12 7v5l2 1M18 14v8m-4-4h8'
});
const dot=(i,demo=false)=>`<i class="huedot" style="--hue:${(demo?BASE_TRACK:TRACK)[i].hue}"></i>`;
const miniLabel=(i,demo=false)=>dot(i,demo)+esc((demo?BASE_TRACK:TRACK)[i].short);
const hourNum=sec=>rounded(sec/3600,2);
const paint=(i,fr,info,demo=false)=>`<i aria-hidden="true" class="paint" title="${esc(info)}" style="--hue:${(demo?BASE_TRACK:TRACK)[i].hue};width:${clip(fr*100,0,100)}%"></i>`;
const stamp=d=>d.slice(0,4)+' 年 '+md(d);
const duration=v=>v<60?Math.max(0,Math.floor(v))+' 秒':simpleTime(v);
const elapsed=()=>S.timer?Math.max(0,(Date.now()-S.timer.start)/1000)+(S.timer.carry||0):S.focus.paused?.carry||0;
const periodLabel=w=>w.wk.slice(0,4)===w.end.slice(0,4)?w.wk.slice(0,4)+' 年 '+md(w.wk)+' – '+md(w.end):w.wk.replaceAll('-','.')+' – '+w.end.replaceAll('-','.');
const budgetBtn=()=>btn('allocation',icon('settings',17)+'每周分配','','outline adjust');
const manualBtn=(dt=nowDay)=>btn('flog',icon('plus',17)+'补录',dt,'smallbtn supplement');
function home(){
 const w=weeklyData(nowDay),di=w.dates.indexOf(nowDay);
 const pinned=queue(S,nowDay).find(t=>t.pin===nowDay);
 return pageTitle('今天',`${stamp(nowDay)}<i></i>星期${days[di]}`,manualBtn()+budgetBtn())+
  heroUnit(w)+freeTimeBar(w)+(pinned?`<div class="pinstrip">${icon('pin',15)}已置顶 ${btn('options',esc(pinned.title),pinned.id,'subbtn')}${btn('toggle','完成',pinned.id,'smallbtn')}</div>`:'')+
  `<div class="workgrid"><section class="card timers"><div class="cardhead"><h3>计时任务</h3><div class="tracktools">${btn('manageTracks','管理','','subbtn')}${btn('newTrack',icon('plus',15)+'添加','','smallbtn')}</div></div>
  ${timerRows(w)}<div class="slimfoot">${btn('guidance',icon('info',15)+'推荐依据','','subbtn')}${btn('page','全部记录'+icon('right',15),'report','subbtn')}</div></section>
  ${chartPanel(w)}</div>`
}
function heroUnit(w){
 let active=S.timer||S.focus.paused;
 if(active){
 const i=activeIndex(active.habit),h=find(active.habit,S.habits),paused=!S.timer;
 return `<section class="feature current"><div class="hero">
 <div class="eyebrow"><span class="pulse ${paused?'quiet':''}"></span>${paused?'已暂停':'正在计时'}</div>
 <h2>${esc(h.title)}</h2><p>${paused?'已记录暂停前的时间，可以随时继续。':'切换方向会自动保存当前这段时间。'}</p></div>
 <div class="livecontrol"><strong data-elapsed>${clock(elapsed())}</strong>
 <div class="herofoot">${paused?btn('trackstart',icon('play',13)+'继续',i,'primary'):btn('hold',icon('pause',15)+'暂停','','outline')}${btn('endtrack',icon('stop',13)+'结束并保存','','primary')}</div></div></section>`
 }
 if(!workDayHours(w.r,w.dates.indexOf(nowDay))&&peekDay!==nowDay)return dayOffHero();
 const {order,carry}=suggest(w);
 if(!order.length)return `<section class="feature"><div class="hero"><div class="eyebrow">${icon('check',18)} 本周分配</div><h2>${w.free<1?'本周可以自由计时':'本周自主时间已用完'}</h2><p>可以在下方继续记录实际投入。下周重新计算，不补欠时。</p></div>${budgetBtn()}</section>`;
 const i=order[skipFocus%order.length],t=TRACK[i],isAlt=skipFocus%order.length!==0,ratio=w.r.split[i];
 let why=w.used?`本周自主时间中，这项已占 ${pc(w.actual[i],w.used)}，参考比例为 ${ratio}%。`:`计划用自主时间的 ${ratio}%，本周约 ${hourNum(w.planned[i])} 小时。`;
 if(!w.used&&carry&&!isAlt)why='上周这项的占比偏低，建议本周先从这里开始。';
 if(i===2&&t.label===BASE_TRACK[2].label)why+=' 试着分几天做题、回忆和复习。';
 if(w.capacity<w.free-.01)why=`扣除其他投入，本周自主时间还剩 ${duration(w.left)}。这项参考占比为 ${ratio}%。`;
 return `<section class="feature nextfocus"><div class="hero"><div class="eyebrow">${icon('focus',18)}${isAlt?'另一个选择':'现在推荐'}</div>
 <h2>${esc(t.label)}</h2><p>${why}</p></div><div class="herofoot">${btn('trackstart',icon('play',14)+'开始计时',i,'primary solid')}${order.length>1?btn('cycle',icon('shuffle',16)+'换一个','','outline'):''}</div></section>`
}
function timerRows(w){
 const group=(head,ids)=>!ids.length?'':`<div class="groupname">${head}</div>`+ids.map(i=>{
 const t=TRACK[i],id=prodId(i),active=S.timer?.habit===id,paused=S.focus.paused?.habit===id,
 label=active?'暂停':paused?'继续':S.timer?'切换至':'开始',target=w.planned[i],n=w.actual[i];
 return `<div class="trow ${active?'istracking':''}" style="--hue:${t.hue};--ink:${trackInk(t.hue)}">
 <button class="taptrack" data-do="${active?'hold':'trackstart'}" data-id="${i}" aria-label="${label}${esc(t.label)}"><span class="mark">${icon(t.ico,20)}</span><span class="trk"><span class="tline"><b>${esc(t.label)}</b><span class="nums"><strong data-sum="${i}">${tinyTime(n)}</strong>${target?' / '+hourNum(target)+' h':''}</span></span>
 <span class="tinybar"><i data-fill="${i}" style="width:${target?Math.min(100,n/target*100):0}%"></i></span></span><span class="go">${icon(active?'pause':'play',13)}</span></button>
 ${ico('trackdetails','more',i,t.label+'的记录与补录',18,'trmore')}</div>`
 }).join('');
 const visible=activeTracks().filter(i=>w.shown.includes(i)||i>=BASE_TRACK.length||TRACK[i].mode==='free'||TRACK[i].label!==BASE_TRACK[i]?.label);
 const ids=mode=>visible.filter(i=>TRACK[i].mode===mode);
 if(!visible.length)return '<div class="emptymix">'+btn('newTrack',icon('plus',16)+'添加一个计时任务','','outline')+'</div>';
 return '<div class="trackscroll">'+group('自主安排',ids('flex'))+group('固定安排',ids('fixed'))+group('只计时 · 计入工时',ids('free'))+'</div>'
}
function chartPanel(w,report=false,example=false){
 const label=example?'示例数据':report?'每日投入':'本周投入';
 return `<section class="card timepanel ${example?'sample':''}"><div class="cardhead"><h3>${label}</h3>${example?'':report?'<span class="note-small">点色条选日期</span>':btn('page',shortDay(w.wk)+' – '+shortDay(w.end)+icon('right',14),'report','subbtn')}</div>
 <div class="totrow"><div><strong ${example?'':'data-sum="all"'}>${tinyTime(w.total)}</strong><small> / ${w.r.budget} 小时</small></div>
 ${!report&&!example?`<span>今天 <b data-sum="today">${tinyTime(w.daily[w.dates.indexOf(nowDay)])}</b></span>`:'<small>时长按小时和分钟显示</small>'}</div>
 <div class="bars" ${example?'':'id="weekchart"'}>${drawDays(w,example)}</div>
 <div class="keyline">${w.shown.map(i=>`<span>${miniLabel(i,example)}</span>`).join('')}</div>
 ${example?'':`<div class="slimfoot"><span>点日期查看当天记录</span>${btn('sample','看配色示例','','subbtn')}</div>`}${!report&&!example?homeErrands():''}</section>`
}
function drawDays(w,example=false){
 const scale=Math.max(1,Math.ceil(Math.max(...w.daily)/3600))*3600;
 return w.dates.map((dt,j)=>{
  const a=w.values[j],sumday=w.daily[j],muted=!example&&dt>nowDay;
  const list=example?BASE_TRACK:TRACK;
  const parts=a.map((v,i)=>v?esc(list[i].label)+' '+duration(v):'').filter(Boolean).join('，');
  const bar=a.map((v,i)=>v>0?paint(i,v/scale,list[i].label+' '+duration(v),example):'').join('');
  const label='周'+days[j]+(example?'':' '+shortDay(dt));
  return `<button type="button" class="theday ${!example&&dt===nowDay?'istoday':''} ${!example&&view==='report'&&dt===selectedDate?'chosen':''}" ${example?'tabindex="-1"':muted?'disabled':'data-do="seeDay" data-id="'+dt+'"'} title="${label+' · '+(parts||'暂无记录')}" aria-label="${label+' '+(parts||'暂无记录')}"><span>周${days[j]}${example?'':'<small>'+shortDay(dt)+'</small>'}</span><span class="daypaint">${bar}</span><span class="dayval">${sumday?tinyTime(sumday):'—'}</span></button>`
 }).join('')
}
function exampleChart(){
 const w=demoWeek();
 show('一周的配色示例','<p>模拟的 45 小时，不会计入实际记录。</p>'+chartPanel(w,false,true)+'<div class="foot">'+btn('weekdemo',icon('calendar',16)+'看看示例周历','','primary')+'</div>')
}
function ratioTable(w){
 const arr=compareFlex?w.flex.filter(i=>w.actual[i]||w.planned[i]):w.shown;
 const budget=compareFlex?w.free:w.r.budget*3600,actual=compareFlex?w.used:w.total;
 const bar=(label,values,n)=>'<div class="dual"><span>'+label+'</span><div class="daypaint">'+(n>0?arr.map(i=>values[i]?paint(i,values[i]/n,TRACK[i].label+' '+pc(values[i],n)):'').join(''):'')+'</div></div>';
 const practice=w.values.filter(v=>v[2]>0).length;
 const rows=arr.map(i=>'<div><span>'+miniLabel(i)+'</span><span>'+pc(w.planned[i],budget)+'</span><span>'+pc(w.actual[i],actual)+'</span><span>'+tinyTime(w.actual[i])+'</span></div>').join('');
 const what=compareFlex?'首页根据自主任务的计划占比，优先推荐投入偏少的任务。':'所有计时任务都计入总工时。切到「自主时间」可单独比较参与推荐的任务。';
 return '<div class="comparetotal">'+(compareFlex?'自主时间':'全部时间')+'已用 <b>'+tinyTime(actual)+'</b> / '+hourNum(budget)+' 小时</div>'+
 bar('计划',w.planned,budget)+bar('实际',w.actual,actual)+
 '<div class="shares"><div><span>方向</span><span>计划占比</span><span>实际占比</span><span>已用</span></div>'+rows+'</div>'+
 '<div class="subnote">'+what+(w.shown.includes(2)&&!TRACK[2].removed&&TRACK[2].label===BASE_TRACK[2].label?' 当周有 '+practice+' 天进行了复习。':'')+'</div>'
}
function dayContent(w,dt){
 const j=w.dates.indexOf(dt);if(j<0)return '';
 const daySecs=w.daily[j],v=w.values[j];let rows=S.logs.filter(l=>l.date===dt&&activeIndex(l.habit)>=0);
 if(S.timer&&activeIndex(S.timer.habit)>=0){
  const secs=elapsedAt(S.timer,dt);
  if(secs>0)rows.push({habit:S.timer.habit,date:dt,seconds:secs,kind:'timer',start:Math.max(+new Date(dt+'T00:00:00'),S.timer.start),end:Math.min(+new Date(move(dt,1)+'T00:00:00'),Date.now()),running:true})
 }
 rows.sort((a,b)=>(a.start||Infinity)-(b.start||Infinity));
 const undated=sum(rows.filter(l=>!l.start).map(l=>l.seconds));
 let parts=rows.map(l=>{
  const i=activeIndex(l.habit);return paint(i,l.seconds/daySecs,TRACK[i].label+' · '+(recordedTime(l)||'手动补录')+' · '+duration(l.seconds))
 }).join('');
 return `<div class="daytop"><div class="daypaint">${parts}</div><strong>${clock(daySecs)}</strong></div>
 ${dt<nowDay?dayOffSummary(w,dt):''}<div class="keyline daylabels">${v.map((n,i)=>n>0?`<span>${miniLabel(i)} <b>${pc(n,daySecs)}</b></span>`:'').join('')}</div>
 ${rows.map(l=>sessionLine(l)).join('')||empty('当天还没有记录')}
 ${undated>0?'<p class="subnote">补录的时长列在计时记录后面，不推算起止时刻。</p>':''}`
}
function sessionLine(l,includeDate=false){
 const i=activeIndex(l.habit);
 return `<div class="session">${dot(i)}<div><b>${esc(TRACK[i].label)}</b><small>${includeDate?shortDay(l.date)+' · ':''}${recordedTime(l)||'仅记时长'}${l.note?' · '+esc(l.note):''}${l.running?' · 计时中':''}</small></div><strong>${clock(l.seconds)}</strong>${l.running?ico('active','time','','查看计时',17):ico('editlog','edit',l.id,'编辑或删除',17)}</div>`
}
function trackDetails(i){
 const w=weeklyData(nowDay),t=TRACK[i],values=w.values.map(a=>a[i]);
 const rows=S.logs.filter(l=>l.habit===prodId(i)&&l.date>=w.wk&&l.date<=w.end).reverse().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
 const on=S.timer?.habit===prodId(i);
 show(t.label,`<div class="form"><div class="hintbox"><strong>${dot(i)} 本周已用 <span data-sum="${i}">${tinyTime(w.actual[i])}</span>${w.planned[i]?' / '+hourNum(w.planned[i])+' 小时':''}</strong><p>${isFlex(i)?'自主时间占比 '+pc(w.actual[i],w.used)+'，计划 '+w.r.split[i]+'%。':t.mode==='free'?'只记录实际用时，不参与推荐。':'按固定安排记录，不参与下一项推荐。'}${i===2&&t.label===BASE_TRACK[2].label?' 已分 '+values.filter(n=>n>0).length+' 天复习。':''}</p></div>
 <div class="weekstrip">${w.dates.map((dt,j)=>`<button type="button" data-do="seeDay" data-id="${dt}" ${dt>nowDay?'disabled':''} class="${dt===nowDay?'current':''}"><small>周${days[j]}</small><b>${values[j]?tinyTime(values[j]):'—'}</b></button>`).join('')}</div>
 <div class="actions">${on?btn('hold','暂停','','primary')+btn('endtrack','结束计时','','outline'):btn('trackstart',icon('play',13)+(S.timer?'切换到这里':'开始计时'),i,'primary')}${btn('flog','补录时间',i,'secondary')}</div>
 ${linkedTasks(i)}<div><strong>本周最近记录</strong>${rows.map(l=>sessionLine(l,true)).join('')||empty('这个方向本周还没有记录')}</div>
 <div class="trackeditfoot">${btn('editTrack',icon('edit',15)+'编辑名称和颜色',i,'subbtn')}${btn('page','时间统计'+icon('right',16),'report','subbtn')}</div></div>`)
}
function focusPlanCard(p,i){
 const t=TRACK[i],a=projectTotals(i,p.period),h=planTasks(p.id);
 return `<section class="card goal"><div class="cardhead"><span class="keyline"><span>${miniLabel(i)}</span></span>${ico('editplan','edit',p.id,'编辑计划')}</div>${btn('plan',esc(p.title),p.id,'goalname')}
 <div class="bigcount">${tinyTime(a.seconds)} <small>累计时长 · ${a.days} 天</small></div>
 <div class="nextstep">${p.done?'已完成计划':h.length?'已完成 '+h.filter(x=>x.done).length+' / '+h.length+' 项行动':'按对应方向的计时自动累计'}</div>
 <div class="actions">${p.done?'':t.removed?btn('recoverTrack','恢复计时任务',i,'smallbtn'):btn(S.timer?.habit===prodId(i)?'active':'trackstart',icon('play',13)+(S.timer?.habit===prodId(i)?'正在计时':'开始计时'),i,'smallbtn')}${btn('plan','查看计划'+icon('right',14),p.id,'subbtn')}</div></section>`
}
let chartUpdate=-1,compareFlex=false;
function refreshNumbers(now){
 // Keep buttons and keyboard focus in place while only the changing numbers are refreshed.
 if(!['today','report'].includes(view)&&!modal.open)return;
 if(view==='report'&&calDemo)return;
 const w=weeklyData(view==='report'?week:nowDay,S,now);
 $$('[data-sum]').forEach(el=>{
 const k=el.dataset.sum;el.textContent=tinyTime(k==='all'?w.total:k==='today'?w.daily[w.dates.indexOf(nowDay)]||0:(el.closest('dialog')&&view==='report'&&w.wk!==monday(nowDay)?weeklyData(nowDay,S,now):w).actual[+k])
 });
 $$('[data-fill]').forEach(el=>{const i=+el.dataset.fill;el.style.width=(w.planned[i]?Math.min(100,w.actual[i]*100/w.planned[i]):0)+'%'});
 const sec=Math.floor(now/1000);
 if(chartUpdate===sec||modal.open)return;
 chartUpdate=sec;
 if($('#weekchart')&&!$('#weekchart').contains(document.activeElement))$('#weekchart').innerHTML=drawDays(w);
 if(view==='report'){
  if(calDemo)return;
  if(reportMode==='week')updateLiveCalendar(w,now);
  if($('#compare'))$('#compare').innerHTML=ratioTable(w);
  if($('#daydetail')&&!$('#daydetail').contains(document.activeElement))$('#daydetail').innerHTML=dayContent(w,selectedDate)
 }
}



function startTrack(i){
 if(!TRACK[i]||TRACK[i].removed)return;
 const id=prodId(i),now=Date.now();
 if(S.timer?.habit===id){action('page','today');return}
 if(S.timer){finishTrack('switch',i);return}
 const prior=S.focus.paused;
 mutate(()=>{S.timer={habit:id,start:now,carry:prior?.habit===id?prior.carry:0};S.focus.paused=null;view='today';},(prior?.habit===id?'继续计时 · ':'已开始 · ')+TRACK[i].label);
 window.scrollTo(0,0)
}
function finishTrack(how='stop',i){
 const old=S.timer,ts=Date.now();
 if(!old){if(S.focus.paused)mutate(()=>S.focus.paused=null,'已保存本次计时');return}
 const sec=(ts-old.start)/1000,id=old.habit;
 const finish=()=>{
  const pieces=sec>0?splitTime(old.start,ts,id):[];
  const saved=(old.carry||0)+Math.max(sec,0);
  mutate(()=>{
   S.logs.push(...pieces);S.timer=null;
   S.focus.paused=how==='hold'&&activeIndex(id)>=0?{habit:id,carry:saved}:null;
   if(how==='switch'){S.timer={habit:prodId(i),start:ts,carry:0};view='today'}
   if(view!=='report'){week=monday(nowDay);selectedDate=nowDay}
  },how==='switch'?'已保存上一段，开始 '+TRACK[i].label:how==='hold'?'已暂停 · '+clock(saved):'本次已记录 '+clock(saved));
  if(how==='switch')window.scrollTo(0,0)
 };
 if(sec<0)return confirmBox('系统时间出现变化','开始时间晚于当前时间。请放弃这次计时并补录实际用时。',()=>action('discardclock',id),'放弃并补录',true);
 if(sec>43200){
  show('已连续计时 '+simpleTime(sec),'<p>请检查是否忘记结束计时。选择补录会保留此前已保存的时段，只放弃本段。</p><div class="foot" style="margin-top:18px">'+btn('discardclock','放弃并补录',id,'danger')+btn('close','返回','','secondary')+'<button class="primary" id="finishlong">全部保存</button></div>');
  $('#finishlong').onclick=finish;return
 }
 finish()
}
function instruction(){
 show('推荐与分配依据',`<div class="form">
 <div class="hintbox">自主时间的初始比例是 50%、30% 和 20%。你可以随时调整，系统会按本周已投入的时间更新推荐顺序。</div>
 <div class="ratios guideMath"><b>本周怎么分</b>${splitExplanation(calendarRule(nowDay))}</div>
 <div><b>先扣除固定安排</b><p>固定安排先预留每周小时数，其余时间按比例分给自主任务。固定安排超出的时间和「只计时」的投入都会减少本周剩余可用时间。达到预算后停止推荐，仍可继续计时。</p></div>
 <div><b>怎么选下一项</b><p>用本周已投入的自主时间再加一小时，按比例算出各方向的参考时长。扣掉各自已用时间，差得最多的优先。快到周预算时只按剩余时长估算。这个一小时只用于比较，计时不限时。</p></div>
 <div><b>每周重新计算</b><p>周一从零累计，不要求补时。上周自主投入至少 4 小时、比例没改且某项低于目标至少 5 个百分点时，本周第一次优先推荐差距最大的一项。之后只看本周的实际分配。这些阈值是试用设置。</p></div>
 <div><b>工作和休息怎么穿插</b>${researchNotes()}</div>
 <div><b>为什么记录复习天数</b><p>学习可以分几天进行，隔一段时间回忆或做题。时间统计只衡量投入，不能判断是否已具备应考水平。</p></div>
 <div class="refs"><a href="https://pubmed.ncbi.nlm.nih.gov/37615780/" target="_blank" rel="noopener noreferrer">Trumble 等 · 医学教育中的分散学习与提取练习 ↗</a>
 <a href="https://pubmed.ncbi.nlm.nih.gov/26479070/" target="_blank" rel="noopener noreferrer">Harkin 等 · 记录进度与目标达成 ↗</a></div>
 ${btn('allocation','调整每周分配','','primary')}</div>`)
}
function preferences(){
 show('设置与备份',`<div class="form"><div class="menu">
 ${btn('cloud',cloudMark()+'多端同步')}
 ${btn('manageTracks',icon('time')+'管理计时任务')}
 ${btn('allocation',icon('settings')+'每周时间分配')}
 ${btn('guidance',icon('info')+'推荐方法和研究依据')}
 ${btn('oldsettings',icon('list')+'任务清单排序与预设管理')}
 ${S.tasks.some(t=>t.seed&&!t.done)?btn('showpresets',icon('history')+(S.focus.hidePresets?'显示旧版示例任务':'隐藏旧版示例任务')):''}
 ${btn('page',icon('history')+'其他记录与旧版打卡','history')}</div>
 <div class="hintbox">${modeStore&&!memError?'数据先保存在此设备。开启多端同步后，修改会加密上传到你的私有仓库。':'此环境无法自动保存，请在关闭前导出备份。'}<p>旧版数据可用 JSON 备份迁入。导出的文件是明文，请妥善保管。</p></div>
 <div class="actions">${btn('export','导出备份','','primary')}${btn('import','导入备份','','outline')}</div></div>`)
}
function focusAction(act,id){
 if(sectionAction(act,id)||trackAction(act,id)||calendarAction(act,id))return true;
 switch(act){
 case 'trackstart':startTrack(+id);break;
 case 'cycle':skipFocus++;render();break;
 case 'trackdetails':trackDetails(+id);break;
 case 'hold':finishTrack('hold');break;
 case 'endtrack':finishTrack();break;
 case 'discardclock':{
  let i=activeIndex(id);mutate(()=>{S.timer=null;S.focus.paused=null},'已放弃本段计时');
  if(i>=0)timeForm(i);else logForm(id);break}
 case 'flog':{
  const d=definedDate(id)?id:nowDay,first=weeklyData(d).shown[0]??0;
  timeForm(definedDate(id)||!id?first:+id,d);break}
 case 'seeDay':
  if(!definedDate(id)||id>nowDay)break;
  if(modal.open)modal.close();calDemo=false;week=monday(id);selectedDate=id;view='report';render();
  $('.detailpanel')?.scrollIntoView({behavior:'auto',block:'nearest'});break;
 case 'rweek':
  week=+id?move(week,+id*7):monday(nowDay);if(week>monday(nowDay))week=monday(nowDay);
  selectedDate=week===monday(nowDay)?nowDay:week;
  if(week!==monday(nowDay)){const w=weeklyData(week);selectedDate=w.dates.find((d,i)=>w.daily[i]>0)||week}render();break;
 case 'compareMode':compareFlex=id==='flex';render();break;
 case 'sample':exampleChart();break;
 case 'guidance':instruction();break;
 case 'allocation':allocation();break;
 case 'preset':applyScheme(+id);break;
 case 'defaultmix':applyScheme(-1);break;
 case 'settings':preferences();break;
 case 'oldsettings':settings();break;
 case 'showpresets':mutate(()=>{S.focus.hidePresets=!S.focus.hidePresets},S.focus.hidePresets?'已显示旧版示例':'已隐藏旧版示例');break;
 case 'active':if(S.timer||S.focus.paused)action('page','today');break;
 default:return false
 }
 return true
}


function ruleFrom(f){
 const read=mode=>TRACK.map((t,i)=>!t.removed&&t.mode===mode?Number(f[(mode==='flex'?'s':'f')+i]||0):0);
 return {at:monday(nowDay),budget:+f.budget,workMask:f.workMask??FULL_WEEK,split:read('flex'),fixed:read('fixed'),one:f.scope==='week'}
}
function ruleError(r){
 if(!(r.budget>0&&r.budget<=168))return '请输入 0 至 168 小时之间的周总量。';
 if(!countDays(dayMask(r)))return '请至少选一个分摊日。';
 if(r.budget>24*countDays(dayMask(r)))return '每天的时长超过了 24 小时，请多选几天或降低周总量。';
 if(sum(r.fixed)>r.budget+1e-6)return '固定安排超过周总量，请调整小时数。';
 if(sum(r.split)!==0&&Math.abs(sum(r.split)-100)>1e-6)return '自主任务占比需合计 100%，当前为 '+rounded(sum(r.split))+'%。可点「按比例调整」。';
 return fitsRule(r)?'':'请检查填写的时长与比例。'
}
const schemes=[[50,30,20],[30,50,20],[0,55,45],[0,0,100]];
function allocation(){
 const r=calendarRule(nowDay),avg=recentMean();
 const flex=activeTracks('flex'),fixed=activeTracks('fixed'),free=activeTracks('free');
 schemeEdits=getShortcutSet();requestedEdit='';
 const inp=(k,n,max=168)=>`<input name="${k}" type="number" aria-label="${k==='budget'?'每周总工时':esc(TRACK[+k.slice(1)].label)}" min="0" max="${max}" value="${n}" step="0.01" inputmode="decimal" required>`;
 const line=i=>weeklyRow(i,isFlex(i)?'<small id="goal'+i+'"></small>'+inp('s'+i,r.split[i],100)+' %':inp('f'+i,r.fixed[i])+' 小时');
 formDialog('每周时间分配',`<div class="alloc">
 <label class="ruleline2 cap"><strong>每周总工时</strong>${inp('budget',r.budget)} 小时</label>
 ${weekIntensity(r,avg)}
 ${weeklyTools()}
 ${sectionHead('fixed','预留工时，不参与推荐')}${fixed.map(line).join('')}
 ${sectionHead('flex','')}
 <div class="presets" id="quickRatios">${ratioChoices()}</div>
 <details class="editschemes"><summary>添加或移除比例方案</summary><div id="ratioOptions">${ratioOptions()}</div></details>
 ${flex.map(line).join('')}
 <div id="mixbar" class="daypaint"></div><p id="mixtip" class="hint"></p>
 <details class="ratios"><summary>查看各项时长与整周占比</summary><div id="splitmath">${splitExplanation(r)}</div></details>
 ${sectionHead('free','计入总量，不预留时长')}${free.map(i=>weeklyRow(i,'')).join('')}
 ${select('应用范围','scope',[['from','从本周起沿用'],['week','仅本周，下周恢复原方案']],r.one?'week':'from')}</div>`,
 f=>{const rule=ruleFrom(f),bad=ruleError(rule);if(bad)return bad;
 mutate(()=>{storeAllocation(rule);view='today'},rule.one?'仅本周使用新分配':'每周分配已更新')},
 '保存分配',btn('defaultmix','恢复默认','','subbtn push'));
 const form=modal.querySelector('form');form.oninput=()=>{$('#pendingWeek').hidden=true;refreshMix()};form.onkeydown=e=>{if(e.target.id==='shortcutName'&&e.key==='Enter'){e.preventDefault();changeRatio('rememberRatio',0)}};refreshMix()
}
function refreshMix(){
 const form=modal.querySelector('form');if(!form?.elements?.budget)return;
 const r=ruleFrom(Object.fromEntries(new FormData(form))),err=ruleError(r),targetsNow=targets(r);
 const available=Math.max(0,r.budget-sum(r.fixed));
 $('#flexamount').textContent=rounded(available)+' 小时 · 合计 '+rounded(sum(r.split))+'%';
 activeTracks('flex').forEach(i=>$('#goal'+i).textContent=rounded(targetsNow[i])+' h');
 $('#mixbar').innerHTML=err?'':targetsNow.map((n,i)=>n?paint(i,n/r.budget,TRACK[i].label+' '+rounded(n)+' 小时'):'').join('');
 $('#mixtip').textContent=err||(sum(r.split)?'先扣除固定工时，再按比例分配剩余时间。设为 0 可暂停该项推荐。':'目前没有参与推荐的任务，仍可手动计时。');
 $('#mixtip').className=err?'error':'hint';
 $$('[data-do="preset"]').forEach(b=>b.classList.toggle('ispick',String(schemes[+b.dataset.id])===String(r.split.slice(0,3))&&!sum(r.split.slice(3))));
 refreshIntensity(r);
 $('#splitmath').innerHTML=err?'<p class="hint">'+esc(err)+'</p>':splitExplanation(r)
}
function applyScheme(n){
 const e=modal.querySelector('form').elements;
 const flex=activeTracks('flex'),a=zeros(TRACK.length),base=defRule();
 if(n<0){
  e.budget.value=base.budget;if(e.workMask)e.workMask.value=FULL_WEEK;
  activeTracks('fixed').forEach(i=>e['f'+i].value=base.fixed[i]||0);
  flex.forEach(i=>a[i]=base.split[i]||0);
  shareAmong(a,flex)
 }else{
  const core=flex.filter(i=>i<3),extra=flex.filter(i=>i>=3);
  extra.forEach(i=>a[i]=Math.max(0,+e['s'+i].value||0));
  if(sum(a)>=100)shareAmong(a,extra,50);
  const amount=100-sum(a);core.forEach(i=>a[i]=schemes[n][i]);
  shareAmong(a,core,amount)
 }
 flex.forEach(i=>e['s'+i].value=a[i]);refreshMix()
}



// Keep stable IDs and historical rules. Deleting a task retires it from this week onward.
const TRACK_TYPES={free:'只计时',flex:'自主安排',fixed:'固定安排'};
const palette=['#336FE4','#099E89','#8B60D8','#E59032','#65829E','#CB5A80','#168AB7','#6C9C38','#DA6046','#525DBE','#AC73BD','#9F7553'];
function trackInk(hex){
 const rgb=[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16));
 const scale=Math.min(1,118/Math.max(...rgb,1));
 return 'rgb('+rgb.map(n=>Math.round(n*scale)).join(',')+')'
}
function shareAmong(a,indices,amount=100){
 const total=sum(indices.map(i=>a[i])),units=Math.round(amount*100);
 if(!indices.length)return;
 const parts=indices.map(i=>{
  const exact=units*(total?a[i]/total:1/indices.length);
  return {i,whole:Math.floor(exact),tail:exact-Math.floor(exact)}
 }).sort((x,y)=>y.tail-x.tail||x.i-y.i);
 let extra=units-sum(parts.map(p=>p.whole));
 parts.forEach(({i,whole},j)=>a[i]=(whole+(j<extra?1:0))/100)
}
function openRules(f){
 const wk=monday(nowDay),base=f.rules.filter(r=>!r.one&&r.at<=wk).sort((a,b)=>b.at.localeCompare(a.at))[0];
 return {base,rules:f.rules.filter(r=>r.at>=wk),wk}
}
function availableFixed(){
 const {base,rules}=openRules(S.focus);
 return Math.max(0,Math.min(...[base,...rules].map(r=>r.budget-sum(r.fixed))))
}
function priorShare(t,r){
 const relevant=(t.previous||[]).filter(p=>p.at<=r.at&&(!p.one||p.at===r.at&&r.one));
 relevant.sort((a,b)=>b.at.localeCompare(a.at)||Number(b.one)-Number(a.one));
 return relevant[0]?.amount??t.prior??0
}
function changeTrackAllocation(i,value){
 const f=S.focus,t=f.catalog[i];if(t.mode==='free')return;
 const {base,rules,wk}=openRules(f);
 if(base.at<wk){
  const r={...base,at:wk,fixed:base.fixed.slice(),split:base.split.slice()};
  f.rules.push(r);rules.push(r)
 }
 if(t.removed)t.previous=rules.map(r=>({at:r.at,one:!!r.one,amount:t.mode==='fixed'?r.fixed[i]:r.split[i]}));
 for(const r of rules){
  const amount=t.removed?0:(value??priorShare(t,r));
  if(t.mode==='fixed'){r.fixed[i]=amount+sum(r.fixed)-r.fixed[i]>r.budget+1e-7?0:amount;continue}
  if(!amount&&!r.split[i])continue;
  const other=activeTracks('flex',f.catalog).filter(j=>i!==j&&r.split[j]>0);
  r.split[i]=!amount?0:other.length?amount:100;
  if(other.length)shareAmong(r.split,other,100-r.split[i])
 }
}
function sameTrackName(label,i){
 return TRACK.some((t,j)=>j!==i&&!t.removed&&t.label.trim().toLowerCase()===label.toLowerCase())
}
function saveTrack(i,form){
 const label=(form.name||'').trim(),hue=form.hue;
 if(!label||label.length>32)return '请填写 1 至 32 个字符的名称。';
 if(sameTrackName(label,i))return '已有同名计时任务，请换一个名称。';
 if(!goodHue(hue))return '请选择颜色。';
 const editing=i>=0,mode=editing?TRACK[i]?.mode:form.mode,amount=(mode==='free')?0:+form.amount;
 if(!Object.hasOwn(TRACK_TYPES,mode))return '请选择计时方式。';
 if(!editing&&['fixed','flex'].includes(mode)){
  if(!(amount>0&&Number.isFinite(amount))||Math.abs(amount*100-Math.round(amount*100))>1e-6)return '请输入正数，最多两位小数。';
  if(mode==='fixed'&&amount>availableFixed()+1e-7)return '固定安排最多还能增加 '+rounded(availableFixed())+' 小时。可先在「每周分配」调整周总量。';
  if(mode==='flex'&&amount>100)return '自主占比不能超过 100%。'
 }
 mutate(()=>{
  const f=S.focus;
  if(editing)Object.assign(f.catalog[i],{label,hue});
  else{
   const id=uid();i=f.ids.length;
   S.habits.push({id,type:'time',cat:1,title:label,target:1});
   f.ids.push(id);f.catalog.push({label,hue,mode,removed:false});
   for(const r of f.rules){r.split.push(0);r.fixed.push(0)}
   changeTrackAllocation(i,amount)
  }
  syncTargets(S,nowDay)
 },(editing?'已更新 · ':'已添加 · ')+label)
}
function deleteTrack(i){
 const t=TRACK[i];if(!t||t.removed)return;
 const id=prodId(i),live=S.timer?.habit===id;
 if(live&&(Date.now()-S.timer.start>43200000||S.timer.start>Date.now())){
  return confirmBox('请先核对计时','这一段计时需要核对。处理完后，可回到「管理」删除任务。',()=>finishTrack(),'核对时长')
 }
 const tip=live?'正在计时，删除时将结束并保存这一段。':S.focus.paused?.habit===id?'已暂停的记录会保留。':'';
 const extra=t.mode==='flex'?'其他自主任务的占比将按原比例调整。':'';
 confirmBox('删除「'+t.label+'」？',tip+'任务将退出首页和推荐，周历与累计时长保留。'+extra+'可以在「管理」里恢复。',()=>{
  if(S.timer?.habit===id&&(Date.now()-S.timer.start>43200000||S.timer.start>Date.now()))return finishTrack();
  mutate(()=>{
   if(S.timer?.habit===id){
    const ts=Date.now();if(ts>S.timer.start)S.logs.push(...splitTime(S.timer.start,ts,id));S.timer=null
   }
   if(S.focus.paused?.habit===id)S.focus.paused=null;
   const r=calendarRule(nowDay),item=S.focus.catalog[i];
   item.prior=t.mode==='flex'?r.split[i]:r.fixed[i];item.removed=true;
   changeTrackAllocation(i);syncTargets(S,nowDay)
  },'已删除计时任务，历史记录已保留')
 },live?'保存并删除':'删除',true)
}
function recoverTrack(i){
 const t=TRACK[i];if(!t?.removed)return;
 const conflict=sameTrackName(t.label,i);
 let label=t.label,k=1;
 while(sameTrackName(label,i))label=t.label.slice(0,25)+' ('+(++k)+')';
 const {base,rules}=openRules(S.focus);
 const capped=t.mode==='fixed'&&[base,...rules].some(r=>priorShare(t,r)+sum(r.fixed)-r.fixed[i]>r.budget+1e-7);
 mutate(()=>{
  const item=S.focus.catalog[i];item.removed=false;item.label=label;
  changeTrackAllocation(i);
  delete item.prior;delete item.previous;syncTargets(S,nowDay)
 },capped?'已恢复，预算不足的周暂设为 0 小时，可在每周分配调整':(conflict?'重名，已恢复为 ':'已恢复 · ')+label)
}
function trackManager(){
 const row=(t,i)=>{
  const r=calendarRule(nowDay),value=t.mode==='fixed'?r.fixed[i]+' 小时':t.mode==='flex'?r.split[i]+'%':'';
  const desc=t.removed?'历史记录已保留':TRACK_TYPES[t.mode]+(value?' · '+value:'')+(S.timer?.habit===prodId(i)?' · 正在计时':'');
  return `<div class="projectrow">${dot(i)}<div><b>${esc(t.label)}</b><small>${desc}</small></div>${t.removed?btn('recoverTrack','恢复',i,'smallbtn'):ico('editTrack','edit',i,'编辑「'+t.label+'」的名称和颜色')+ico('deleteTrack','trash',i,'删除「'+t.label+'」',17,'tremove')}</div>`
 };
 const section=removed=>TRACK.map((t,i)=>t.removed===removed?row(t,i):'').join('');
 const retired=TRACK.filter(t=>t.removed).length;
 show('管理计时任务',`<div class="tracklist">${section(false)||empty('还没有计时任务')}</div>
 ${retired?'<details class="retired"><summary>已删除（'+retired+'）</summary>'+section(true)+'</details>':''}
 <div class="foot">${btn('allocation','每周分配','','secondary')}${btn('newTrack',icon('plus',16)+'添加计时任务','','primary')}</div>`)
}
function trackFields(mode){
 if(mode==='flex'){
  const others=activeTracks('flex').some(j=>calendarRule(nowDay).split[j]>0);
  return field('自主时间占比（%）','amount',others?'10':'100','number','required min="0.01" max="100" step=".01"'+(others?'':' readonly'))+
   '<p class="hint">'+(others?'参与首页推荐。其他自主任务按原比例缩减，合计保持 100%。':'当前只有这一项参与推荐，使用全部自主时间。')+'</p>'
 }
 if(mode==='fixed')return field('每周预留（小时）','amount',Math.min(+rounded(availableFixed()),2),'number','required min="0.01" max="168" step=".01"')+'<p class="hint">本周和后续每周预留固定时长。最多还能分配 '+rounded(availableFixed())+' 小时。</p>';
 return '<p class="hint">计入周历和总时长。没有单项时长目标，也不参与推荐。</p>'
}


function openTrackEditor(i=-1,preferred='free'){
 const t=TRACK[i];if(t?.removed)return;
 const hue=(t?.hue||palette.find(h=>!TRACK.some(t=>t.hue.toLowerCase()===h.toLowerCase()&&!t.removed))||palette[TRACK.length%palette.length]).toLowerCase();
 const colors=palette.map((h,j)=>`<button type="button" data-tone="${h}" aria-label="${['蓝','青绿','紫','橙','灰蓝','莓红','天蓝','草绿','珊瑚','靛蓝','淡紫','棕'][j]}色" aria-pressed="${h.toLowerCase()===hue}" style="--hue:${h}">${icon('check',15)}</button>`).join('');
 formDialog(t?'编辑计时任务':'添加计时任务',`<div class="form trackform">${field('任务名称','name',t?.label||'','text','required maxlength="32" placeholder="例如，Python 练习" autocomplete="off"')}
 <div class="field">任务颜色<div class="swatches">${colors}</div>
 <label class="customcolor"><input name="hue" type="color" value="${hue}"><span>自定义颜色</span><output id="tonecode">${hue.toUpperCase()}</output></label></div>
 ${t?'<p class="hint">修改会同步到历史记录、周历和统计，已记录的时长不变。</p>':choices('计时方式','mode',Object.entries(TRACK_TYPES),preferred)+'<div id="trackamount">'+trackFields(preferred)+'</div>'}</div>`,
 f=>saveTrack(i,f),t?'保存修改':'添加任务',t?btn('deleteTrack','删除任务',i,'danger'):btn('manageTracks','管理任务','','subbtn push'));
 const form=modal.querySelector('form'),input=form?.elements?.hue;
 if(!input)return;
 const updateColor=()=>{
  const value=input.value.toUpperCase();$('#tonecode').textContent=value;
  $$('[data-tone]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tone.toUpperCase()===value)))
 };
 input.oninput=updateColor;
 $$('[data-tone]').forEach(b=>b.onclick=()=>{input.value=b.dataset.tone;updateColor()});
 if(!t)form.onchange=e=>{if(e.target.name==='mode')$('#trackamount').innerHTML=trackFields(e.target.value)}
}
function trackAction(act,id){
 switch(act){
 case 'manageTracks':trackManager();break;
 case 'newTrack':openTrackEditor(-1,Object.hasOwn(TRACK_TYPES,id)?id:'free');break;
 case 'editTrack':openTrackEditor(+id);break;
 case 'deleteTrack':deleteTrack(+id);break;
 case 'recoverTrack':recoverTrack(+id);break;
 case 'budgetHours':applyIntensity(+id);break;
 case 'dayShare':togglePlanDay(+id);break;
 case 'showBalance':describeFreeTime();break;
 case 'peekDay':peekDay=nowDay;render();break;
 case 'normalizeShares':{
  const e=modal.querySelector('form').elements,ix=activeTracks('flex'),a=zeros(TRACK.length);
  ix.forEach(i=>a[i]=Math.max(0,+e['s'+i].value||0));shareAmong(a,ix);
  ix.forEach(i=>e['s'+i].value=a[i]);refreshMix();break
 }
 default:return false
 }
 return true
}



// The meter is derived from local timestamps. No background jobs or synthetic rest logs.
let freeDayCache=null,peekDay='';
function balanceFor(dt,r,worked,now=Date.now()){
 const [a,b]=dayLimits(dt),span=(b-a)/1000,elapsed=clip((now-a)/1000,0,span);
 const index=(dateOf(dt).getDay()+6)%7;
 const plan=workDayHours(r,index)*3600;
 const limit=Math.max(0,Math.round(span-plan));
 const used=Math.max(0,Math.floor(elapsed-worked+1e-5));
 const left=Math.max(0,limit-used),over=Math.max(0,used-limit);
 return {dt,plan,span,elapsed,limit,used,left,over,worked,fraction:limit?Math.min(1,used/limit):0}
}
function cacheFreeDay(){
 let recorded=0;
 for(const l of S.logs)if(l.date===nowDay&&isWorkId(l.habit))recorded+=l.seconds;
 freeDayCache={dt:nowDay,s:S,recorded,r:calendarRule(nowDay)}
}
function freeNow(now=Date.now()){
 if(freeDayCache?.dt!==nowDay||freeDayCache?.s!==S)cacheFreeDay();
 const on=!!S.timer&&isWorkId(S.timer.habit);
 const seconds=freeDayCache.recorded+(on?elapsedAt(S.timer,nowDay,now):0);
 return {...balanceFor(nowDay,freeDayCache.r,seconds,now),on}
}
function dayOffHero(){
 return `<section class="feature dayoff"><div class="hero"><div class="eyebrow">${icon('time',16)} 休息日</div><h2>今天没有计划工时</h2><p>今天的时间留给自己。需要时，仍能直接开始计时。</p></div>
 <div class="herofoot">${btn('peekDay','看看推荐'+icon('right',14),'','outline')}</div></section>`
}
const shortHours=n=>{
 const mins=Math.round(Math.max(0,n)/60),h=Math.floor(mins/60),m=mins%60;
 return (h?h+' 小时':'')+(m?(h?' ':'')+m+' 分钟':!h?'0 分钟':'')
};
const restStatus=b=>b.on?'正在计时，余额不变':b.worked>b.elapsed+1?'补录时长超过已过时间':'自动累计';
const restHelp=b=>b.over?'超出参考 '+clock(b.over):'剩余 '+clock(b.left);

// The daily reference fixes both the endpoint and the half-hour grid.
// The elapsed and overrun counters keep their actual second values after saturation.
const halfHour=30*60;
function meterScale(b){
 const extent=b.limit||1;
 const filled=b.limit?Math.min(b.used,b.limit):extent;
 const percent=value=>rounded(100*value/extent,6)+'%';
 return {extent,filled,style:'--used:'+percent(filled)+';--step:'+percent(Math.min(halfHour,extent))}
}
function intervalAt(extent,position){
 const last=Math.max(0,Math.ceil(extent/halfHour)-1);
 const index=clip(Math.floor(clip(position,0,1)*extent/halfHour),0,last);
 return {start:index*halfHour,end:Math.min(extent,(index+1)*halfHour)}
}
const freeLabel=b=>'已过 '+clock(b.used)+'，参考 '+clock(b.limit)+'，'+restHelp(b);
function freeTimeBar(){
 cacheFreeDay();const b=freeNow(),scale=meterScale(b);
 return `<section class="card freecard" aria-label="今日非工作时间">
 <div class="freehead"><div><h3>今日非工作时间</h3>${ico('showBalance','info','','查看非工作时间的计算方式',16,'freeinfo')}<span id="freeStatus">${restStatus(b)}</span></div>
 <strong id="freeLeft" data-over="${!!b.over}">${restHelp(b)}</strong></div>
 <div class="freezone" id="freeZone"><div class="freerail" id="freeRail" role="meter" aria-label="累计非工作时间，30 分钟刻度" aria-valuemin="0" aria-valuemax="${scale.extent}" aria-valuenow="${scale.filled}" aria-valuetext="${freeLabel(b)}" style="${scale.style}" data-used="${b.used}" data-limit="${b.limit}"></div></div>
 <div class="freemeta"><span>已过 <b id="freeUsed">${clock(b.used)}</b> <span>含睡眠和未记录时间</span></span>
 <span class="freekey" id="freeKey"><span class="scalehint">每格 30 分钟</span><span class="rangereadout" id="freeRange" hidden></span></span>
 <span>${b.plan?'今日参考':'休息日'} <b>${shortHours(b.limit)}</b></span></div></section>`
}
function updateMeter(rail,b){
 if(!rail?.setAttribute)return;
 if(+rail.dataset.used===b.used&&+rail.dataset.limit===b.limit)return;
 const resize=Number(rail.dataset.limit)!==b.limit;
 if(resize||Number(rail.dataset.used)<b.limit||b.used<b.limit){
  const scale=meterScale(b);
  rail.setAttribute('style',scale.style);
  rail.setAttribute('aria-valuemax',String(scale.extent));
  rail.setAttribute('aria-valuenow',String(scale.filled))
 }
 rail.dataset.used=String(b.used);rail.dataset.limit=String(b.limit);
 rail.setAttribute('aria-valuetext',freeLabel(b));
 if(resize)rail.refreshRange?.()
}
function bindFreeZone(){
 const zone=$('#freeZone'),rail=$('#freeRail'),label=$('#freeRange'),key=$('#freeKey');
 if(!zone||!rail||!label||!key||!zone.addEventListener)return;
 let position=null;
 rail.refreshRange=()=>{
  if(position===null)return;
  const extent=Number(rail.dataset.limit);
  if(!extent){hideRange();return}
  const {start,end}=intervalAt(extent,position);
  zone.style.setProperty('--from',100*start/extent+'%');
  zone.style.setProperty('--to',100*end/extent+'%');
  label.textContent='累计 '+clock(start).slice(0,5)+'–'+(end%60?clock(end):clock(end).slice(0,5));
  label.hidden=false;key.classList.add('inspecting');zone.classList.add('inspecting')
 };
 const showRange=e=>{
  const rect=rail.getBoundingClientRect();
  if(!rect.width)return;
  position=(e.clientX-rect.left)/rect.width;
  rail.refreshRange()
 };
 const hideRange=()=>{position=null;label.hidden=true;key.classList.remove('inspecting');zone.classList.remove('inspecting')};
 zone.addEventListener('pointermove',showRange);
 zone.addEventListener('pointerdown',showRange);
 zone.addEventListener('pointerleave',hideRange);
 zone.addEventListener('pointercancel',hideRange);
 zone.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')hideRange()})
}


function updateFreeTime(now){
 const b=freeNow(now);
 const set=(id,value)=>{const el=$('#'+id);if(el&&el.textContent!==value)el.textContent=value};
 if(view==='today'){
  set('freeLeft',restHelp(b));set('freeUsed',clock(b.used));set('freeStatus',restStatus(b));
  const left=$('#freeLeft');if(left?.dataset)left.dataset.over=String(!!b.over);
  updateMeter($('#freeRail'),b)
 }
 if(modal.open&&$('#restInfo')?.dataset?.meter){
  set('rfElapsed',clock(b.elapsed));set('rfWork',clock(b.worked));set('rfUsed',clock(b.used));set('rfLeft',restHelp(b))
 }
}
function describeFreeTime(){
 const b=freeNow(),r=calendarRule(nowDay),n=countDays(dayMask(r));
 const rule=b.plan?`每周 ${r.budget} 小时分到 ${n} 天，今天分到 ${shortHours(b.plan)}。${shortHours(b.span)} 减去这部分，非工作时间约为 ${shortHours(b.limit)}。`:'今天是休息日，全天都算在非工作时间里。';
 show('今日非工作时间',`<div class="form" id="restInfo" data-meter="yes" data-day="${nowDay}">
 <p>${rule}</p><p>整条代表今天的非工作时间参考值，蓝色表示已过时间，浅灰色表示剩余时间。每 30 分钟交替一次深浅，末格按实际时长显示。到达参考值后，蓝条保持满格，右上角继续计时显示超出的时长。悬停或按住可查看每格的时间区间。</p><div class="balancecalc">
 <div><span>零点以来</span><b id="rfElapsed">${clock(b.elapsed)}</b></div>
 <div><span>减去所有已计工时</span><b id="rfWork">${clock(b.worked)}</b></div>
 <div><span>已过非工作时间</span><b id="rfUsed">${clock(b.used)}</b></div>
 <div><span>与今日参考比较</span><b id="rfLeft">${restHelp(b)}</b></div></div>
 <p>任何任务开始计时后，非工作时间就停止累计。暂停或结束计时后继续累计。忘记开计时可以补录，关掉网页后再打开也会重算。</p>
 <p>已计时的学校与生活事务都算工时。睡眠、吃饭、通勤和漏记的工作都会计入非工作时间。这个数字无法衡量实际休息质量。每天零点重新开始，超出参考也不用补时。</p>
 <div class="foot">${btn('allocation','调整分摊日','','outline')}${btn('close','知道了','','primary')}</div></div>`)
}
function dayOffSummary(w,dt){
 const b=balanceFor(dt,w.r,w.daily[w.dates.indexOf(dt)]);
 return `<div class="pastFree">当日非工作时间约 ${shortHours(b.used)} · 含睡眠和未记录时间</div>`
}
const workloads=[
 {n:30,d:5,label:'减量',note:'每天 6 小时，留两天休息。适合先观察一周实际投入。'},
 {n:40,d:5,label:'常规',note:'每天 8 小时，留两天休息。可以先用这档观察两周，课程、实验室和自习都算在内。'},
 {n:45,d:6,label:'加量',note:'每天 7.5 小时，留一天休息。把课程、实验室和自主学习一起计算。'},
 {n:48,d:6,label:'高负荷',note:'每天 8 小时，留一天休息。先排固定工作，再看剩余的自主时间。'},
 {n:60,d:6,label:'严苛',note:'每天 10 小时，另留一天休息。用于比较长工时挤占的非工作时间。'},
 {n:66,d:6,label:'非常严苛',note:'每天 11 小时，另留一天休息。相当于 996 每天扣除 1 小时休息。'}
];
const citeSource=(url,name)=>`<a target="_blank" rel="noopener noreferrer" href="${url}">${name} ↗</a>`;
const whoHours='https://www.who.int/zh/news/item/17-05-2021-long-working-hours-increasing-deaths-from-heart-disease-and-stroke-who-ilo';
const nioshHours='https://www.cdc.gov/niosh/bulletin/2012/sleep-and-work.html';
const breakStudy='https://pubmed.ncbi.nlm.nih.gov/36859717/';
function researchNotes(){
 return `<p>连续工作时，每 1–2 小时留一次短休。自习可以试试学 24 分钟、休 6 分钟。一项为期一天的学生研究中，固定短休组疲劳感较低，各组任务完成量没有明显差异。</p>
 <p>每周 40 小时是常规排班参考。六档是用来比较的示例，个人适合的学习时长会有差异。长期每周工作至少 55 小时与更高的中风和缺血性心脏病死亡风险有关。研究针对职业工时，不能直接据此推算个人的学习风险。</p>
 <div class="sourceLinks">${citeSource(nioshHours,'NIOSH 工时与休息')}${citeSource(breakStudy,'大学生短休研究')}${citeSource(whoHours,'WHO / ILO 长工时研究')}</div>`
}


function dialLabel(n,mask){
 const goal=workloads.find(p=>p.n===n&&p.d===countDays(mask));
 return goal?goal.label+' · '+n+' 小时':'自定义 · '+n+' 小时'
}
function shareCaption(r){
 const n=countDays(dayMask(r));if(!n||!(r.budget>0)||r.budget>24*n)return '请检查每周总量和分摊日。';
 const hours=r.budget*3600/n;
 return `分摊日平均工作 <b>${shortHours(hours)}</b>，非工作时间 <b>${shortHours(86400-hours)}</b>。`
}
function weekIntensity(r,avg){
 const pick=p=>`<button type="button" data-do="budgetHours" data-id="${p.n}" aria-pressed="${p.n===r.budget&&p.d===countDays(dayMask(r))}" class="loadchoice"><span>${p.label}</span><strong>${p.n}<small> 小时</small></strong><em>${p.d} 天 × ${p.n/p.d} 小时</em></button>`;
 return `<details class="workguide">
 <summary><span>工时方案 · 6 档对比</span><small id="loadpick">${dialLabel(r.budget,dayMask(r))}</small></summary>
 <div class="loadinner"><p>选一档预览每天的安排。你可以再改天数和时长，保存后生效。</p>
 <div class="loadgrid">${workloads.slice(0,4).map(pick).join('')}</div>
 <div class="comparecap">长工时对照 · 不建议作为日常目标</div>
 <div class="loadgrid heavy">${workloads.slice(4).map(pick).join('')}</div>
 <p class="loadnote" id="loadnote"></p>
 <details class="research"><summary>安排短休的方法与研究依据</summary>${researchNotes()}</details></div>
 </details>
 <div class="sharedays"><div><strong>分摊日</strong><small id="maskcount">${countDays(dayMask(r))} 天</small></div>
 <input type="hidden" name="workMask" value="${dayMask(r)}">
 <div class="planweek">${days.map((d,i)=>`<button type="button" aria-pressed="${dayMask(r)[i]==='1'}" data-do="dayShare" data-id="${i}" aria-label="星期${d}分摊工时">周${d}</button>`).join('')}</div>
 <p class="dayquotient" id="dayquotient">${shareCaption(r)}</p>
 <p class="hint">未选的日期按全天休息，首页收起推荐，仍可计时。${avg===null?'':'前两周平均每周记录了 '+avg+' 小时。'}</p>
 <p id="workerror" class="workwarn" hidden></p>
 <p id="longweek" class="longweek" ${r.budget>=55?'':'hidden'}>长期每周工作 55 小时以上与更高的健康风险有关。这里合计了工作和学习，仅供参考。${citeSource(whoHours,'WHO / ILO')}</p></div>`
}
function applyIntensity(n){
 const e=modal.querySelector('form')?.elements,p=workloads.find(x=>x.n===n);
 if(!p||!e?.budget)return;
 e.budget.value=n;
 if(e.workMask&&countDays(e.workMask.value)!==p.d)e.workMask.value='1'.repeat(p.d)+'0'.repeat(7-p.d);
 refreshMix()
}
function togglePlanDay(i){
 const input=modal.querySelector('form')?.elements?.workMask;
 if(!input||!Number.isInteger(i)||i<0||i>6)return;
 const bits=input.value.split('');
 if(bits[i]==='1'&&countDays(input.value)===1){
  $('#workerror').textContent='请至少保留一个分摊日。';$('#workerror').hidden=false;return
 }
 bits[i]=bits[i]==='1'?'0':'1';input.value=bits.join('');refreshMix()
}
function refreshIntensity(r){
 const mask=dayMask(r),n=countDays(mask),match=workloads.find(p=>p.n===r.budget&&p.d===n);
 $('#maskcount').textContent=n+' 天';$('#dayquotient').innerHTML=shareCaption(r);
 $('#loadpick').textContent=dialLabel(r.budget,mask);
 $('#loadnote').textContent=match?.note||'当前按自定义方案折算。点选一档会同时调整周总量和分摊天数。';
 $('#longweek').hidden=!(r.budget>=55);
 const invalid=!(r.budget>0)||r.budget>24*n||sum(r.fixed)>r.budget+1e-6;
 $('#workerror').hidden=!invalid;$('#workerror').textContent=invalid?ruleError(r):'';
 $$('[data-do="budgetHours"]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.id===match?.n)));
 $$('[data-do="dayShare"]').forEach(b=>b.setAttribute('aria-pressed',String(mask[+b.dataset.id]==='1')))
}
function splitExplanation(r){
 const fixed=sum(r.fixed),budget=r.budget,left=Math.max(0,budget-fixed),hours=targets(r);
 const row=(name,target,pct,explain)=>`<div><span>${name}</span><span>${explain}</span><b>${target}</b><span>${pct}</span></div>`;
 const ids=[...activeTracks('fixed'),...activeTracks('flex')].filter(i=>hours[i]>0||r.split[i]>0);
 const entries=ids.map(i=>row(dot(i)+esc(TRACK[i].label),shortHours(hours[i]*3600),pc(hours[i],budget),isFlex(i)?rounded(r.split[i])+'%':'固定')).join('');
 return `<p class="equation">每周 ${rounded(budget)} 小时 − 固定 ${rounded(fixed)} 小时 = 自主可用 <strong>${rounded(left)} 小时</strong></p>
 <div class="splitgrid">${row('计时任务','计划时长','整周占比','自主占比')}${entries}</div>
 <p class="hint">自主占比只在剩余时间里计算。整周占比等于单项计划时长除以周总量。「只计时」的项目按实际用时统计。${!sum(r.split)&&left?'当前自主时间未分配。':''}</p>`
}



// Manage projects from the week editor. Keep an open allocation form until unsaved changes are resolved.
let weekBack=null,requestedEdit='',schemeEdits=null;
const getShortcutSet=()=>JSON.parse(JSON.stringify(S.focus.shortcuts||{hidden:[],saved:[]}));
const coreNames=['写作优先','求职优先','求职冲刺','备考优先'];
function shortcutsValid(opts){
 if(!opts)return opts===undefined;
 return Array.isArray(opts.hidden)&&opts.hidden.every(n=>Number.isInteger(n)&&n>=0&&n<=3)&&Array.isArray(opts.saved)&&opts.saved.every(x=>x&&typeof x.label==='string'&&x.label.trim()&&x.label.length<=24&&Array.isArray(x.weights)&&x.weights.every(row=>Array.isArray(row)&&row.length===2&&typeof row[0]==='string'&&Number.isFinite(row[1])&&row[1]>=0&&row[1]<=100))
}
function weeklyTools(){
 return `<div class="weektools"><span>计时任务</span>${btn('weekPart',icon('settings',15)+'管理与恢复','manage','subbtn')}</div>
 <div id="pendingWeek" class="pendingweek" hidden><p id="pendingText"></p><div>${btn('weekProceed','保存并继续','','smallbtn')}${btn('weekCancel','继续编辑','','subbtn')}</div></div>`
}
function sectionHead(mode,help){
 return `<h4 class="sectionhead"><span>${TRACK_TYPES[mode]}</span><small ${mode==='flex'?'id="flexamount"':''}>${help}</small>${btn('weekPart',icon('plus',14)+'添加','add-'+mode,'subbtn addsection','添加'+TRACK_TYPES[mode])}</h4>`
}
function weeklyRow(i,slot){
 const t=TRACK[i],copy=i===4&&[BASE_TRACK[4].label,'学校与生活事务'].includes(t.label)?'毕业、课程、TA、房租与水电':'';
 return `<div class="ruleline2 weekrow">${dot(i)}<span>${esc(t.label)}${copy?'<small class="rowexplain">'+copy+'</small>':''}</span>${slot}
 ${ico('weekPart','edit','edit-'+i,'编辑或删除「'+t.label+'」',16,'tweakrow')}</div>`
}
function rememberWeekly(){
 return {top:modal.scrollTop,opened:['.workguide','.ratios','.editschemes'].filter(q=>!!modal.querySelector(q)?.open)}
}
function resumeWeekly(){
 const state=weekBack;if(!state)return false;
 weekBack=null;allocation();
 for(const q of state.opened){const el=modal.querySelector(q);if(el)el.open=true}
 modal.scrollTop=state.top;return true
}
function startWeeklyEdit(key,confirmed=false){
 const form=modal.querySelector('form'),back=rememberWeekly();
 if(form?.elements?.budget){
  const r=ruleFrom(Object.fromEntries(new FormData(form))),saved=calendarRule(nowDay);
  const dirty=r.budget!==saved.budget||dayMask(r)!==dayMask(saved)||!!r.one!==!!saved.one||String(r.split)!==String(saved.split)||String(r.fixed)!==String(saved.fixed)||JSON.stringify(schemeEdits)!==JSON.stringify(getShortcutSet());
  if(dirty){
   const bad=ruleError(r);
   if(!confirmed||bad){
    requestedEdit=key;
    $('#pendingWeek').hidden=false;
    $('#pendingText').textContent=bad||'你修改了每周分配。保存后再管理计时任务，刚才的调整也会保留。';
    const button=modal.querySelector('[data-do="weekProceed"]');if(button)button.hidden=!!bad;
    $('#pendingWeek').scrollIntoView({block:'nearest'});return
   }
   if(form.reportValidity&&!form.reportValidity())return;
   mutate(()=>{storeAllocation(r)},'已保存每周分配')
  }
 }
 weekBack=back;
 if(key==='manage')trackManager();
 else if(key.startsWith('add-'))openTrackEditor(-1,key.slice(4));
 else if(key.startsWith('edit-'))openTrackEditor(+key.slice(5));
 else resumeWeekly()
}
function storeAllocation(r){
 setRule(r);S.focus.shortcuts=JSON.parse(JSON.stringify(schemeEdits||getShortcutSet()))
}
function ratioChoices(){
 const flex=activeTracks('flex'),ready=[0,1,2].every(i=>flex.includes(i)&&TRACK[i].label===BASE_TRACK[i].label);
 const available=coreNames.map((name,i)=>ready&&!schemeEdits.hidden.includes(i)?btn('preset',name,i,'subbtn'):'').join('');
 const saved=schemeEdits.saved.map((s,i)=>btn('myRatio',esc(s.label),i,'subbtn')).join('');
 return available+saved+(flex.length?btn('normalizeShares','按比例调整','','subbtn'):'')
}
function ratioOptions(){
 const present=coreNames.map((s,i)=>`<div>${esc(s)}${btn('hideRatio',schemeEdits.hidden.includes(i)?'恢复':'移除',i,'subbtn')}</div>`).join('');
 const items=schemeEdits.saved.map((s,i)=>`<div>${esc(s.label)}${btn('forgetRatio','删除',i,'subbtn')}</div>`).join('');
 return `<div class="namepreset"><input id="shortcutName" aria-label="方案名称" maxlength="24" placeholder="例如，答辩前一周">${btn('rememberRatio','保存当前比例','','smallbtn')}</div>
 <p class="hint" id="ratioNote" role="status">只保存自主任务的比例。点下方「保存分配」后生效。</p>
 <div class="savedpresets">${items}${present}</div>`
}
function changeRatio(action,id){
 const form=modal.querySelector('form'),fields=form.elements,r=ruleFrom(Object.fromEntries(new FormData(form))),label=String($('#shortcutName').value||'').trim();
 const tell=msg=>{$('#ratioNote').textContent=msg};
 if(action==='rememberRatio'){
  if(!label||label.length>24)return tell('请填写 1 至 24 个字符的方案名称。');
  if(coreNames.includes(label)||schemeEdits.saved.some(x=>x.label===label))return tell('方案已存在，请换一个名称。');
  if(r.split.some(n=>!Number.isFinite(n)||n<0||n>100)||Math.abs(sum(r.split)-100)>1e-6)return tell('请先把自主占比调整到 100%。');
  schemeEdits.saved.push({label,weights:activeTracks('flex').map(i=>[prodId(i),r.split[i]])})
 }else if(action==='myRatio'){
  const item=schemeEdits.saved[id];if(!item)return;
  const weights=new Map(item.weights),a=TRACK.map((_,i)=>weights.get(prodId(i))||0),ix=activeTracks('flex');
  if(!ix.some(i=>a[i]>0)){toast('这个方案里的任务已删除，可以先恢复任务。');return}
  shareAmong(a,ix);ix.forEach(i=>fields['s'+i].value=a[i]);refreshMix();return
 }else if(action==='hideRatio'){
  const ids=schemeEdits.hidden;
  if(ids.includes(id))ids.splice(ids.indexOf(id),1);else ids.push(id)
 }else if(action==='forgetRatio')schemeEdits.saved.splice(id,1);
 $('#quickRatios').innerHTML=ratioChoices();$('#ratioOptions').innerHTML=ratioOptions();refreshMix();
 tell('修改已预览，点「保存分配」后生效。')
}
function sectionAction(act,id){
 switch(act){
 case 'weekPart':startWeeklyEdit(id);break;
 case 'weekProceed':startWeeklyEdit(requestedEdit,true);break;
 case 'weekCancel':$('#pendingWeek').hidden=true;requestedEdit='';break;
 case 'close':case 'allocation':if(weekBack)return resumeWeekly();return false;
 case 'hideRatio':case 'rememberRatio':case 'forgetRatio':case 'myRatio':changeRatio(act,+id);break;
 case 'newFor':taskForm('',1,'',id);break;
 case 'taskHint':{const input=modal.querySelector('input[name="title"]');if(input){input.value=id;
 const cat=['交房租','缴水电费'].includes(id)?0:1;
 const option=modal.querySelector('input[name="cat"][value="'+cat+'"]');if(option)option.checked=true;
 input.focus?.()}break}
 default:return false
 }
 return true
}
modal.addEventListener('cancel',e=>{if(weekBack){e.preventDefault();resumeWeekly()}});


function trackMenuOptions(id){
 const items=TRACK.map((t,i)=>({t,id:prodId(i)})).filter(x=>!x.t.removed||x.id===id);
 return select('关联计时任务（可选）','activity',[['','不关联'],...items.map(x=>[x.id,x.t.label+(x.t.removed?'（已删除）':'')])],id||'')
}
function itemTrackName(t){
 const i=activeIndex(t.activity);
 return i>=0?TRACK[i].label:''
}
function quickTaskExamples(i){
 const name=TRACK[i]?.label;
 const hints=i===4&&[BASE_TRACK[4].label,'学校与生活事务'].includes(name)?['提交毕业申请','选课','交房租','缴水电费']:[];
 return hints.length?'<div class="quickfill">'+hints.map(x=>btn('taskHint',x,x,'subbtn')).join('')+'</div>':''
}
function jobLinks(){
 const ids=TRACK[4]?.removed?[]:[4];
 return ids.map(i=>btn('newFor',icon('plus',13)+esc(TRACK[i].label),prodId(i),'subbtn quicktodo','添加「'+TRACK[i].label+'」待办')).join('')
}
function homeErrands(){
 const tasks=queue(S,nowDay).filter(t=>t.pin!==nowDay),items=tasks.slice(0,2);
 const link=btn('page','全部'+icon('right',14),'tasks','subbtn');
 return `<section class="homeerrands"><div class="todoheader"><b>待办${tasks.length?' · '+tasks.length:''}</b><div>${jobLinks()}${link}</div></div>
 ${items.map(t=>`<div class="fronttodo">${btn('toggle',icon('check',13),t.id,'roundcheck','完成「'+t.title+'」')}${btn('edit',esc(t.title),t.id,'todoname')}<small class="${t.due&&diff(t.due,nowDay)<=2?'soon':''}">${esc(t.due?(diff(t.due,nowDay)<=2?reason(t,nowDay):shortDay(t.due)+' 截止'):(itemTrackName(t)||CAT[t.cat]))}</small></div>`).join('')||'<p>有事要办可以直接添加，完成后打勾即可。</p>'}</section>`
}
function linkedTasks(i){
 const linked=queue(S,nowDay).filter(t=>t.activity===prodId(i));
 return `<div class="linkedtodos"><div class="todoheader"><b>相关待办</b>${btn('newFor',icon('plus',14)+'加待办',prodId(i),'subbtn')}</div>${linked.slice(0,3).map(x=>checklist(x,true)).join('')}</div>`
}
function markTask(t,finishPlan=false){
 const done=!!t.done;t.done=done?'':nowDay;t.pin='';
 if(done){if(t.plan&&find(t.plan,S.plans))find(t.plan,S.plans).done='';return}
 if(!t.monthly||!definedDate(t.due)||S.tasks.some(x=>x.againOf===t.id))return;
 const date=dateOf(t.due),anchor=t.monthDay||date.getDate();
 date.setDate(1);date.setMonth(date.getMonth()+1);
 if(date.getFullYear()>9999)return;
 const monthEnd=new Date(date.getFullYear(),date.getMonth()+1,0).getDate();
 date.setDate(Math.min(anchor,monthEnd));
 const next=day(date);
 S.tasks.unshift({...t,id:uid(),againOf:t.id,monthDay:anchor,from:move(next,-7),due:next,done:'',defer:'',seed:false,plan:finishPlan?'':t.plan})
}
function relevantTasks(t){
 const idx=activeIndex(t.activity);if(idx<0)return tag(t.cat);
 return `<span class="tag linkedtag">${dot(idx)}${esc(TRACK[idx].short)}</span>`
}

'use strict';
// Only encrypted payloads cross this boundary. No token or passphrase in exports.
const LeafVault=(()=>{
 const text=new TextEncoder(),utf8=new TextDecoder('utf-8',{fatal:true});
 const fail=code=>{throw Error(code)};
 const check=(value,code='invalid')=>{if(!value)fail(code)};
 const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
 function encode(raw){let s='';for(let i=0;i<raw.length;i+=16384)s+=String.fromCharCode(...raw.subarray(i,i+16384));return btoa(s)}
 const decode=b64=>Uint8Array.from(atob(b64),v=>v.charCodeAt(0));
 // Use Web Crypto with a new random salt for each repository and independent random IVs.
 const version=1,format='dayleaf-planner',rounds=600000;
 const newSalt=()=>encode(bytes(16));
 async function derive(pass,salt){
  check(typeof salt==='string'&&decode(salt).length===16);
  const key=await crypto.subtle.importKey('raw',text.encode(pass),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:decode(salt),iterations:rounds},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 const context=(repo,part)=>text.encode('Dayleaf/1/'+repo+'/'+part);
 async function lock(key,repo,part,value){
  const iv=bytes(12),sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(repo,part)},key,text.encode(JSON.stringify(value)));
  return {iv:encode(iv),data:encode(new Uint8Array(sealed))};
 }
 async function unlock(key,repo,part,item){
  try{
   const iv=decode(item.iv);check(iv.length===12);
   const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:context(repo,part)},key,decode(item.data));
   return JSON.parse(utf8.decode(plain));
  }catch{fail('unlock')}
 }
 async function seal(doc,key,cfg){
   return JSON.stringify({format,version,salt:cfg.salt,...await lock(key,cfg.id,'state',doc)})
 }
 function envelope(raw){
   let env;try{env=JSON.parse(raw)}catch{fail('invalid')}
   check(env?.format===format&&env.version===version&&typeof env.salt==='string'&&env.salt.length===24&&typeof env.iv==='string'&&typeof env.data==='string','invalid');
   return env
 }
 async function open(env,key,cfg){
   check(env.salt===cfg.salt,'different');
   return unlock(key,cfg.id,'state',env)
 }
 const file='dayleaf.v1.json';
 const tokenOK=v=>typeof v==='string'&&/^github_pat_[0-9A-Za-z_]{20,252}$/.test(v);
 const shaOK=v=>typeof v==='string'&&/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(v);
 function github(token,send=globalThis.fetch?.bind(globalThis)){
  check(tokenOK(token),'token');
  const api='https://api.github.com';
  async function request(path,opts={}){
   const ctrl=new AbortController(),watch=setTimeout(()=>ctrl.abort(),26000);
   try{
    const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json'};
    if(opts.body)headers['Content-Type']='application/json';
    let res;
    try{res=await send(api+path,{method:opts.body?'PUT':'GET',headers,body:opts.body,mode:'cors',cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:ctrl.signal})}catch{fail('network')}
    if(res.status===404&&opts.optional)return null;
    if(res.status===401)fail('auth');
    if(res.status===429||res.status===403&&res.headers.get('x-ratelimit-remaining')==='0')fail('limit');
    if(res.status===403||res.status===404)fail('access');
    if(res.status===409||res.status===422&&opts.body)fail('race');
    if(!res.ok)fail(res.status>=500?'network':'access');
    try{return await res.json()}catch{fail('network')}
   }finally{clearTimeout(watch)}
  }
  async function inspect(cfg){
   const user=cfg||await request('/user');
   const owner=cfg?cfg.owner:user.login;
   check(typeof owner==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}$/.test(owner),'access');
   const repo=await request('/repos/'+owner+'/dayleaf-sync');
   check(repo.private===true&&repo.visibility==='private'&&!repo.fork&&!repo.archived&&!repo.disabled&&repo.owner?.type==='User'&&repo.full_name?.toLowerCase()===owner.toLowerCase()+'/dayleaf-sync','private');
   check(Number.isSafeInteger(repo.id)&&repo.id>0&&repo.owner.id===(cfg?cfg.ownerId:user.id),'different');
   check(!cfg||cfg.id===repo.id&&cfg.branch===repo.default_branch,'different');
   check(typeof repo.default_branch==='string'&&repo.default_branch,'access');
   return {owner,ownerId:repo.owner.id,id:repo.id,branch:repo.default_branch};
  }
  const root=cfg=>'/repos/'+cfg.owner+'/dayleaf-sync';
  async function read(cfg,known){
   const path=root(cfg)+'/contents/'+file+'?ref='+encodeURIComponent(cfg.branch);
   const r=await request(path,{optional:true});
   if(!r){check(!known,'missing');return null}
   check(shaOK(r.sha)&&r.type==='file'&&r.name===file&&!r.target&&!r.submodule_git_url,'invalid');
   if(known&&r.sha===known)return {sha:known};
   check(r.size<=12000000,'large');
   const raw=r.encoding==='base64'&&r.content?r:await request(root(cfg)+'/git/blobs/'+r.sha);
   check(raw.sha===r.sha&&raw.encoding==='base64'&&typeof raw.content==='string');
   return {sha:r.sha,env:envelope(utf8.decode(decode(raw.content)))};
  }
  async function write(cfg,encrypted,sha){
   const data=envelope(encrypted);
   check(data.salt===cfg.salt&&encrypted.length<=12000000,'large');
   if(sha)check(shaOK(sha));
   await inspect(cfg);
   const body=JSON.stringify({message:'Sync encrypted data',branch:cfg.branch,content:encode(text.encode(encrypted)),...(sha?{sha}:{})});
   const r=await request(root(cfg)+'/contents/'+file,{body});
   check(shaOK(r?.content?.sha),'network');
   return r.content.sha;
  }
  return {inspect,read,write};
 }
 // Store only a non-exportable CryptoKey, and only after opting into a trusted browser.
 function keyStore(action,id,key){
  return new Promise((ok,bad)=>{
   const request=indexedDB.open('dayleaf-keys-v1',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('keys');
   request.onerror=request.onblocked=()=>bad(Error('keyStore'));
   request.onsuccess=()=>{
    const db=request.result;
    try{
     const tx=db.transaction('keys',action==='get'?'readonly':'readwrite'),s=tx.objectStore('keys');
     const op=action==='get'?s.get(id):action==='forget'?s.delete(id):s.put(key,id);
     tx.oncomplete=()=>{db.close();ok(op.result)};
     tx.onerror=tx.onabort=()=>{db.close();bad(Error('keyStore'))};
    }catch(e){db.close();bad(e)}
   };
  });
 }
 return {derive,lock,unlock,newSalt,seal,open,envelope,github,tokenOK,keyStore};
})();

// A shared ancestor plus optimistic Git blob revisions keeps independent edits.
const LeafMerge=(()=>{
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 function same(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const ks=Object.keys(a);
  return ks.length===Object.keys(b).length&&ks.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
 }
 function normalized(value){
  const s=copy(value);
  if(!s||s.v!==2||!validSafe(s))throw Error('invalid');
  for(const h of s.habits)if(s.focus.ids.includes(h.id))h.target=1;
  return s
 }
 const session=s=>[s.timer,s.focus.paused];
 function allocation(s){
  const {paused,...rest}=s.focus;
  return [rest,s.habits.filter(h=>s.focus.ids.includes(h.id))]
 }
 function merge(base,here,there,choice=''){
  const conflicts=new Set();
  function pick(b,l,r,hint){
   if(same(l,r)||same(r,b))return l;
   if(same(l,b))return r;
   conflicts.add(hint);return choice==='remote'?r:l
  }
  function combine(b,l,r,label,identity=x=>x.id){
   const map=arr=>new Map(arr.map(x=>[identity(x),x]));
   const [bm,lm,rm]=[b,l,r].map(map),out=[];
   for(const id of new Set([...lm.keys(),...rm.keys()])){
    const old=bm.get(id),left=lm.get(id),right=rm.get(id);
    if(!old&&left?.kind==='check'&&right?.kind==='check'){out.push(right);continue}
    const item=pick(old,left,right,label);
    if(item)out.push(item)
   }
   return out
  }
  const out=copy(here);
  out.weights=pick(base.weights,here.weights,there.weights,'任务权重');
  for(const pair of [['tasks','待办'],['plans','长期计划']]){
   const [k,name]=pair;out[k]=combine(base[k],here[k],there[k],name)
  }
  const manual=s=>s.habits.filter(h=>!s.focus.ids.includes(h.id));
  const [f,timed]=pick(allocation(base),allocation(here),allocation(there),'计时任务或周分配');
  out.habits=[...timed,...combine(manual(base),manual(here),manual(there),'打卡设置')];
  const [timer,paused]=pick(session(base),session(here),session(there),'当前计时');
  out.focus={...f,paused};out.timer=timer;
  let a=here.logs,b=there.logs;
  // Two devices can both stop the same running timer. Keep only the chosen stop.
  if(base.timer&&![here,there].some(s=>same(s.timer,base.timer))){
   const existing=new Set(base.logs.map(x=>x.id));
   const fromTimer=l=>l.kind==='timer'&&l.habit===base.timer.habit&&l.start>=base.timer.start&&!existing.has(l.id);
   const la=a.filter(fromTimer),lb=b.filter(fromTimer);
   if(!same(la,lb)){
    conflicts.add('两台设备结束了同一次计时');
    if(choice==='remote'){a=a.filter(l=>!fromTimer(l));out.timer=there.timer;out.focus.paused=there.focus.paused}
    else{b=b.filter(l=>!fromTimer(l));out.timer=here.timer;out.focus.paused=here.focus.paused}
   }
  }
  const baseIds=new Set(base.logs.map(l=>l.id));
  const identity=l=>l.kind==='check'?'check:'+l.habit+':'+l.date:l.id;
  out.logs=combine(base.logs,a,b,'时间记录',identity);
  const fresh=arr=>arr.filter(l=>!baseIds.has(l.id)&&l.kind==='timer'&&Number.isFinite(l.start)&&Number.isFinite(l.end));
  const added=fresh(b),overlap=new Set();
  for(const l of fresh(a))for(const r of added){
   if(l.id!==r.id&&l.start<r.end&&r.start<l.end){
    conflicts.add('两台设备的计时重叠');overlap.add(choice==='remote'?l.id:r.id)
   }
  }
  if(overlap.size)out.logs=out.logs.filter(l=>!overlap.has(l.id));
  let state=copy(out);
  if(!validSafe(state)||state.tasks.some(t=>t.activity&&!state.habits.some(h=>h.id===t.activity)&&!base.tasks.some(x=>x.id===t.id&&x.activity===t.activity))){
   return {conflicts:['两份记录的关联设置不兼容'],whole:true,state:choice==='remote'?there:here}
  }
  return {state,conflicts:[...conflicts],whole:false}
 }
 return {same,copy,normalized,merge}
})();

// No network writes until repository, password, state, version and user choice agree.
const LeafExchange=(()=>{
 const {same,normalized,merge}=LeafMerge,V=LeafVault;
 async function signIn(token,password,old,send){
  const api=V.github(token,send);
  const repo=await api.inspect();
  if(old&&(old.id!==repo.id||old.ownerId!==repo.ownerId||old.branch!==repo.branch))throw Error('different');
  const file=await api.read(repo,null);
  if(!file&&old?.sha)throw Error('missing');
  const salt=file?.env.salt||old?.salt||V.newSalt();
  if(old?.salt&&salt!==old.salt)throw Error('different');
  const cfg={...repo,salt},key=await V.derive(password,salt);
  if(file)normalized(await V.open(file.env,key,cfg));
  return {api,key,cfg}
 }
 async function exchange(session,last,local,blank,stillCurrent,choice=null){
  const {cfg,key,api}=session;
  const ours=normalized(local),base=last?.base,known=last?.sha;
  await api.inspect(cfg);
  const file=await api.read(cfg,known);
  if(known&&!file)throw Error('missing');
  const sha=file?.sha||null;
  const remote=file?(file.env?normalized(await V.open(file.env,key,cfg)):base):null;
  if(file&&!remote)throw Error('invalid');
  let state=ours;
  if(remote&&!same(ours,remote)){
   if(base&&same(ours,base)||!base&&blank)state=remote;
   else if(!base||!same(remote,base)){
    const chosen=choice&&choice.sha===sha&&same(choice.local,ours)?choice.side:'';
    const result=base?merge(base,ours,remote,chosen):
     {state:chosen==='remote'?remote:ours,whole:true,conflicts:['首次连接，两边已有不同的数据']};
    if(result.conflicts.length&&!chosen)return {conflict:{sha,remote,local:ours,whole:result.whole,items:result.conflicts}};
    state=normalized(result.state)
   }
  }
  let revision=sha;
  if(!stillCurrent())throw Error('changed');
  if(!same(state,remote)){
   const box=await V.seal(state,key,cfg);
   if(!stillCurrent())throw Error('changed');
   revision=await api.write(cfg,box,sha)
  }
  return {base:state,sha:revision,changed:!same(state,ours),pushed:sha!==revision}
 }
 return {signIn,exchange}
})();

const cloudMark=()=>'<svg class="ico" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18a5 5 0 0 1-.36-10A7 7 0 0 1 19 9a4.5 4.5 0 0 1-.5 9"/><path d="m8.5 15.5 2.5 2.6 5-5.6"/></svg>';
const LeafCloud=(()=>{
 const V=LeafVault,E=LeafExchange,M=LeafMerge;
 const SY='dayleaf.web.link.v1',TRUST='dayleaf.web.unlock.v1',RECOVERY='dayleaf.web.recovery.v1';
 const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
 const put=(k,o)=>{try{localStorage.setItem(k,JSON.stringify(o))}catch{throw Error('quota')}};
 let link=read(SY),sess=null,busy=false,conflict=null,queued,needsRun=false,pendingTab=false,retry=0,revision=0;
 let status=link?'待解锁':'仅本机',note='',tone='',formBusy=false;
 const messages={
  network:'网络暂不可用。记录已留在本机，恢复联网后会重试。',auth:'令牌无效或过期。请用新令牌重新连接。',access:'请确认令牌只选了 dayleaf-sync，且 Contents 为 Read and write。',token:'请输入 GitHub 生成的细粒度令牌。',private:'请将本人账号下的 dayleaf-sync 设为私有且可写。已停止同步。',different:'云端仓库、分支或密钥信息改变，已停止同步。请先备份核对。',missing:'云端文件缺失，已停止写入。请先核对私有仓库。',invalid:'无法识别云端数据，未替换现有记录。',unlock:'同步密码不匹配或文件已损坏。没有覆盖任何记录。',large:'同步文件太大。请先导出本地备份。',limit:'GitHub 暂时限流，稍后自动重试。',quota:'本地存储空间不足，请先导出备份。',keyStore:'此浏览器无法记住设备，取消勾选后可临时登录。',race:'另一台设备刚刚更新，正在重新核对版本。',changed:'等待当前编辑完成。',secure:'请用支持 Web Crypto 的浏览器通过 HTTPS 打开一叶。'
 };
 const explain=e=>messages[e?.message]||'同步未完成。本机记录已保留，可稍后重试。';
 function stamp(v){
  if(!v)return '尚未同步';
  const dt=new Date(v);return md(day(dt))+' '+String(dt.getHours()).padStart(2,'0')+':'+String(dt.getMinutes()).padStart(2,'0')
 }
 function paint(next=status,message=note,kind=tone){
  status=next;note=message;tone=kind;
  const el=$('#cloudStatus');
  el.innerHTML=cloudMark()+'<span>'+esc(status)+'</span>';
  el.dataset.tone=tone;el.setAttribute('aria-label','多端同步 · '+status);el.title='多端同步 · '+status;
  if($('#cloudLine')){$('#cloudLine').textContent=status;$('#cloudDetail').textContent=summary()}
 }
 const summary=()=>note||(link?'上次同步 '+stamp(link.checked):'保存在当前浏览器');
 function apply(state){
  S=prepareFocus(M.copy(state),nowDay);
  localStorage.setItem(V2KEY,JSON.stringify(S));memError=false;
  skipFocus=0;swap=[];undo=null;calDemo=false;pageNo=0;logPage=0;planPage=0;render()
 }
 function schedule(ms=700){
  clearTimeout(queued);if(sess&&!conflict)queued=setTimeout(()=>run(),ms)
 }
 function changed(){
  revision++;
  if(memError||!modeStore){paint('保存失败',messages.quota,'warn');return}
  if(conflict)conflict=null;
  if(!sess){paint(link?'待解锁':'仅本机',link?'修改保存在本机。解锁后会与云端合并。':'','');return}
  paint('待同步','已保存到本机。','wait');schedule()
 }
 function editable(){
  return modal.open&&!$('#cloudLine')||document.activeElement?.id==='search'
 }
 function issue(e){
  const code=e?.message||'';
  if(['network','limit','race','changed'].includes(code)){
   retry=Math.min(5,retry+1);
   paint(code==='network'?'离线':'待同步',explain(e),'wait');
   if(code!=='changed'||!editable())schedule(code==='limit'?60000:code==='race'?1200:Math.min(45000,900*2**retry));
  }else{paint('需检查',explain(e),'warn')}
 }
 async function cycle(choice){
  const who=sess,rev=revision;
  if(!who||memError||!modeStore)throw Error('quota');
  const live=read(SY);
  if(!live||live.id!==who.cfg.id||live.salt!==who.cfg.salt||live.device!==link.device){sess=null;link=live;paint(link?'待解锁':'仅本机','','');return}
  link=live;
  const validNow=()=>sess===who&&revision===rev&&!pendingTab&&!editable()&&read(SY)?.device===who.cfg.device;
  const state=M.normalized(S);
  const blank=M.same(state,M.normalized(prepareFocus(init(nowDay),nowDay)));
  const result=await E.exchange(who,link,state,blank,validNow,choice);
  if(!validNow())throw Error('changed');
  if(result.conflict){
   conflict=result.conflict;
   paint('有冲突','请核对两台设备的更改。两份记录均已保留。','warn');
   if(modal.open&&$('#cloudLine'))panel();
   return
  }
  if(result.changed)apply(result.base);
  const fresh=link.sha!==result.sha||!link.checked||Date.now()-link.checked>=45000;
  link={...who.cfg,sha:result.sha,base:result.base,checked:Date.now()};
  if(fresh)put(SY,link);
  retry=0;paint('已同步','','ok');
  if(result.changed)toast('已接收另一台设备的更新')
 }
 async function run(choice=null){
  if(!sess||conflict||editable()||!modeStore||memError)return;
  if(busy){needsRun=true;return}
  clearTimeout(queued);
  if(navigator.onLine===false){paint('离线',messages.network,'wait');return}
  busy=true;needsRun=false;
  if(status!=='已同步'||choice)paint('同步中','正在核对两个版本。','wait');
  try{
   if(navigator.locks?.request)await navigator.locks.request('dayleaf.sync.v1',()=>cycle(choice));
   else await cycle(choice)
  }catch(e){issue(e)}
  finally{
   busy=false;
   if(needsRun)schedule(350);
   else if(tone==='ok'&&!document.hidden)schedule(15000)
  }
 }
 async function enter(f){
  if(formBusy||busy)return;
  const err=$('#cloudProblem'),submit=$('#cloudSubmit');
  if(!V.tokenOK(f.token.trim())){err.textContent=messages.token;return}
  if(!f.pass||f.pass.length<12){err.textContent='请使用至少 12 位的独立同步密码。';return}
  if(f.pass!==f.repeat){err.textContent='两次输入的同步密码不一致。';return}
  if(!globalThis.crypto?.subtle){err.textContent=messages.secure;return}
  if(!modeStore||memError){err.textContent=messages.quota;return}
  err.textContent='';formBusy=true;submit.disabled=true;submit.textContent='正在核对私有仓库…';
  const old=read(SY);
  try{
   const token=f.token.trim(),next=await E.signIn(token,f.pass,old);
   if(!modal.open||!submit.isConnected)return;
   if(read(SY)?.device!==old?.device)throw Error('changed');
   const cfg=next.cfg;cfg.device=uid();
   const saved={...old,...cfg};
   if(f.trust){
    const box=await V.lock(next.key,cfg.id,'device',token);
    await V.keyStore('put',cfg.device,next.key);put(TRUST,{device:cfg.device,box})
   }else localStorage.removeItem(TRUST);
   put(SY,saved);link=saved;sess=next;
   if(old?.device)V.keyStore('forget',old.device).catch(()=>{});
   conflict=null;revision++;paint('已连接','正在同步本机记录。','wait');
   if(submit.isConnected){modal.close();modal.innerHTML=''}
   await run();
   if(!modal.open&&(conflict||tone==='warn'))panel()
  }catch(e){err.textContent=explain(e);submit.disabled=false;submit.textContent='连接并同步'}
  finally{formBusy=false}
 }

 const timeState=x=>x.timer?'计时中 · '+(x.habits.find(h=>h.id===x.timer.habit)?.title||'')+' '+clock(Math.max(0,(Date.now()-x.timer.start)/1000)):x.focus.paused?'已暂停 · '+clock(x.focus.paused.carry):'无进行中的计时';
 const totals=x=>x.plans.length+' 个计划 · '+x.tasks.length+' 项待办 · '+x.logs.length+' 条记录';
 function compare(c){
  const card=(label,x,id)=>{
   const other=id==='local'?c.remote:c.local;
   const different=[];
   for(const k of ['plans','tasks','logs'])for(const item of x[k]){
    if(!M.same(item,other[k].find(t=>t.id===item.id)))different.push(item.title||item.date+' '+(x.habits.find(h=>h.id===item.habit)?.title||'记录')+' '+span(item.seconds))
   }
   return `<div class="syncCard"><strong>${label}</strong><p>${esc(totals(x))}</p><p>${esc(timeState(x))}</p>${different.length?'<p>'+esc(different.slice(0,3).join('、'))+(different.length>3?'…':'')+'</p>':''}<button class="outline" type="button" data-resolution="${id}">保留${label}${c.whole?'版本':'的冲突项'}</button></div>`
  };
  return `<p>${esc(c.items.join('、'))}</p><p>${c.whole?'选择要保留的完整版本。这将替换另一份数据。':'独立的新增和修改会自动合并。请决定冲突的内容以哪边为准。'}选择前会在本机保存两份副本。</p>${card('本机',c.local,'local')}${card('云端',c.remote,'remote')}`
 }
 function rescue(){
  const prev=read(RECOVERY);if(!prev)return;
  const data=JSON.stringify(prev,null,2),a=document.createElement('a');
  a.download='Dayleaf-冲突备份-'+day()+'.json';a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 function disconnect(){
  if(busy)return;
  confirmBox('在此设备断开同步？','本机数据和云端记录都会保留。断开后，本机需要重新输入令牌和同步密码。',()=>{
   const id=link?.device;revision++;clearTimeout(queued);
   sess=null;link=null;conflict=null;localStorage.removeItem(SY);localStorage.removeItem(TRUST);
   if(id)V.keyStore('forget',id).catch(()=>{});
   modal.close();modal.innerHTML='';paint('仅本机','','');toast('已断开，本机记录仍保留')
  },'断开同步')
 }
 function form(){
  if(busy||formBusy)return;
  show(link?'解锁多端同步':'连接私有仓库',`<form class="syncForm" autocomplete="off">
   <div class="syncIntro"><b>GitHub · dayleaf-sync</b><p>只选择私有仓库 <b>dayleaf-sync</b>，将 Contents 设为 Read and write。每台设备可使用各自的令牌。</p>
    <a href="https://github.com/settings/personal-access-tokens/new?name=Dayleaf&amp;description=Dayleaf+encrypted+sync&amp;contents=write" target="_blank" rel="noopener noreferrer">在 GitHub 创建细粒度令牌</a></div>
   <label class="field">GitHub 细粒度令牌<input type="password" name="token" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="github_pat_…" required></label>
   <label class="field">同步密码<input type="password" name="pass" minlength="12" maxlength="512" autocomplete="new-password" placeholder="各设备相同，至少 12 位" required></label>
   <label class="field">再次输入同步密码<input type="password" name="repeat" minlength="12" maxlength="512" autocomplete="new-password" required></label>
   <p>首次连接请自设新密码，其他设备需用同一个密码。请自行保存，忘记后无法解密云端记录。不要填 GitHub 登录密码。</p>
   <label class="trust"><input type="checkbox" name="trust">在这台私人设备上记住密钥和令牌，自动同步</label>
   <p class="error" id="cloudProblem" role="alert"></p><div class="foot">${btn('close','取消','','secondary')}<button id="cloudSubmit" type="submit" class="primary">连接并同步</button></div></form>`,f=>{enter(f)})
 }
 function panel(){
  const hasKey=!!sess,hasCopy=!!read(RECOVERY);
  show('多端同步',`<div class="syncForm">
   <section class="syncIntro"><div class="cloudTitle">${cloudMark()}<b id="cloudLine">${esc(status)}</b></div>
    <p id="cloudDetail">${esc(summary())}</p>${link?'<p>'+esc(link.owner)+'/dayleaf-sync</p>':''}</section>
   ${conflict?compare(conflict):`<p>${hasKey?'计时、任务、长期计划和每周分配都会同步。建议等页面显示“已同步”再换设备。':'首次使用可先从旧网页的“设置与备份”导出 JSON，在这里导入。另一台设备直接连接，空白页会自动读取云端记录。'}</p>
   <div class="syncBtns"><button class="primary" id="syncGo">${hasKey?'立即同步':link?'解锁同步':'连接 GitHub'}</button>${btn('import','导入旧备份','','outline')}${btn('export','导出备份','','outline')}</div>`}
   ${hasCopy?'<button class="subbtn" id="recoverPair">导出上次冲突前的两份记录</button>':''}
   <details><summary>换设备和离线使用</summary><p>在其他设备打开同一网址，用只允许访问 dayleaf-sync 的细粒度令牌和相同的同步密码连接。iPhone 或 iPad 可从 Safari 分享菜单添加到主屏幕，建议添加后再连接。</p><p>首次加载需要联网。离线时先保存在本机，联网并打开应用后重试。网页首次连接或两边出现冲突时，请先核对版本。</p></details>
   <details><summary>隐私与备份</summary><p>上传前使用 AES-GCM 在本机加密，私有仓库会保留历史密文。同步密码不会上传。浏览器内的工作数据和手动导出的备份是明文。请仅在信任的设备上使用，不要在聊天中发送令牌或密码。</p><p>勾选记住后，本机保留不可导出的密钥和加密令牌，同一网站的代码可以使用它们。断开不会清除工作数据。在公共设备上请不要启用。</p></details>
   ${link?'<div class="syncBtns">'+(sess?'<button class="subbtn" id="changeKey">更新令牌</button>':'')+'<button class="subbtn" id="forgetLink">断开此设备</button></div>':''}
   <small>Dayleaf · 1.0.0</small></div>`);
  const go=$('#syncGo');if(go)go.onclick=()=>{if(!hasKey)form();else{modal.close();run()}};
  if($('#changeKey'))$('#changeKey').onclick=form;
  if($('#forgetLink'))$('#forgetLink').onclick=disconnect;
  if($('#recoverPair'))$('#recoverPair').onclick=rescue;
  for(const b of $$('[data-resolution]'))b.onclick=()=>{
   if(!conflict||busy)return;
   const c=conflict;
   try{put(RECOVERY,{local:c.local,remote:c.remote,at:Date.now()})}catch(e){toast(explain(e));return}
   const side=b.dataset.resolution;
   confirmBox('确认合并记录？','冲突部分以'+(side==='remote'?'云端':'本机')+'为准。已留存两份副本，可在多端同步中导出。',()=>{
    modal.close();conflict=null;run({...c,side})
   },'确认并同步')
  }
 }


 function tabs(){
  if(!pendingTab||modal.open)return;
  pendingTab=false;
  try{
   const v=read(V2KEY);if(!v||!validSafe(v))throw Error();
   if(!M.same(M.normalized(S),M.normalized(v))){
    S=prepareFocus(v,nowDay);skipFocus=0;undo=null;swap=[];conflict=null;render();toast('已接收另一标签页的更改')
   }
  }catch{paint('需检查','另一标签页的数据无法读取。','warn')}
  if(sess)schedule()
 }
 function otherTab(e){
  if(e.key===SY&&read(SY)?.device!==link?.device){revision++;sess=null;conflict=null;link=read(SY);clearTimeout(queued);paint(link?'待解锁':'仅本机','','');return}
  if(e.key===V2KEY&&e.newValue){revision++;pendingTab=true;tabs()}
 }
 async function boot(){
  paint();
  window.addEventListener('online',()=>schedule(200));
  window.addEventListener('focus',()=>{if(!document.hidden)schedule(400)});
  window.addEventListener('offline',()=>{if(sess)paint('离线',messages.network,'wait')});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(100)});
  modal.addEventListener('close',()=>{
   if(modal.open)return;
   if($('#cloudSubmit'))modal.innerHTML='';
   tabs();if(sess&&!busy&&tone!=='warn')schedule()
  });
  document.addEventListener('focusout',e=>{if(e.target.id==='search')schedule()});
  if(!modeStore||memError){paint('保存失败',messages.quota,'warn');return}
  const cred=read(TRUST);
  if(!link||!cred||link.device!==cred.device)return;
  try{
   const device=link.device,key=await V.keyStore('get',device);
   if(!key||link?.device!==device)return;
   const token=await V.unlock(key,link.id,'device',cred.box);
   if(link?.device!==device)return;
   const {base,checked,sha,...cfg}=link;
   sess={cfg,key,api:V.github(token)};
   await run()
  }catch{paint('待解锁','请重新输入令牌和同步密码。','warn')}
 }
 return {changed,otherTab,panel,boot}
})();

render();setInterval(tick,1000);LeafCloud.boot();
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{toast('离线加载暂不可用，请保持联网')});
