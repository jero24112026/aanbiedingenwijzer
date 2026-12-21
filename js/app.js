{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur=v=>v.toLocaleString('nl-NL',{style:'currency',currency:'EUR'});
const km1=v=>v.toLocaleString('nl-NL',{maximumFractionDigits:1,minimumFractionDigits:1})+' km';
const r2=v=>Math.round(v*100)/100;
function rnd(k){let h=2166136261;for(let i=0;i<k.length;i++){h^=k.charCodeAt(i);h=Math.imul(h,16777619)}let t=(h>>>0)+0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9+&]+/g,' ').trim();
const d0=new Date(),TODAY=`${d0.getFullYear()}-${String(d0.getMonth()+1).padStart(2,'0')}-${String(d0.getDate()).padStart(2,'0')}`;
const fdate=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('nl-NL',{weekday:'short',day:'numeric',month:'short'})};

const CAT=[['boodschappen','Boodschappen'],['dranken','Dranken'],['drogist','Drogist & verzorging'],['baby','Baby'],['dier','Dierenverzorging'],['huishouden','Huishouden']];
const CATN=Object.fromEntries(CAT);
const KW=[['baby',/luier|pampers|\bbaby|billendoek|waterwipes|huggies|difrax|\bkids\b/],
 ['dier',/\bkat|katten|\bhond|honden|catisfaction|whiskas|felix|sheba|pedigree|brokken|vogelzaad|konijn|dierenvoer/],
 ['drogist',/deo|shampoo|conditioner|douchegel|showergel|tandpasta|tandenborstel|scheer|verband|inlegkruis|tampon|vitamine|lucovitaal|melatonine|omega 3|dagcreme|bodylotion|handzeep|make up|haarkleur|tissues|zakdoek|andrelon|head&shoulders|odorex|rexona|\bdove\b|\baxe\b|nivea|sensodyne|oral b|always|paracetamol/],
 ['huishouden',/wasmiddel|wasverzachter|wasparfum|wascapsule|vaatwas|afwas|toiletblok|\bwc\b|luchtverfris|ambi pur|febreze|swiffer|glorix|bleek|reinig|keukenpapier|keukenrol|toiletpapier|vuilniszak|biotex|glansspoel|handwas|vloerdoek/],
 ['dranken',/cola|fanta|sprite|\bbier\b|pils|wijn|cava|prosecco|\bsap\b|juice|ice tea|oasis|schweppes|tonic|\bwater\b|\bspa\b|frisdrank|taksi|fristi|punchy|soda|bubbly|electrolyte|heineken|grolsch|amstel/]];
const cls=n=>{const k=norm(n);for(const[c,re]of KW)if(re.test(k))return c;return'boodschappen'};

const KNOWN=[['Albert Heijn','super',.9],['Jumbo','super',.8],['Lidl','super',.5],['Aldi','super',.45],['Plus','super',.45],['Dirk','super',.5,t=>t.la>51.7&&t.la<52.75&&t.lo<5.5],['Vomar','super',.5,t=>t.la>52.2&&t.la<52.95&&t.lo<5.3],['Hoogvliet','super',.5,t=>t.la>51.75&&t.la<52.35&&t.lo<5.4],['Dekamarkt','super',.45,t=>t.la>52.25&&t.lo<5.2],['Poiesz','super',.6,t=>t.la>52.7&&t.lo>5.4],['Kruidvat','drogist',.7],['Etos','drogist',.45],['DA','drogist',.25],['Trekpleister','drogist',.25],['Action','nonfood',.5],['Pets Place','dier',.3],['Welkoop','dier',.3]];
let CH=[],CHM={},BR=[],OFF=[],META={};
const TW=PLAATSEN.trim().split('\n').map(s=>{const a=s.split(',');return{n:a[0],la:+a[1],lo:+a[2],s:+a[3]}});
const TWM=new Map(TW.map(t=>[norm(t.n),t]));

function park(t,d,k){const r=rnd(k+'pk'),cen=d<1+t.s*.25,rate=[1,1.2,2.2,3.4,5.5][Math.ceil(t.s)]*(.8+rnd(k+'h')*.5);
 if(t.s>=2&&cen&&r<.85)return{t:'betaald',h:r2(rate)};if(r<.55)return{t:'gratis'};if(r<.8)return{t:'blauw'};return{t:'betaald',h:r2(rate*.8)}}
const pkCost=p=>p.t==='betaald'?Math.max(.5,Math.round(p.h*.5*10)/10):0;
const pkTxt=p=>p.t==='gratis'?'Gratis parkeren (eigen terrein)':p.t==='blauw'?'Blauwe zone: gratis met parkeerschijf':`Betaald parkeren, ca. ${eur(p.h)}/uur → ${eur(pkCost(p))} voor 30 min`;
function dist(a,b,c,d){const x=(c-a)*Math.PI/180,y=(d-b)*Math.PI/180,h=Math.sin(x/2)**2+Math.cos(a*Math.PI/180)*Math.cos(c*Math.PI/180)*Math.sin(y/2)**2;return 2*6371*Math.asin(Math.sqrt(h))*1.25}

function build(){
 const names=new Set(OFF.map(o=>o.w));
 CH=KNOWN.map(([n,k,d,reg])=>({id:norm(n),n,k,d,reg}));
 for(const n of names)if(!CH.some(c=>c.id===norm(n)))CH.push({id:norm(n),n,k:'other',d:.3});
 CHM=Object.fromEntries(CH.map(c=>[c.id,c]));
 BR=[];
 for(const t of TW)for(const c of CH){if(c.reg&&!c.reg(t))continue;const n=Math.round(c.d*t.s*(.6+rnd(t.n+c.id)*.8));
  for(let i=0;i<n;i++){const k=t.n+c.id+i,a=rnd(k+'a')*6.283,d=.3+rnd(k+'d')*(.8+t.s*.9);BR.push({c:c.id,pk:park(t,d,k),la:t.la+d*Math.cos(a)/111,lo:t.lo+d*Math.sin(a)/(111*Math.cos(t.la*Math.PI/180))})}}
}

let S={town:'Utrecht',km:5,mode:'fiets',vast:'albert heijn',max:'1',stop:'1',tab:'lijst',cat:'alle',when:'nu',reach:true,chain:'',q:'',done:{},list:[{t:'melk',q:1,w:true},{t:'kaas',q:1,w:true},{t:'koffie',q:1,w:true},{t:'wasmiddel',q:1,w:true},{t:'shampoo',q:1,w:true},{t:'kattensnoepjes',q:2,w:true}]};
try{const o=JSON.parse(localStorage.getItem('aanbiedingenwijzer.v1')||'null');if(o){for(const k of['town','km','mode','stop'])if(k in o)S[k]=o[k]}}catch(e){}
try{const s=JSON.parse(localStorage.getItem('aanbiedingenwijzer.v2')||'null');if(s)S=Object.assign(S,s)}catch(e){}
if(!TWM.has(norm(S.town)))S.town='Utrecht';
const save=()=>{try{localStorage.setItem('aanbiedingenwijzer.v2',JSON.stringify(S))}catch(e){}};
const SPEED={lopen:5,fiets:15,auto:30},VERB={lopen:'lopen',fiets:'fietsen',auto:'rijden'};
const mins=k=>Math.max(1,Math.round(k/SPEED[S.mode]*60))+' min '+VERB[S.mode];
const car=()=>S.mode==='auto';

function near(all){const t=TWM.get(norm(S.town));const m={};if(!t)return m;for(const b of BR){const d=dist(t.la,t.lo,b.la,b.lo);if((all||d<=S.km)&&(!(b.c in m)||d<m[b.c].d))m[b.c]={d,b}}return m}
const isNow=o=>o.a<=TODAY&&TODAY<=o.b,isSoon=o=>o.a>TODAY;
const stem=t=>t.length>4?t.replace(/(en|s|e)$/,''):t;
const BRANDW=/^(melkunie|melkan|kaasland)/;
function wq(t,ws){let b=0;for(const w of ws){if(w===t||w===stem(t)||stem(w)===t)return 3;if(w.endsWith(t)&&t.length>=3)b=Math.max(b,2);else if(w.startsWith(t)&&!BRANDW.test(w))b=Math.max(b,1)}return b}
function mq(tk,o){o.ws=o.ws||o.k.split(' ');let q=3;for(const t of tk){const v=wq(t,o.ws);if(!v)return 0;q=Math.min(q,v)}return q}
function matches(txt,pool){const tk=norm(txt).split(' ').filter(Boolean);if(!tk.length)return[];const r=[];let best=0;for(const o of pool){const q=mq(tk,o);if(q){r.push([o,q]);best=Math.max(best,q)}}return r.filter(x=>x[1]===best||x[1]>=2).map(x=>x[0])}

const HUIS=/^(ah|jumbo|plus|1 de beste|hoogvliet|g woon|deka|poiesz|kruidvat|etos|da|lidl|aldi)\b/;
function est(o){let p=o.p,old=o.o,pct=null,m,eurOff=0;const d=o.d.toLowerCase();
 if(!(p&&old&&old>p)){
  if(m=d.match(/(\d+)\s*\+\s*(\d+)/))pct=+m[2]/(+m[1]+ +m[2]);else if(/2e\s*gratis/.test(d))pct=.5;else if(/2e\s*halve/.test(d))pct=.25;else if(m=d.match(/€\s*(\d+)(?:[,.](\d{2}))?\s*korting/)){eurOff=+m[1]+(m[2]?+('0.'+m[2]):0);if(o.o)pct=eurOff/o.o}else if(m=d.match(/(\d+)\s*%/))pct=+m[1]/100;
  if(!p&&(m=d.match(/(\d+)\s*voor\s*(\d+)(?:[,.](\d{1,2}))?/)))p=(+m[2]+(m[3]?+('0.'+m[3].padEnd(2,'0')):0))/+m[1];
  else if(!p&&(m=d.match(/(?:^|\s)voor\s*(\d+)[,.](\d{2})/)))p=+(m[1]+'.'+m[2]);
  if(p&&pct&&!old)old=r2(p/(1-pct));}
 if(p&&old&&old>p)pct=1-p/old;
 const sav=p&&old?old-p:eurOff?eurOff:pct?pct*2.5:0;
 return{p:p?r2(p):null,o:old?r2(old):null,pct,sav:r2(sav),approx:!(p&&old),eurOff}}
// Zonder prijs (vaak acties op een hele reeks, "Alle Axe") schatten we het voordeel per stuk met
// het onderste kwartiel van de normale prijzen uit de folders in dezelfde categorie: liever te laag dan te hoog.
function fillBase(L){const q1=a=>{a=[...a].sort((x,y)=>x-y);return a[Math.floor((a.length-1)/4)]};const by={},all=[];
 for(const o of L)if(o.o){(by[o.c]=by[o.c]||[]).push(o.o);all.push(o.o)}const fb=all.length>=10?q1(all):2.5;
 for(const o of L)if(!o.e.p&&o.e.pct&&!o.e.eurOff){const b=(by[o.c]||[]).length>=30?q1(by[o.c]):fb;o.e.base=r2(b);o.e.sav=r2(o.e.pct*b)}}


const AIS={agf:'Groente & fruit',brood:'Brood & banket',vlees:'Vlees, vis & vega',kaas:'Kaas & vleeswaren',zuivel:'Zuivel & eieren',maaltijd:'Verse maaltijden & soep',houdbaar:'Pasta, sauzen & conserven',ontbijt:'Ontbijt, koffie & thee',snoep:'Snoep, koek & chips',dranken:'Frisdrank, bier & wijn',drogist:'Drogisterij & baby',huishouden:'Huishouden',dier:'Dierenvoer',diepvries:'Diepvries'};
const ROUTE0=['agf','brood','vlees','kaas','zuivel','maaltijd','houdbaar','ontbijt','snoep','dranken','drogist','huishouden','dier','diepvries'];
const AISRE=[['diepvries',/diepvries|\bijs\b|roomijs|ijssalon|ben & jerry|hertog|frites|bevroren|wagner/],
 ['kaas',/kaas|zaanlander|vleeswaren|\bpate\b|yorkham|salami|filet americain|johma/],
 ['zuivel',/melk|yoghurt|kwark|\bvla\b|\bpap\b|boter|margarine|halvarine|becel|lurpak|eieren|\bei\b|slagroom|drinkyoghurt|chocomel|optimel|almhof|fristi|mullermilk|protein|alpro/],
 ['maaltijd',/maaltijd|soep|pizza|pinsa|oosterse|shared dining|easy eats|stamppotten|ovenschotel|ovenspecialiteit|kadir|wereldgerecht/],
 ['vlees',/vlees|gehakt|\bkip|varken|rund|biefstuk|worst|spek|\bham\b|rollade|schnitzel|hamburger|zalm|\bvis\b|garnalen|kabeljauw|dorade|surimi|tonijn|vega|falafel|tenders|ragout|beenham|carpaccio|gourmet|pizzarette|porchetta|cordon/],
 ['houdbaar',/pasta|spaghetti|penne|rijst|noedel|noodle|samyang|tortilla|saus|ketchup|mayonaise|olie|azijn|conserv|bonen|\bmais\b|linzen|in pak|\bhak\b|bonduelle|kruiden|bouillon|knorr|santa maria|conimex|calve|hellmann|tafelzuren|bakmix|pannenkoek|meel|silvo|cup a soup|cup-a-soup|unox/],
 ['agf',/groente|fruit|appel|\bpeer|peren|banaan|bananen|sinaas|mandarijn|citroen|tomaat|tomaten|komkommer|\bsla\b|avocado|kiwi|ananas|meloen|bessen|druif|aardappel|\buien\b|paprika|courgette|broccoli|boerenkool|andijvie|wortel|champignon|rauwkost|lychee|grapefruit|pompoen|hutspot|zuurkool|salade|smoothie|verse sap|innocent|slaverrijker|roerbak/],
 ['brood',/brood|bollen|croissant|stol|vlaai|banket|muffin|danerolles|afbak|toast|beschuit|crackers|ontbijtkoek|krentenbol|pavlova|bladerdeeg/],
 ['ontbijt',/koffie|\bthee\b|cups|capsule|hagelslag|pindakaas|\bjam\b|muesli|cornflakes|granola|cafe royal|pickwick/],
 ['snoep',/chips|snoep|chocola|koek|reep|kransjes|noten|popcorn|borrel|zoutjes|cookies|oreo|milka|verkade|croky|doritos|bugles|scrocchi|picos|dennenappel|suikerspin|kerstkrans|rice cookies|hands off/]];
function aisle(x,o){const c=o?o.c:cls(x.it.t);if(c==='dranken')return'dranken';if(c==='drogist'||c==='baby')return'drogist';if(c==='huishouden')return'huishouden';if(c==='dier')return'dier';
 const k=norm((o?o.n+' ':'')+x.it.t);for(const[a,re]of AISRE)if(re.test(k))return a;return'houdbaar'}
const route=()=>{const r=(S.route||[]).filter(a=>AIS[a]);for(const a of ROUTE0)if(!r.includes(a))r.push(a);return r};
function routeHtml(){const r=route();return`<details class="route"><summary>Looproute aanpassen</summary><p class="hint">Zet de afdelingen in de volgorde waarin jij door je winkel loopt. De volgorde geldt voor alle winkels.</p><ol>${r.map((a,i)=>`<li><span>${AIS[a]}</span><button class="cp" data-mv="${i}:-1" aria-label="${AIS[a]} omhoog" ${i?'':'disabled'}>↑</button><button class="cp" data-mv="${i}:1" aria-label="${AIS[a]} omlaag" ${i<r.length-1?'':'disabled'}>↓</button></li>`).join('')}</ol><button class="lbtn" data-rr="1">Standaardroute herstellen</button></details>`}

function plan(){
 const N=near(false),ALL=near(true),vast=S.vast;
 const reach=Object.keys(N);
 if(vast&&!N[vast]&&ALL[vast])N[vast]=ALL[vast];
 const nowP=OFF.filter(o=>isNow(o)&&o.ch in N),soonP=OFF.filter(o=>isSoon(o)&&o.ch in N);
 const its=S.list.map(it=>{const m=matches(it.t,nowP);const by={};for(const o of m)if(!by[o.ch]||o.e.sav>by[o.ch].e.sav)by[o.ch]=o;
  return{it,by,m,sm:matches(it.t,soonP)}});
 const cand=[...new Set(its.flatMap(x=>Object.keys(x.by)))].filter(c=>c!==vast&&reach.includes(c));
 const K=+S.max;let best=null;
 const evalC=sub=>{const mem=vast?[vast,...sub]:sub;let sc=sub.length*(+S.stop);const pick=[];
  for(const x of its){let o=null;for(const c of mem){const v=x.by[c];if(v&&(!o||v.e.sav>o.e.sav))o=v}pick.push(o);if(o)sc-=o.e.sav*x.it.q}
  if(car())for(const c of sub)sc+=pkCost(N[c].b.pk);
  if(!best||sc<best.sc-1e-9)best={sc,sub:sub.slice(),mem,pick}};
 const rec=(st,sub)=>{evalC(sub);if(sub.length<K)for(let i=st;i<cand.length;i++){sub.push(cand[i]);rec(i+1,sub);sub.pop()}};
 rec(0,[]);
 const waits=[];
 its.forEach((x,j)=>{if(!x.it.w||!x.sm.length)return;const o=best.pick[j];const cur=o?o.e.sav:0;const s=x.sm.reduce((a,b)=>b.e.sav>a.e.sav?b:a);
  if(s.e.sav*x.it.q>=cur*x.it.q+.25)waits.push({x,s,save:r2((s.e.sav-cur)*x.it.q)})});
 const per=reach.map(c=>{let n=0,sv=0;for(const x of its){const o=x.by[c];if(o){n++;sv+=o.e.sav*x.it.q}}return{c,n,sv:r2(sv)}}).filter(x=>x.n).sort((a,b)=>b.sv-a.sv);
 return{N,its,best,waits,per,nowP};
}
function alts(x,o,pool){
 const tk=norm(x.it.t).split(' ').filter(t=>t.length>=4);const kw=new Set(tk.map(stem));
 const cat=o?o.c:(x.m[0]&&x.m[0].c);
 return pool.filter(a=>a!==o&&(!cat||a.c===cat)&&tk.some(t=>wq(t,a.ws||(a.ws=a.k.split(' ')))>=2)&&(!o||a.e.sav>=o.e.sav*.6||HUIS.test(norm(a.n)))).sort((a,b)=>(HUIS.test(norm(b.n))-HUIS.test(norm(a.n)))||b.e.sav-a.e.sav).slice(0,4)}
const priceHtml=(o,q)=>o.e.p?`${o.e.o?`<s>${eur(r2(o.e.o*q))}</s>`:''}<b>${eur(r2(o.e.p*q))}</b>`:`<small>prijs verschilt per product${o.e.sav?'<br>≈ '+eur(r2(o.e.sav*q))+' korting':''}</small>`;

function renderList(){
 $('cnt').textContent=S.list.length;
 const nowP=OFF.filter(isNow);
 $('items').innerHTML=S.list.length?S.list.map((it,i)=>{const n=matches(it.t,nowP).length;return`<li><div><div class="nm">${esc(it.t)}</div><small>${n?n+(n===1?' actie':' acties')+' gevonden':'Nu geen actie gevonden'}</small><label class="wt"><input type="checkbox" data-w="${i}" ${it.w?'checked':''}> Mag wachten op een betere actie</label></div><div class="qty"><button data-d="${i}" aria-label="Minder">−</button><span>${it.q}</span><button data-u="${i}" aria-label="Meer">+</button></div><button class="x" data-x="${i}" aria-label="Verwijder">×</button></li>`}).join(''):'<li class="empty">Je lijstje is leeg. Typ hierboven wat je nodig hebt, of plak een heel lijstje.</li>';
 renderPlan();
}
const COPY=[];let ALT=[];
function renderPlan(){
 const el=$('plan');COPY.length=0;ALT=[];
 if(!OFF.length){el.innerHTML='<h2>Waar haal je wat</h2><p class="empty">Nog geen aanbiedingen geladen.</p>';return}
 if(!TWM.has(norm(S.town))){el.innerHTML='<h2>Waar haal je wat</h2><p class="empty">Kies eerst je woonplaats bovenaan.</p>';return}
 if(!S.list.length){el.innerHTML='<h2>Waar haal je wat</h2><p class="empty">Zet producten op je lijstje om je route te zien.</p>';return}
 const R=plan(),B=R.best,dn=S.done||{};
 let sv=0,known=0,unk=0,nod=0,apx=false;R.its.forEach((x,j)=>{const o=B.pick[j];if(o){sv+=o.e.sav*x.it.q;if(o.e.p)known+=o.e.p*x.it.q;else unk++;if(o.e.approx)apx=true}else nod++});
 const pkT=car()?r2(B.mem.reduce((a,c)=>a+(R.N[c]?pkCost(R.N[c].b.pk):0),0)):0;
 const wsave=r2(R.waits.reduce((a,w)=>a+w.save,0));
 const used=B.mem.filter(c=>R.its.some((x,j)=>(B.pick[j]?B.pick[j].ch:S.vast)===c));
 let h=`<h2>Waar haal je wat</h2><div class="best"><div class="big price">${apx?'≈ ':''}${eur(r2(sv))}</div><p>besparing met acties bij <b>${esc(used.map(c=>CHM[c].n).join(' + ')||'—')}</b>${known?` · actieprijzen samen ${eur(r2(known))}${unk?` (plus ${unk} ${unk===1?'product':'producten'} zonder bekende prijs)`:''}`:''}${car()?(pkT?` · parkeren ca. ${eur(pkT)}`:' · gratis parkeren'):''}</p>${nod?`<p>${nod} ${nod===1?'product heeft':'producten hebben'} nu geen actie in de buurt: ${nod===1?'die haal je':'die haal je'} bij je vaste winkel.</p>`:''}${wsave>0?`<div class="w">Wacht je met ${R.waits.length} ${R.waits.length===1?'product':'producten'} tot de volgende folder, dan bespaar je nog ${apx?'ongeveer ':''}${eur(wsave)} extra.</div>`:''}</div>`;
 const RT=route();for(const c of B.mem){const rows=R.its.map((x,j)=>{const o=B.pick[j];return(o?o.ch:S.vast)===c?{x,o,a:aisle(x,o)}:null}).filter(Boolean);if(!rows.length)continue;rows.sort((p,q)=>RT.indexOf(p.a)-RT.indexOf(q.a));
  const nb=R.N[c],ix=COPY.length,ch=CHM[c];
  COPY.push(ch.n+(nb?' ('+km1(nb.d)+')':'')+'\n'+rows.map((r,i)=>(i===0||rows[i-1].a!==r.a?'\n'+AIS[r.a]+'\n':'')+'- '+r.x.it.t+' × '+r.x.it.q+(r.o?': '+r.o.n+' '+r.o.f+' ['+r.o.d+']':'')).join('\n'));
  h+=`<div class="store"><h3>${esc(ch.n)}${c===S.vast?' <small>vaste winkel</small>':''} <small>${nb?km1(nb.d)+' · '+mins(nb.d)+' · ':''}${rows.length} ${rows.length===1?'product':'producten'}</small></h3><div class="pk ${car()?'':'off2'}">${nb?(car()?esc(pkTxt(nb.b.pk)):S.mode==='fiets'?'Fiets: gratis stallen':'Te voet: geen parkeerkosten'):'Geen filiaal gevonden in de buurt'}<button class="cp" data-copy="${ix}">Kopieer lijst</button></div>`+
  rows.map(({x,o,a},ri)=>{const key=norm(x.it.t);const hd=ri===0||rows[ri-1].a!==a?`<div class="aisle">${ri+1>0?'':''}${AIS[a]}</div>`:'';const al=alts(x,o,R.nowP);const ai=ALT.length;ALT.push(al);
   return hd+`<div class="row ${dn[key]?'dn':''}"><label class="ck"><input type="checkbox" data-k="${esc(key)}" ${dn[key]?'checked':''}><span><b>${esc(x.it.t)} × ${x.it.q}</b>${o?`<small>${esc(o.n)} · ${esc(o.f)} · t/m ${esc(fdate(o.b))}${HUIS.test(norm(o.n))?' · huismerk':''}</small>`:'<small>Geen actie: normale prijs</small>'}</span></label><div class="price">${o?`<span class="stk">${esc(o.d)}</span><br>${priceHtml(o,x.it.q)}`:''}</div>${al.length?`<details class="alt"><summary>${al.length} ${al.length===1?'alternatief':'alternatieven'}${al.some(a=>HUIS.test(norm(a.n)))?', ook huismerk':''}</summary>${al.map((a,k)=>`<div><span><b>${esc(CHM[a.ch].n)}</b> · ${esc(a.n)} ${esc(a.f)}${HUIS.test(norm(a.n))?' · <em>huismerk</em>':''}<br><span class="stk">${esc(a.d)}</span> ${a.e.p?eur(a.e.p)+' p.st.':''}</span><button class="cp" data-use="${ai}-${k}">Kies</button></div>`).join('')}</details>`:''}</div>`}).join('')+'</div>'}
 h+=routeHtml()+`<button class="lbtn" data-reset="1">Alle vinkjes weghalen</button><div class="sec"><h3>Slim wachten</h3>`;
 h+=R.waits.length?'<p>Voor deze producten start binnenkort een betere actie binnen je reisafstand.</p>'+R.waits.map(w=>`<div class="wait"><div><b>${esc(w.x.it.t)}</b> × ${w.x.it.q}</div><div class="s price">${w.s.e.approx?'≈ ':''}−${eur(w.save)}</div><small>${esc(w.s.n)} ${esc(w.s.f)} bij ${esc(CHM[w.s.ch].n)}: ${esc(w.s.d)}${w.s.e.p?' ('+eur(w.s.e.p)+' p.st.)':''}, vanaf ${esc(fdate(w.s.a))}</small></div>`).join(''):`<p>${OFF.some(isSoon)?'Geen van je producten wordt binnenkort goedkoper. Gewoon nu halen.':'De folders voor volgende week zijn nog niet binnen. Die verschijnen meestal zondag of maandag.'}</p>`;
 h+='</div>';
 if(R.per.length){const mx=Math.max(...R.per.map(p=>p.sv),.01);h+=`<div class="sec"><h3>Wie heeft de meeste acties voor jou</h3><p>Producten van je lijstje in de aanbieding, en de geschatte besparing.</p><div class="bars">`+R.per.slice(0,8).map(p=>`<div><span>${esc(CHM[p.c].n)}</span><i style="width:${Math.max(4,p.sv/mx*100)}%"></i><span class="price">${eur(p.sv)} <small>${p.n} van ${R.its.length}</small></span></div>`).join('')+'</div></div>'}
 if(apx)h+='<p class="hint">≈ Bij acties zonder vermelde normale prijs, zoals 1+1 gratis, is de besparing geschat.</p>';
 el.innerHTML=h;
}

let shown=48;
function renderAanb(){
 const nN=OFF.filter(isNow).length,nS=OFF.filter(isSoon).length;
 $('weeks').innerHTML=[['nu',`Nu geldig (${nN})`],['straks',`Binnenkort (${nS})`]].map(([w,t])=>`<button class="chip" data-wk="${w}" aria-pressed="${S.when===w}">${t}</button>`).join('');
 $('cats').innerHTML=[['alle','Alles'],...CAT].map(([id,n])=>`<button class="chip" data-cat="${id}" aria-pressed="${S.cat===id}">${esc(n)}</button>`).join('');
 const N=near(false),q=S.q.trim();
 let L=OFF.filter(o=>(S.when==='nu'?isNow(o):isSoon(o))&&(S.cat==='alle'||o.c===S.cat)&&(!S.chain||o.ch===S.chain)&&(!S.reach||o.ch in N));
 if(q)L=matches(q,L);
 L.sort((a,b)=>(b.e.pct||0)-(a.e.pct||0));
 $('meta').textContent=`${L.length} aanbiedingen${S.reach?' binnen '+S.km+' km van '+S.town:''}, hoogste korting eerst.`;
 $('grid').innerHTML=L.slice(0,shown).map(o=>`<div class="off"><div class="ch"><span>${esc(CHM[o.ch].n)}${N[o.ch]?' · '+km1(N[o.ch].d):''}</span><span>${esc(CATN[o.c])}</span></div><h4>${esc(o.n)}</h4><div class="sz">${esc(o.f)}</div><div><span class="stk">${esc(o.d)}</span></div>${o.e.p?`<div class="pr price">${eur(o.e.p)}</div>`:`<div class="np">Prijs verschilt per product${o.e.sav?`<br><b class="price">≈ ${eur(o.e.sav)} voordeel p.st.</b>`:''}</div>`}${o.e.o?`<s class="price">normaal ${eur(o.e.o)}</s>`:''}${HUIS.test(norm(o.n))?'<div class="vd">Huismerk</div>':''}<div class="vd">${isSoon(o)?'vanaf '+esc(fdate(o.a))+' ':''}t/m ${esc(fdate(o.b))}</div><button data-add="${o.id}">+ Op mijn lijstje</button></div>`).join('')||`<p class="empty">${S.when==='straks'&&!nS?'De folders voor volgende week zijn nog niet binnen. Die verschijnen meestal in het weekend.':'Geen aanbiedingen gevonden met deze filters.'}</p>`;
 $('more').hidden=L.length<=shown;
}

function tab(t){S.tab=t;$('lijst').hidden=t!=='lijst';$('aanb').hidden=t!=='aanb';$('tabLijst').setAttribute('aria-selected',t==='lijst');$('tabAanb').setAttribute('aria-selected',t==='aanb');if(t==='aanb')renderAanb();save()}
function all(){$('kmV').textContent=S.km+' km';renderList();if(S.tab==='aanb')renderAanb()}
let tt;function toast(msg,undo){const T=$('toast');T.innerHTML=`<span>${esc(msg)}</span>${undo?'<button id="undo">Ongedaan maken</button>':''}`;T.hidden=false;clearTimeout(tt);tt=setTimeout(()=>T.hidden=true,4500);if(undo)$('undo').onclick=()=>{undo();T.hidden=true}}
function addT(t){t=t.trim();if(!t)return;const e=S.list.find(i=>norm(i.t)===norm(t));if(e)e.q++;else S.list.push({t,q:1,w:true});save();toast(t+' staat op je lijstje');all()}

document.addEventListener('click',e=>{const b=e.target.closest('button,input');if(!b)return;const d=b.dataset;
 if(d.t)tab(d.t);
 else if(d.u){S.list[+d.u].q++;save();renderList()}
 else if(d.d){const it=S.list[+d.d];if(it.q>1){it.q--;save();renderList()}}
 else if(d.x){const i=+d.x,it=S.list.splice(i,1)[0];save();renderList();toast(it.t+' verwijderd',()=>{S.list.splice(i,0,it);save();renderList()})}
 else if(d.w){S.list[+d.w].w=b.checked;save();renderPlan()}
 else if(d.k){S.done=S.done||{};S.done[d.k]=b.checked;save();b.closest('.row').classList.toggle('dn',b.checked)}
 else if(d.copy){navigator.clipboard.writeText(COPY[+d.copy]).then(()=>toast('Lijst gekopieerd'),()=>toast('Kopiëren lukt hier niet'))}
 else if(d.reset){S.done={};save();renderPlan()}
 else if(d.mv){const[i,dir]=d.mv.split(':').map(Number);const r=route();const j=i+dir;if(j>=0&&j<r.length){[r[i],r[j]]=[r[j],r[i]];S.route=r;save();renderPlan();const det=document.querySelector('.route');if(det)det.open=true;const bt=document.querySelector(`[data-mv="${j}:${dir}"]`)||document.querySelector(`[data-mv="${j}:${-dir}"]`);if(bt)bt.focus()}}
 else if(d.rr){S.route=null;save();renderPlan();const det=document.querySelector('.route');if(det)det.open=true}
 else if(d.wk){S.when=d.wk;shown=48;save();renderAanb()}
 else if(d.cat){S.cat=d.cat;shown=48;save();renderAanb()}
 else if(d.add){addT(OFF[+d.add].n)}
 else if(d.use){const[i,k]=d.use.split('-').map(Number);const a=ALT[i][k];const row=b.closest('.row');const key=row.querySelector('[data-k]').dataset.k;const it=S.list.find(x=>norm(x.t)===key);if(it){const old=it.t;it.t=a.n;save();renderList();toast('Vervangen door '+a.n,()=>{it.t=old;save();renderList()})}}
 else if(d.bulk){const v=$('bulkIn').value;let n=0;for(let line of v.split(/\n|;|,(?!\d)/)){line=line.replace(/^[\s•*\-–]+|\s+$/g,'');if(!line)continue;let q=1,m;if(m=line.match(/^(\d+)\s*(?:x|×|stuks?)?\s+(.+)$/i)){q=+m[1];line=m[2]}else if(m=line.match(/^(.+?)\s*(?:x|×)\s*(\d+)$/i)){line=m[1];q=+m[2]}const e=S.list.find(i=>norm(i.t)===norm(line));if(e)e.q+=q;else S.list.push({t:line,q,w:true});n++}save();$('bulkIn').value='';$('bulk').open=false;all();toast(n+' producten toegevoegd')}
 else if(d.s!=null){addT(sug[+d.s]);$('addIn').value='';$('sug').hidden=true;$('addIn').focus()}
});
$('clear').onclick=()=>{const old=S.list;S.list=[];save();renderList();toast('Lijst leeggemaakt',()=>{S.list=old;save();renderList()})};
$('more').onclick=()=>{shown+=48;renderAanb()};
let sug=[],si=0;
function showSug(){const v=$('addIn').value.trim(),box=$('sug');if(!v){box.hidden=true;sug=[];return}
 const tk=norm(v).split(' ').filter(Boolean),sc=o=>{const n=norm(o.n);let s=mq(tk,o)*3;for(const t of tk)if(n.startsWith(t))s+=3;return s+(isNow(o)?1:0)-n.length/60};
 const ms=matches(v,OFF.filter(o=>isNow(o)||isSoon(o))).sort((a,b)=>sc(b)-sc(a));const seen=new Set(),best=[];for(const o of ms){const k=norm(o.n);if(!seen.has(k)&&k!==norm(v)){seen.add(k);best.push(o)}if(best.length>5)break}
 sug=[...best.map(o=>o.n),v];si=0;
 box.innerHTML=sug.map((s,i)=>{const o=best[i];return`<button data-s="${i}" class="${i===si?'on':''}"><span>${o?esc(s):'“'+esc(s)+'”'}${i===0&&o?' <em>beste match</em>':''}</span><small>${o?esc(CHM[o.ch].n)+' · '+esc(o.d):'alle acties met dit woord'}</small></button>`}).join('');box.hidden=false}
$('addIn').addEventListener('input',showSug);
$('addIn').addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!sug.length)return;e.preventDefault();si=(si+(e.key==='ArrowDown'?1:sug.length-1))%sug.length;[...$('sug').querySelectorAll('[data-s]')].forEach((b,i)=>b.classList.toggle('on',i===si))}
 else if(e.key==='Enter'){e.preventDefault();if(sug.length)addT(sug[si]);else addT($('addIn').value);$('addIn').value='';$('sug').hidden=true}
 else if(e.key==='Escape')$('sug').hidden=true});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.add'))$('sug').hidden=true});
$('town').addEventListener('change',()=>{const t=TWM.get(norm($('town').value));if(t){S.town=t.n;$('town').value=t.n;$('townErr').textContent='';save();all()}else $('townErr').textContent='Kies een plaats uit de lijst'});
$('km').addEventListener('input',()=>{S.km=+$('km').value;save();all()});
for(const k of['mode','vast','max','stop'])$(k).onchange=()=>{S[k]=$(k).value;save();all()};
$('reach').onchange=()=>{S.reach=$('reach').checked;shown=48;save();renderAanb()};
$('chainSel').onchange=()=>{S.chain=$('chainSel').value;shown=48;save();renderAanb()};
$('q').addEventListener('input',()=>{S.q=$('q').value;shown=48;save();renderAanb()});

$('towns').innerHTML=TW.map(t=>`<option value="${esc(t.n)}">`).join('');
$('town').value=S.town;$('km').value=S.km;$('mode').value=S.mode;$('max').value=S.max;$('stop').value=S.stop;$('reach').checked=S.reach;$('q').value=S.q;
function start(data){
 META=data||{};OFF=(META.offers||[]).filter(o=>o&&o.w&&o.n&&o.a&&o.b).map((o,i)=>({w:String(o.w),n:String(o.n),f:String(o.f||''),o:+o.o||null,p:+o.p||null,d:String(o.d||'Actie'),a:String(o.a),b:String(o.b),c:CATN[o.c]?o.c:cls(o.n),id:i,ch:norm(o.w),k:norm(o.w+' '+o.n+' '+(o.f||''))})).filter(o=>o.b>=TODAY);OFF.forEach(o=>o.e=est(o));fillBase(OFF);
 build();
 const groc=CH.filter(c=>c.k==='super');$('vast').innerHTML=CH.map(c=>`<option value="${c.id}">${esc(c.n)}</option>`).join('');if(!CHM[S.vast])S.vast=groc[0].id;$('vast').value=S.vast;
 $('chainSel').innerHTML='<option value="">Alle winkels</option>'+CH.filter(c=>OFF.some(o=>o.ch===c.id)).map(c=>`<option value="${c.id}">${esc(c.n)}</option>`).join('');$('chainSel').value=S.chain;
 const nc=new Set(OFF.map(o=>o.ch)).size;
 $('src').textContent=OFF.length?`${OFF.length} echte folderacties van ${nc} winkels, bijgewerkt ${META.updated?new Date(META.updated).toLocaleString('nl-NL',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}):'onbekend'}${META.bron?' (bron: '+META.bron+')':''}. Filiaallocaties en parkeertarieven zijn schattingen.`:'Er zijn op dit moment geen geldige acties geladen. De volgende update haalt de nieuwe folders op.';
 tab(S.tab);all();
}
$('wipe').addEventListener('click',e=>{const b=e.currentTarget;if(!b.dataset.ok){b.dataset.ok='1';b.textContent='Zeker weten? Klik nog een keer';return}
 try{for(const k of['aanbiedingenwijzer.v1','aanbiedingenwijzer.v2'])localStorage.removeItem(k)}catch(e){}location.reload()});
fetch('data/offers.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw 0;return r.json()}).then(start).catch(()=>{$('src').textContent='De aanbiedingen konden niet worden geladen.';start({offers:[]})});
}
