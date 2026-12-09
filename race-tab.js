/* 有馬ドットレース：予想帳の「レース」タブ用部品
   使い方: ArimaRace.mount(要素, {getHorses, getPreds, db})
     getHorses() -> [{no,name,jockey, (任意) age,sex,coat}]   … race/entries の horses
     getPreds()  -> {p1:{name,marks:{馬番:'◎'}}, p2:{...}}     … preds/p1, preds/p2
     db          -> window.claude.use('db') の結果（無ければ null。能力値はこの端末だけに保存）
   出走馬や予想が変わったら ArimaRace.update() を呼ぶ。db は後から ArimaRace.setDb(db) でも渡せる。
   能力値・馬場・天候は db の race/sim に {stats:{馬番:{...}}, ground, weather} で保存。 */
(function(){
const CSS=`
.ar{--ar-red:#ff5a36;--ar-yel:#ffd447;--ar-p1:var(--p1,#e0301e);--ar-p2:var(--p2,#1e5fe0)}
.ar *{box-sizing:border-box;min-width:0}
.ar .ar-dot{font-family:"DotGothic16",monospace;font-weight:400}
.ar-stage{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:12px}
.ar-screen{background:#000;border:4px solid #3b2a1c;border-radius:6px;box-shadow:inset 0 0 0 2px #6b4b2e;padding:5px}
.ar-cv{display:block;width:100%;height:auto;image-rendering:pixelated;background:#222;touch-action:manipulation}
.ar-call{font-family:"DotGothic16",monospace;font-size:clamp(14px,3.8vw,17px);background:#0a0a0a;color:var(--ar-yel);padding:6px 8px;min-height:2.3em;line-height:1.35}
.ar-board{background:#0a0f0c;color:#f2f0e6;border:4px solid #2c2c2c;border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:6px}
.ar-board h3{font:400 15px "DotGothic16",monospace;margin:0;color:#a9c2b4}
.ar-mm{width:100%;max-width:260px;align-self:center;aspect-ratio:2/1;image-rendering:pixelated}
.ar-stand{list-style:none;margin:0;padding:0;font-family:"DotGothic16",monospace;font-size:14px;columns:2;column-gap:10px}
.ar-stand li{display:flex;gap:5px;align-items:center;padding:1px 0;break-inside:avoid}
.ar-stand b{width:1.5em;text-align:right;color:var(--ar-yel);flex:none}
.ar-stand .ar-n{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.ar-wk{display:inline-block;flex:none;width:22px;text-align:center;font:400 12px/20px "DotGothic16",monospace;border:1px solid #0005;border-radius:3px}
.ar-ctrl{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 0;align-items:center}
.ar button{font:inherit;font-weight:700;min-height:44px;padding:0 14px;border-radius:10px;border:2px solid var(--line,#ccc);background:var(--card,#fff);color:var(--ink,#111);cursor:pointer}
.ar button.ar-go{background:var(--ar-red);border-color:var(--ar-red);color:#fff;flex:1 1 140px;font-size:18px}
.ar button[aria-pressed=true]{background:var(--ink,#111);color:var(--bg,#fff);border-color:var(--ink,#111)}
.ar select,.ar input{font:inherit;font-size:16px;min-height:44px;padding:0 8px;border:1px solid var(--line,#ccc);border-radius:8px;background:var(--bg,#fff);color:var(--ink,#111)}
.ar label{font-size:13px;color:var(--mute,#666);display:flex;gap:6px;align-items:center}
.ar-ctrl label{white-space:nowrap;flex:none}
.ar-seg{display:flex;gap:4px}.ar-seg button{padding:0 10px}
.ar-sec{margin-top:18px}
.ar-sec h3{font-size:18px;margin:0 0 8px}
.ar-picks{display:grid;gap:6px}
.ar-pick{display:flex;gap:8px;align-items:center;font-weight:700}
.ar-pick i{width:12px;height:12px;border-radius:3px;flex:none}
.ar-res{font-family:"DotGothic16",monospace;font-size:17px;margin-top:6px}
.ar-bars{display:grid;grid-template-columns:minmax(0,max-content) minmax(40px,1fr) max-content max-content;gap:4px 8px;font-size:14px;align-items:center}
.ar-bars .ar-h{color:var(--mute,#666);font-size:13px}
.ar-nm{display:flex;gap:6px;align-items:center;overflow:hidden;white-space:nowrap}
.ar-bar{height:14px;background:var(--line,#ddd);position:relative;border-radius:3px;overflow:hidden}
.ar-bar i{position:absolute;inset:0 auto 0 0;background:#e3a700}
.ar-bar s{position:absolute;inset:0 auto 0 0;background:#5aa57c}
.ar-num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.ar-ed{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px 16px;margin-top:10px}
.ar-sl{display:grid;grid-template-columns:5em minmax(0,1fr) 2.2em;gap:8px;align-items:center;font-size:14px}
.ar-sl input[type=range]{min-height:44px;padding:0;border:0;background:none;accent-color:#1a6b40;width:100%}
.ar-sl output{text-align:right;font-variant-numeric:tabular-nums;font-weight:700}
.ar-note{font-size:13px;color:var(--mute,#666)}
.ar textarea{width:100%;min-height:110px;font:13px/1.4 monospace;padding:8px;border:1px solid var(--line,#ccc);border-radius:8px;background:var(--bg,#fff);color:var(--ink,#111)}
.ar details{margin-top:12px}.ar summary{cursor:pointer;min-height:36px;color:var(--mute,#666)}
.ar ul{margin:6px 0 0;padding-left:1.2em;font-size:14px}
@media(max-width:760px){.ar-stage{grid-template-columns:minmax(0,1fr)}.ar-stand{columns:4}.ar-stand li{font-size:13px}.ar-mm{max-width:220px}}
@media(max-width:520px){.ar-stand{columns:2}}
`;
const HTML=`
<div class="ar-ctrl" style="margin:0 0 10px"><span class="ar-seg" data-r="mode" role="group" aria-label="走る馬"><button data-m="live" aria-pressed="true">今年の出走馬</button><button data-m="s2025" aria-pressed="false">2025年有馬の16頭</button></span></div>
<div class="ar-stage">
  <div>
    <div class="ar-screen"><canvas class="ar-cv" data-r="cv" width="384" height="216" aria-label="レース画面"></canvas><div class="ar-call" data-r="call">ゲートイン完了。スタートを押してください</div></div>
    <div class="ar-ctrl">
      <button class="ar-go ar-dot" data-r="start">スタート</button>
      <button data-r="replay">同じ展開でもう一度</button>
    </div>
    <div class="ar-ctrl">
      <span class="ar-seg" data-r="spd" role="group" aria-label="再生速度"><button data-s="1" aria-pressed="true">×1</button><button data-s="2" aria-pressed="false">×2</button><button data-s="4" aria-pressed="false">×4</button></span>
      <label>馬場 <select data-r="gnd"><option>良</option><option>稍重</option><option>重</option><option>不良</option></select></label>
      <label>天候 <select data-r="wx"><option>晴</option><option>曇</option><option>雨</option><option>雪</option></select></label>
    </div>
  </div>
  <div class="ar-board"><h3>コース図</h3><canvas class="ar-mm" data-r="mm" width="200" height="100"></canvas><h3>順位</h3><ol class="ar-stand" data-r="stand"></ol></div>
</div>
<div class="ar-sec"><h3 data-r="pickh">2人の◎の結果</h3><div class="ar-picks" data-r="picks"></div><div class="ar-res" data-r="pres"></div></div>
<div class="ar-sec"><h3>1000回走らせた勝率</h3>
  <div class="ar-ctrl" style="margin:0 0 10px"><button data-r="mc">1000回シミュレーション</button><span class="ar-note" data-r="mcst"></span></div>
  <div class="ar-bars" data-r="bars"><span class="ar-note" style="grid-column:1/-1">今の馬場・天候で各馬の勝率（黄）と3着内率（緑）を出します。</span></div></div>
<details class="ar-sec"><summary><b>各馬の能力値を見る</b>（戦績から自動計算。触らなくてOK）</summary>
  <p class="ar-note" data-r="srcnote"></p>
  <label>馬 <select data-r="hsel" style="flex:1"></select></label>
  <div class="ar-ed" data-r="ed"></div>
  <details><summary>まとめて貼り付け・書き出し（JSON）</summary>
    <textarea data-r="json" aria-label="能力値JSON"></textarea>
    <div class="ar-ctrl"><button data-r="copy">コピー</button><button data-r="load">貼り付けた内容を読み込む</button><span class="ar-note" data-r="jst"></span></div></details>
  <details><summary>結果の決まり方（仮の計算ルール）</summary><ul>
    <li>スピードが巡航速度、スタミナが持久力。尽きると失速し、根性が高いほど粘ります。</li>
    <li>脚質で序盤の位置取りが変わり、ラスト約500mから瞬発力で末脚。脚をためた馬ほど伸びます。</li>
    <li>ペースはレースごとに変わり、逃げ・先行馬が多いほどハイペースになりやすい。スローなら前が残り、ハイなら差し・追込が届きやすくなります。</li>
    <li>中山適性（中山の芝での成績が他より良いか）が高い馬は、小回りのコーナーでロスが少なく、全体の走りも少し良くなります。</li>
    <li>前の馬のすぐ後ろにつけると風よけになり、スタミナを温存して末脚が少し伸びます。</li>
    <li>ゴール前の急坂（ラスト200m）でパワーが効き、コーナーは外を回るほど距離ロス。</li>
    <li>馬場が重いほど全体が遅くなり、道悪の数値が低い馬は不利、高い馬は有利。雨・雪は展開が荒れやすくなります。</li>
    <li>斤量（3歳56kg・古馬58kg・牝馬−2kg）、騎手力（仕掛けとブレ）、7歳以上のスタミナ低下も反映。</li>
    <li>2025年モードと、出走馬に戦績データがある場合は、戦績から能力値を自動で作ります（騎手力は一律70）。</li>
    <li>係数はすべて仮の設定で、中山2500mのコース形状もおおよそです。</li></ul></details>
</details>`;

const STY=['逃げ','先行','差し','追込'];
const COATS={'鹿毛':['#8a4b24','#4e2812'],'黒鹿毛':['#4a2a18','#24130a'],'青鹿毛':['#2b2220','#120c0b'],'栗毛':['#b5651d','#6e3a0e'],'栃栗毛':['#8c4a1c','#5a2c0c'],'芦毛':['#b9b9b4','#77777a'],'白毛':['#f2f2ee','#b8b8b8']};
const WAKU=[['#f4f4f4','#222'],['#222','#fff'],['#e33b2e','#fff'],['#2f6fe0','#fff'],['#f3d31c','#222'],['#2aa84a','#fff'],['#f08a1d','#222'],['#f39ac4','#222']];
const NUMK=[['spd','スピード'],['sta','スタミナ'],['pow','パワー'],['kick','瞬発力'],['guts','根性'],['mud','道悪'],['nak','中山適性'],['jk','騎手力']];
const DEF={age:4,sex:'牡',coat:'鹿毛',style:1,spd:70,sta:70,pow:70,kick:70,guts:70,mud:50,nak:50,jk:65};
/* 出走馬が未登録のときのデモ用（架空の馬） */
const DEMO=[['ユキミノサクラ',4,'牝','栗毛',78,1,82,80,70,84,76,55],['ゴールドアーチ',5,'牡','鹿毛',72,2,80,86,78,82,80,70],['ハヤテノツルギ',3,'牡','黒鹿毛',85,1,88,84,74,86,78,48],['シロガネスター',6,'牡','芦毛',66,3,76,88,72,90,84,62],['カゲロウライン',4,'牡','青鹿毛',70,0,84,78,80,70,86,66],['アマツヒバリ',3,'牝','鹿毛',74,2,83,80,68,88,72,40],['ベニノホムラ',5,'牡','栗毛',80,1,85,85,82,80,82,78],['クロガネボルト',7,'牡','黒鹿毛',62,0,78,74,86,66,90,85],['ミナモノヒカリ',4,'牡','鹿毛',76,2,86,90,76,85,80,58],['サザンクロス',5,'セ','栃栗毛',64,3,74,82,70,87,74,72],['ツキカゲマル',3,'牡','鹿毛',82,2,87,86,75,89,79,52],['オオゾラノウタ',6,'牝','芦毛',68,1,79,83,71,78,77,60],['イナズマリュウセイ',4,'牡','黒鹿毛',77,1,86,81,84,79,81,64],['フユノタイヨウ',5,'牡','栗毛',60,0,80,76,78,72,85,74],['ハルカゼノミチ',4,'牡','青鹿毛',71,3,82,88,73,88,76,50],['ヨイヤミノツバサ',8,'牡','鹿毛',58,2,72,84,70,80,88,80]]
  .map((a,i)=>({no:i+1,name:a[0],jockey:'',age:a[1],sex:a[2],coat:a[3],jk:a[4],style:a[5],spd:a[6],sta:a[7],pow:a[8],kick:a[9],guts:a[10],mud:a[11]}));

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const wt=h=>(h.age<=3?56:58)-(h.sex==='牝'?2:0);
function wakuOf(no,n){if(n<=8)return no;const base=Math.floor(n/8),extra=n%8;let c=0;for(let w=1;w<=8;w++){c+=base+(w>8-extra?1:0);if(no<=c)return w}return 8}
const wk=(no,n)=>WAKU[(wakuOf(no,n)||1)-1];

/* ---------- 戦績から能力値を作る ---------- */
function parseRuns(txt){
  return String(txt||'').split(/\n/).map(l=>l.trim()).filter(Boolean).map(l=>{const f=l.split(/[,\t]/).map(x=>x.trim());if(f.length===10)f.splice(6,0,'');
    const[date,venue,weather,race,field,fin,jockey,kg,course,going,pop]=f;const m=(course||'').match(/(芝|ダ)\D*(\d{3,4})/);
    return{date,venue:(venue||'').replace(/\d/g,''),race:race||'',field:parseInt(field,10)||0,fin:parseInt(fin,10)||0,surf:m?m[1]:'',dist:m?+m[2]:0,going:going||''}}).filter(r=>r.fin>0);
}
const shrink=(raw,n,prior,k)=>prior+(raw-prior)*n/(n+k);
function derive(h){
  const R=parseRuns(h.runs).sort((a,b)=>a.date.localeCompare(b.date));if(!R.length)return null;
  const turf=R.filter(r=>r.surf==='芝'),use=(turf.length>=3?turf:R).slice(-12);
  const q=r=>r.field>1?1-(r.fin-1)/(r.field-1):(r.fin<=3?0.8:0.4);
  const cls=r=>/\(G1|\(GI\)|\(Jpn1/.test(r.race)?1:/\(G(II|III|2|3)|Jpn[23]/.test(r.race)?0.85:/\(L\)|S$|S\(|賞$|杯$|特別|C$/.test(r.race)?0.72:0.55;
  const avg=(a,f)=>a.length?a.reduce((t,r)=>t+f(r),0)/a.length:null;
  const all=avg(use,r=>q(r)*cls(r)),n=use.length;
  const sub=(fn)=>{const a=use.filter(fn);return{v:avg(a,r=>q(r)*cls(r)),n:a.length}};
  const rel=(o,sc)=>o.n?shrink(50+(o.v-all)*sc,o.n,50,3):50;
  const lg=sub(r=>r.dist>=2400),sh=sub(r=>r.dist&&r.dist<=1800),slope=sub(r=>/中山|阪神/.test(r.venue)),big=sub(r=>/東京|京都|新潟/.test(r.venue));
  const nk=sub(r=>r.venue==='中山'&&r.surf==='芝'),ot=sub(r=>r.venue!=='中山'),wet=sub(r=>/稍|重|不/.test(r.going)),fins=use.map(r=>q(r)),mean=fins.reduce((a,b)=>a+b,0)/n,sd=Math.sqrt(fins.reduce((a,b)=>a+(b-mean)**2,0)/n);
  const pop=+h.pop||0,mk=pop?(1-(pop-1)/15):0.5;
  const o={
    spd:Math.round(clamp(50+all*42+mk*10,40,98)),
    sta:Math.round(clamp(rel(lg,70)+20+(lg.n/n)*12+(sh.n/n>0.5?-10:0),35,98)),
    pow:Math.round(clamp(rel(slope,70)+22,35,98)),
    kick:Math.round(clamp(rel(big,70)+14+all*16,35,98)),
    guts:Math.round(clamp(92-sd*70,40,95)),
    mud:Math.round(clamp(wet.n?shrink(50+(wet.v-all)*120,wet.n,50,2):50,15,95)),
    nak:Math.round(clamp(nk.n&&ot.n?shrink(50+(nk.v-ot.v)*110,nk.n,50,2):50,15,95)),
    jk:70};
  const p=String(h.res&&h.res.pass||'').split('-').map(Number).filter(x=>x>0);
  if(p.length){const first=(p[0]+(p[1]||p[0]))/2,N=+h.field||16;o.style=first<=1.5?0:first<=N*0.35?1:first<=N*0.7?2:3}
  return o;
}
/* ---------- course & simulation ---------- */
const L=2500,LAP=1667,FIN=0.2;
const uAt=d=>(((FIN-(L-d)/LAP)%1)+1)%1;
const secOf=u=>u<0.3?0:u<0.5?1:u<0.8?2:3;
const SECN=['ホームストレッチ','1〜2コーナー','向正面','3〜4コーナー'];
const inCorner=d=>{const s=secOf(uAt(d));return s===1||s===3};
function rng(seed){let s=seed%2147483647;if(s<=0)s+=2147483646;return()=>(s=s*16807%2147483647)/2147483647}
function gauss(r){return Math.sqrt(-2*Math.log(r()+1e-9))*Math.cos(6.2832*r())}
function makeRace(hs,g,w,seed){
  const r=rng(seed),wet=w>=2?1.6:1;
  const R=hs.map((h,i)=>{
    const sp=+h.spd,st=+h.sta,jk=+h.jk,age=+h.age;
    const gp=g*0.06*(1-(+h.mud)/60)+g*0.12;
    const form=gauss(r)*0.16*(1.3-jk/100)*wet,late=gauss(r)*0.22*wet;
    const x={h,i,d:0,v:0,lane:i*0.85,tl:i*0.85,
      cruise:16.45+(sp-70)*0.008-(wt(h)-55)*0.02-gp+form+(age===3?0.04:0)+((+h.nak||50)-50)*0.006,
      pool:118+st*0.7-Math.max(0,age-6)*5,t:null,ex:false,
      late,spurt:L-(480+(h.style>=2?110:0)+(jk-60)*2.2+gauss(r)*30*(1.2-jk/100))};
    x.stam=x.pool;return x});
  const fr=hs.filter(h=>(h.style|0)===0).length,pr=hs.filter(h=>(h.style|0)===1).length;
  const pace=clamp(gauss(r)*0.22+0.12*(fr-1)+0.03*(pr-4),-0.5,0.6);
  return{R,t:0,r,g,wet,done:false,order:[],pace,t1000:null};
}
function step(rc,dt){
  const R=rc.R,N=R.length,r=rc.r;
  const ord=R.slice().sort((a,b)=>b.d-a.d);
  ord.forEach((x,k)=>x.rank=k);
  for(const x of R){
    if(x.t!==null){x.d+=x.v*dt;continue}
    const h=x.h,pw=+h.pow,kk=+h.kick,gu=+h.guts,jk=+h.jk;
    let tg=x.cruise;
    if(x.d<x.spurt){const want=[0,.22,.58,.85][h.style|0],me=N>1?x.rank/(N-1):0;
      tg+=clamp((me-want)*0.9,-0.35,0.45)+(h.style==0&&x.d<500?0.25:0)+((h.style|0)<=1?rc.pace*0.5:0)}
    else tg+=x.late+0.9+(kk-75)*0.012+(+h.spd-75)*0.012+Math.max(0,x.stam/x.pool)*1.0+[0,0,.1,.22][h.style|0]+((h.style|0)>=2?rc.pace*0.45:-rc.pace*0.15);
    if(x.stam<=0){tg=x.cruise-1.6*(1-gu/130);x.ex=true}
    if(x.d>L-200)tg-=0.15+0.6*(1-pw/100);
    if(inCorner(x.d))tg-=x.lane*0.03+(50-(+h.nak||50))*0.004;
    tg+=gauss(r)*0.12*(1.3-jk/100)*rc.wet;
    let draft=false;
    for(const y of R){if(y===x)continue;const gap=y.d-x.d;if(gap>0.5&&gap<12)draft=true;
      if(gap>0&&gap<3&&Math.abs(y.lane-x.lane)<0.9&&tg>y.v){if(r()<0.04+jk/1200)x.tl=y.lane+1.1;else tg=Math.min(tg,y.v+0.05)}}
    if(draft&&x.d>=x.spurt)tg+=0.25;
    const acc=x.d<120?2.6+pw*0.012:0.9+pw*0.006;
    x.v+=clamp(tg-x.v,-1.2*dt,acc*dt);
    x.stam-=Math.pow(Math.max(x.v,1)/16.55,3)*(draft?0.93:1)*(1+rc.g*0.03)*(1+(wt(h)-55)*0.015)*dt;
    const nd=x.d+x.v*dt;
    if(nd>=L){x.t=rc.t+(L-x.d)/Math.max(x.v,1);rc.order.push(x)}
    x.d=nd;
    let clear=true;for(const y of R){if(y!==x&&Math.abs(y.d-x.d)<4&&y.lane<x.lane&&x.lane-y.lane<1.2){clear=false;break}}
    if(clear&&x.tl>0)x.tl-=0.25*dt;
    x.tl=clamp(x.tl,0,15);x.lane+=clamp(x.tl-x.lane,-0.6*dt,0.6*dt);
  }
  rc.t+=dt;if(rc.t1000===null&&ord[0]&&ord[0].d>=1000)rc.t1000=rc.t;if(rc.order.length===N)rc.done=true;
  return ord;
}

/* ---------- pixel art ---------- */
const BODY=['..........cc............','.........cccc...........','........ssss............','.......sssssk...........','......ssssss.......dd...','......wwssss......dbbb..','..dd.bwwwwbbbbbbbdbbbbb.','.ddd.bbbbbbbbbbbbbbbb.bb','dd...bbbbbbbbbbbbbbb..bd','d....bbbbbbbbbbbbbbb....','.....bbbbbbbbbbbbbbb....','......bbbbbbbbbbbbb.....'];
const LEGS=[[[3,-2],[-2,2],[4,-1],[-3,1]],[[1,0],[0,0],[2,0],[-1,0]],[[-2,2],[3,-2],[-3,1],[4,-1]],[[0,1],[1,-1],[0,1],[1,-1]]];
const DIG=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111'];

let el,q,cx,mx,W=384,H=216,opt={},db=null;
let sim={stats:{},ground:0,weather:0},rc=null,ord=[],seed=1,speed=1,last=0,mounted=false,lastRes=null,mcRes=null,selNo=1;
const LS='arima-dotrace-v2';
function digits(n,x,y,c){const s=String(n);cx.fillStyle=c;for(let k=0;k<s.length;k++){const b=DIG[+s[k]];for(let j=0;j<15;j++)if(b[j]==='1')cx.fillRect(x+k*4+j%3,y+(j/3|0),1,1)}}
function horse(x,y,h,N,fr){
  const [c1,c2]=COATS[h.coat]||COATS['鹿毛'],[wc,tc]=wk(h.no,N);
  const col={b:c1,d:c2,s:wc,c:wc,w:'#fff',k:'#f1c9a0'};
  cx.fillStyle='rgba(0,0,0,.28)';cx.fillRect(x+3,y+17,18,2);
  const lg=LEGS[fr];
  [[7,lg[0]],[9,lg[1]],[16,lg[2]],[18,lg[3]]].forEach(([lx,[dx,ky]],k)=>{cx.fillStyle=k%2?c2:c1;
    for(let j=0;j<6;j++){const px=lx+Math.round(dx*j/5)+(j>2?Math.round(ky*(j-2)/3):0);cx.fillRect(x+px,y+11+j,1,1)}
    cx.fillStyle='#1a1a1a';cx.fillRect(x+lx+dx+ky,y+16,1,1)});
  BODY.forEach((row,j)=>{for(let i=0;i<row.length;i++){const ch=row[i];if(ch!=='.'){cx.fillStyle=col[ch];cx.fillRect(x+i,y+j+(fr%2&&j>3?1:0),1,1)}}});
  if(wc==='#f4f4f4'){cx.fillStyle='#888';cx.fillRect(x+8,y+1,4,1)}
  cx.fillStyle=wc;cx.fillRect(x+7,y-7,String(h.no).length*4+1,7);if(wc==='#f4f4f4'){cx.fillStyle='#666';cx.fillRect(x+7,y-1,String(h.no).length*4+1,1)}digits(h.no,x+8,y-6,tc);
}
function sky(wx){
  const b=wx===0?['#2b2d5c','#4a3f78','#8a4f86','#d9667a','#f39a6b','#ffc98a']:wx===1?['#4b5563','#5d6675','#717a88','#868e9a','#9aa1ab','#b0b6be']:wx===2?['#2c3440','#36404d','#414c5a','#4c5867','#586474','#647081']:['#6e7c8f','#7f8c9e','#909cac','#a2acba','#b4bdc8','#c7ced6'];
  b.forEach((c,i)=>{cx.fillStyle=c;cx.fillRect(0,i*13,W,13)});
  if(wx===0){cx.fillStyle='#ffe7a8';cx.fillRect(W-84,52,12,12);cx.fillRect(W-86,54,16,8)}
}
function scene(cam,sec,g,wx,t){
  sky(wx);
  for(let i=-1;i<8;i++){const bx=Math.floor(i*70-(cam*0.08)%70);cx.fillStyle=wx===0?'#3b3466':'#4a5566';
    for(let k=0;k<35;k++){const hg=Math.round(18-Math.abs(k-17)*0.9);cx.fillRect(bx+k*2,78-hg,2,hg)}}
  cx.fillStyle=wx===0?'#2c2850':'#3a4555';cx.fillRect(0,78,W,8);
  if(sec===0){for(let i=-1;i<6;i++){const sx=Math.floor(i*90-(cam*0.45)%90);
      cx.fillStyle='#d8d4c8';cx.fillRect(sx,54,84,40);cx.fillStyle='#7a7466';cx.fillRect(sx,50,84,6);
      for(let r=0;r<5;r++)for(let c=0;c<20;c++){cx.fillStyle=((r*7+c*3+i)%5)?'#3d3a52':'#c94b4b';cx.fillRect(sx+3+c*4,60+r*6,2,3)}
      cx.fillStyle='#ffd447';for(let c=0;c<10;c++)cx.fillRect(sx+4+c*8,56,3,1)}}
  else for(let i=-1;i<20;i++){const tx=Math.floor(i*24-(cam*0.45)%24);cx.fillStyle='#173b2a';cx.fillRect(tx+4,66,14,22);cx.fillRect(tx+7,58,8,8);cx.fillStyle='#21503a';cx.fillRect(tx+6,68,6,14)}
  const tA=g<=1?['#2f8a3e','#2a7d37']:['#2a6a35','#245d2f'];
  cx.fillStyle='#e9e6da';cx.fillRect(0,94,W,2);
  for(let x=0;x<W;x++){cx.fillStyle=tA[Math.floor((cam*3+x)/60)&1];cx.fillRect(x,96,1,H-96)}
  cx.fillStyle='#f4f2ea';
  for(let wd=Math.floor(cam/5)*5;wd<cam+W/3;wd+=5){const px=Math.round((wd-cam)*3);cx.fillRect(px,90,1,6);cx.fillRect(px,206,1,6)}
  cx.fillRect(0,90,W,1);cx.fillRect(0,206,W,1);
  for(let m=200;m<L;m+=200){const px=Math.round((L-m-cam)*3);if(px>-20&&px<W+20){cx.fillStyle='#eee';cx.fillRect(px,74,2,20);cx.fillStyle='#222';cx.fillRect(px-6,70,15,7);digits(m/100,px-5,71,'#fff')}}
  const fx=Math.round((L-cam)*3);if(fx>-10&&fx<W+10){for(let j=0;j<26;j++){cx.fillStyle=j%4<2?'#e33b2e':'#fff';cx.fillRect(fx,68+j,3,1)}cx.fillStyle='rgba(255,255,255,.55)';cx.fillRect(fx+1,96,1,110)}
  if(wx===2){cx.fillStyle='rgba(190,210,235,.55)';for(let k=0;k<90;k++)cx.fillRect(Math.floor((k*53+t*240)%W),Math.floor((k*97+t*420)%H),1,4)}
  if(wx===3){cx.fillStyle='#fff';for(let k=0;k<70;k++)cx.fillRect(Math.floor(((k*53+Math.sin(t+k)*8+t*20)%W+W)%W),Math.floor((k*71+t*40)%H),2,2)}
}
function minimap(){
  mx.fillStyle='#0a0f0c';mx.fillRect(0,0,200,100);
  const pt=u=>{const s=0.3,c=0.2,Rr=30,x0=50,x1=150,cy=50;
    if(u<s)return[x0+(u/s)*100,cy-Rr];if(u<s+c){const a=-Math.PI/2+((u-s)/c)*Math.PI;return[x1+Rr*Math.cos(a),cy+Rr*Math.sin(a)]}
    if(u<2*s+c)return[x1-((u-s-c)/s)*100,cy+Rr];const a=Math.PI/2+((u-2*s-c)/c)*Math.PI;return[x0+Rr*Math.cos(a),cy+Rr*Math.sin(a)]};
  mx.strokeStyle='#2f8a3e';mx.lineWidth=8;mx.beginPath();for(let k=0;k<=100;k++){const[a,b]=pt(k/100);k?mx.lineTo(a,b):mx.moveTo(a,b)}mx.closePath();mx.stroke();
  mx.fillStyle='#d8d4c8';mx.fillRect(70,4,60,8);
  const[fxp,fyp]=pt(FIN);mx.fillStyle='#e33b2e';mx.fillRect(fxp,fyp-6,2,12);
  if(!rc){const[a,b]=pt(uAt(0));mx.fillStyle='#fff';mx.fillRect(a-1,b-6,2,12);return}
  const N=rc.R.length;
  rc.R.slice().sort((a,b)=>a.d-b.d).forEach(x=>{const[a,b]=pt(uAt(Math.min(x.d,L)));mx.fillStyle=wk(x.h.no,N)[0];const X=Math.round(a)-2,Y=Math.round(b)-2+(x.lane/5|0);mx.fillRect(X,Y,4,4);mx.strokeStyle='#000';mx.lineWidth=1;mx.strokeRect(X-.5,Y-.5,5,5)});
}

/* ---------- data ---------- */
let mode='live',ov25={};
function s2025(){return window.ARIMA_S2025&&Array.isArray(window.ARIMA_S2025.horses)?window.ARIMA_S2025:null}
function field(){
  if(mode==='s2025'&&s2025()){const S=s2025(),N=S.horses.length;
    const list=S.horses.map(h=>{const d=derive({...h,field:N})||{};return{...DEF,...d,...(ov25[h.no]||{}),no:h.no,name:h.name,jockey:h.jockey||'',age:+h.age||4,sex:h.sex==='せん'?'セ':(h.sex||'牡'),coat:COATS[h.color]?h.color:'鹿毛',res:h.res,pop:h.pop}}).sort((a,b)=>a.no-b.no);
    return{list,demo:false,s25:true,missing:0}}
  const src=(opt.getHorses&&opt.getHorses())||[];
  const real=src.filter(h=>h&&h.no>0).sort((a,b)=>a.no-b.no);
  const demo=!real.length;
  const list=demo?DEMO:real.map(h=>{const s=sim.stats[h.no]||{};const o={...DEF};
    ['age','sex','coat'].forEach(k=>{if(h[k]!=null&&h[k]!=='')o[k]=h[k]});
    if(h.runs&&!sim.stats[h.no]){const d=derive(h);if(d)Object.assign(o,d)}
    Object.assign(o,s);return{...o,no:h.no,name:h.name||('（'+h.no+'番）'),jockey:h.jockey||''}});
  return{list,demo,missing:demo?0:real.filter(h=>!sim.stats[h.no]).length};
}
function preds(){const p=(opt.getPreds&&opt.getPreds())||{};
  return['p1','p2'].map((k,i)=>{const d=p[k]||{};const no=Object.entries(d.marks||{}).find(([,m])=>m==='◎');return{name:d.name||(i?'予想者B':'予想者A'),pick:no?+no[0]:null,col:i?'var(--ar-p2)':'var(--ar-p1)'}})}
function loadLocal(){try{const s=JSON.parse(localStorage.getItem(LS));if(s&&s.stats)sim={stats:{},ground:0,weather:0,...s}}catch(e){}}
let tSave=0,pend=false;
function save(){try{localStorage.setItem(LS,JSON.stringify(sim))}catch(e){}
  if(!db)return;clearTimeout(tSave);pend=true;
  tSave=setTimeout(async()=>{try{await db.doc('race/sim').set(sim)}catch(e){}finally{setTimeout(()=>pend=false,800)}},600)}
function setDb(d){if(!d||db===d)return;db=d;
  try{db.doc('race/sim').onSnapshot(s=>{if(s.exists&&!pend){const d=s.data();sim={stats:d.stats||{},ground:d.ground|0,weather:d.weather|0};try{localStorage.setItem(LS,JSON.stringify(sim))}catch(e){};update()}},()=>{})}catch(e){}}

/* ---------- ui ---------- */
function standings(){
  const F=field(),N=F.list.length,list=rc?ord.map(x=>x.h):F.list;
  q('stand').innerHTML=list.map((h,k)=>{const[wc,tc]=wk(h.no,N);return`<li><b>${rc?k+1:''}</b><span class="ar-wk" style="background:${wc};color:${tc}">${h.no}</span><span class="ar-n">${esc(h.name)}</span></li>`}).join('');
}
function picksUI(){
  const F=field(),P=preds();
  if(F.s25){const act=F.list.filter(h=>h.res).sort((a,b)=>a.res.fin-b.res.fin);
    q('picks').innerHTML=`<div class="ar-note">2025年の実際の結果：${act.slice(0,3).map(h=>`${h.res.fin}着 ${h.no} ${esc(h.name)}`).join('、')}</div>`;
    let t='';if(lastRes)t=`<div>シミュの1〜3着：${lastRes.slice(0,3).map(no=>{const h=F.list.find(x=>x.no===no);return`${no} ${esc(h.name)}（実際${h.res?h.res.fin+'着':'－'}）`}).join('、')}</div>`;
    else if(mcRes){const i=F.list.findIndex(h=>h.res&&h.res.fin===1),j=[...F.list.keys()].sort((a,b)=>mcRes.win[b]-mcRes.win[a]);
      t=`<div>実際の勝ち馬 ${esc(F.list[i].name)} のシミュ勝率：${(mcRes.win[i]/mcRes.T*100).toFixed(1)}%（${j.indexOf(i)+1}番目）</div>`}
    q('pres').innerHTML=t;return}
  q('picks').innerHTML=P.map(p=>{const h=F.list.find(x=>x.no===p.pick);return`<div class="ar-pick"><i style="background:${p.col}"></i>${esc(p.name)}の◎　${h?`${h.no} ${esc(h.name)}`:'<span class="ar-note">まだ◎がありません（「予想」タブで印を打てます）</span>'}</div>`}).join('');
  let t='';
  if(lastRes)t=P.map(p=>{const pos=lastRes.indexOf(p.pick)+1;return`<div style="color:${p.col}">${esc(p.name)}：${pos?pos+'着'+(pos===1?'　的中！':''):'－'}</div>`}).join('');
  else if(mcRes)t=P.map(p=>{const i=F.list.findIndex(h=>h.no===p.pick);return`<div style="color:${p.col}">${esc(p.name)}の◎の勝率：${i>=0?(mcRes.win[i]/mcRes.T*100).toFixed(1)+'%':'－'}</div>`}).join('');
  q('pres').innerHTML=t;
}
function editor(){
  const F=field(),L2=F.list;
  q('srcnote').textContent=F.s25?'2025年の出走馬16頭。能力値は各馬の戦績（着順・レースの格・距離・コース・馬場）と当日の人気から自動で作り、脚質だけは当日の通過順から決めています。スライダーの変更はこの端末だけで、共有されません。':F.demo?'出走馬がまだ登録されていないので、架空のサンプル16頭で走ります。「出走馬」タブで登録すると自動で入れ替わります。':
    `出走馬${L2.length}頭。${F.missing?`${F.missing}頭は能力値が未入力のため仮の値（全項目70前後）で走ります。`:'全頭の能力値が入っています。'}能力値の数字は仮のもので、2人で共有されます。`;
  if(!L2.some(h=>h.no===selNo))selNo=L2[0]?L2[0].no:1;
  q('hsel').innerHTML=L2.map(h=>`<option value="${h.no}"${h.no===selNo?' selected':''}>${h.no} ${esc(h.name)}</option>`).join('');
  const h=L2.find(x=>x.no===selNo);if(!h){q('ed').innerHTML='';return}
  const dis=F.demo?' disabled':'';const ro25=F.s25;
  const sel=(k,lab,opts)=>`<label>${lab} <select data-k="${k}"${dis} style="flex:1">${opts.map(([v,t])=>`<option value="${esc(v)}"${String(h[k])===String(v)?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
  q('ed').innerHTML=sel('style','脚質',STY.map((s,i)=>[i,s]))+sel('sex','性別',[['牡','牡'],['牝','牝'],['セ','セン']])+
    `<label>年齢 <input type="number" min="2" max="12" data-k="age" value="${esc(h.age)}"${dis} style="width:5em"> 歳　斤量${wt(h)}kg</label>`+sel('coat','毛色',Object.keys(COATS).map(c=>[c,c]))+
    NUMK.map(([k,lab])=>`<div class="ar-sl"><span>${lab}</span><input type="range" min="0" max="100" data-k="${k}" value="${esc(h[k])}"${dis} aria-label="${lab}"><output>${esc(h[k])}</output></div>`).join('');
  if(ro25)q('ed').querySelectorAll('[data-k=sex],[data-k=age],[data-k=coat]').forEach(x=>x.disabled=true);
  q('json').value=JSON.stringify(L2.map(h=>({no:h.no,name:h.name,age:h.age,sex:h.sex,coat:h.coat,style:h.style,spd:h.spd,sta:h.sta,pow:h.pow,kick:h.kick,guts:h.guts,mud:h.mud,jk:h.jk})));
}
function update(){if(!mounted)return;
  q('pickh').textContent=mode==='s2025'?'実際の結果と比べる':'2人の◎の結果';
  q('mode').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===mode));
  q('mode').hidden=!s2025();if(!rc)standings();picksUI();
  const a=document.activeElement;if(!(a&&el.contains(a)&&a.closest('[data-r=ed]')))editor();
  q('gnd').selectedIndex=sim.ground;q('wx').selectedIndex=sim.weather}

function draw(t){
  if(!rc){const F=field(),N=F.list.length;scene(L-2490,2,sim.ground,sim.weather,t);
    F.list.forEach((h,i)=>horse(Math.round(W/2-30+((i*13)%24)-(N>8?i%2*6:0)),Math.round(100+i*(96/Math.max(N,1))),h,N,1));minimap();return}
  const lead=ord[0],foc=ord[Math.min(3,ord.length-1)];
  let cam=(lead.d+foc.d)/2-W/6-10;cam=Math.max(cam,lead.d-W/3+14);
  scene(cam,secOf(uAt(Math.min(lead.d,L))),sim.ground,sim.weather,t);
  const N=rc.R.length;
  rc.R.slice().sort((a,b)=>a.lane-b.lane).forEach(x=>{const px=Math.round((x.d-cam)*3)-22,py=Math.round(100+x.lane*6);
    if(px>-30&&px<W+5)horse(px,py,x.h,N,x.v<1?1:Math.floor((x.d/2.2+x.i)%4))});
  minimap();
}
function loop(ts){
  if(!el.isConnected){mounted=false;return}
  const dt=Math.min(0.05,(ts-last)/1000||0);last=ts;
  const vis=el.offsetParent!==null;
  if(rc&&!rc.done){for(let k=0;k<speed*2;k++){ord=step(rc,dt/2);if(rc.done)break}
    if(rc.done)finish();else if(vis){const l=ord[0],rest=L-l.d;
      q('call').textContent=l.d<60?'スタートしました！':rest<400?`残り${Math.max(0,Math.round(rest/10)*10)}m！ 先頭は${l.h.name}、${ord[1]?ord[1].h.name+'が迫る':''}`:(rc.t1000!==null&&l.d<1400?`1000m通過 ${rc.t1000.toFixed(1)}秒（${paceName(rc)}）先頭は${l.h.name}`:`${SECN[secOf(uAt(Math.min(l.d,L)))]}　先頭は${l.h.name}`);
      if(Math.floor(ts/300)!==Math.floor((ts-dt*1000)/300))standings()}}
  if(vis)draw(ts/1000);
  requestAnimationFrame(loop);
}
const paceName=rc=>rc.pace<-0.15?'スローペース':rc.pace>0.2?'ハイペース':'平均ペース';
function finish(){
  ord=rc.order.slice();standings();lastRes=ord.map(x=>x.h.no);
  const w=ord[0],t=w.t,m=Math.floor(t/60),s=(t-m*60).toFixed(1).padStart(4,'0');
  const mg=ord[1]?(ord[1].t-w.t)*w.v/2.4:0;
  q('call').textContent=`${w.h.no} ${w.h.name}が1着！ ${paceName(rc)}、タイム${m}:${s}　2着と${mg<0.3?'ハナ':mg<0.6?'クビ':mg.toFixed(1)+'馬身'}差`;
  picksUI();
}
function start(again){const F=field();if(!F.list.length)return;if(!again||!seed)seed=Math.floor(Math.random()*1e6)+1;
  rc=makeRace(F.list,sim.ground,sim.weather,seed);ord=step(rc,0);lastRes=null;q('pres').textContent='レース中…'}
function runMC(){
  const F=field(),N=F.list.length;if(!N)return;const win=Array(N).fill(0),top3=Array(N).fill(0),T=1000;let k=0;q('mc').disabled=true;
  const chunk=()=>{for(let j=0;j<40&&k<T;j++,k++){const r=makeRace(F.list,sim.ground,sim.weather,k*7919+13);let n=0;while(!r.done&&n++<3000)step(r,0.25);
      r.order.forEach((x,p)=>{if(p===0)win[x.i]++;if(p<3)top3[x.i]++})}
    q('mcst').textContent=`${k} / ${T} 回`;
    if(k<T)setTimeout(chunk,0);else{q('mc').disabled=false;mcRes={win,top3,T};lastRes=null;showMC(F)}};
  chunk();
}
function showMC(F){
  const{win,top3,T}=mcRes,N=F.list.length,idx=[...Array(N).keys()].sort((a,b)=>win[b]-win[a]||top3[b]-top3[a]);
  q('bars').innerHTML='<span class="ar-h">馬</span><span class="ar-h"></span><span class="ar-h ar-num">勝率</span><span class="ar-h ar-num">3着内</span>'+idx.map(i=>{const h=F.list[i],[wc,tc]=wk(h.no,N);
    return`<span class="ar-nm"><span class="ar-wk" style="background:${wc};color:${tc}">${h.no}</span>${esc(h.name)}</span><span class="ar-bar"><s style="width:${top3[i]/T*100}%"></s><i style="width:${win[i]/T*100}%"></i></span><span class="ar-num">${(win[i]/T*100).toFixed(1)}%</span><span class="ar-num">${(top3[i]/T*100).toFixed(1)}%</span>`}).join('');
  q('mcst').textContent=`馬場${['良','稍重','重','不良'][sim.ground]}・${['晴','曇','雨','雪'][sim.weather]}で${T}回`;
  picksUI();
}
function setStat(k,v){const F=field();if(F.demo)return;
  if(F.s25){ov25={...ov25,[selNo]:{...(ov25[selNo]||{}),[k]:v}};rc=null;mcRes=null;return}const h=F.list.find(x=>x.no===selNo);if(!h)return;
  const cur=sim.stats[selNo]||{};const base={};['style','sex','age','coat',...NUMK.map(a=>a[0])].forEach(x=>base[x]=h[x]);
  sim.stats={...sim.stats,[selNo]:{...base,...cur,[k]:v}};rc=null;mcRes=null;save()}

function mount(target,o){
  el=target;opt=o||{};
  if(!document.getElementById('ar-css')){const s=document.createElement('style');s.id='ar-css';s.textContent=CSS;document.head.appendChild(s);
    const f=document.createElement('link');f.rel='stylesheet';f.href='https://fonts.googleapis.com/css2?family=DotGothic16&display=swap';document.head.appendChild(f)}
  el.classList.add('ar');el.innerHTML=HTML;
  q=r=>el.querySelector(`[data-r="${r}"]`);
  W=(el.clientWidth||innerWidth)<560?256:384;
  const cv=q('cv');cv.width=W;cx=cv.getContext('2d');mx=q('mm').getContext('2d');
  loadLocal();
  q('mode').onclick=e=>{const b=e.target.closest('[data-m]');if(!b||b.dataset.m===mode)return;mode=b.dataset.m;rc=null;ord=[];lastRes=null;mcRes=null;
    q('bars').innerHTML='<span class="ar-note" style="grid-column:1/-1">今の馬場・天候で各馬の勝率（黄）と3着内率（緑）を出します。</span>';q('mcst').textContent='';
    q('call').textContent=mode==='s2025'?'2025年有馬記念の16頭がゲートイン。スタートを押してください':'ゲートイン完了。スタートを押してください';update()};
  q('start').onclick=()=>start(false);
  q('replay').onclick=()=>start(true);
  q('spd').onclick=e=>{const b=e.target.closest('button');if(!b)return;speed=+b.dataset.s;q('spd').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))};
  q('gnd').onchange=e=>{sim.ground=e.target.selectedIndex;mcRes=null;save()};
  q('wx').onchange=e=>{sim.weather=e.target.selectedIndex;mcRes=null;save()};
  q('mc').onclick=runMC;
  q('hsel').onchange=e=>{selNo=+e.target.value;editor()};
  q('ed').addEventListener('input',e=>{const t=e.target,k=t.dataset.k;if(!k)return;
    if(t.type==='range'){t.nextElementSibling.textContent=t.value;setStat(k,+t.value)}});
  q('ed').addEventListener('change',e=>{const t=e.target,k=t.dataset.k;if(!k||t.type==='range')return;
    let v=t.value;if(k==='age')v=clamp(+v||4,2,12);if(k==='style')v=+v;setStat(k,v);editor()});
  q('copy').onclick=async()=>{try{await navigator.clipboard.writeText(q('json').value);q('jst').textContent='コピーしました'}catch(e){q('json').select();q('jst').textContent='選択しました。手動でコピーしてください'}};
  q('load').onclick=()=>{try{const a=JSON.parse(q('json').value);if(!Array.isArray(a))throw 0;const F=field();if(F.demo||F.s25)throw 1;
      const st={...sim.stats};let n=0;
      a.forEach(o=>{const no=+o.no;if(!F.list.some(h=>h.no===no))return;const s={};
        s.style=clamp(+o.style|0,0,3);s.sex=['牡','牝','セ'].includes(o.sex)?o.sex:'牡';s.age=clamp(+o.age||4,2,12);s.coat=COATS[o.coat]?o.coat:'鹿毛';
        NUMK.forEach(([k])=>s[k]=clamp(+o[k]||50,0,100));st[no]=s;n++});
      sim.stats=st;rc=null;mcRes=null;save();update();q('jst').textContent=`${n}頭分を読み込みました`}
    catch(e){q('jst').textContent=e===1?(mode==='s2025'?'2025年モードでは読み込めません':'出走馬を登録してから読み込んでください'):'読み込めませんでした。JSONの形を確認してください'}};
  if(opt.db)setDb(opt.db);
  mounted=true;update();requestAnimationFrame(loop);
}
window.ArimaRace={mount,update,setDb,derive,_t:{makeRace,step,field,setMode:m=>{mode=m}}};
})();
