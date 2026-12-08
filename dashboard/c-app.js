// Offline dashboard: loads window.RADAR (data.js), recomputes values via RadarModel.score (a-model.js)
// and break-even farm plans via RadarFarm.plan (b-farm.js), verifying exact agreement with board.json.
(()=>{
'use strict';
const D=window.RADAR,M=window.RadarModel,F=window.RadarFarm,$=id=>document.getElementById(id);
if(!D){$('title').textContent='No data yet: run main.ts to write data.js';return}
const cal=D.calibration,K=M.K,N=D.counts,cv=cal.cv;
D.rows.concat(D.live).forEach(p=>{p.category=p.category||'Other'});
const rows=D.rows.map(r=>{const s=M.score(r,cal);return{...r,s,plan:F.plan(r,D.playbooks,s)}});
const matched=rows.filter(r=>r.s.implied===r.implied_value_usd).length;
const payingCount=rows.filter(r=>r.plan.pays).length,watchPaying=rows.filter(r=>r.listing==='watchlist'&&r.plan.pays).length;
const sparseCount=rows.filter(r=>M.categoryOf(r,cal).n<K.cat_min).length;
const bySlug=Object.fromEntries(rows.map(r=>[r.slug,r])),comparables=D.live.filter(p=>p.comparable);

const usd=n=>n==null?'n/a':n>=1e9?`$${(n/1e9).toFixed(2)}B`:n>=1e6?`$${(n/1e6).toFixed(1)}M`:n>=1e3?`$${Math.round(n/1e3)}K`:`$${n<10?n.toFixed(2):Math.round(n)}`;
const short=v=>usd(v).replace(/\.0+(?=\D|$)/,''),times=n=>`× ${n.toFixed(2)}`,hours=m=>m<60?`${m}m`:`${(m/60).toFixed(1)}h`,pl=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const pct=n=>n==null?'n/a':Math.abs(n)<.05?'0.0%':`${n>0?'+':'−'}${Math.abs(n)>=1000?Math.round(Math.abs(n)).toLocaleString('en-US'):Math.abs(n).toFixed(1)}%`;
const tone=n=>n==null||Math.abs(n)<.05?'':n>0?'.up':'.down',age=d=>d==null?'undated':d<365?`${d}d`:`${(d/365).toFixed(1)}y`,fmtD=n=>`$${Math.round(n).toLocaleString('en-US')}`;
const chains=p=>{const c=p.chains.map(F.chainLabel);return c.length>2?`${c.slice(0,2).join(', ')} +${c.length-2}`:c.join(', ')||'unlisted'};
const isA=v=>v&&typeof v==='object'&&!Array.isArray(v)&&!(v instanceof Node);
function build(n,a){let i=1;if(isA(a[1])){const t=a[1];i=2;for(const k in t){const v=t[k];if(typeof v==='function')n.addEventListener(k,v);else if(v!=null&&v!==false)n.setAttribute(k,v)}}for(;i<a.length;i++)[].concat(a[i]).forEach(c=>{if(c!=null&&c!==false)n.append(c)});return n}
function el(t){const s=t.split('.'),n=document.createElement(s[0]);if(s[1])n.className=s.slice(1).join(' ').trim();return build(n,arguments)}
const SVG=document.querySelector('.brand svg').namespaceURI;
function sv(t){const s=t.split('.'),n=document.createElementNS(SVG,s[0]);if(s[1])n.setAttribute('class',s.slice(1).join(' '));return build(n,arguments)}
const kvRow=([k,v])=>el('tr',el('td',k),el('td.r',String(v))),dlItems=a=>a.map(([k,v,c,t])=>el('div',t?{title:t}:null,el('dt',k),el(c?`dd.${c}`:'dd',String(v))));
const state={tab:'board',q:'',category:'',chain:'',watch:'',pays:'',list:'',sort:'',dir:'',p:''};
const readHash=()=>{const h=new URLSearchParams(location.hash.slice(1));for(const k in state)state[k]=h.get(k)||'';if(!['board','live','method'].includes(state.tab))state.tab='board'};
const writeHash=p=>{const h=new URLSearchParams();for(const k in state)if(state[k]&&!(k==='tab'&&state[k]==='board'))h.set(k,state[k]);history[p?'pushState':'replaceState'](null,'',`#${h}`)};
const matches=p=>{
if(state.category&&p.category!==state.category||state.chain&&!p.chains.includes(state.chain))return false;
if(p.listing&&((state.watch&&p.listing!=='watchlist')||(state.list&&p.listing!==state.list)||(state.pays&&!p.plan.pays)))return false;
const q=state.q.trim().toLowerCase();
return !q||[p.name,p.slug,p.symbol,p.category,...p.chains,...p.chains.map(F.chainLabel)].join(' ').toLowerCase().includes(q);
};
const LISTING={watchlist:'On watchlist',early:'Below floor','off-list':'Has parent protocol'},maxValue=rows[0].s.implied;
const boardCols=[
['rank','#','asc',0,0,r=>r.rank,r=>el('td.rank',{title:`Rank if refitted (10–90%, ${K.boot_draws} draws): #${r.rank_low}–#${r.rank_high}`},String(r.rank),el('span.sub',`${r.rank_low}–${r.rank_high}`))],
['name','Protocol','asc',0,0,r=>r.name.toLowerCase(),r=>el('td.who',el('button',{type:'button'},r.name),r.listing==='watchlist'&&el('i.dot.on',{title:LISTING.watchlist,role:'img','aria-label':LISTING.watchlist}),r.listing==='off-list'&&el('span.tag',{title:LISTING['off-list']},'Has a parent'),r.family&&el('span.tag',{title:'Family token trades'},`${r.family} trades`),el('small',`${r.category} on ${chains(r)}`))],
['tvl','TVL','desc',1,0,r=>r.tvl_usd,r=>el('td.r',usd(r.tvl_usd))],
['growth','7d','desc',1,1,r=>r.change_7d,r=>el(`td.r.opt${tone(r.change_7d)}`,pct(r.change_7d))],
['age','Age','desc',1,1,r=>r.age_days,r=>el('td.r.opt',age(r.age_days))],
['value','Implied value','desc',1,0,r=>r.s.implied,r=>el('td',el('div.value',el('div.track',{'aria-hidden':'true'},el('i',{style:`width:${((r.s.implied/maxValue)*100).toFixed(1)}%`})),el('div',el('b',usd(r.s.implied)),el('span.sub',`${short(r.s.low)}–${short(r.s.high)}`))))],
['be','Breaks even at','asc',1,0,r=>r.plan.break_even,r=>el('td.r',r.plan.pays?[fmtD(r.plan.break_even),el('span.tag.pays','Pays'),el('span.sub',`cap ${fmtD(r.plan.limit)}`)]:[r.plan.break_even?fmtD(r.plan.break_even):'None',el('span.sub','Over cap')])],
['plan','Farm plan','desc',1,1,r=>r.plan.pays?r.plan.net:-1e6+r.plan.net,r=>el('td.r.opt',r.plan.pays?[`$${r.plan.capital} · $${r.plan.fees} fees`,el('span.sub.up',`+$${r.plan.net.toFixed(2)} net · ${r.plan.hold_days}d, ${hours(r.plan.minutes)}`)]:[`$${r.plan.capital} trial · $${r.plan.fees} fees`,el('span.sub',`Does not pay · ${r.plan.hold_days}d, ${hours(r.plan.minutes)}`)])],
];
const liveCols=[
['name','Protocol','asc',0,0,p=>p.name.toLowerCase(),p=>el('td.who',el('b',p.name),el('small',`${p.category} on ${chains(p)}`))],
['token','Token','asc',0,0,p=>p.symbol&&p.symbol.toLowerCase(),p=>el('td',p.symbol||'on record')],
['tvl','TVL','desc',1,0,p=>p.tvl_usd,p=>el('td.r',usd(p.tvl_usd))],
['growth','7d','desc',1,1,p=>p.change_7d,p=>el(`td.r.opt${tone(p.change_7d)}`,pct(p.change_7d))],
['mcap','Market cap','desc',1,0,p=>p.mcap_usd,p=>el('td.r',p.mcap_usd==null?'n/a':usd(p.mcap_usd))],
['ratio','Cap/TVL','desc',1,1,p=>p.mcap_usd==null?null:p.mcap_usd/p.tvl_usd,p=>el('td.r.opt',p.mcap_usd==null?'':(p.mcap_usd/p.tvl_usd).toFixed(2))],
['use','Trains','desc',0,1,p=>p.comparable?1:0,p=>el('td.opt',p.comparable?'Yes':'No')],
];

let order=[];
function drawTable(table,cols,list,fallback,onRow){
const col=cols.find(c=>c[0]===state.sort)||cols.find(c=>c[0]===fallback);
const dir=col[0]===state.sort&&state.dir?state.dir:col[2],sign=dir==='asc'?1:-1;
list=list.slice().sort((a,b)=>{const x=col[5](a),y=col[5](b);return x==null||y==null?(x==null)-(y==null):x<y?-sign:x>y?sign:a.slug<b.slug?-1:1});
if(onRow)order=list;
const head=el('tr',cols.map(c=>el(`th${c[3]?'.r':''}${c[4]?'.opt':''}`,{scope:'col','aria-sort':c===col?`${dir}ending`:null},
el('button',{type:'button','data-sort':c[0],click:()=>{state.dir=c===col?(dir==='asc'?'desc':'asc'):c[2];state.sort=c[0];draw();table.querySelector(`[data-sort=${c[0]}]`).focus()}},c[1]))));
const body=el('tbody',list.map(r=>el('tr',onRow?{'data-slug':r.slug,click:()=>onRow(r.slug),mouseenter:()=>heat(r.slug),mouseleave:()=>heat('')}:null,cols.map(c=>c[6](r)))));
table.replaceChildren(el('thead',head),body);table.hidden=!list.length;
}

function tip(e,name,lines){
const t=$('tip');t.replaceChildren(el('b',name),...lines);t.hidden=false;
const box=e.target.getBoundingClientRect(),x=e.clientX||box.left,y=e.clientY||box.top;
t.style.left=`${Math.max(8,Math.min(x+14,innerWidth-t.offsetWidth-8))}px`;
t.style.top=`${Math.max(8,Math.min(y+14,innerHeight-t.offsetHeight-8))}px`;
}
const untip=()=>{$('tip').hidden=true};
const heat=s=>{document.querySelectorAll('.hot').forEach(n=>n.classList.remove('hot'));if(s)document.querySelectorAll(`[data-slug="${s}"]`).forEach(n=>n.classList.add('hot'))};

const sectorIdx=p=>Math.max(0,M.SECTORS.findIndex(([n])=>n===p.s.sector));
function drawScope(){
const R=122,CX=158,CY=138,lo=Math.log(rows[rows.length-1].s.implied),hi=Math.log(maxValue),seen=[0,0,0,0,0,0];
const radius=v=>14+(R-18)*(hi-Math.log(v))/(hi-lo||1),at=(a,r)=>[CX+r*Math.sin(a),CY-r*Math.cos(a)];
const svg=sv('svg',{viewBox:'0 0 316 276',role:'group','aria-label':'Radar of ranked pre-token protocols.'},sv('circle.disc',{cx:CX,cy:CY,r:R}));
const rings=[];for(let e=Math.floor(Math.log10(maxValue));rings.length<4&&e>0;e--)[5,2,1].forEach(m=>{const v=m*10**e;if(v<maxValue*.8&&Math.log(v)>lo&&rings.length<4)rings.push(v)});
rings.forEach(v=>svg.append(sv('circle.grid',{cx:CX,cy:CY,r:radius(v)})));
M.SECTORS.forEach((s,i)=>{const a=i*Math.PI/3,p=at(a,R),q=at(a+Math.PI/6,R+10),t=((a+Math.PI/6)*180)/Math.PI;
svg.append(sv('path.grid',{d:`M${CX} ${CY}L${p.join(' ')}`}),sv('text',{x:q[0],y:q[1],'text-anchor':'middle','dominant-baseline':'middle',transform:`rotate(${t>90&&t<270?t-180:t} ${q.join(' ')})`},s[0]))});
rows.map(r=>{
const k=sectorIdx(r),turn=((seen[k]++*.618034)+.5)%1,p=at(((k+.07+.86*turn)*Math.PI)/3,radius(r.s.implied));
const show=matches(r),size=2.3+Math.max(0,Math.log10(r.tvl_usd/5e6))*1.3;
const dot=sv(`circle.pt${r.listing==='watchlist'?'.on':''}${show?'':'.off'}`,{cx:p[0],cy:p[1],r:size,'data-slug':r.slug});
return{on:r.listing==='watchlist',nodes:[dot,show&&sv('circle.hit',{cx:p[0],cy:p[1],r:Math.max(7,size+2),click:()=>{untip();open(r.slug)},mouseleave:()=>{untip();heat('')},
mousemove:e=>{heat(r.slug);tip(e,r.name,[`#${r.rank} (refit ${r.rank_low}–${r.rank_high}) · ${usd(r.s.implied)}`,el('br'),`${r.plan.pays?`Breaks even ${fmtD(r.plan.break_even)}`:`Over cap (${r.plan.break_even?fmtD(r.plan.break_even):'none'})`} · ${usd(r.tvl_usd)} TVL`])}})]};
}).sort((a,b)=>a.on-b.on).forEach(d=>build(svg,[0,d.nodes]));
rings.forEach(v=>svg.append(sv('text.halo',{x:CX-4,y:CY-radius(v)-2,'text-anchor':'end'},short(v))));
$('scope').replaceChildren(svg);
}

const span=l=>[Math.log(Math.min(...l)*.75),Math.log(Math.max(...l)*1.4)];
const xs=span(comparables.concat(rows).map(p=>p.tvl_usd)),ys=span(comparables.map(p=>p.mcap_usd).concat(rows.map(r=>r.s.implied)));
const decades=(rng,by)=>{const out=[];for(let e=Math.ceil(rng[0]/Math.LN10);e*Math.LN10<rng[1];e++)if(e%by===(by>1?1:0))out.push(10**e);return out};

function fitChart(mark,H){
const W=440,L=44,B=H-28,[x0,x1]=xs,[y0,y1]=ys;
const X=v=>L+((W-L-8)*(Math.log(v)-x0))/(x1-x0),Y=v=>Math.max(6,Math.min(B,B-((B-22)*(Math.log(v)-y0))/(y1-y0)));
const line=f=>[Math.exp(x0),Math.exp(x1)].map(t=>`${X(t)} ${Y(M.curve(t,cal)*f)}`);
const svg=sv('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':`${comparables.length} live comparables vs Huber curve.`});
decades(ys,2).forEach(v=>svg.append(sv('path.grid',{d:`M${L} ${Y(v)}H${W-8}`}),sv('text',{x:L-6,y:Y(v)+4,'text-anchor':'end'},short(v))));
decades(xs,1).forEach(v=>svg.append(sv('text',{x:X(v),y:B+14,'text-anchor':'middle'},short(v))));
svg.append(sv('text',{x:W-8,y:H-1,'text-anchor':'end'},'TVL, log'),sv('text',{x:L+4,y:12},'Market cap, log'),sv('path.band',{d:`M${line(cal.band_high).join('L')}L${line(cal.band_low).reverse().join('L')}Z`}));
comparables.forEach(p=>svg.append(sv('circle.pt',{cx:X(p.tvl_usd),cy:Y(p.mcap_usd),r:3.8,opacity:mark&&p.category!==mark.category?.35:1}),
sv('circle.hit',{cx:X(p.tvl_usd),cy:Y(p.mcap_usd),r:9,mouseleave:untip,mousemove:e=>tip(e,p.name+(p.symbol?` (${p.symbol})`:''),[`${usd(p.mcap_usd)} cap · ${usd(p.tvl_usd)} TVL`,el('br'),p.category])})));
svg.append(sv('path.curve',{d:`M${line(1).join('L')}`}));
if(mark){const mx=X(mark.tvl_usd),my=Y(mark.s.implied),left=mx>W*.58;
svg.append(sv('path.whisker',{d:`M${mx} ${Y(mark.s.high)}V${Y(mark.s.low)}`}),sv('circle.pt.on.mark',{cx:mx,cy:my,r:5.5}),
sv('text.lab.halo',{x:mx+(left?-10:10),y:my+(my>B-22?-10:16),'text-anchor':left?'end':'start'},mark.name))}
return svg;
}

const dialog=$('detail');let pushed=false;
function open(slug){
const r=bySlug[slug],fresh=!dialog.open&&state.p!==slug;if(!r){state.p='';return}
state.p=slug;writeHash(fresh);pushed=pushed||fresh;
const s=r.s,c=M.categoryOf(r,cal),plan=r.plan,at=order.indexOf(r);
const navBtn=(by,lb)=>{const to=order[at+by];return el('button.plain',{type:'button',disabled:at<0||!to?'':null,click:()=>open(to.slug)},lb)};
const sameCat=comparables.filter(p=>p.category===r.category),alike=sameCat.length>=K.cat_min;
const near=(alike?sameCat:comparables).slice().sort((a,b)=>Math.abs(Math.log(a.tvl_usd/r.tvl_usd))-Math.abs(Math.log(b.tvl_usd/r.tvl_usd))).slice(0,3);
const dropMid=(s.per_1k*plan.capital)/1000,dropLow=(dropMid*s.low)/s.implied,gain=dropMid-plan.fees;
const bRow=(t,sub,v)=>el('tr',el('td',t,el('small',sub)),el('td.r',v));
const chTxt=r.chains.length>5?`${r.chains.slice(0,5).map(F.chainLabel).join(', ')} +${r.chains.length-5}`:r.chains.map(F.chainLabel).join(', ');
const ageSub=r.age_days==null?`Undated (fitted, β=${cal.huber.beta[3].toFixed(2)})`:`${age(r.age_days)} vs ${age(cal.stats.med_age)} med (floor ${Math.round(cal.stats.min_age)}d, β=${cal.huber.beta[2].toFixed(2)})`;
const grSub=r.change_7d==null?'Unreported (neutral × 1.00)':`${pct(r.change_7d)} vs ${pct(cal.stats.med_growth)} live med (stated ±20% tilt)`;

dialog.replaceChildren(
el('div.d-head',el('div',el('h2',{id:'detail-title',tabindex:-1,autofocus:''},r.name),
el('p',`Rank #${r.rank}/${rows.length} (if refitted: #${r.rank_low}–#${r.rank_high}). ${r.category} (${s.sector}) on ${chTxt}. ${LISTING[r.listing]}.`)),
navBtn(-1,'Previous'),navBtn(1,'Next'),el('button.plain',{type:'button',click:()=>dialog.close()},'Close')),
el('div.d-body',
el('section',el('h3','Implied valuation'),
el('div.big',el('strong',usd(s.implied)),el('span',`50% LOO range: ${usd(s.low)}–${usd(s.high)} · 80%: ${short(s.p10)}–${short(s.p90)}`)),
el('dl.pills',dlItems([
['Rank if refitted',`#${r.rank_low}–#${r.rank_high}`,'',`10–90% across ${K.boot_draws} refits; refit stability only`],
[`Peer odds ≥ ${short(cal.peer_median_usd)}`,`${Math.round(s.peer_odds*100)}%`,'','Platt P(cap ≥ live median | token trades); not an issuance forecast'],
['Breaks even at',plan.break_even?fmtD(plan.break_even):'None',plan.pays?'up':'','Smallest capital clearing real fees under 10% scenario'],
])),
r.family&&el('p.warn',`Same family records ${r.family}; a separate token may never issue.`),
r.listing==='off-list'&&el('p.warn','Off watchlist (parent protocol); value may accrue to parent.'),
el('table.build',el('thead',el('tr',el('th','Itemised calculation'),el('th.r','Contribution'))),
el('tbody',
bRow('Size curve (TVL)',`${usd(r.tvl_usd)} TVL (${usd(cal.at_100m_usd)} × (TVL/$100M)^${cal.exponent.toFixed(3)})`,usd(s.curve_usd)),
bRow(`Category (${s.sector})`,c.n>=K.cat_min?`${pl(c.n,'live peer')} in ${r.category}, shrunk to ${s.sector}`:`Sparse (${c.n} live); inherits ${s.sector} factor`,times(s.category)),
bRow('7-day growth (judgement)',grSub,times(s.growth)),
bRow('Age on record (fitted)',ageSub,times(s.age)),
bRow('Chains deployed (fitted)',`${pl(r.chains.length,'chain')} (log₂=${Math.log2(Math.max(1,r.chains.length)).toFixed(2)}, β=${cal.huber.beta[4].toFixed(2)})`,times(s.chains))),
el('tfoot',el('tr',el('td','Implied value',el('small','Product of all five factors (displayed factors rounded)')),el('td.r',usd(s.implied))))),
el('p.check',`Recomputed live: $${s.implied.toLocaleString('en-US')}${s.implied===r.implied_value_usd?' — matches board.json.':` (board: $${r.implied_value_usd.toLocaleString('en-US')})`}`),
el('h3','Closest trading peers'),
el('p.note',`${alike?`Nearest in ${r.category}: `:'Nearest overall: '}${near.map(p=>`${p.name} (${usd(p.tvl_usd)} TVL, ${usd(p.mcap_usd)} cap)`).join('; ')}.`),
el('div.fit',fitChart(r,172))),
el('section',el('h3',`Farm plan on ${plan.chain} `,el(`span.tag.${plan.pays?'pays':'trial'}`,plan.pays?'Pays at this size':'Does not pay at this size')),
el('dl.totals',dlItems([['Capital (at risk)',fmtD(plan.capital)],['Fees (budget)',`$${plan.fees}`],['Hands-on',hours(plan.minutes)],['Hold',`${plan.hold_days}d`]])),
el('p.plan-box',el('b','Break-even sizing: '),plan.why),
el('ol.steps',plan.steps.map(t=>el('li',el('b',t.title),el('div',t.text),el('span','Cost: ',el('em',t.cost),'. Time: ',el('em',t.time),'.')))),
el('div.pays',el('h3','10% pro-rata scenario & principal risk'),
`At ${usd(s.implied)} and an assumed 10% pro-rata share, ${fmtD(plan.capital)} yields ~${dropMid<100?`$${dropMid.toFixed(2)}`:usd(dropMid)} (${dropLow<100?`$${dropLow.toFixed(2)}`:usd(dropLow)} at 50%-low) vs $${plan.fees} fees: ${gain>=0?`ahead by $${gain.toFixed(2)}`:`behind by $${(-gain).toFixed(2)}`}. Margins are modest for ${hours(plan.minutes)} of work, and the full ${fmtD(plan.capital)} deposit carries smart-contract, depeg and exit risk. Scenario only; not advice.`))));
if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
dialog.addEventListener('close',()=>{untip();state.p='';if(pushed){pushed=false;history.back()}else writeHash()});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});

const equation=()=>el('p.equation',el('b','V'),` = ${usd(cal.at_100m_usd)} × (TVL/$100M)`,el('sup',cal.exponent.toFixed(3)),' × cat × growth × age × chains');
const terms=()=>el('dl.terms',dlItems([
['Size curve',`Huber fit (δ=1.345·MAD, L2) on ${cal.comparables} live tokens`],
['Category',`Shrunk toward sector medians (${sparseCount}/${rows.length} sparse inherit sector)`],
['Growth',`Stated ±20% positive tilt vs ${pct(cal.stats.med_growth)} live median (judgement)`],
['Age & chains',`Fitted; older pre-token protocols score lower (floor ${Math.round(cal.stats.min_age)}d)`],
['Ranges',`LOO 50% (${cal.band_low}×–${cal.band_high}×) & 80%; rank range is refit stability only`],
]));

function method(){
const mRow=(n,m,hl,noRho)=>el(hl?'tr.hl':'tr',el('td',n),...[`${m.miss_x.toFixed(2)}×`,m.mae.toFixed(3),m.rmse.toFixed(3),m.r2.toFixed(3),noRho?'n/a':m.spearman.toFixed(3)].map(v=>el('td.r',v)));
$('view-method').replaceChildren(
el('h2','What the model estimates'),
el('p',`Implied value prices each pre-token protocol like the ${cal.comparables} live comparables. Peer odds (in detail view) estimate P(cap ≥ ${short(cal.peer_median_usd)} | token trades) via Platt scaling — a monotonic re-expression of implied value, never an issuance forecast.`),
el('h2','Value model (radar-5)'),equation(),terms(),
el('p',`Growth is a stated positive judgement (±20% cap via tanh), not a fitted slope; 88 tokens neither support nor contradict a small positive tilt. Age is fitted and lowers value the longer a protocol runs without a token (floor ${Math.round(cal.stats.min_age)}d; undated uses a fitted indicator). ${sparseCount}/${rows.length} rows sit in sparse categories (<3 live) and inherit their sector directly (e.g. Derivatives & Prediction Market inherit Trading directly, above Dexs after shrinkage).`),
el('h2',`Out-of-sample CV (n = ${cal.comparables})`),
el('p','Coefficients, medians, category/sector factors, LOO ranges and Platt parameters are refitted in every fold. Settings were chosen on the same 88 tokens, so fixed-setting CV slightly flatters error; nested 8×5-fold selection yields ~3.0× miss (~3.1× across the round-1 ensemble family).'),
el('table',el('thead',el('tr',['Model','Miss','MAE','RMSE','R²','Spearman'].map((t,i)=>el(i?'th.r':'th',t)))),
el('tbody',mRow('Constant median cap (LOO)',cv.const_loo,0,1),mRow('Constant median cap (5×5 CV)',cv.const_5x5,0,1),mRow('Flat mcap / TVL (LOO)',cv.flat_loo),mRow('Huber + growth tilt (LOO)',cv.huber_loo,1),mRow('Huber + growth tilt (5×5 CV)',cv.huber_5x5,1))),
el('h2','Uncertainty & peer odds (5×5 CV)'),
el('table',el('tbody',[
['50% LOO range coverage',`${(cv.cov50*100).toFixed(1)}% (${cal.band_low}×–${cal.band_high}×; empirical quantiles, not formal conformal)`],
['80% LOO range coverage',`${(cv.cov80*100).toFixed(1)}% (${cal.band_p10}×–${cal.band_p90}×)`],
['Rank if refitted (10–90%)',`${K.boot_draws} seeded resamples — refit stability only; token-level noise widens #1 to ~5–130`],
['Platt peer odds Brier & ECE',`${cv.brier.toFixed(4)} vs ${cv.brier_base.toFixed(4)} base · ECE ${cv.ece.toFixed(4)}`],
['Platt peer odds ROC-AUC',`${cv.auc.toFixed(3)} (LOO 90% CI ${cv.auc_ci[0].toFixed(2)}–${cv.auc_ci[1].toFixed(2)}; conditional on trading)`],
].map(kvRow))),
el('h2','Break-even pro-rata farm planner'),
el('p',`6 or 7 concrete, costed steps per protocol. Under an assumed 10% pro-rata share (rate = 0.10 × implied / TVL) and limit min($1,000, 0.1% TVL) halved under 180d, real step fees are tested from $100 to limit in $50 steps. Paying rows (${payingCount}/${rows.length}; ${watchPaying}/${N.watchlist} watchlist) size to the first paying step ≥2× break-even (else largest paying step). Others show "Does not pay at this size", real break-even and a $100 trial. The full deposit is at risk (smart-contract, depeg or exit loss), margins are modest for 1–2h of work, and fees are budgets. Not advice.`),
el('h2','Eligibility & verification'),
el('table',el('tbody',[
['Snapshot protocols',N.protocols],['Live tokens (Token trades tab)',`−${N.live}`],
['Bridges, wrappers, CEXs, staking & versioned',`−${N.product}`],['Same-family live token',`−${N.family}`],
[`Ranked (${N.watchlist_covered}/${N.watchlist} watchlist, ${N.early} early, ${N.off_list} off-list)`,N.ranked],
].map(kvRow))),
el('p',`Recomputed ${matched}/${rows.length} rows on load — exact match with board.json.`));
}

const tally=(l,pick)=>{const n={};l.forEach(p=>[].concat(pick(p)||[]).forEach(k=>{n[k]=(n[k]||0)+1}));return n};
function fillFilters(){
const list=state.tab==='live'?D.live:rows;
[['category','All categories',p=>p.category],['chain','All chains',p=>p.chains]].forEach(([id,all,pick])=>{
const n=tally(list,pick),keys=Object.keys(n).sort((a,b)=>n[b]-n[a]||(a<b?-1:1));
if(state[id]&&!n[state[id]]){keys.unshift(state[id]);n[state[id]]=0}
$(id).replaceChildren(el('option',{value:''},all),...keys.map(k=>el('option',{value:k},`${id==='chain'?F.chainLabel(k).replace(/^the /,''):k} (${n[k]})`)));
$(id).value=state[id];
});
if($('q').value!==state.q)$('q').value=state.q;
$('watch').checked=!!state.watch;$('pays').checked=!!state.pays;$('list').value=state.watch?'watchlist':state.list;
}

const draw=()=>{
writeHash();
document.querySelectorAll('[data-tab]').forEach(b=>b.dataset.tab===state.tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
['board','live','method'].forEach(t=>{$(`view-${t}`).hidden=t!==state.tab});
$('filters').hidden=document.querySelector('.intro').hidden=state.tab==='method';
$('watch-label').hidden=$('pays-label').hidden=$('list-label').hidden=state.tab!=='board';
$('clear').disabled=!(state.q||state.category||state.chain||(state.tab==='board'&&(state.watch||state.pays||state.list)));
if(state.tab==='method')return;
fillFilters();
const all=state.tab==='live'?D.live:rows,shown=all.filter(matches);
$('count').textContent=shown.length===all.length?`All ${all.length} shown`:`${shown.length} of ${all.length} shown`;
$(`${state.tab}-empty`).hidden=shown.length>0;
if(state.tab==='live')drawTable($('live-table'),liveCols,shown,'mcap');
else{drawTable($('board-table'),boardCols,shown,'value',open);drawScope()}
};

const go=()=>{
const live=state.tab==='live';
$('title').textContent=live?'Protocols with a live token on record':`${N.ranked} pre-token protocols ranked by implied value`;
$('lede').textContent=live?`Kept off the ranking. The ${cal.comparables} non-product tokens with a market cap fit the Huber size curve and category factors.`
:`What each token would be worth if priced like the ${cal.comparables} that already trade, and what it costs to farm.`;
draw();
};

$('stamp').textContent=`DefiLlama snapshot, ${new Date(`${D.as_of}T00:00:00Z`).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}`;
$('n-board').textContent=N.ranked;$('n-live').textContent=N.live;
build($('stats'),[0,dlItems([['Watchlist',`${N.watchlist_covered} of ${N.watchlist}`],['Pre-token TVL',usd(rows.reduce((t,r)=>t+r.tvl_usd,0))],['5-fold miss (vs const)',`${cv.huber_5x5.miss_x.toFixed(2)}× vs ${cv.const_5x5.miss_x.toFixed(2)}×`,'hi'],['Plans that pay',`${payingCount} of ${rows.length}`]])]);
build($('formula'),[0,el('h2','Value model & CV'),equation(),el('dl.cv-strip',dlItems([['5-fold miss',`${cv.huber_5x5.miss_x.toFixed(2)}×`],['Constant guess',`${cv.const_5x5.miss_x.toFixed(2)}×`],['50% range cov',`${(cv.cov50*100).toFixed(1)}%`]])),terms()]);
$('fit-note').textContent=`${cal.comparables} live comparables; amber band is the 50% leave-one-out range (${cal.band_low}×–${cal.band_high}×).`;
$('fit-chart').append(fitChart(null,290));
const used=tally(rows,r=>r.category);
build($('factor-table'),[0,el('thead',el('tr',el('th','Category (sector)'),el('th.r','Live · Factor'))),
el('tbody',Object.keys(cal.categories).filter(k=>used[k]).sort((a,b)=>cal.categories[b].factor-cal.categories[a].factor).map(k=>kvRow([`${k} (${cal.categories[k].sector})`,`${cal.categories[k].n} · ${times(cal.categories[k].factor)}`])))]);
method();

const setList=v=>{state.watch=v==='watchlist'?'1':'';state.list=state.watch?'':v};
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{state.tab=b.dataset.tab;state.sort=state.dir='';go()}));
$('q').oninput=()=>{state.q=$('q').value;draw()};
['category','chain','list'].forEach(k=>{$(k).onchange=()=>{state[k]=$(k).value;if(k==='list')setList(state[k]);draw()}});
$('watch').onchange=()=>{setList($('watch').checked?'watchlist':'');draw()};
$('pays').onchange=()=>{state.pays=$('pays').checked?'1':'';draw()};
$('clear').onclick=()=>{state.q=state.category=state.chain=state.watch=state.pays=state.list='';draw();$('q').focus()};
document.querySelector('.skip').onclick=e=>{e.preventDefault();$('main').focus()};
$('filters').onsubmit=e=>e.preventDefault();
let drawn='';
const fromHash=()=>{const before=drawn&&JSON.stringify({...state,p:''});readHash();if(before!==JSON.stringify({...state,p:''}))go();drawn='1';if(state.p)open(state.p);else{pushed=false;if(dialog.open)dialog.close()}};
window.onhashchange=fromHash;fromHash();
})();
