// 出走馬データタブ（予想帳の MODS.data として使う部品）
// 使い方: <link rel="stylesheet" href="data-tab.css"> と <script src="data-sample-2025.js"></script><script src="data-tab.js"></script> を読み込み、
//         予想帳の MODS.data = window.ArimaDataTab とする。予想帳は render({horses, P, db, root}) を呼ぶ。
// 共有DB:
//   race/entries        … 予想帳が持つ出走馬 {horses:[{no,name,jockey}]}（このタブは読むだけ。JSON一括読み込みで置き換えを選んだ時のみ書く）
//   horsedata/<馬名キー> … 馬ごとの詳細 {name,sex,age,kg,trainer,sire,dam,damsire,birth,color,breeder,bw,pop,runs,updatedAt}
//   race/conditions     … 今年の想定 {weather,going}
// DBが無いときは localStorage(arima-horsedata-v2) に退避。
(function(){
'use strict';
const RC=window.RACE||{id:'arima',name:'有馬記念',doc:p=>p,ls:k=>k,dist:2500,venue:'中山',course:'中山芝2500 右'};
const S2025=window.ARIMA_S2025||{meta:{},horses:[]};
const P2026=()=>window.ARIMA_P2026&&Array.isArray(window.ARIMA_P2026.horses)?window.ARIMA_P2026:null;
const SET=()=>mode==='s2025'?S2025:mode==='p2026'?P2026():null; // 見るだけのデータ
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const keyOf=name=>'h_'+Array.from(new TextEncoder().encode(String(name).trim())).map(b=>b.toString(16).padStart(2,'0')).join('');
const SEED={};(RC.data&&RC.data.horses||[]).forEach(h=>SEED[keyOf(h.name)]=h); // 調べておいた出走馬データ（入力した詳細が優先）

// ---------- 解析 ----------
const LEFT=/東京|中京|新潟|メイダン|レパーズタウン|キングアブドゥル|ヨーク|川崎|船橋|盛岡|フレミントン/;
const G1=/\(GI\)|\(G1\)|Jpn1|JpnI\b|有馬記念|阪神ジュベナイル|皐月賞|東京優駿|日本ダービー|菊花賞|天皇賞|ジャパンC|ジャパンカップ|宝塚記念|エリザベス女王杯|ホープフル|大阪杯|チャンピオンズC|チャンピオンズカップ|フェブラリー|朝日杯フューチュリティ|安田記念|マイルCS|マイルチャンピオンシップ|凱旋門|オークス|桜花賞|秋華賞|ヴィクトリアマイル|NHKマイル|スプリンターズ|高松宮/;
function parseRuns(txt){
  return String(txt||'').split(/\n/).map(l=>l.trim()).filter(Boolean).map(l=>{
    const f=l.split(/[,\t]/).map(s=>s.trim());
    if(f.length===10)f.splice(6,0,'');
    const [date,venueRaw,weather,race,field,fin,jockey,kg,course,goingRaw,pop]=f;
    const venue=(venueRaw||'').replace(/^\d+/,'').replace(/\d+$/,'');
    const m=(course||'').match(/(芝|ダ|障)\D*(\d{3,4})/);
    const g=(goingRaw||'').replace(/^稍$/,'稍重').replace(/^不$/,'不良');
    const finN=parseInt(fin,10);
    return {date:date||'',venue,weather:weather||'',race:race||'',field:parseInt(field,10)||null,fin:finN>0?finN:null,jockey:jockey||'',kg:kg||'',surf:m?m[1]:'',dist:m?+m[2]:null,going:g,pop:parseInt(pop,10)||null,g1:G1.test(race||''),grade:/\((G|Jpn|L)/.test(race||'')||G1.test(race||'')};
  });
}
const wGrp=w=>/雨|雪/.test(w)?'雨':w==='晴'?'晴':w==='曇'?'曇':'';
const gGrp=g=>g==='良'?'良':g==='稍重'?'稍重':/重|不良/.test(g)?'重・不良':'';
const dGrp=d=>!d?'':d<=1600?'〜1600':d<=2000?'1700〜2000':d<=2400?'2100〜2400':'2500〜';
const COLS=[
 ['芝/ダ','芝',r=>r.surf==='芝'],['芝/ダ','ダ',r=>r.surf==='ダ'],
 ['距離','〜1600',r=>dGrp(r.dist)==='〜1600'],['距離','〜2000',r=>dGrp(r.dist)==='1700〜2000'],['距離','〜2400',r=>dGrp(r.dist)==='2100〜2400'],['距離','2500〜',r=>dGrp(r.dist)==='2500〜'],
 ['回り','右',r=>r.venue&&!LEFT.test(r.venue)],['回り','左',r=>LEFT.test(r.venue)],
 ['場',RC.venue,r=>r.venue===RC.venue],
 ['馬場','良',r=>gGrp(r.going)==='良'],['馬場','稍重',r=>gGrp(r.going)==='稍重'],['馬場','重不良',r=>gGrp(r.going)==='重・不良'],
 ['天候','晴',r=>wGrp(r.weather)==='晴'],['天候','曇',r=>wGrp(r.weather)==='曇'],['天候','雨雪',r=>wGrp(r.weather)==='雨'],
 ['格','G1',r=>r.g1]
];
function rec(runs){const v=runs.filter(r=>r.fin);const a=[0,0,0,0];v.forEach(r=>a[Math.min(r.fin,4)-1]++);const n=v.length;return {a,n,win:n?a[0]/n:0,top3:n?(a[0]+a[1]+a[2])/n:0}}
const recStr=o=>o.a.join('-');
const pct=x=>Math.round(x*100)+'%';
// 簡易適性スコア：今回の条件に近いレースの複勝率を、件数が少ないほど馬の芝全体の複勝率へ寄せて重み付け平均（0〜100）
function fit(h,cond){
  const turf=h.R.filter(r=>r.surf==='芝');const base=rec(turf.length?turf:h.R).top3;
  const parts=[[.25,r=>r.surf==='芝'&&r.dist&&Math.abs(r.dist-RC.dist)<=(RC.dist<=1800?200:300)],[.15,r=>r.surf==='芝'&&r.venue&&!LEFT.test(r.venue)],[.15,r=>r.venue===RC.venue&&r.surf==='芝'],[.2,r=>r.surf==='芝'&&gGrp(r.going)===gGrp(cond.going)],[.1,r=>r.surf==='芝'&&wGrp(r.weather)===wGrp(cond.weather)],[.15,r=>r.g1]];
  let s=0;for(const [w,fn] of parts){const o=rec(h.R.filter(fn));s+=w*((o.top3*o.n+base*2)/(o.n+2))}
  return Math.round(s*100);
}
// 枠：JRA方式（8頭を超えたら外枠から頭数を増やす）
function wakuOf(no,n){if(!no||!n||no>n)return 0;if(n<=8)return no;const c=Array(8).fill(Math.floor(n/8));for(let i=0;i<n%8;i++)c[7-i]++;let s=0;for(let w=0;w<8;w++){s+=c[w];if(no<=s)return w+1}return 8}
const WAKU={1:['#fff','#111'],2:['#111','#fff'],3:['#d92b2b','#fff'],4:['#1f5fd1','#fff'],5:['#f2cf1d','#111'],6:['#2a9a4a','#fff'],7:['#f08a1c','#111'],8:['#f19bbf','#111']};
const wk=h=>{const c=WAKU[h.waku]||['var(--hd-h0)','inherit'];return `<span class="hd-wk" style="background:${c[0]};color:${c[1]}">${esc(h.no||'-')}</span>`};
const HEAT=['#e3f1e5','#b7dcbe','#7fbf92','#3f9562','#1a6b40','#0f4d2e'];
const heatC=x=>HEAT[Math.min(5,Math.floor(x*6))];

// ---------- 状態 ----------
const LS=RC.ls('arima-horsedata-v2');
let root=null,ctx={horses:[],db:null},mode='live',chosen=false,sub='list',sel=null,sortKey='no',showRes=false,subscribed=false,dbState='local';
let details={},cond={weather:'晴',going:'良'};
try{const j=JSON.parse(localStorage.getItem(LS)||'null');if(j){details=j.details||{};cond={...cond,...j.cond}}}catch(e){}
const saveLocal=()=>{try{localStorage.setItem(LS,JSON.stringify({details,cond}))}catch(e){}};
const curCond=()=>mode==='s2025'?{weather:S2025.meta.weather||'晴',going:S2025.meta.going||'良'}:cond;
function horses(){
  let list;
  if(SET())list=SET().horses.map(h=>({...h}));
  else{const ent=(ctx.horses||[]).filter(e=>e&&String(e.name||'').trim());const n=(ctx.horses||[]).length;
    list=ent.map(e=>({...(SEED[keyOf(e.name)]||{}),...(details[keyOf(e.name)]||{}),no:e.no,name:String(e.name).trim(),jockey:e.jockey||'',waku:wakuOf(e.no,n)}))}
  return list.map(h=>({...h,R:parseRuns(h.runs).sort((a,b)=>a.date.localeCompare(b.date))})).sort((a,b)=>(a.no||99)-(b.no||99));
}

// ---------- 画面 ----------
function shell(H){
  const c=curCond();
  const subTxt=mode==='s2025'?'2025年 第70回有馬記念（12月28日・晴・良）の16頭で表示中':mode==='p2026'?`2026年の予想メンバー ${H.length}頭（出走確定前の予想。騎手は予想、馬番は仮）`:RC.data&&mode==='live'?`${RC.name}の出走馬 ${H.length}頭（枠順確定。単勝は${RC.data.meta.oddsAt}）`:`今年の出走馬 ${H.length}頭 ・ ${dbState==='db'?'詳細データは2人で共有':'詳細データはこの端末に保存'}`;
  return `<div class="hd-head"><h2>出走馬データ</h2><p class="hd-sub">${esc(subTxt)}</p>
   <div class="hd-yr"${!P2026()&&!S2025.horses.length?' hidden':''}><button data-hd-y="live" aria-pressed="${mode==='live'}">今年</button>${P2026()?`<button data-hd-y="p2026" aria-pressed="${mode==='p2026'}">2026年予想メンバー</button>`:''}${S2025.horses.length?`<button data-hd-y="s2025" aria-pressed="${mode==='s2025'}">2025年サンプル</button>`:''}</div>
   <div class="hd-cond"><label>コース<input value="${esc(RC.course)}" readonly></label>
    <label>天候<select data-hd-c="weather"${mode==='s2025'?' disabled':''}>${['晴','曇','雨'].map(v=>`<option${v===c.weather?' selected':''}>${v}</option>`).join('')}</select></label>
    <label>馬場<select data-hd-c="going"${mode==='s2025'?' disabled':''}>${['良','稍重','重','不良'].map(v=>`<option${v===c.going?' selected':''}>${v}</option>`).join('')}</select></label></div></div>
  <div class="hd-sub-tabs" role="tablist">${[['list','一覧'],['heat','適性表'],['horse','馬ごと'],['edit','入力']].map(([k,l])=>`<button role="tab" data-hd-t="${k}" aria-selected="${sub===k}">${l}</button>`).join('')}</div>
  <div id="hd-body">${sub==='list'?vList(H):sub==='heat'?vHeat(H):sub==='horse'?vHorse(H):vEdit(H)}</div>
  ${mode==='p2026'?`<p class="hd-note">予想メンバーは、ファン投票の中間発表と想定記事（2026年12月6〜9日時点）からの予想です。騎手は予想、馬番・枠は仮。戦績はYahoo!スポーツ競馬・JRA資料・結果記事からの転記で、海外馬などは主要レースのみです。天候・馬場が空欄の戦績は適性表の該当列に入りません。</p>`:''}
  ${RC.data&&mode==='live'?`<p class="hd-note">出典：<a href="https://winsight.jp/race/bachu?rc=2026121309050411">WIN!SIGHT 阪神JF 馬柱</a>（12月12日取得、単勝・人気は前売り時点）。前走までの戦績は天気・馬場が未取得のため、適性表の馬場・天候の列には入りません。</p>`:''}
  ${mode==='s2025'?`<p class="hd-note">サンプルの出典：<a href="https://www.jra.go.jp/datafile/seiseki/g1/arima/result/arima2025.html">JRA 有馬記念2025 成績</a>、netkeiba・m-jockeyの各馬戦績（2025年12月27日以前の出走）。空欄は未取得。メルボルンC・インターナショナルSは頭数・馬場が未取得。</p>`:''}`;
}
function emptyMsg(){return `<div class="hd-empty"><p><b>今年の出走馬がまだありません。</b><br>「出走馬」タブで馬番・馬名・騎手を入れると、ここに並びます。詳細は「入力」で追加できます。</p><div class="hd-bar" style="justify-content:center">${P2026()?`<button data-hd-y="p2026">2026年予想メンバーを見る</button>`:''}<button data-hd-y="s2025">2025年サンプルで試す</button></div></div>`}
function vList(H){
  if(!H.length)return emptyMsg();
  const c=curCond();H.forEach(h=>{h.F=fit(h,c);h.T=rec(h.R)});
  const k=sortKey,s=[...H].sort((a,b)=>k==='fit'?b.F-a.F:k==='top3'?b.T.top3-a.T.top3:k==='pop'?(a.pop||99)-(b.pop||99):k==='age'?(a.age||0)-(b.age||0):(a.no||99)-(b.no||99));
  return `<div class="hd-bar"><label class="hd-note" for="hd-sort">並び順</label><select id="hd-sort">${[['no','馬番'],['fit','簡易適性スコア'],['top3','通算複勝率'],['pop','人気'],['age','年齢']].map(([v,l])=>`<option value="${v}"${v===k?' selected':''}>${l}</option>`).join('')}</select>${mode==='s2025'?`<button data-hd-res aria-pressed="${showRes}">${showRes?'結果を隠す':'結果を見る'}</button>`:''}</div>
  <div class="hd-cards">${s.map(h=>{const last=h.R.slice(-5);const noData=!h.R.length;return `<article class="hd-card" data-hd-card="${esc(h.no)}">
   <div class="hd-top">${wk(h)}<div><div class="hd-nm">${esc(h.name)}${showRes&&mode==='s2025'&&h.res?`<span class="hd-res">${esc(h.res.fin)}着</span>`:''}</div><div class="hd-meta">${[h.sex&&h.age?esc(h.sex)+esc(h.age):'',h.kg?esc(h.kg)+'kg':'',esc(h.jockey),h.pop?esc(h.pop)+'人気':'',h.odds?esc(h.odds)+'倍':''].filter(Boolean).join(' · ')||'詳細未入力'}</div></div>
   <div class="hd-rk">適性<br><b>${noData?'–':h.F}</b></div></div>
   <div class="hd-meter"><i style="width:${noData?0:h.F}%"></i></div>
   ${noData?`<p class="hd-note" style="margin:6px 0 0">戦績が未入力です（「入力」から追加）</p>`:`<div class="hd-row2"><span>通算 ${h.T.n}戦 ${recStr(h.T)}</span><span>複勝率 ${pct(h.T.top3)}</span></div>
   <div class="hd-chips"><span class="hd-note" style="align-self:center">近走</span>${last.map(r=>`<span class="hd-chip ${r.fin===1?'w':r.fin&&r.fin<=3?'p':''}">${r.fin??'消'}</span>`).join('')}</div>`}</article>`}).join('')}</div>
  <p class="hd-note">適性スコアは、今回の条件（芝${RC.dist}m前後・右回り・${RC.venue}・選んだ馬場と天候・G1）に近いレースの複勝率を、件数が少ない条件ほど馬の芝全体の複勝率に寄せて重み付けした簡易の目安です。強さの順位ではありません。近走の「消」は取消・中止。カードをタップで詳細。</p>`;
}
function vHeat(H){
  if(!H.length)return emptyMsg();
  const grp=[];COLS.forEach(c=>{const g=grp[grp.length-1];if(g&&g[0]===c[0])g[1]++;else grp.push([c[0],1])});
  return `<p class="hd-note">色＝その条件での複勝率（3着以内の割合）、小さな数字＝出走数。マスをタップで成績内訳。表は横にスクロールできます。</p>
  <div class="hd-legend">0%${HEAT.map(c=>`<i style="background:${c}"></i>`).join('')}100%</div>
  <div class="hd-scroll"><table class="hd-heat"><thead><tr><th class="sn"></th>${grp.map(g=>`<th colspan="${g[1]}" class="grp">${g[0]}</th>`).join('')}</tr>
  <tr><th class="sn">馬</th>${COLS.map(c=>`<th>${c[1]}</th>`).join('')}</tr></thead><tbody>
  ${H.map(h=>`<tr><th class="sn">${esc(h.no)} ${esc(h.name)}</th>${COLS.map(c=>{const o=rec(h.R.filter(c[2]));if(!o.n)return `<td class="h" style="color:var(--mute)">–</td>`;const dark=o.top3>=.5;return `<td class="h" data-hd-tip="${esc(h.name)}｜${c[0]} ${c[1]}：${recStr(o)}（勝率${pct(o.win)}・複勝率${pct(o.top3)}）" style="background:${heatC(o.top3)};color:${dark?'#fff':'#121a15'}">${pct(o.top3)}<small>${o.n}走</small></td>`}).join('')}</tr>`).join('')}
  </tbody></table></div>
  <p class="hd-note">回りは競馬場から判定（東京・中京・新潟や左回りの海外・地方場を左、それ以外を右）。G1はレース名から判定（Jpn1を含む）。天候・馬場が空欄の戦績はその列に入りません。</p>`;
}
function vHorse(H){
  if(!H.length)return emptyMsg();
  if(!H.find(h=>h.no===sel))sel=H[0].no;
  const h=H.find(x=>x.no===sel),T=rec(h.R);
  const groups=[...new Set(COLS.map(c=>c[0]))];
  const jk={};h.R.filter(r=>r.jockey).forEach(r=>{(jk[r.jockey]=jk[r.jockey]||[]).push(r)});
  const bar=o=>o.n?`<i style="width:${o.win*100}%;background:var(--red)"></i><i style="width:${(o.top3-o.win)*100}%;background:var(--gold)"></i>`:'';
  return `<div class="hd-pick">${H.map(x=>`<button aria-selected="${x.no===sel}" data-hd-pick="${esc(x.no)}">${esc(x.no)} ${esc(x.name)}</button>`).join('')}</div>
  <div class="hd-panel"><div class="hd-top">${wk(h)}<h3 style="margin:0">${esc(h.name)}</h3></div>
   <p class="hd-meta" style="margin:6px 0 10px">${[h.sex&&h.age?esc(h.sex)+esc(h.age):'',h.kg?'斤量'+esc(h.kg)+'kg':'',esc(h.jockey),esc(h.trainer||'')].filter(Boolean).join(' · ')}${showRes&&mode==='s2025'&&h.res?`<br><b>結果 ${esc(h.res.fin)}着 ${esc(h.res.time)}（通過${esc(h.res.pass)}・上がり${esc(h.res.l3)}）</b>`:''}</p>
   <div class="hd-prof">${[['通算',T.n?`${T.n}戦 ${recStr(T)}`:''],['勝率 / 複勝率',T.n?`${pct(T.win)} / ${pct(T.top3)}`:''],['父',h.sire],['母（母父）',`${h.dam||''}${h.damsire?`（${h.damsire}）`:''}`],['生年月日',h.birth],['毛色',h.color],['生産',h.breeder],['馬体重',h.bw],['人気',h.pop?h.pop+'番人気':'']].map(([k,v])=>`<div><span>${k}</span>${esc(v||'未入力')}</div>`).join('')}</div></div>
  ${h.R.length?`<div class="hd-panel"><h3>着順の推移</h3><p class="hd-note" style="margin:0">上ほど好走（帯は3着以内）。<span style="color:var(--turf2)">●</span>芝 <span style="color:#a0662a">■</span>ダート、塗りつぶしは重賞。点をタップで詳細。</p><div class="hd-fig" id="hd-trend"><svg role="img" aria-label="着順の推移"></svg></div></div>
  <div class="hd-panel hd-bars"><h3>条件別の成績</h3><p class="hd-note" style="margin:0">棒＝<span style="color:var(--red)">1着</span>と<span style="color:var(--gold)">2〜3着</span>の割合。右は 1着-2着-3着-4着以下 の回数。</p>
   ${groups.map(g=>`<h4>${g}</h4>${COLS.filter(c=>c[0]===g).map(c=>{const o=rec(h.R.filter(c[2]));return `<div class="r"><span>${c[1]}</span><span class="t">${bar(o)}</span><span class="v">${o.n?recStr(o):'–'}</span></div>`}).join('')}`).join('')}
   ${Object.keys(jk).length?`<h4>騎手別（騎手名がある戦績のみ・★は今回の騎手）</h4>${Object.entries(jk).sort((a,b)=>b[1].length-a[1].length).map(([j,rs])=>{const o=rec(rs);return `<div class="r"><span>${esc(j)}${j===h.jockey?' ★':''}</span><span class="t">${bar(o)}</span><span class="v">${recStr(o)}</span></div>`}).join('')}`:''}
  </div>
  <div class="hd-panel"><h3>全戦績</h3><div class="hd-scroll"><table class="hd-stack"><thead><tr><th>日付</th><th>レース</th><th>場</th><th>距離</th><th>天候</th><th>馬場</th><th class="n">着順</th><th class="n">頭数</th><th class="n">人気</th><th>騎手</th><th class="n">斤量</th></tr></thead><tbody>
   ${[...h.R].reverse().map(r=>`<tr><td>${esc(r.date)}</td><td>${esc(r.race)}</td><td>${esc(r.venue)}</td><td>${esc(r.surf)}${esc(r.dist??'')}</td><td>${esc(r.weather)}</td><td>${esc(r.going)}</td><td class="n">${r.fin??'取消・中止'}</td><td class="n">${esc(r.field??'')}</td><td class="n">${esc(r.pop??'')}</td><td>${esc(r.jockey)}</td><td class="n">${esc(r.kg)}</td></tr>`).join('')}
  </tbody></table></div></div>`:`<div class="hd-panel"><p class="hd-note">戦績が未入力です。「入力」タブで貼り付けると、グラフと条件別成績が出ます。</p></div>`}`;
}
function drawTrend(){
  const box=root&&root.querySelector('#hd-trend');if(!box)return;const s=box.querySelector('svg');
  const h=horses().find(x=>x.no===sel);if(!h)return;
  const R=h.R.filter(r=>r.fin);const W=s.clientWidth,Hh=s.clientHeight;if(!W||!R.length)return;
  const P={l:34,r:12,t:14,b:24};const maxF=Math.max(10,...R.map(r=>Math.max(r.fin,r.field||0)));
  const x=i=>P.l+(R.length<2?(W-P.l-P.r)/2:i*(W-P.l-P.r)/(R.length-1));
  const y=f=>P.t+(f-1)*(Hh-P.t-P.b)/(maxF-1);
  let g=`<rect x="${P.l}" y="${y(1)-6}" width="${W-P.l-P.r}" height="${y(3)-y(1)+12}" fill="var(--gold)" opacity=".12"/>`;
  [1,3,5,10,maxF].filter((v,i,a)=>a.indexOf(v)===i).forEach(v=>{g+=`<line x1="${P.l}" x2="${W-P.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${P.l-6}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="var(--mute)">${v}着</text>`});
  g+=`<polyline fill="none" stroke="var(--mute)" stroke-width="1.5" points="${R.map((r,i)=>x(i)+','+y(r.fin)).join(' ')}"/>`;
  const yrs={};R.forEach((r,i)=>{const yy=r.date.slice(0,4);if(!(yy in yrs))yrs[yy]=i});
  let lastX=-99;Object.entries(yrs).forEach(([yy,i])=>{if(x(i)-lastX<34)return;lastX=x(i);g+=`<text x="${x(i)}" y="${Hh-6}" font-size="11" fill="var(--mute)" text-anchor="${i===0?'start':'middle'}">${yy}</text>`});
  R.forEach((r,i)=>{const col=r.surf==='ダ'?'#a0662a':'var(--turf2)';const fill=r.grade?col:'var(--card)';
    const tip=esc(`${r.date} ${r.race}｜${r.venue} ${r.surf}${r.dist??''} ${r.going}｜${r.fin}着/${r.field??'?'}頭${r.pop?' '+r.pop+'人気':''}${r.jockey?' '+r.jockey:''}`);
    g+=(r.surf==='ダ'?`<rect x="${x(i)-5}" y="${y(r.fin)-5}" width="10" height="10" rx="2"`:`<circle cx="${x(i)}" cy="${y(r.fin)}" r="5.5"`)+` fill="${fill}" stroke="${col}" stroke-width="2"/><circle cx="${x(i)}" cy="${y(r.fin)}" r="14" fill="transparent" data-hd-tip="${tip}"/>`});
  s.innerHTML=g;
}
function vEdit(H){
  if(SET())return `<div class="hd-empty"><p>${mode==='s2025'?'2025年サンプル':'2026年予想メンバー'}は見るだけです。</p><button class="hd-pri" data-hd-y="live">今年のデータを入力する</button></div>`;
  if(!H.length)return emptyMsg()+bulkPanel();
  if(!H.find(h=>h.no===sel))sel=H[0].no;
  const e=H.find(h=>h.no===sel);
  const f=(k,l,t='text',ph='')=>`<label>${l}<input data-hd-f="${k}" type="${t}" value="${esc(e[k]??'')}" placeholder="${esc(ph)}"${t==='number'?' inputmode="decimal"':''}></label>`;
  return `<p class="hd-note">${dbState==='db'?'保存すると2人の画面に反映されます。':'共有データにつながっていないため、この端末にだけ保存されます。'}馬番・馬名・騎手は「出走馬」タブで変更します。</p>
  <div class="hd-pick">${H.map(x=>`<button aria-selected="${x.no===sel}" data-hd-pick="${esc(x.no)}">${esc(x.no)} ${esc(x.name)}${x.R.length?'':' ・未'}</button>`).join('')}</div>
  <div class="hd-panel"><div class="hd-top">${wk(e)}<h3 style="margin:0">${esc(e.name)}</h3><span class="hd-meta" style="margin-left:auto">${esc(e.jockey)}</span></div>
   <div class="hd-form" style="margin-top:12px">
   <label>性<select data-hd-f="sex">${['','牡','牝','せん'].map(v=>`<option${(e.sex||'')===v?' selected':''}>${v}</option>`).join('')}</select></label>
   ${f('age','年齢','number')}${f('kg','斤量','number','58')}${f('pop','人気','number')}${f('trainer','調教師')}${f('sire','父')}${f('dam','母')}${f('damsire','母父')}${f('birth','生年月日','text','2022-03-10')}${f('color','毛色')}${f('breeder','生産者')}${f('bw','馬体重','text','502(+2)')}</div>
   <label class="hd-note" style="display:grid;gap:4px;margin-top:12px">戦績（1行1レース、カンマかタブ区切り）<textarea data-hd-f="runs" placeholder="2025/11/30,東京,晴,ジャパンC(GI),17,3,戸崎圭太,58,芝2400,良,5">${esc(e.runs||'')}</textarea></label>
   <p class="hd-note">並び：日付, 競馬場, 天気, レース名, 頭数, 着順, 騎手, 斤量, 距離（芝2000／ダ1800）, 馬場（良・稍・重・不良）, 人気。騎手を省いた10列でも読めます。取消・中止は着順を0に。レース名に (GI) (GII) などを付けると重賞として数えます。</p>
   <div class="hd-bar"><button class="hd-pri" data-hd-save>保存</button></div><div class="hd-status" id="hd-st"></div></div>
  ${bulkPanel()}`;
}
function bulkPanel(){return `<div class="hd-panel"><h3>まとめて読み込み・書き出し</h3><p class="hd-note">全馬分をJSONで貼り付けて一括登録、または書き出してバックアップできます。形式：{"horses":[{"no":1,"name":"…","jockey":"…","age":4,"runs":"…"}]}</p>
   <textarea id="hd-bulk"></textarea>
   <label class="hd-note" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" id="hd-repl" style="width:22px;min-height:22px"> 出走馬（馬番・馬名・騎手）もこの内容で置き換える</label>
   <div class="hd-bar" style="margin-top:8px"><button data-hd-imp>読み込む</button><button data-hd-exp>書き出す</button><button data-hd-copy>コピー</button></div><div class="hd-status" id="hd-st2"></div></div>`}

// ---------- 描画 ----------
function draw(){if(!root)return;if(!chosen)mode=RC.data?'live':(ctx.horses||[]).some(e=>e&&String(e.name||'').trim())?'live':(P2026()?'p2026':'s2025');root.innerHTML=`<div class="hd">${shell(horses())}</div>`;if(sub==='horse')drawTrend()}
const busy=()=>root&&root.contains(document.activeElement)&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);

// ---------- 保存 ----------
const DET=['sex','age','kg','pop','trainer','sire','dam','damsire','birth','color','breeder','bw','runs'];
async function saveDetail(name,d){
  const k=keyOf(name);details[k]={...d,name,updatedAt:Date.now()};saveLocal();
  if(ctx.db)await ctx.db.doc('horsedata/'+k).set(details[k]);
}
function readForm(){const o={};root.querySelectorAll('[data-hd-f]').forEach(el=>{const k=el.dataset.hdF;let v=el.value.trim();if(['age','kg','pop'].includes(k))v=v===''?null:Number(v);o[k]=v});return o}

// ---------- イベント ----------
const tip=document.createElement('div');tip.id='hd-tip';document.body.appendChild(tip);
function showTip(el){tip.textContent=el.dataset.hdTip;tip.style.display='block';const r=el.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(r.left,innerWidth-270))+'px';tip.style.top=(r.bottom+6+tip.offsetHeight>innerHeight?r.top-tip.offsetHeight-6:r.bottom+6)+'px';clearTimeout(showTip.t);showTip.t=setTimeout(()=>tip.style.display='none',3500)}
addEventListener('scroll',()=>tip.style.display='none',{passive:true});
function bind(el){
  el.addEventListener('click',async e=>{
    const t=e.target.closest('button,[data-hd-card],[data-hd-tip]');if(!t)return;const d=t.dataset;
    if(d.hdTip!==undefined){showTip(t);return}
    if(d.hdY){mode=d.hdY;chosen=true;sel=null;draw();return}
    if(d.hdT){sub=d.hdT;draw();return}
    if(d.hdCard!==undefined){sel=Number(d.hdCard);sub='horse';draw();root.scrollIntoView({block:'start'});return}
    if(d.hdPick!==undefined){sel=Number(d.hdPick);draw();return}
    if('hdRes' in d){showRes=!showRes;draw();return}
    if('hdSave' in d){const h=horses().find(x=>x.no===sel);const st=root.querySelector('#hd-st');if(!h)return;
      const o=readForm();const bad=parseRuns(o.runs).filter(r=>!r.surf||!r.dist).length;
      try{await saveDetail(h.name,o);draw();const s2=root.querySelector('#hd-st');if(s2)s2.textContent=`保存しました。${bad?`距離が読めない戦績が${bad}行あります（例：芝2000）。`:''}`}catch(err){st.textContent='保存できませんでした（閲覧のみの権限かもしれません）：'+(err?.message||err)}return}
    if('hdExp' in d){const H=horses();root.querySelector('#hd-bulk').value=JSON.stringify({cond,horses:H.map(h=>{const o={no:h.no,name:h.name,jockey:h.jockey};DET.forEach(k=>{if(h[k]!=null&&h[k]!=='')o[k]=h[k]});return o})},null,1);root.querySelector('#hd-st2').textContent='書き出しました。コピーして保管できます。';return}
    if('hdCopy' in d){const ta=root.querySelector('#hd-bulk');try{await navigator.clipboard.writeText(ta.value);root.querySelector('#hd-st2').textContent='コピーしました。'}catch(err){ta.select();root.querySelector('#hd-st2').textContent='コピーできませんでした。選択した文字を手動でコピーしてください。'}return}
    if('hdImp' in d){const st=root.querySelector('#hd-st2');try{
      const j=JSON.parse(root.querySelector('#hd-bulk').value);const arr=Array.isArray(j)?j:j.horses;if(!Array.isArray(arr))throw new Error('horses が見つかりません');
      const ok=arr.filter(h=>h&&String(h.name||'').trim());
      for(const h of ok){const o={};DET.forEach(k=>{if(h[k]!=null)o[k]=h[k]});await saveDetail(String(h.name).trim(),o)}
      if(root.querySelector('#hd-repl').checked){if(!ctx.db)throw new Error('出走馬の置き換えは共有データにつながっている時だけできます。詳細データは保存済みです');await ctx.db.doc(RC.doc('race/entries')).set({horses:ok.map(h=>({no:Number(h.no)||0,name:String(h.name).trim(),jockey:h.jockey||''}))})}
      draw();const s2=root.querySelector('#hd-st2');if(s2)s2.textContent=`${ok.length}頭分を読み込みました。`}catch(err){st.textContent='読み込めませんでした：'+err.message}return}
  });
  el.addEventListener('change',e=>{const t=e.target;if(t.id==='hd-sort'){sortKey=t.value;draw()}
    if(t.dataset.hdC){cond={...cond,[t.dataset.hdC]:t.value};saveLocal();if(ctx.db)ctx.db.doc(RC.doc('race/conditions')).set(cond).catch(()=>{});draw()}});
  el.addEventListener('mouseover',e=>{const t=e.target.closest('[data-hd-tip]');if(t)showTip(t)});
  el.addEventListener('mouseout',e=>{if(e.target.closest('[data-hd-tip]'))tip.style.display='none'});
  new ResizeObserver(()=>{if(sub==='horse')drawTrend()}).observe(el);
}
function subscribe(db){
  if(subscribed||!db)return;subscribed=true;
  db.collection('horsedata').onSnapshot(snap=>{if(snap.metadata&&snap.metadata.fromCache&&!snap.docs.length)return;const m={};snap.docs.forEach(d=>{const v=d.data();m[d.id]={...v}});details=m;dbState='db';saveLocal();if(!busy())draw()},()=>{dbState='local';if(!busy())draw()});
  db.doc(RC.doc('race/conditions')).onSnapshot(s=>{if(s.exists){cond={...cond,...s.data()};saveLocal();if(!busy())draw()}},()=>{});
}

window.ArimaDataTab={render(c){
  ctx=c||ctx;
  if(c&&c.root&&c.root!==root){root=c.root;bind(root)}
  if(c&&c.db)subscribe(c.db);
  if(busy())return; // 入力中は描き直さない（相手の保存などで予想帳が再描画しても入力が消えないように）
  draw();
}};
})();
