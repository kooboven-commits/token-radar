// Offline dashboard: recomputes values, odds (a-model.js) and farm plans (b-farm.js) from data.js;
// checks exact agreement with board.json.
(()=>{
'use strict';
const D=window.RADAR,M=window.RadarModel,F=window.RadarFarm,doc=document,$=id=>doc.getElementById(id),qsa=s=>doc.querySelectorAll(s);
if(!D){$('title').textContent='No data yet: run main.ts to write data.js';return}
const cal=D.calibration,K=M.K,N=D.counts,cv=cal.cv,O=D.odds_cv,isW=r=>r.listing==='watchlist';
D.rows.concat(D.live).forEach(p=>{p.category=p.category||'Other'});
const rows=D.rows.map(r=>{const s=M.score(r,cal);return{...r,s,plan:F.plan(r,D.playbooks,s)}});
const matched=rows.filter(r=>r.s.implied===r.implied_value_usd).length;
const payRows=rows.filter(r=>r.plan.pays),payingCount=payRows.length,cleanPay=payRows.filter(r=>r.eligible),cleanPaying=cleanPay.length,watchPaying=payRows.filter(isW).length;
const medNet=M.quantile(payRows.map(r=>r.plan.net),0.5),cleanBeat=cleanPay.filter(r=>r.plan.beats_tbill),beatHour=M.quantile(cleanBeat.map(r=>r.plan.per_hour),0.5),lowPay=payRows.filter(r=>(r.s.low*K.drop_share/r.tvl_usd)*r.plan.capital>=r.plan.fees).length;
const missCut=Math.round((1-cv.huber_5x5.miss_x/cv.const_5x5.miss_x)*100),qSpread=(cv.top_q_med_usd/(cv.bot_q_med_usd||1)).toFixed(1);
const bySlug=Object.fromEntries(rows.map(r=>[r.slug,r])),comparables=D.live.filter(p=>p.comparable);

const f1=n=>n.toFixed(1),f2=n=>n.toFixed(2),f3=n=>n.toFixed(3),f4=n=>n.toFixed(4);
const usd=n=>n==null?'n/a':n>=1e9?`$${f2(n/1e9)}B`:n>=1e6?`$${f1(n/1e6)}M`:n>=1e3?`$${Math.round(n/1e3)}K`:`$${n<10?f2(n):Math.round(n)}`;
const short=v=>usd(v).replace(/\.0+(?=\D|$)/,''),times=n=>`× ${f2(n)}`,hours=m=>m<60?`${m}m`:`${f1(m/60)}h`,pl=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const num=n=>Math.round(n).toLocaleString('en-US'),fmtD=n=>`$${num(n)}`,dUsd=v=>v<100?`$${f2(v)}`:usd(v);
const pct=n=>n==null?'n/a':Math.abs(n)<.05?'0.0%':`${n>0?'+':'−'}${Math.abs(n)>=1000?num(Math.abs(n)):f1(Math.abs(n))}%`;
const tone=n=>n==null||Math.abs(n)<.05?'':n>0?'.up':'.down',age=d=>d==null?'undated':d<365?`${d}d`:`${f1(d/365)}y`;
const chains=p=>{const c=p.chains.map(F.chainLabel);return c.length>2?`${c.slice(0,2).join(', ')} +${c.length-2}`:c.join(', ')||'unlisted'};
const isA=v=>v&&typeof v==='object'&&!Array.isArray(v)&&!(v instanceof Node);
function build(n,a){let i=1;if(isA(a[1])){const t=a[1];i=2;for(const k in t){const v=t[k];if(typeof v==='function')n.addEventListener(k,v);else if(v!=null&&v!==false)n.setAttribute(k,v)}}for(;i<a.length;i++)[].concat(a[i]).forEach(c=>{if(c!=null&&c!==false)n.append(c)});return n}
function el(t){const s=t.split('.'),n=doc.createElement(s[0]);if(s[1])n.className=s.slice(1).join(' ').trim();return build(n,arguments)}
const SVG=doc.querySelector('.brand svg').namespaceURI;
function sv(t){const s=t.split('.'),n=doc.createElementNS(SVG,s[0]);if(s[1])n.setAttribute('class',s.slice(1).join(' '));return build(n,arguments)}
const kvRow=([k,v])=>el('tr',el('td',k),el('td.r',String(v))),dlItems=a=>a.map(([k,v,c,t])=>el('div',t?{title:t}:null,el('dt',k),el(c?`dd.${c}`:'dd',String(v))));
let drawn='';
const state={tab:'board',q:'',category:'',chain:'',clean:'',watch:'',pays:'',list:'',sort:'',dir:'',p:''};
const readHash=()=>{const raw=location.hash.slice(1),h=new URLSearchParams(raw);for(const k in state)state[k]=h.get(k)||'';if(!drawn&&!raw)state.clean='1';if(state.list==='clean'){state.clean='1';state.list=''}if(!['board','live','method'].includes(state.tab))state.tab='board'};
const writeHash=p=>{const h=new URLSearchParams();for(const k in state)if(state[k]&&!(k==='tab'&&state[k]==='board'))h.set(k,state[k]);history[p?'pushState':'replaceState'](null,'',`#${h}`)};
const matches=p=>{
if(state.category&&p.category!==state.category||state.chain&&!p.chains.includes(state.chain))return false;
if(p.listing&&((state.clean&&!p.eligible)||(state.watch&&!isW(p))||(state.list&&p.listing!==state.list)||(state.pays&&!p.plan.pays)))return false;
const q=state.q.trim().toLowerCase();
return !q||[p.name,p.slug,p.symbol,p.category,...p.chains,...p.chains.map(F.chainLabel)].join(' ').toLowerCase().includes(q);
};
const LISTING={watchlist:'On watchlist',early:'Below floor','off-list':'Has parent protocol'},maxValue=rows[0].s.implied;
const badges=r=>[isW(r)&&el('i.dot.on',{title:LISTING.watchlist,role:'img','aria-label':LISTING.watchlist}),r.flag&&el('span.tag.flag',{title:r.flag_reason},r.flag)];
const boardCols=[
['rank','#','asc',0,0,r=>r.rank,r=>el('td.rank',{title:`Rank stability (10–90% across ${K.boot_draws} refits): #${r.rank_low}–#${r.rank_high}`},r.rank,el('span.sub',`${r.rank_low}–${r.rank_high}`))],
['name','Protocol','asc',0,0,r=>r.name.toLowerCase(),r=>el('td.who',el('button',{type:'button'},r.name),badges(r),el('small',`${r.category} on ${chains(r)}`))],
['tvl','TVL','desc',1,0,r=>r.tvl_usd,r=>el('td.r',usd(r.tvl_usd))],
['growth','7d','desc',1,1,r=>r.change_7d,r=>el(`td.r.opt${tone(r.change_7d)}`,pct(r.change_7d))],
['age','Age','desc',1,1,r=>r.age_days,r=>el('td.r.opt',age(r.age_days))],
['value','Implied value','desc',1,0,r=>r.s.implied,r=>el('td',el('div.value',el('div.track',{'aria-hidden':'true'},el('i',{style:`width:${f1((r.s.implied/maxValue)*100)}%`})),el('div',el('b',usd(r.s.implied)),el('span.sub',`${short(r.s.low)}–${short(r.s.high)}`))))],
['odds','Token odds','desc',1,0,r=>r.s.token_odds,r=>el('td.r',{title:'Peer token-on-record odds (readiness index, not a launch forecast)'},`${Math.round(r.s.token_odds*100)}%`,el('span.sub',`×value #${r.odds_weighted_rank}`))],
['be','Breaks even at','asc',1,0,r=>r.plan.break_even,r=>{const p=r.plan;return el('td.r',p.pays?[fmtD(p.break_even),el('span.tag.pays','Pays'),el('span.sub',`cap ${fmtD(p.limit)}`)]:p.break_even?[fmtD(p.break_even),el('span.sub',`above ${fmtD(p.limit)} cap`)]:['Points only',el('span.sub','fee > 10% yield')])}],
['plan','Farm plan','desc',1,1,r=>r.plan.pays?r.plan.net:-1e6+r.plan.net,r=>{const p=r.plan,sub=`$${p.capital} probe (−$${f2(Math.abs(p.net))}) · ${p.hold_days}d`;return el('td.r.opt',p.pays?[`${fmtD(p.capital)} · +$${f2(p.net)} net`,el(`span.sub${p.beats_tbill?'.up':''}`,p.beats_tbill?`$${f2(p.per_hour)}/h over T-bill`:'under T-bill')]:[p.break_even?`Needs ${fmtD(p.break_even)}+ · $${p.fees} fee`:`Points probe · $${p.fees} fee`,el('span.sub',sub)])}],
];
const liveCols=[
['name','Protocol','asc',0,0,p=>p.name.toLowerCase(),p=>el('td.who',el('b',p.name),el('small',`${p.category} on ${chains(p)}`))],
['token','Token','asc',0,0,p=>p.symbol&&p.symbol.toLowerCase(),p=>el('td',p.symbol||'on record')],
['tvl','TVL','desc',1,0,p=>p.tvl_usd,p=>el('td.r',usd(p.tvl_usd))],
['growth','7d','desc',1,1,p=>p.change_7d,p=>el(`td.r.opt${tone(p.change_7d)}`,pct(p.change_7d))],
['mcap','Market cap','desc',1,0,p=>p.mcap_usd,p=>el('td.r',p.mcap_usd==null?'n/a':usd(p.mcap_usd))],
['ratio','Cap/TVL','desc',1,1,p=>p.mcap_usd==null?null:p.mcap_usd/p.tvl_usd,p=>el('td.r.opt',p.mcap_usd==null?'':f2(p.mcap_usd/p.tvl_usd))],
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
const body=el('tbody',list.map(r=>el('tr',onRow?{'data-slug':r.slug,class:r.eligible?null:'flagged',click:()=>onRow(r.slug),mouseenter:()=>heat(r.slug),mouseleave:()=>heat('')}:null,cols.map(c=>c[6](r)))));
table.replaceChildren(el('thead',head),body);table.hidden=!list.length;
}

function tip(e,name,lines){
const t=$('tip');t.replaceChildren(el('b',name),...lines);t.hidden=false;
const box=e.target.getBoundingClientRect(),x=e.clientX||box.left,y=e.clientY||box.top;
t.style.left=`${Math.max(8,Math.min(x+14,innerWidth-t.offsetWidth-8))}px`;
t.style.top=`${Math.max(8,Math.min(y+14,innerHeight-t.offsetHeight-8))}px`;
}
const untip=()=>{$('tip').hidden=true};
const heat=s=>{qsa('.hot').forEach(n=>n.classList.remove('hot'));if(s)qsa(`[data-slug="${s}"]`).forEach(n=>n.classList.add('hot'))};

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
const show=matches(r),size=2.3+Math.max(0,Math.log10(r.tvl_usd/5e6))*1.3,on=isW(r),pl=r.plan;
const dot=sv(`circle.pt${on?'.on':''}${show?'':'.off'}`,{cx:p[0],cy:p[1],r:size,'data-slug':r.slug});
return{on,nodes:[dot,show&&sv('circle.hit',{cx:p[0],cy:p[1],r:Math.max(7,size+2),click:()=>{untip();open(r.slug)},mouseleave:()=>{untip();heat('')},
mousemove:e=>{heat(r.slug);tip(e,r.name,[`#${r.rank} (stability ${r.rank_low}–${r.rank_high}) · ${usd(r.s.implied)}`,el('br'),`${pl.pays?`Pays from ${fmtD(pl.break_even)}`:pl.break_even?`Needs ${fmtD(pl.break_even)} to break even`:'Points/activity probe'} · ${usd(r.tvl_usd)} TVL`])}})]};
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
const s=r.s,sec=cal.sectors[s.sector]||{n:0,factor:1},p=r.plan,at=order.indexOf(r);
const navBtn=(by,lb)=>{const to=order[at+by];return el('button.plain',{type:'button',disabled:at<0||!to?'':null,click:()=>open(to.slug)},lb)};
const sameCat=comparables.filter(x=>x.category===r.category),alike=sameCat.length>=K.cat_min;
const near=(alike?sameCat:comparables).slice().sort((a,b)=>Math.abs(Math.log(a.tvl_usd/r.tvl_usd))-Math.abs(Math.log(b.tvl_usd/r.tvl_usd))).slice(0,3);
const dropMid=(s.per_1k*p.capital)/1000,dropLow=(dropMid*s.low)/s.implied,gain=dropMid-p.fees;
const bRow=(t,sub,v)=>el('tr',el('td',t,el('small',sub)),el('td.r',v));
const chTxt=r.chains.length>5?`${r.chains.slice(0,5).map(F.chainLabel).join(', ')} +${r.chains.length-5}`:r.chains.map(F.chainLabel).join(', ');
const ageSub=r.age_days==null?'Undated (fitted)':`${age(r.age_days)} vs ${age(cal.stats.med_age)} live med (floor ${Math.round(cal.stats.min_age)}d)`;
const grSub=r.change_7d==null?'Unreported (× 1.00)':`${pct(r.change_7d)} vs ${pct(cal.stats.med_growth)} live med (±20% tilt)`;

dialog.replaceChildren(
el('div.d-head',el('div',el('h2',{id:'detail-title',tabindex:-1,autofocus:''},r.name),
el('p',`Rank #${r.rank}/${rows.length} (refit stability #${r.rank_low}–#${r.rank_high}; odds-weighted #${r.odds_weighted_rank}). ${r.category} (${s.sector}) on ${chTxt}. ${LISTING[r.listing]}.`)),
navBtn(-1,'Previous'),navBtn(1,'Next'),el('button.plain',{type:'button',click:()=>dialog.close()},'Close')),
el('div.d-body',
el('section',el('h3','Implied valuation'),
el('div.big',el('strong',usd(s.implied)),el('span',{title:'Held-out LOO error bands across live comparables'},`50% range: ${usd(s.low)}–${usd(s.high)} · 80%: ${short(s.p10)}–${short(s.p90)}`)),
el('dl.pills',dlItems([
['Rank stability',`#${r.rank_low}–#${r.rank_high}`,'',`10–90% rank across ${K.boot_draws} refits; model stability only`],
['Token odds (peers)',`${Math.round(s.token_odds*100)}%`,'',`Share of look-alike peers with a token on record (logistic, ${O.peers} peers, CV AUC ${f3(O.auc)}); not a launch forecast`],
['Breaks even at',p.break_even?fmtD(p.break_even):'Points only',p.pays?'up':'','Smallest deposit whose 10% pro-rata share clears fees'],
])),
r.flag&&el('p.warn',`${r.flag}: ${r.flag_reason}`),
el('table.build',el('thead',el('tr',el('th','Itemised calculation'),el('th.r','Contribution'))),
el('tbody',
bRow('Size curve (TVL)',`${usd(r.tvl_usd)} TVL (${usd(cal.at_100m_usd)} × (TVL/$100M)^${f3(cal.exponent)})`,usd(s.curve_usd)),
bRow(`Sector (${s.sector})`,`${pl(sec.n,'live peer')} in ${s.sector} (${r.category})`,times(s.category)),
bRow('7-day growth (judgement)',grSub,times(s.growth)),
bRow('Age on record (fitted)',ageSub,times(s.age)),
bRow('Chains deployed (fitted)',`${pl(r.chains.length,'chain')} (log₂ scale)`,times(s.chains))),
el('tfoot',el('tr',el('td','Implied value',el('small','Product of five factors (displayed rounded)')),el('td.r',usd(s.implied))))),
el('p.check',`Recomputed live: ${fmtD(s.implied)}${s.implied===r.implied_value_usd?' — matches board.json.':` (board: ${fmtD(r.implied_value_usd)})`}`),
el('h3','Closest trading peers'),
el('p.note',`${alike?`Nearest in ${r.category}: `:'Nearest overall: '}${near.map(x=>`${x.name} (${usd(x.tvl_usd)} TVL, ${usd(x.mcap_usd)} cap)`).join('; ')}.`),
el('div.fit',fitChart(r,172))),
el('section',el('h3',`Farm plan on ${p.chain} `,el(`span.tag.${p.pays?'pays':'trial'}`,p.pays?'Pays under cap':p.break_even?`Needs ${fmtD(p.break_even)} to break even`:'Points probe only')),
el('dl.totals',dlItems([['Capital (at risk)',fmtD(p.capital)],[`Fees · ${p.txs} tx`,`$${p.fees}`],[`Hands-on · ${p.hold_days}d`,hours(p.minutes)],['Net/h over T-bill',`${p.per_hour<0?'−':''}$${f2(Math.abs(p.per_hour))}`,p.per_hour>0?'up':'']])),
el('p.plan-box',el('b','Break-even sizing: '),p.why),
el('ol.steps',p.steps.map(t=>el('li',el('b',t.title),el('div',t.text),el('span','Cost: ',el('em',t.cost),'. Time: ',el('em',t.time),'.')))),
el('div.pays',el('h3','10% pro-rata scenario & principal risk'),
`At ${usd(s.implied)} and 10% pro-rata share, ${fmtD(p.capital)} yields ~${dUsd(dropMid)} (${dUsd(dropLow)} at 50%-low) vs $${p.fees} fees (${p.txs} tx at ~$${p.gas_tx} gas): ${gain>=0?`ahead by $${f2(gain)}`:`behind by $${f2(-gain)}`}. Same capital in T-bills (${F.TBILL*100}%/yr, assumed) earns $${f2(p.tbill)} over ${p.hold_days}d, so ${hours(p.minutes)} hands-on nets ${p.per_hour>0?`$${f2(p.per_hour)}/h over it`:'less than T-bills'}. Full ${fmtD(p.capital)} carries smart-contract, depeg and exit risk. Scenario only; not advice.`))));
if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
dialog.onclose=()=>{untip();state.p='';if(pushed){pushed=false;history.back()}else writeHash()};
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};

const equation=()=>el('p.equation',el('b','V'),` = ${usd(cal.at_100m_usd)} × (TVL/$100M)`,el('sup',f3(cal.exponent)),' × sector × growth × age × chains');
const terms=()=>el('dl.terms',dlItems([
['Size curve',`Outlier-resistant Huber fit on ${cal.comparables} live tokens`],
['Sector',`Shrunk 6-sector medians (drops noisy category offsets)`],
['7d growth',`Stated ±20% tilt vs ${pct(cal.stats.med_growth)} live median`],
['Age/chains',`Fitted; older pre-token runs lower (floor ${Math.round(cal.stats.min_age)}d)`],
['LOO bands',`Leave-one-out 50% (${cal.band_low}×–${cal.band_high}×) & 80% error bands`],
]));

function method(){
const mRow=(n,m,hl,noRho)=>el(hl?'tr.hl':'tr',el('td',n),...[`${f2(m.miss_x)}×`,f3(m.mae),f3(m.rmse),f3(m.r2),noRho?'n/a':f3(m.spearman)].map(v=>el('td.r',v)));
$('view-method').replaceChildren(
el('h2','Value model (radar-6)'),el('p',`Implied value: what each protocol's token would trade for if priced like the ${cal.comparables} live tokens here, record unchanged.`),equation(),terms(),
el('p',`Growth is a stated ±20% tanh tilt, not a fitted slope. Age (floor ${Math.round(cal.stats.min_age)}d; undated flag) lowers value over time. Residuals pool at 6 sectors (n/(n+10)) rather than 27 sparse categories, cutting variance.`),
el('h2',`Out-of-sample checks (n = ${cal.comparables})`),
el('p','Every term, factor and LOO band refits inside each fold.'),
el('table',el('thead',el('tr',['Model','Typical miss','MAE','RMSE','R²','Spearman'].map((t,i)=>el(i?'th.r':'th',t)))),
el('tbody',mRow('Constant median cap (LOO)',cv.const_loo,0,1),mRow('Constant median cap (5×5 CV)',cv.const_5x5,0,1),mRow('Flat mcap / TVL (LOO)',cv.flat_loo),mRow('Huber + growth tilt (LOO)',cv.huber_loo,1),mRow('Huber + growth tilt (5×5 CV)',cv.huber_5x5,1))),
el('h2','Uncertainty (5×5 CV)'),
el('table',el('tbody',[
['50% & 80% LOO bands',`${f1(cv.cov50*100)}% in 50% (${cal.band_low}×–${cal.band_high}×) · ${f1(cv.cov80*100)}% in 80% (${cal.band_p10}×–${cal.band_p90}×)`],
['Top-quartile ranking',`${f1(cv.top_q_prec*100)}% beat median vs ${f1(cv.bot_q_prec*100)}% bottom quartile (${usd(cv.top_q_med_usd)} vs ${usd(cv.bot_q_med_usd)} med cap, ${qSpread}× spread)`],
['Rank stability (10–90%)',`${K.boot_draws} refits — model stability only; per-token noise widens #1 to ~5–130`],
].map(kvRow))),
el('h2',`Token-on-record odds (${O.reps}×${O.folds} stratified CV, ${O.peers} peers)`),
el('p',`Peers: every protocol the house product rule keeps (${O.with_token} with a token, ${O.peers-O.with_token} without: the board). L2 logistic on TVL, age, growth, chains (count, reach, flags) and shrunk category log-odds, all refit per fold. A readiness index, never a launch forecast; ranks use value alone, odds × value is a second sort.`),
el('table',el('tbody',[
['Held-out AUC',`${f3(O.auc)} ± ${f3(O.auc_sd)} (TVL alone ${f3(O.tvl_only_auc)})`],
['Brier · ECE · log loss',`${f3(O.brier)} vs ${f3(O.brier_base)} base · ${f3(O.ece)} · ${f3(O.log_loss)}`],
['AUC drop per factor (held out)',O.ablation.map(a=>`${a.group} ${a.drop>=0?'−':'+'}${f3(Math.abs(a.drop))}`).join(' · ')],
['Spearman vs value (board)',f3(O.board_odds_vs_value_spearman)],
].map(kvRow))),
el('h2','Break-even pro-rata farm planner'),
el('p',`6–7 steps/row, each with fee, tx count and minutes. At 10% pro-rata (0.10×implied/TVL) and cap min($1k, 0.1% TVL), halved <180d, sizes test $50 steps from $100. Paying rows (${payingCount}/${rows.length}; ${cleanPaying}/${N.clean} clean; ${watchPaying}/${N.watchlist} watchlist; med net +$${f2(medNet)}; ${lowPay}/${payingCount} clear fees at 50%-low) size for peak net; ${cleanBeat.length} clean also beat ${F.TBILL*100}% T-bills on the same capital (median $${f2(beatHour)}/h). Others state exact break-even (≤$50k) + $100 probe. Not advice.`),
el('h2','Eligibility rules & snapshot limits'),
el('p',`Generic snapshot fields only — zero hardcoded names. The house's watchlist product rule is applied at every TVL; stricter screens flag, never drop: ${N.flagged} flagged rows stay ranked with a caveat and are hidden by default ("Clean only").`),
el('table',el('tbody',[
['Snapshot protocols',N.protocols],
['Token on record (Token trades)',`−${N.live}`],
['House product rule: bridges, LST/LRT, CEX, versioned, wrapped/staked',`−${N.product}`],
[`Ranked: ${N.watchlist_covered}/${N.watchlist} watchlist, ${N.early} below floor, ${N.off_list} with parent`,N.ranked],
[`Flagged: ${N.family} family token, ${N.pegged} pegged, ${N.chain_native} chain-native, ${N.wrapper} wrapper, ${N.parent} parent`,N.flagged],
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
$('clean').checked=!!state.clean;$('watch').checked=!!state.watch;$('pays').checked=!!state.pays;$('list').value=state.watch?'watchlist':state.list;
}

const draw=()=>{
writeHash();
qsa('[data-tab]').forEach(b=>b.dataset.tab===state.tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
['board','live','method'].forEach(t=>{$(`view-${t}`).hidden=t!==state.tab});
$('filters').hidden=doc.querySelector('.intro').hidden=state.tab==='method';
$('picks').hidden=state.tab!=='board';
$('clean-label').hidden=$('watch-label').hidden=$('pays-label').hidden=$('list-label').hidden=state.tab!=='board';
$('clear').disabled=!(state.q||state.category||state.chain||(state.tab==='board'&&(state.clean||state.watch||state.pays||state.list)));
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
$('title').textContent=live?'Protocols with a live token on record':`${N.ranked} pre-token protocols ranked by implied token value`;
$('lede').textContent=live?`Kept off the ranking. The ${cal.comparables} non-product tokens with a market cap train the outlier-resistant (Huber) size curve and sector factors.`
:`${N.watchlist_covered}/${N.watchlist} watchlist · ${N.clean} clean + ${N.flagged} flagged · ranked by value alone; token odds are a peer readiness index, never a launch forecast. All metrics held out.`;
draw();
};

const top=rows.find(r=>r.eligible)||rows[0],bestNet=(cleanPay.length?cleanPay:payRows).slice().sort((a,b)=>b.plan.net-a.plan.net||a.rank-b.rank)[0];
const pickCard=(label,r,pay)=>{const p=r.plan,s=r.s,rt=((s.implied*K.drop_share/r.tvl_usd)*100).toFixed(2);return el(`button.pick${pay?'.pay':''}`,{type:'button',click:()=>open(r.slug),mouseenter:()=>heat(r.slug),mouseleave:()=>heat('')},
el('div.pick-t',el('span.pick-e',label),el('b',r.name),badges(r),el('strong.pick-v',usd(s.implied)),el('span.pick-r',`(${short(s.low)}–${short(s.high)})`)),
el('div.pick-s',el('span',[`${usd(r.tvl_usd)} TVL`,r.category+(s.category>=1.15?` (${times(s.category)})`:''),r.change_7d!=null?`${pct(r.change_7d)} 7d`:''].filter(Boolean).join(' · ')),
el(p.pays?'span.up':'span',p.pays?`Pays from ${fmtD(p.break_even)} · ${fmtD(p.capital)} plan (+$${f2(p.net)} net, ${p.hold_days}d)`:p.break_even?`Breaks even at ${fmtD(p.break_even)} (${rt}% pro-rata · ${r.tvl_usd>=5e8?'whale TVL':`above ${fmtD(p.limit)} cap`})`:'Points probe only (fees > 10% yield)')))};
build($('picks'),[0,pickCard(top.eligible?`#1 clean implied value${top.rank>1?` · rank #${top.rank}`:''}`:'#1 implied value',top,top.plan.pays),bestNet&&bestNet!==top&&pickCard(`Highest net · clean · #${bestNet.rank}`,bestNet,1)]);

$('stamp').textContent=`DefiLlama snapshot, ${new Date(`${D.as_of}T00:00:00Z`).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}`;
$('n-board').textContent=N.ranked;$('n-live').textContent=N.live;
build($('stats'),[0,dlItems([[`${N.protocols} accounted: ${N.live} token, ${N.product} product`,`${N.ranked} ranked`],[`Value miss, 5×5 CV (n=${cal.comparables})`,`${f2(cv.huber_5x5.miss_x)}× vs ${f2(cv.const_5x5.miss_x)}×`,'hi',`${missCut}% tighter than guessing the median cap`],[`Token odds AUC · Brier ${f3(O.brier)}`,f3(O.auc),'',`${O.reps}×${O.folds} CV on ${O.peers} peers; Brier base ${f3(O.brier_base)}`],[`Clean beat T-bills ($${Math.round(beatHour)}/h med)`,`${cleanBeat.length} of ${N.clean}`,'',`Net after fees and ${F.TBILL*100}% T-bill hurdle on the same capital`]])]);
build($('formula'),[0,el('h2','How values are estimated'),equation(),el('dl.cv-strip',dlItems([['5-fold error',`${f2(cv.huber_5x5.miss_x)}×`],['Top-Q beat med',`${f1(cv.top_q_prec*100)}%`],['50% band hits',`${f1(cv.cov50*100)}%`]])),terms()]);
$('fit-note').textContent=`${cal.comparables} live comparables; shaded band is the 50% leave-one-out range (${cal.band_low}×–${cal.band_high}×) — half of held-out tokens land inside it.`;
$('fit-chart').append(fitChart(null,290));
build($('factor-table'),[0,el('thead',el('tr',el('th','Sector'),el('th.r','Live · Factor'))),
el('tbody',Object.keys(cal.sectors).sort((a,b)=>cal.sectors[b].factor-cal.sectors[a].factor).map(k=>kvRow([k,`${cal.sectors[k].n} · ${times(cal.sectors[k].factor)}`])))]);
method();

const setList=v=>{state.watch=v==='watchlist'?'1':'';state.list=state.watch?'':v};
qsa('[data-tab]').forEach(b=>b.onclick=()=>{state.tab=b.dataset.tab;state.sort=state.dir='';go()});
$('q').oninput=()=>{state.q=$('q').value;draw()};
['category','chain','list'].forEach(k=>{$(k).onchange=()=>{state[k]=$(k).value;if(k==='list'){setList(state[k]);if(state.list==='off-list')state.clean=''}draw()}});
$('clean').onchange=()=>{state.clean=$('clean').checked?'1':'';if(state.clean&&state.list==='off-list')state.list='';draw()};
$('watch').onchange=()=>{setList($('watch').checked?'watchlist':'');draw()};
$('pays').onchange=()=>{state.pays=$('pays').checked?'1':'';draw()};
$('clear').onclick=()=>{state.q=state.category=state.chain=state.clean=state.watch=state.pays=state.list='';draw();$('q').focus()};
doc.querySelector('.skip').onclick=e=>{e.preventDefault();$('main').focus()};
$('filters').onsubmit=e=>e.preventDefault();
const fromHash=()=>{const before=drawn&&JSON.stringify({...state,p:''});readHash();if(before!==JSON.stringify({...state,p:''}))go();drawn='1';if(state.p)open(state.p);else{pushed=false;if(dialog.open)dialog.close()}};
window.onhashchange=fromHash;fromHash();
})();
