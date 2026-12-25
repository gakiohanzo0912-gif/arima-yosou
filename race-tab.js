/* 有馬ドットレース：予想帳の「レース」タブ用部品
   使い方: ArimaRace.mount(要素, {getHorses, getPreds, db})
     getHorses() -> [{no,name,jockey, (任意) age,sex,coat}]   … race/entries の horses
     getPreds()  -> {p1:{name,marks:{馬番:'◎'}}, p2:{...}}     … preds/p1, preds/p2
     db          -> window.claude.use('db') の結果（無ければ null。能力値はこの端末だけに保存）
   出走馬や予想が変わったら ArimaRace.update() を呼ぶ。db は後から ArimaRace.setDb(db) でも渡せる。
   能力値・馬場・天候は db の race/sim に {stats:{馬番:{...}}, ground, weather} で保存。 */
(function(){
const RC=window.RACE||{id:'arima',doc:p=>p,ls:k=>k,dist:2500,venue:'中山',date:'2026-12-27'};
const VN=RC.venue||'中山';
const CSS=`
.ar{--ar-red:#ff5a36;--ar-yel:#ffd447;--ar-p1:var(--p1,#e0301e);--ar-p2:var(--p2,#1e5fe0)}
.ar *{box-sizing:border-box;min-width:0}
.ar .ar-dot{font-family:"DotGothic16",monospace;font-weight:400}
.ar-stage{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:12px}
.ar-screen{background:#000;border:4px solid #3b2a1c;border-radius:6px;box-shadow:inset 0 0 0 2px #6b4b2e;padding:5px}
.ar-cv{display:block;width:100%;height:auto;aspect-ratio:var(--ar-asp,16/9);background:#222;touch-action:manipulation}
.ar-call{font-family:"DotGothic16",monospace;font-size:clamp(14px,3.8vw,17px);background:#0a0a0a;color:var(--ar-yel);padding:6px 8px;min-height:2.3em;line-height:1.35}
.ar-board{background:#0a0f0c;color:#f2f0e6;border:4px solid #2c2c2c;border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:6px}
.ar-board h3{font:400 15px "DotGothic16",monospace;margin:0;color:#a9c2b4}
.ar-mm{width:100%;max-width:260px;align-self:center;aspect-ratio:2/1;image-rendering:pixelated}
.ar-stand{list-style:none;margin:0;padding:0;font-family:"DotGothic16",monospace;font-size:14px;columns:1;column-gap:14px}
.ar-stand li{display:flex;gap:5px;align-items:center;padding:1px 0;break-inside:avoid}
.ar-stand b{width:1.5em;text-align:right;color:var(--ar-yel);flex:none}
.ar-stand .ar-n{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;flex:1}
.ar-gap{margin-left:auto;color:#ffd447;font-size:12px;white-space:nowrap}.ar-gap small{color:#a9c2b4;font-size:11px}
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
.ar-mnote{background:#fff4cc;color:#5a4300;border:1px solid #e9cf72;border-radius:8px;padding:8px 10px;font-size:13px;margin:0 0 10px}
.ar-scroll{overflow-x:auto}
.ar-otbl{width:100%;border-collapse:collapse;font-size:14px}
.ar-otbl th{font-size:12px;color:var(--mute,#666);font-weight:400;text-align:right;padding:4px 4px;border-bottom:1px solid var(--line,#ddd)}
.ar-otbl th:nth-child(2){text-align:left}
.ar-otbl td{padding:5px 4px;border-bottom:1px solid var(--line,#ddd);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.ar-otbl td:nth-child(2){text-align:left;white-space:normal}
.ar-otbl b.ar-o{font-size:16px}
.ar-cd{display:inline-block;min-width:1.6em;text-align:center;font-weight:700;border-radius:4px;padding:0 3px;font-size:13px}
.ar-cd.c2{background:#ffe0d6;color:#a0260c}.ar-cd.c1{background:#fff1c9;color:#7a5600}.ar-cd.c0{color:var(--mute,#666)}.ar-cd.cm1{background:#e4ecf4;color:#33506e}.ar-cd.cm2{background:#e2e2e2;color:#444}
.ar-bet{border:2px solid var(--line,#ddd);border-radius:12px;padding:12px;margin-top:12px;display:grid;gap:10px}
.ar-who{display:flex;gap:8px;flex-wrap:wrap}.ar-who button{flex:1 1 130px;font-size:14px;white-space:nowrap;padding:0 8px}
.ar-who button[aria-pressed=true].w1{background:var(--ar-p1);border-color:var(--ar-p1);color:#fff}
.ar-who button[aria-pressed=true].w2{background:var(--ar-p2);border-color:var(--ar-p2);color:#fff}
.ar-chips{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:6px}
.ar .ar-chips button{min-height:44px;padding:0;font-size:16px;border-radius:8px;position:relative}
.ar .ar-chips button[aria-pressed=true]{background:#e33b2e;border-color:#e33b2e;color:#fff}
.ar-chips button i{position:absolute;top:1px;right:3px;font-size:10px;font-style:normal}
.ar-quote{font-family:"DotGothic16",monospace;font-size:18px}
.ar-slip{list-style:none;margin:0;padding:0;display:grid;gap:4px;font-size:14px}
.ar-slip li{display:flex;gap:8px;align-items:center;justify-content:space-between;border-bottom:1px dashed var(--line,#ddd);padding:3px 0}
.ar .ar-slip button{min-height:36px;padding:0 10px}
.ar-wset{display:grid;gap:8px;margin-top:6px}
.ar-wset label{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,9em) auto;gap:8px;align-items:center}
.ar-wset input{width:100%}
.ar-amt{display:grid;gap:6px}
.ar button:disabled{opacity:.45;cursor:not-allowed}
.ar-qa{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.ar .ar-qa button{padding:0 4px;font-size:14px}
.ar-bopt{display:flex;flex-wrap:wrap;gap:8px}.ar-bopt select{min-width:7em}
.ar-chk{min-height:44px}.ar-chk input{width:22px;height:22px;min-height:0}
.ar-rows{display:grid;gap:10px}.ar-rl{font-size:13px;font-weight:700;margin-bottom:4px}.ar-rl small{font-weight:400;color:var(--mute,#666)}
.ar-slip small{color:var(--mute,#666)}
.ar-hit{color:#b3261e;font-weight:700}
@media(max-width:400px){.ar-chips{grid-template-columns:repeat(6,minmax(0,1fr))}}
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
@media(max-width:760px){.ar-stage{grid-template-columns:minmax(0,1fr)}.ar-stand{columns:2}.ar-stand li{font-size:13px}.ar-mm{max-width:220px}}
@media(max-width:520px){.ar-stand{columns:1}}
`;
const HTML=`
<div class="ar-ctrl" style="margin:0 0 10px"><span class="ar-seg" data-r="mode" role="group" aria-label="走る馬"><button data-m="live" aria-pressed="true">登録馬</button><button data-m="p2026" aria-pressed="false">2026予想</button><button data-m="s2025" aria-pressed="false">2025年</button></span></div>
<div class="ar-mnote" data-r="mnote" hidden></div>
<div class="ar-stage">
  <div>
    <div class="ar-screen"><canvas class="ar-cv" data-r="cv" width="480" height="270" aria-label="レース画面"></canvas><div class="ar-call" data-r="call">ゲートイン完了。スタートを押してください</div></div>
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
  <div class="ar-board"><h3>コース図</h3><canvas class="ar-mm" data-r="mm" width="200" height="100"></canvas><h3>順位（着差・確定後は上がり3F）</h3><ol class="ar-stand" data-r="stand"></ol></div>
</div>
<div class="ar-sec"><h3 data-r="pickh">2人の◎の結果</h3><div class="ar-picks" data-r="picks"></div><div class="ar-res" data-r="pres"></div></div>
<div class="ar-sec"><h3>1万回走らせた勝率</h3>
  <div class="ar-ctrl" style="margin:0 0 10px"><button data-r="mc">1万回シミュレーション</button><span class="ar-note" data-r="mcst"></span></div>
  <div class="ar-bars" data-r="bars"><span class="ar-note" style="grid-column:1/-1">今の馬場・天候・状態で各馬の勝率（黄）と3着内率（緑）を出します。スマホだと1分ほどかかります。</span></div>
  <div class="ar-multi" data-r="multi" hidden></div></div>
<div class="ar-sec"><h3>仮想オッズと馬券</h3>
  <p class="ar-note" data-r="onote">各馬の戦績から作った能力・馬場・天候・当日の状態を入れて600回走らせ、その勝率からオッズを出しています。状態（◎好調・○上向き・－普通・△いまひとつ・×不安）は、近走の内容、前走からの間隔、馬場との相性、騎手との相性から評価した固定の値で、オッズも固定です（馬場を変えると道悪の相性だけ見直します）。所持金はこの端末に保存され、下の「所持金を変える」で自由に設定できます。</p>
  <div class="ar-ctrl" style="margin:0 0 8px"><span class="ar-note" data-r="ost"></span></div>
  <div class="ar-scroll"><table class="ar-otbl"><thead><tr><th>番</th><th>馬名・状態</th><th>勝率</th><th>単勝</th><th>複勝</th></tr></thead><tbody data-r="odds"></tbody></table></div>
  <div class="ar-bet">
    <div class="ar-who" data-r="who"></div>
    <label>券種 <select data-r="btype" style="flex:1"><option>単勝</option><option>複勝</option><option>枠連</option><option>馬連</option><option>ワイド</option><option>馬単</option><option>3連複</option><option>3連単</option></select></label>
    <div class="ar-bopt" data-r="bopt"></div>
    <div class="ar-rows" data-r="rows"></div>
    <div class="ar-quote" data-r="quote">馬を選んでください</div>
    <div class="ar-amt"><label><span data-r="amtl">金額</span> <input data-r="amt" type="text" inputmode="numeric" value="500" aria-label="賭け金（円）" style="width:8em"> 円</label>
      <div class="ar-qa" data-r="qa"><button data-qa="100">+100</button><button data-qa="1000">+1000</button><button data-qa="10000">+1万</button><button data-qa="all">全額</button><button data-qa="clr">クリア</button></div></div>
    <button class="ar-go" data-r="buy" style="font-size:16px">この馬券を買う</button>
    <ul class="ar-slip" data-r="slip"></ul>
    <details><summary>所持金を変える</summary><div class="ar-wset" data-r="wset"></div></details>
  </div>
  <div class="ar-res" data-r="payout"></div>
</div>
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
    <li>${VN}適性（${VN}の芝での成績が他より良いか）が高い馬は、コーナーでロスが少なく、全体の走りも少し良くなります。</li>
    <li>前の馬のすぐ後ろにつけると風よけになり、スタミナを温存して末脚が少し伸びます。</li>
    <li>ゴール前の急坂（ラスト200m）でパワーが効き、コーナーは外を回るほど距離ロス。</li>
    <li>馬場が重いほど全体が遅くなり、道悪の数値が低い馬は不利、高い馬は有利。雨・雪は展開が荒れやすくなります。</li>
    <li>斤量（3歳56kg・古馬58kg・牝馬−2kg）、騎手力（仕掛けとブレ）、7歳以上のスタミナ低下も反映。</li>
    <li>2025年モードと、出走馬に戦績データがある場合は、戦績から能力値を自動で作ります（騎手力は一律70）。</li>
    <li>馬券はJRAと同じ8券種（単勝・複勝・枠連・馬連・ワイド・馬単・3連複・3連単）と、通常・ボックス・ながし（馬単と3連単はマルチも）・フォーメーションで買えます。金額は1点あたりで、合計は点数×金額です。</li>
    <li>状態（◎好調〜×不安）は戦績から固定で評価（近走が通算より良いか、前走の着順、前走からの間隔、道悪の得意不得意、予定騎手での成績）。好調ほど少し速く走ります。オッズは勝率から計算した仮想のもので、馬連・馬単・ワイド・3連系は単勝の勝率から組み合わせの確率を推定しています（控除率 単複20%・馬連ワイド22.5%・馬単3連複25%・3連単27.5%）。</li>
    <li>係数はすべて仮の設定で、${VN}${RC.dist||2500}mのコース形状もおおよそです。</li></ul></details>
</details>`;

const STY=['逃げ','先行','差し','追込'];
const COATS={'鹿毛':['#8a4b24','#4e2812'],'黒鹿毛':['#4a2a18','#24130a'],'青鹿毛':['#2b2220','#120c0b'],'栗毛':['#b5651d','#6e3a0e'],'栃栗毛':['#8c4a1c','#5a2c0c'],'芦毛':['#b9b9b4','#77777a'],'白毛':['#f2f2ee','#b8b8b8']};
const WAKU=[['#f4f4f4','#222'],['#222','#fff'],['#e33b2e','#fff'],['#2f6fe0','#fff'],['#f3d31c','#222'],['#2aa84a','#fff'],['#f08a1d','#222'],['#f39ac4','#222']];
const NUMK=[['spd','スピード'],['sta','スタミナ'],['pow','パワー'],['kick','瞬発力'],['guts','根性'],['mud','道悪'],['nak',VN+'適性'],['jk','騎手力']];
const DEF={age:RC.age||4,sex:RC.sex||'牡',coat:'鹿毛',style:1,spd:70,sta:70,pow:70,kick:70,guts:70,mud:50,nak:50,jk:65};
/* 出走馬が未登録のときのデモ用（架空の馬） */
const DEMO=[['ユキミノサクラ',4,'牝','栗毛',78,1,82,80,70,84,76,55],['ゴールドアーチ',5,'牡','鹿毛',72,2,80,86,78,82,80,70],['ハヤテノツルギ',3,'牡','黒鹿毛',85,1,88,84,74,86,78,48],['シロガネスター',6,'牡','芦毛',66,3,76,88,72,90,84,62],['カゲロウライン',4,'牡','青鹿毛',70,0,84,78,80,70,86,66],['アマツヒバリ',3,'牝','鹿毛',74,2,83,80,68,88,72,40],['ベニノホムラ',5,'牡','栗毛',80,1,85,85,82,80,82,78],['クロガネボルト',7,'牡','黒鹿毛',62,0,78,74,86,66,90,85],['ミナモノヒカリ',4,'牡','鹿毛',76,2,86,90,76,85,80,58],['サザンクロス',5,'セ','栃栗毛',64,3,74,82,70,87,74,72],['ツキカゲマル',3,'牡','鹿毛',82,2,87,86,75,89,79,52],['オオゾラノウタ',6,'牝','芦毛',68,1,79,83,71,78,77,60],['イナズマリュウセイ',4,'牡','黒鹿毛',77,1,86,81,84,79,81,64],['フユノタイヨウ',5,'牡','栗毛',60,0,80,76,78,72,85,74],['ハルカゼノミチ',4,'牡','青鹿毛',71,3,82,88,73,88,76,50],['ヨイヤミノツバサ',8,'牡','鹿毛',58,2,72,84,70,80,88,80]]
  .map((a,i)=>({no:i+1,name:a[0],jockey:'',age:a[1],sex:a[2],coat:a[3],jk:a[4],style:a[5],spd:a[6],sta:a[7],pow:a[8],kick:a[9],guts:a[10],mud:a[11]}));

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const wt=h=>h.age<=2?(h.sex==='牝'?55:56):(h.age<=3?56:58)-(h.sex==='牝'?2:0);
function wakuOf(no,n){if(n<=8)return no;const base=Math.floor(n/8),extra=n%8;let c=0;for(let w=1;w<=8;w++){c+=base+(w>8-extra?1:0);if(no<=c)return w}return 8}
const wk=(no,n)=>WAKU[(wakuOf(no,n)||1)-1];

/* ---------- 戦績から能力値を作る ---------- */
function parseRuns(txt){
  return String(txt||'').split(/\n/).map(l=>l.trim()).filter(Boolean).map(l=>{const f=l.split(/[,\t]/).map(x=>x.trim());if(f.length===10)f.splice(6,0,'');
    const[date,venue,weather,race,field,fin,jockey,kg,course,going,pop]=f;const m=(course||'').match(/(芝|ダ)\D*(\d{3,4})/);
    return{date,jockey:(jockey||'').replace(/\s/g,''),venue:(venue||'').replace(/\d/g,''),race:race||'',field:parseInt(field,10)||0,fin:parseInt(fin,10)||0,surf:m?m[1]:'',dist:m?+m[2]:0,going:going||''}}).filter(r=>r.fin>0);
}
const shrink=(raw,n,prior,k)=>prior+(raw-prior)*n/(n+k);
function derive(h){
  const R=parseRuns(h.runs).sort((a,b)=>a.date.localeCompare(b.date));if(!R.length)return null;
  const turf=R.filter(r=>r.surf==='芝'),use=(turf.length>=3?turf:R).slice(-12);
  const q=r=>r.field>1?1-(r.fin-1)/(r.field-1):(r.fin<=3?0.8:0.4);
  const cls=r=>/\(G1|\(GI\)|\(Jpn1/.test(r.race)?1:/\(G(II|III|2|3)|Jpn[23]/.test(r.race)?0.85:/\(L\)|S$|S\(|賞$|杯$|特別|C$/.test(r.race)?0.72:0.55;
  const avg=(a,f)=>a.length?a.reduce((t,r)=>t+f(r),0)/a.length:null;
  const n=use.length,all0=avg(use,r=>q(r)*cls(r)),all=shrink(all0,n,0.5,4);
  const sub=(fn)=>{const a=use.filter(fn);return{v:avg(a,r=>q(r)*cls(r)),n:a.length}};
  const rel=(o,sc)=>o.n?shrink(50+(o.v-all)*sc,o.n,50,3):50;
  const lg=sub(r=>r.dist>=2400),sh=sub(r=>r.dist&&r.dist<=1800),slope=sub(r=>/中山|阪神/.test(r.venue)),big=sub(r=>/東京|京都|新潟/.test(r.venue));
  const nk=sub(r=>r.venue===VN&&r.surf==='芝'),ot=sub(r=>r.venue!==VN),wet=sub(r=>/稍|重|不/.test(r.going)),fins=use.map(r=>q(r)),mean=fins.reduce((a,b)=>a+b,0)/n,sd=Math.sqrt(fins.reduce((a,b)=>a+(b-mean)**2,0)/n);
  const pop=+h.pop||0,mk=pop?(1-(pop-1)/15):0.5;
  const o={
    spd:Math.round(clamp(50+all*42+mk*10,40,98)),
    sta:Math.round(clamp(rel(lg,70)+20+(lg.n/n)*12+(sh.n/n>0.5?-10:0),35,98)),
    pow:Math.round(clamp(rel(slope,70)+22,35,98)),
    kick:Math.round(clamp(rel(big,70)+14+all*16,35,98)),
    guts:Math.round(clamp(92-sd*70,40,95)),
    mud:Math.round(clamp(wet.n?shrink(50+(wet.v-all)*120,wet.n,50,2):50,15,95)),
    nak:Math.round(clamp(nk.n&&ot.n?shrink(50+(nk.v-ot.v)*110,nk.n,50,3):50,15,95)),
    jk:70};
  const p=String(h.res&&h.res.pass||'').split('-').map(Number).filter(x=>x>0);
  if(p.length){const first=(p[0]+(p[1]||p[0]))/2,N=+h.field||16;o.style=first<=1.5?0:first<=N*0.35?1:first<=N*0.7?2:3}
  return o;
}
/* ---------- course & simulation ---------- */
/* 中山内回りは1周1667m（有馬の2500は1周半、ホープフルの2000は正面スタートで1周と少し）。阪神1600外回りは向正面スタート・3〜4コーナー1回・直線約470m になるよう1周の長さを合わせる */
const L=RC.dist||2500,LAP=VN==='中山'?1667:L/0.7,FIN=0.2,MILE=L<2000;
const uAt=d=>(((FIN-(L-d)/LAP)%1)+1)%1;
const secOf=u=>u<0.3?0:u<0.5?1:u<0.8?2:3;
const SECN=['ホームストレッチ','1〜2コーナー','向正面','3〜4コーナー'];
const inCorner=d=>{const s=secOf(uAt(d));return s===1||s===3};
function rng(seed){let s=seed%2147483647;if(s<=0)s+=2147483646;return()=>(s=s*16807%2147483647)/2147483647}
function gauss(r){return Math.sqrt(-2*Math.log(r()+1e-9))*Math.cos(6.2832*r())}
function makeRace(hs,g,w,seed,cond){
  const r=rng(seed),wet=w>=2?1.6:1;
  const R=hs.map((h,i)=>{
    const sp=+h.spd,st=+h.sta,jk=+h.jk,age=+h.age;
    const gp=g*0.06*(1-(+h.mud)/60)+g*0.12;
    const form=gauss(r)*0.16*(1.3-jk/100)*wet+((cond&&cond[h.no])||0)*0.035,late=gauss(r)*0.22*wet;
    const x={h,i,d:0,v:0,lane:i*0.85,tl:i*0.85,
      cruise:16.45+(MILE?0.75:0)+(sp-70)*0.008-(wt(h)-55)*0.02-gp+form+(age===3?0.02:0)+((+h.nak||50)-50)*0.004,
      pool:(118+st*0.7-Math.max(0,age-6)*5)*(MILE?L/2500*1.12:1),t:null,ex:false,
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
    if(inCorner(x.d))tg-=x.lane*0.03+(50-(+h.nak||50))*0.003;
    tg+=gauss(r)*0.12*(1.3-jk/100)*rc.wet;
    let draft=false;
    for(const y of R){if(y===x)continue;const gap=y.d-x.d;if(gap>0.5&&gap<12)draft=true;
      if(gap>0&&gap<3&&Math.abs(y.lane-x.lane)<0.9&&tg>y.v){if(r()<0.04+jk/1200)x.tl=y.lane+1.1;else tg=Math.min(tg,y.v+0.05)}}
    if(draft&&x.d>=x.spurt)tg+=0.25;
    const acc=x.d<120?2.6+pw*0.012:0.9+pw*0.006;
    x.v+=clamp(tg-x.v,-1.2*dt,acc*dt);
    x.stam-=Math.pow(Math.max(x.v,1)/16.55,3)*(draft?0.93:1)*(1+rc.g*0.03)*(1+(wt(h)-55)*0.007)*dt;
    const nd=x.d+x.v*dt;if(x.d<L-600&&nd>=L-600)x.t600=rc.t+(L-600-x.d)/Math.max(x.v,1);
    if(nd>=L){x.t=rc.t+(L-x.d)/Math.max(x.v,1);rc.order.push(x)}
    x.d=nd;
    let clear=true;for(const y of R){if(y!==x&&Math.abs(y.d-x.d)<4&&y.lane<x.lane&&x.lane-y.lane<1.2){clear=false;break}}
    if(clear&&x.tl>0)x.tl-=0.25*dt;
    x.tl=clamp(x.tl,0,15);x.lane+=clamp(x.tl-x.lane,-0.6*dt,0.6*dt);
  }
  rc.t+=dt;if(rc.t1000===null&&ord[0]&&ord[0].d>=1000)rc.t1000=rc.t;if(rc.order.length===N)rc.done=true;
  return ord;
}

/* ---------- 描画（なめらかなベクター描画。論理サイズ W×H を端末の解像度に合わせて拡大） ---------- */
let el,q,cx,mx,W=480,H=270,opt={},db=null,SC=1;
const SIM0=()=>({stats:{},ground:Math.max(0,['良','稍重','重','不良'].indexOf(RC.init&&RC.init.going)),weather:Math.max(0,['晴','曇','雨','雪'].indexOf(RC.init&&RC.init.weather))});
let sim=SIM0(),rc=null,ord=[],seed=1,speed=1,last=0,mounted=false,lastRes=null,mcRes=null,selNo=1,camX=0,fx=[];
const LS=RC.ls('arima-dotrace-v2');
const PX=5,NF=8;
function shade(hex,f){const n=parseInt(String(hex).slice(1),16),r=n>>16,g=n>>8&255,b=n&255,m=v=>Math.max(0,Math.min(255,Math.round(f<0?v*(1+f):v+(255-v)*f)));return`rgb(${m(r)},${m(g)},${m(b)})`}
function fitCanvas(){const cv=q('cv'),cw=cv.clientWidth||W,dpr=Math.min(2,window.devicePixelRatio||1);SC=cw*dpr/W;const pw=Math.round(W*SC),ph=Math.round(H*SC);if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph}}
function horseVec(h,N,ph,s,v){
  const g=cx,[c1,c2]=COATS[h.coat]||COATS['鹿毛'],[wc,tc]=wk(h.no,N),run=v>1,amp=run?1:0.15,by=run?Math.sin(ph*2)*0.9:0;
  const leg=(hx,hy,p,col,front)=>{const a=Math.sin(ph+p)*amp,up=(front?0.18:-0.08)+a*(front?0.8:0.68),bend=(run?Math.max(0,Math.cos(ph+p)):0.1)*(front?1.5:-1.15);
    const kx=hx+Math.sin(up)*8.5,ky=hy+Math.cos(up)*8.5,fx2=kx+Math.sin(up+bend)*9.5,fy=ky+Math.cos(up+bend)*9.5;
    g.strokeStyle=col;g.lineCap='round';g.lineWidth=3.4;g.beginPath();g.moveTo(hx,hy);g.lineTo(kx,ky);g.stroke();
    g.lineWidth=2.1;g.beginPath();g.moveTo(kx,ky);g.lineTo(fx2,fy);g.stroke();g.fillStyle='#1b1410';g.beginPath();g.ellipse(fx2+0.6,fy,1.6,1.1,0,0,7);g.fill()};
  // 奥の脚・しっぽ
  leg(16,22.5+by,0.12*6.28,c2,false);leg(35,22.5+by,0.57*6.28,c2,true);
  g.strokeStyle=c2;g.lineWidth=3;g.lineCap='round';g.beginPath();g.moveTo(9.5,15.5+by);g.bezierCurveTo(5,15+by,3,19+by+Math.sin(ph)*2,1,24+by+Math.sin(ph+1)*3);g.stroke();
  // 胴（陰影つき）
  const gr=g.createLinearGradient(0,12+by,0,27+by);gr.addColorStop(0,shade(c1,0.18));gr.addColorStop(0.55,c1);gr.addColorStop(1,shade(c1,-0.35));
  g.fillStyle=gr;g.beginPath();g.ellipse(25,19.5+by,13.5,6.6,0,0,7);g.fill();g.beginPath();g.ellipse(14.5,18.6+by,7.6,7.2,0,0,7);g.fill();g.beginPath();g.ellipse(35.5,19.6+by,6.6,6.6,0,0,7);g.fill();
  // 首・頭
  g.beginPath();g.moveTo(32,15+by);g.quadraticCurveTo(38,9+by,43,6.5+by);g.lineTo(46.5,9.5+by);g.quadraticCurveTo(42,16+by,39.5,23+by);g.closePath();g.fill();
  g.beginPath();g.ellipse(48.5,11.6+by,5.6,2.9,0.5,0,7);g.fill();
  g.fillStyle=shade(c1,-0.25);g.beginPath();g.moveTo(43,6.6+by);g.lineTo(44.5,2.6+by);g.lineTo(46,6.4+by);g.fill();
  g.fillStyle='#111';g.beginPath();g.arc(47.2,10.2+by,0.65,0,7);g.fill();
  g.strokeStyle=c2;g.lineWidth=2;g.beginPath();g.moveTo(33,13.6+by);g.quadraticCurveTo(38,8.5+by,43.5,5.5+by);g.stroke();
  if(h.coat==='芦毛'||h.coat==='白毛'){g.fillStyle='rgba(120,120,120,.35)';for(let k=0;k<6;k++){g.beginPath();g.arc(14+k*4,17+by+(k%2)*3,1.1,0,7);g.fill()}}
  // 手前の脚
  leg(14,22.5+by,0,shade(c1,-0.08),false);leg(33,22.5+by,0.45*6.28,shade(c1,-0.08),true);
  // 頭絡・手綱
  g.strokeStyle='#2b2b2b';g.lineWidth=0.8;g.beginPath();g.moveTo(45,9+by);g.lineTo(49,13.5+by);g.moveTo(51,13+by);g.lineTo(39,11+by);g.stroke();
  // ゼッケン・鞍
  g.fillStyle='#fafafa';g.fillRect(20.5,14.2+by,9,6.4);g.fillStyle='#3a2a1a';g.fillRect(20.5,13.2+by,9.5,1.4);
  g.fillStyle='#222';g.font='bold 5.6px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(String(h.no),25,17.6+by);
  // 騎手（前傾姿勢）
  const silk=wc,edge=wc==='#f4f4f4'?'#bbb':shade(wc,-0.35);
  g.fillStyle='#f3f3f0';g.beginPath();g.moveTo(25.5,14.5+by);g.lineTo(30.5,9.5+by);g.lineTo(33.5,11.5+by);g.lineTo(28.5,17+by);g.closePath();g.fill();
  g.fillStyle='#1f1f1f';g.beginPath();g.moveTo(28,16.5+by);g.lineTo(32,13+by);g.lineTo(33.5,16+by);g.lineTo(30,18.2+by);g.closePath();g.fill();
  g.fillStyle=silk;g.strokeStyle=edge;g.lineWidth=0.6;g.beginPath();g.moveTo(27,10.8+by);g.quadraticCurveTo(31,5.4+by,37.5,5.4+by);g.lineTo(37.2,8.8+by);g.quadraticCurveTo(32,10.4+by,29.5,13+by);g.closePath();g.fill();g.stroke();
  g.strokeStyle=silk;g.lineWidth=1.8;g.lineCap='round';g.beginPath();g.moveTo(36,7.4+by);g.lineTo(41.5,10.8+by);g.stroke();
  g.fillStyle='#f1c9a0';g.beginPath();g.arc(39.4,5+by,1.7,0,7);g.fill();
  g.fillStyle=silk;g.beginPath();g.arc(39,3.7+by,2.5,Math.PI*1.05,Math.PI*2.1);g.fill();g.strokeStyle=edge;g.stroke();
}
function scene(cam,sec,gd,wx,t,hot){
  const g=cx;
  const sk=g.createLinearGradient(0,0,0,100),SK=wx===0?['#25264f','#6b4a86','#e2707a','#ffc08a']:wx===1?['#4d5665','#6b7482','#8c949f','#a9afb7']:wx===2?['#232b35','#323c48','#45505d','#59646f']:['#7a8798','#909cab','#aab3bf','#c5ccd5'];
  SK.forEach((c,i)=>sk.addColorStop(i/3,c));g.fillStyle=sk;g.fillRect(0,0,W,100);
  if(wx===0){const sun=g.createRadialGradient(W-90,74,2,W-90,74,40);sun.addColorStop(0,'rgba(255,240,190,1)');sun.addColorStop(0.25,'rgba(255,220,160,.7)');sun.addColorStop(1,'rgba(255,200,150,0)');g.fillStyle=sun;g.fillRect(W-140,30,100,70)}
  // 遠景の山（2層）
  const hill=(par,base,amp,col,fr)=>{g.fillStyle=col;g.beginPath();g.moveTo(0,100);for(let x=0;x<=W;x+=8){const wx2=x+cam*PX*par;g.lineTo(x,base-amp*(0.5+0.5*Math.sin(wx2*fr)*Math.sin(wx2*fr*0.37+1)))}g.lineTo(W,100);g.closePath();g.fill()};
  hill(0.02,92,22,wx===0?'#4b3f73':'#5d6779',0.012);hill(0.05,98,14,wx===0?'#2f2a55':'#465062',0.02);
  if(sec===0){const SWD=150;for(let i=-1;i<W/SWD+2;i++){const sx=Math.floor(i*SWD-(cam*PX*0.3)%SWD);
      g.fillStyle='#8f897b';g.fillRect(sx-3,50,SWD-4,9);g.fillStyle='#e4e0d5';g.fillRect(sx,58,SWD-10,50);
      const cr=g.createLinearGradient(0,64,0,106);cr.addColorStop(0,'#3a3850');cr.addColorStop(1,'#5a5468');g.fillStyle=cr;g.fillRect(sx+3,64,SWD-16,40);
      for(let r=0;r<7;r++)for(let c=0;c<30;c++){const k=(r*7+c*13+i*5)%9;if(k<4){g.fillStyle=['#d9d2c3','#c94b4b','#4a6fb5','#e8c34a'][k];g.fillRect(sx+5+c*4.4,66+r*5.5-(hot&&((c+r+Math.floor(t*9))%4===0)?1.5:0),2,2.4)}}
      g.fillStyle='#ffd447';g.fillRect(sx+6,60,SWD-24,1.5)}}
  else for(let i=-1;i<W/30+2;i++){const tx=i*30-(cam*PX*0.3)%30;g.fillStyle='#1d4630';g.beginPath();g.ellipse(tx+14,84,13,17,0,0,7);g.fill();g.fillStyle='#285c3f';g.beginPath();g.ellipse(tx+10,80,7,10,0,0,7);g.fill()}
  // 馬場（芝・遠近）
  const top=x=>110-slope(cam+x/PX);
  const tg=g.createLinearGradient(0,104,0,H);const T=gd<=1?['#3c9447','#2e7f3a','#246d31']:['#326f38','#275f30','#1f5128'];
  tg.addColorStop(0,T[0]);tg.addColorStop(0.5,T[1]);tg.addColorStop(1,T[2]);g.fillStyle=tg;g.beginPath();g.moveTo(0,H);for(let x=0;x<=W;x+=6)g.lineTo(x,top(x));g.lineTo(W,H);g.closePath();g.fill();
  // 刈り目（奥ほど細く）
  g.fillStyle='rgba(255,255,255,.06)';const st=16;for(let w0=Math.floor(cam/st)*st;w0<cam+W/PX+st;w0+=st*2){const x0=(w0-cam)*PX,x1=x0+st*PX;g.beginPath();g.moveTo(x0+8,top(Math.max(0,x0)));g.lineTo(x1+8,top(Math.max(0,x1)));g.lineTo(x1-24,H);g.lineTo(x0-24,H);g.closePath();g.fill()}
  if(gd>=2){g.fillStyle='rgba(60,40,20,.12)';g.fillRect(0,104,W,H-104)}
  // 内ラチ
  g.strokeStyle='#f6f4ec';g.lineWidth=1.6;g.beginPath();for(let x=0;x<=W;x+=6){const y=top(x)-5;x?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();
  g.lineWidth=1;for(let wd=Math.ceil(cam/4)*4;wd<cam+W/PX;wd+=4){const x=(wd-cam)*PX;g.beginPath();g.moveTo(x,top(x)-5);g.lineTo(x,top(x));g.stroke()}
  // ハロン棒・坂・ゴール
  g.textAlign='center';g.textBaseline='middle';
  for(let m=200;m<L;m+=200){const px=(L-m-cam)*PX;if(px>-20&&px<W+20){const y=top(px);g.fillStyle='#eee';g.fillRect(px-1,y-30,2,26);g.fillStyle='#1d1d1d';g.fillRect(px-9,y-38,18,9);g.fillStyle='#fff';g.font='bold 7px system-ui,sans-serif';g.fillText(String(m/100),px,y-33.3)}}
  const fp=(L-cam)*PX;if(fp>-20&&fp<W+20){const y=top(fp);g.fillStyle='#fff';g.fillRect(fp-1.5,y-44,3,40);for(let j=0;j<8;j++){g.fillStyle=j%2?'#fff':'#e33b2e';g.fillRect(fp-1.5,y-44+j*5,3,5)}g.fillStyle='#fff';g.fillRect(fp-10,y-48,20,5);g.fillStyle='rgba(255,255,255,.55)';g.fillRect(fp-0.5,y,1.2,H-y)}
  // 外ラチ（手前）
  g.fillStyle='#f6f4ec';g.fillRect(0,H-13,W,2.2);for(let x=-((cam*PX*1.25)%24);x<W;x+=24)g.fillRect(x,H-13,2.2,13);
  if(wx===2){g.strokeStyle='rgba(200,215,235,.45)';g.lineWidth=0.8;g.beginPath();for(let k=0;k<120;k++){const x=(k*53+t*260)%W,y=(k*97+t*460)%H;g.moveTo(x,y);g.lineTo(x-1.5,y+6)}g.stroke()}
  if(wx===3){g.fillStyle='rgba(255,255,255,.9)';for(let k=0;k<90;k++){g.beginPath();g.arc(((k*53+Math.sin(t+k)*8+t*20)%W+W)%W,(k*71+t*40)%H,1.2,0,7);g.fill()}}
}
const slope=d=>d<L-190?0:d<L-80?(d-(L-190))/110*7:7;
const laneY=l=>126+Math.min(l,16)*7.2,laneS=l=>0.74+Math.min(l,16)*0.03;
function drawHorse(h,N,ph,xf,yf,s,v){
  cx.fillStyle='rgba(0,0,0,.22)';cx.beginPath();cx.ellipse(xf-4*s,yf-0.5,20*s,2.4*s,0,0,7);cx.fill();
  cx.save();cx.translate(xf-34*s,yf-44*s);cx.scale(s,s);horseVec(h,N,ph,s,v);cx.restore();
  if(v>8&&Math.random()<0.45)fx.push({x:xf-20*s,y:yf-1,vx:-(1+Math.random()*2),vy:-(0.6+Math.random()*1.3),life:14,c:Math.random()<0.6?'#6b4a2c':'#4caa5a',r:0.8+Math.random()*0.9});
}
function particles(){for(const p of fx){p.x+=p.vx;p.y+=p.vy;p.vy+=0.18;p.life--;cx.fillStyle=p.c;cx.fillRect(p.x,p.y,p.r*1.6,p.r*1.6)}fx=fx.filter(p=>p.life>0);if(fx.length>260)fx.splice(0,fx.length-260)}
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
const SRC={s2025:()=>window.ARIMA_S2025,p2026:()=>window.ARIMA_P2026};
function srcOf(m){const S=SRC[m]&&SRC[m]();return S&&Array.isArray(S.horses)?S:null}
function s2025(){return srcOf('s2025')}
function field(){
  const S=srcOf(mode);
  if(mode!=='live'&&S){const N=S.horses.length,ov=ov25[mode]||{};
    const list=S.horses.map(h=>{const d=derive({...h,field:N})||{};if(h.style!=null)d.style=+h.style;return{...DEF,...d,...(ov[h.no]||{}),no:h.no,name:h.name,jockey:h.jockey||'',age:+h.age||4,sex:h.sex==='せん'?'セ':(h.sex||'牡'),coat:COATS[h.color]?h.color:'鹿毛',res:h.res,pop:h.pop,runs:h.runs}}).sort((a,b)=>a.no-b.no);
    return{list,demo:false,fixed:true,s25:mode==='s2025',p26:mode==='p2026',meta:S.meta||{},missing:0}}
  const src=(opt.getHorses&&opt.getHorses())||[];
  const real=src.filter(h=>h&&h.no>0).sort((a,b)=>a.no-b.no);
  const demo=!real.length;
  const list=demo?DEMO:real.map(h=>{const s=sim.stats[h.no]||{};const o={...DEF};
    ['age','sex','coat'].forEach(k=>{if(h[k]!=null&&h[k]!=='')o[k]=h[k]});
    if(h.runs&&!sim.stats[h.no]){const d=derive(h);if(d)Object.assign(o,d)}
    if(h.style!=null&&!(sim.stats[h.no]&&sim.stats[h.no].style!=null))o.style=+h.style;
    Object.assign(o,s);return{...o,no:h.no,name:h.name||('（'+h.no+'番）'),jockey:h.jockey||'',runs:h.runs}});
  return{list,demo,missing:demo?0:real.filter(h=>!sim.stats[h.no]&&!h.runs).length};
}
function runMC(){
  const F=field(),N=F.list.length;if(!N)return;const win=Array(N).fill(0),top3=Array(N).fill(0),T=10000,tri=[];let k=0;q('mc').disabled=true;q('multi').hidden=true;const cond=card&&card.key===fkey(F)?card.cond:null;
  const chunk=()=>{const t0=performance.now();while(k<T&&performance.now()-t0<40){const r=makeRace(F.list,sim.ground,sim.weather,k*7919+13,cond);let n=0;while(!r.done&&n++<3000)step(r,0.25);
      r.order.forEach((x,p)=>{if(p===0)win[x.i]++;if(p<3)top3[x.i]++});tri.push(r.order.slice(0,3).map(x=>x.i));k++}
    q('mcst').textContent=`${k.toLocaleString()} / ${T.toLocaleString()} 回`;
    if(k<T)setTimeout(chunk,0);else{q('mc').disabled=false;mcRes={win,top3,T,tri};lastRes=null;showMC(F)}};
  chunk();
}
function showMC(F){
  const{win,top3,T}=mcRes,N=F.list.length,idx=[...Array(N).keys()].sort((a,b)=>win[b]-win[a]||top3[b]-top3[a]);
  q('bars').innerHTML='<span class="ar-h">馬</span><span class="ar-h"></span><span class="ar-h ar-num">勝率</span><span class="ar-h ar-num">3着内</span>'+idx.map(i=>{const h=F.list[i],[wc,tc]=wk(h.no,N);
    return`<span class="ar-nm"><span class="ar-wk" style="background:${wc};color:${tc}">${h.no}</span>${esc(h.name)}</span><span class="ar-bar"><s style="width:${top3[i]/T*100}%"></s><i style="width:${win[i]/T*100}%"></i></span><span class="ar-num">${(win[i]/T*100).toFixed(1)}%</span><span class="ar-num">${(top3[i]/T*100).toFixed(1)}%</span>`}).join('');
  q('mcst').textContent=`馬場${['良','稍重','重','不良'][sim.ground]}・${['晴','曇','雨','雪'][sim.weather]}で${T.toLocaleString()}回`;
  showMulti(F);picksUI();
}
/* 3連単 1・2着ながしマルチ：3着内率の上位6頭から、2頭そろって3着内に来た回数が最も多い組を軸、残り4頭を相手に（24点） */
function showMulti(F){
  const el=q('multi'),{top3,T,tri}=mcRes||{};if(!el)return;if(!tri||F.list.length<6){el.hidden=true;return}
  const six=[...F.list.keys()].sort((a,b)=>top3[b]-top3[a]).slice(0,6);let best=null;
  for(let a=0;a<6;a++)for(let b=a+1;b<6;b++){const A=six[a],B=six[b],rest=six.filter(x=>x!==A&&x!==B);let both=0,hit=0;
    for(const t of tri){if(t.includes(A)&&t.includes(B)){both++;if(rest.some(x=>t.includes(x)))hit++}}
    if(!best||hit>best.hit)best={A,B,rest,both,hit}}
  const no=i=>F.list[i].no,N=F.list.length,badge=i=>{const[wc,tc]=wk(no(i),N);return`<span class="ar-wk" style="background:${wc};color:${tc}">${no(i)}</span>`};
  const ax=[best.A,best.B].sort((a,b)=>no(a)-no(b)),aite=best.rest.slice().sort((a,b)=>no(a)-no(b)),pts=[];
  for(const c of aite)for(const o of perms([ax[0],ax[1],c]))pts.push(o.map(no));
  const pc=x=>(x/T*100).toFixed(1)+'%';
  el.innerHTML=`<h4 style="margin:14px 0 6px">3連単 1・2着ながしマルチ（上位6頭・${pts.length}点）</h4>
   <div class="ar-note" style="margin-bottom:6px">3着内率の上位6頭から、2頭そろって3着内に入った回数が最も多い組を軸にしています。</div>
   <div style="display:grid;grid-template-columns:max-content 1fr;gap:4px 10px;align-items:center;font-size:14px">
    <b>軸</b><span>${ax.map(i=>`${badge(i)} ${esc(F.list[i].name)}（3着内 ${pc(top3[i])}）`).join('<br>')}</span>
    <b>相手</b><span>${aite.map(i=>`${badge(i)} ${esc(F.list[i].name)}（3着内 ${pc(top3[i])}）`).join('<br>')}</span></div>
   <p style="margin:8px 0 4px;font-size:14px">シミュでの的中率 <b>${pc(best.hit)}</b>（軸2頭がそろって3着内 ${pc(best.both)}）・100円ずつで${(pts.length*100).toLocaleString()}円</p>
   <details><summary class="ar-note">買い目${pts.length}点を見る</summary><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:2px 8px;font-size:14px;font-variant-numeric:tabular-nums;margin-top:6px">${pts.map(o=>`<span>${o.join('→')}</span>`).join('')}</div></details>`;
  el.hidden=false;
}
function resetMC(){try{q('multi').hidden=true;q('bars').innerHTML='<span class="ar-note" style="grid-column:1/-1">今の馬場・天候・状態で各馬の勝率（黄）と3着内率（緑）を出します。</span>';q('mcst').textContent=''}catch(e){}}
function preds2(){const p=(opt.getPreds&&opt.getPreds())||{},H=(opt.getHorses&&opt.getHorses())||[];return['p1','p2'].map(k=>{const d=p[k]||{};const no=Object.entries(d.marks||{}).find(([,m])=>m==='◎');const h=no&&H.find(x=>x.no===+no[0]);return h?h.name:null})}
function preds(){const p=(opt.getPreds&&opt.getPreds())||{};
  return['p1','p2'].map((k,i)=>{const d=p[k]||{};const no=Object.entries(d.marks||{}).find(([,m])=>m==='◎');return{name:d.name||(i?'予想者B':'予想者A'),pick:no?+no[0]:null,col:i?'var(--ar-p2)':'var(--ar-p1)'}})}
function loadLocal(){try{const s=JSON.parse(localStorage.getItem(LS));if(s&&s.stats)sim={...SIM0(),...s}}catch(e){}}
let tSave=0,pend=false;
function save(){try{localStorage.setItem(LS,JSON.stringify(sim))}catch(e){}
  if(!db)return;clearTimeout(tSave);pend=true;
  tSave=setTimeout(async()=>{try{await db.doc(RC.doc('race/sim')).set(sim)}catch(e){}finally{setTimeout(()=>pend=false,800)}},600)}
function setDb(d){if(!d||db===d)return;db=d;
  try{db.doc(RC.doc('race/sim')).onSnapshot(s=>{if(s.exists&&!pend){const d=s.data();sim={stats:d.stats||{},ground:d.ground|0,weather:d.weather|0};try{localStorage.setItem(LS,JSON.stringify(sim))}catch(e){};update()}},()=>{})}catch(e){}}

/* ---------- ui ---------- */
function standings(){
  const F=field(),N=F.list.length,list=rc?ord.map(x=>x.h):F.list;
  const fin=rc&&rc.done,lead=rc&&ord[0];
  q('stand').innerHTML=list.map((h,k)=>{const[wc,tc]=wk(h.no,N),x=rc&&ord[k];let gap='';
    if(x&&k){gap=fin?marginTxt((x.t-ord[k-1].t)*x.v/2.4):'+'+marginTxt((lead.d-x.d)/2.4)}
    const l3=fin&&x&&x.t600?` <small>${(x.t-x.t600).toFixed(1)}</small>`:'';
    return`<li><b>${rc?k+1:''}</b><span class="ar-wk" style="background:${wc};color:${tc}">${h.no}</span><span class="ar-n">${esc(h.name)}</span><span class="ar-gap">${gap}${l3}</span></li>`}).join('');
}
function picksUI(){
  const F=field(),P=preds();
  if(F.s25){const act=F.list.filter(h=>h.res).sort((a,b)=>a.res.fin-b.res.fin);
    q('picks').innerHTML=`<div class="ar-note">2025年の実際の結果：${act.slice(0,3).map(h=>`${h.res.fin}着 ${h.no} ${esc(h.name)}`).join('、')}</div>`;
    let t='';if(lastRes)t=`<div>シミュの1〜3着：${lastRes.slice(0,3).map(no=>{const h=F.list.find(x=>x.no===no);return`${no} ${esc(h.name)}（実際${h.res?h.res.fin+'着':'－'}）`}).join('、')}</div>`;
    else if(mcRes){const i=F.list.findIndex(h=>h.res&&h.res.fin===1),j=[...F.list.keys()].sort((a,b)=>mcRes.win[b]-mcRes.win[a]);
      t=`<div>実際の勝ち馬 ${esc(F.list[i].name)} のシミュ勝率：${(mcRes.win[i]/mcRes.T*100).toFixed(1)}%（${j.indexOf(i)+1}番目）</div>`}
    q('pres').innerHTML=t;return}
  if(F.p26){const nm=preds2();P.forEach((p,k)=>{p.pick=null;const h=F.list.find(x=>x.name===nm[k]);if(h)p.pick=h.no})}
  q('picks').innerHTML=P.map(p=>{const h=F.list.find(x=>x.no===p.pick);return`<div class="ar-pick"><i style="background:${p.col}"></i>${esc(p.name)}の◎　${h?`${h.no} ${esc(h.name)}`:'<span class="ar-note">まだ◎がありません（「予想」タブで印を打てます）</span>'}</div>`}).join('');
  let t='';
  if(lastRes)t=P.map(p=>{const pos=lastRes.indexOf(p.pick)+1;return`<div style="color:${p.col}">${esc(p.name)}：${pos?pos+'着'+(pos===1?'　的中！':''):'－'}</div>`}).join('');
  else if(mcRes)t=P.map(p=>{const i=F.list.findIndex(h=>h.no===p.pick);return`<div style="color:${p.col}">${esc(p.name)}の◎の勝率：${i>=0?(mcRes.win[i]/mcRes.T*100).toFixed(1)+'%':'－'}</div>`}).join('');
  q('pres').innerHTML=t;
}
function editor(){
  const F=field(),L2=F.list;
  q('srcnote').textContent=F.p26?'2026年の予想メンバー16頭。能力値は各馬の戦績と想定人気から自動で作り、脚質は予想です。スライダーの変更はこの端末だけで、共有されません。':F.s25?'2025年の出走馬16頭。能力値は各馬の戦績（着順・レースの格・距離・コース・馬場）と当日の人気から自動で作り、脚質だけは当日の通過順から決めています。スライダーの変更はこの端末だけで、共有されません。':F.demo?'出走馬がまだ登録されていないので、架空のサンプル16頭で走ります。「出走馬」タブで登録すると自動で入れ替わります。':
    `出走馬${L2.length}頭。${F.missing?`${F.missing}頭は能力値が未入力のため仮の値（全項目70前後）で走ります。`:'能力値は各馬の戦績と人気から自動で作っています。'}スライダーで変えた値は2人で共有されます。`;
  if(!L2.some(h=>h.no===selNo))selNo=L2[0]?L2[0].no:1;
  q('hsel').innerHTML=L2.map(h=>`<option value="${h.no}"${h.no===selNo?' selected':''}>${h.no} ${esc(h.name)}</option>`).join('');
  const h=L2.find(x=>x.no===selNo);if(!h){q('ed').innerHTML='';return}
  const dis=F.demo?' disabled':'';const ro25=F.fixed;
  const sel=(k,lab,opts)=>`<label>${lab} <select data-k="${k}"${dis} style="flex:1">${opts.map(([v,t])=>`<option value="${esc(v)}"${String(h[k])===String(v)?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
  q('ed').innerHTML=sel('style','脚質',STY.map((s,i)=>[i,s]))+sel('sex','性別',[['牡','牡'],['牝','牝'],['セ','セン']])+
    `<label>年齢 <input type="number" min="2" max="12" data-k="age" value="${esc(h.age)}"${dis} style="width:5em"> 歳　斤量${wt(h)}kg</label>`+sel('coat','毛色',Object.keys(COATS).map(c=>[c,c]))+
    NUMK.map(([k,lab])=>`<div class="ar-sl"><span>${lab}</span><input type="range" min="0" max="100" data-k="${k}" value="${esc(h[k])}"${dis} aria-label="${lab}"><output>${esc(h[k])}</output></div>`).join('');
  if(ro25)q('ed').querySelectorAll('[data-k=sex],[data-k=age],[data-k=coat]').forEach(x=>x.disabled=true);
  q('json').value=JSON.stringify(L2.map(h=>({no:h.no,name:h.name,age:h.age,sex:h.sex,coat:h.coat,style:h.style,spd:h.spd,sta:h.sta,pow:h.pow,kick:h.kick,guts:h.guts,mud:h.mud,jk:h.jk})));
}
function update(){if(!mounted)return;
  q('pickh').textContent=mode==='s2025'?'実際の結果と比べる':'2人の◎の結果';
  const F0=field();q('mnote').hidden=!F0.p26;if(F0.p26)q('mnote').textContent='2026年の出走メンバーは予想です（12月上旬のファン投票中間発表と想定記事から16頭を選択）。騎手は近走からの予想、馬番・枠順は仮です。確定したら差し替えます。';
  q('mode').querySelectorAll('[data-m]').forEach(b=>b.hidden=b.dataset.m!=='live'&&!srcOf(b.dataset.m));
  q('mode').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===mode));
  q('mode').hidden=!s2025()&&!srcOf('p2026');if(!rc)standings();picksUI();ensureCard();betUI();
  const a=document.activeElement;if(!(a&&el.contains(a)&&a.closest('[data-r=ed]')))editor();
  q('gnd').selectedIndex=sim.ground;q('wx').selectedIndex=sim.weather}

function draw(t){
  fitCanvas();cx.setTransform(SC,0,0,SC,0,0);
  if(!rc){const F=field(),N=F.list.length;camX=-W/PX*0.55;scene(camX,2,sim.ground,sim.weather,t,false);
    const gx=W*0.55;cx.fillStyle='#8a8f96';cx.fillRect(gx+8,112,3,H-126);
    F.list.slice().forEach((h,i)=>{const l=i*0.9;drawHorse(h,N,(i*0.9)%6.28,gx,laneY(l),laneS(l),0)});
    cx.fillStyle='rgba(120,126,134,.85)';for(let i=0;i<N;i++){const l=i*0.9,y=laneY(l);cx.fillRect(gx+8,y-16*laneS(l),2.5,14*laneS(l))}
    minimap();return}
  const lead=ord[0],foc=ord[Math.min(4,ord.length-1)];
  let tgt=(lead.d*0.6+foc.d*0.4)-W/PX*0.55;tgt=Math.max(tgt,lead.d-W/PX*0.85);if(rc.done)tgt=Math.min(tgt,L-W/PX*0.6);
  camX=Math.abs(tgt-camX)>60?tgt:camX+(tgt-camX)*0.12;
  const near=L-lead.d<500;
  scene(camX,secOf(uAt(Math.min(lead.d,L))),sim.ground,sim.weather,t,near);
  const N=rc.R.length;
  rc.R.slice().sort((a,b)=>a.lane-b.lane).forEach(x=>{const px=(x.d-camX)*PX,dy=slope(x.d);if(px<-60||px>W+70)return;
    const ph=x.v<1?1:((x.d/9+x.i*0.37)%1)*6.28;drawHorse(x.h,N,ph,px,laneY(x.lane)-dy,laneS(x.lane),x.v)});
  particles();
  // 中継風：残り距離と上位の差
  const rest=Math.max(0,L-lead.d);cx.fillStyle='rgba(10,14,20,.72)';cx.fillRect(6,6,118,24);cx.fillStyle='#fff';cx.font='bold 11px system-ui,sans-serif';cx.textAlign='left';cx.textBaseline='top';
  cx.fillText(rest>0?`残り ${Math.round(rest/10)*10}m`:'ゴール',11,9);cx.fillStyle='#555';cx.fillRect(11,24,108,3);cx.fillStyle='#ffd447';cx.fillRect(11,24,108*Math.min(1,lead.d/L),3);
  if(!rc.done){const top3=ord.slice(0,3);cx.fillStyle='rgba(10,14,20,.72)';cx.fillRect(W-132,6,126,38);cx.font='10px system-ui,sans-serif';
    top3.forEach((x,k)=>{const[wc,tc]=wk(x.h.no,N);cx.fillStyle=wc;cx.fillRect(W-127,9+k*11.5,12,10);cx.fillStyle=tc;cx.textAlign='center';cx.fillText(String(x.h.no),W-121,10+k*11.5);
      cx.fillStyle='#fff';cx.textAlign='left';const nm=x.h.name.length>6?x.h.name.slice(0,6)+'…':x.h.name;cx.fillText(nm,W-112,10+k*11.5);
      if(k){cx.textAlign='right';cx.fillStyle='#ffd447';cx.fillText(marginTxt((lead.d-x.d)/2.4),W-9,10+k*11.5)}})}
  minimap();
}
function marginTxt(m){if(m<0.08)return'ハナ';if(m<0.18)return'アタマ';if(m<0.35)return'クビ';if(m<0.62)return'1/2';if(m<0.87)return'3/4';if(m<2.6){const q4=Math.round(m*4)/4,i=Math.floor(q4),f=q4-i;return(i?i:'')+(f===0.25?' 1/4':f===0.5?' 1/2':f===0.75?' 3/4':'')}if(m<5.5)return(Math.round(m*2)/2).toString().replace('.5',' 1/2');if(m<10)return String(Math.round(m));return'大差'}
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
  const mg=ord[1]?(ord[1].t-w.t)*w.v/2.4:0,mt=marginTxt(mg);
  q('call').textContent=`${w.h.no} ${w.h.name}が1着！ ${paceName(rc)}、タイム${m}:${s}　2着と${mt}${/[0-9]/.test(mt)?'馬身':''}差（上がり${w.t600?(w.t-w.t600).toFixed(1):'-'}）`;
  picksUI();settle();
}
function start(again){const F=field();if(!F.list.length)return;if(!again||!seed)seed=Math.floor(Math.random()*1e6)+1;
  ensureCard();rc=makeRace(F.list,sim.ground,sim.weather,seed,card.cond);ord=step(rc,0);lastRes=null;q('pres').textContent='レース中…';q('payout').textContent='';betUI()}
/* ---------- 仮想オッズと馬券 ---------- */
const CONDN={'-2':['×','不安','cm2'],'-1':['△','いまひとつ','cm1'],'0':['－','普通','c0'],'1':['○','上向き','c1'],'2':['◎','好調','c2']};
const BT={'単勝':[1,.8,0],'複勝':[1,.8,0],'枠連':[2,.775,0],'馬連':[2,.775,0],'ワイド':[2,.775,0],'馬単':[2,.75,1],'3連複':[3,.75,0],'3連単':[3,.725,1]};
const WLS=RC.ls('arima-dotrace-wallet');
let card=null,bets=[],who='p1',pick=[],wal={p1:10000,p2:10000},mcJob=0;
try{const w=JSON.parse(localStorage.getItem(WLS));if(w&&w.p1!=null)wal=w}catch(e){}
const saveW=()=>{try{localStorage.setItem(WLS,JSON.stringify(wal))}catch(e){}};
const yen=n=>Math.round(n).toLocaleString('ja-JP')+'円';
function fkey(F){return mode+'|'+F.list.map(h=>h.no+h.name).join(',')}
function ensureCard(){const F=field();if(!F.list.length)return;const k=fkey(F);
  if(!card||card.key!==k){newCard(F);return}
  const ok=sim.ground+'|'+sim.weather;if(card.ok!==ok&&card.job==null){F.list.forEach(h=>{const e=evalCond(h,F);card.cond[h.no]=e.lv;card.why[h.no]=e.why});computeOdds(F)}}
function evalCond(h,F){
  const R=parseRuns(h.runs).sort((a,b)=>a.date.localeCompare(b.date));if(!R.length)return{lv:0,why:['戦績データなし']};
  const q=r=>(r.field>1?1-(r.fin-1)/(r.field-1):(r.fin<=3?0.8:0.4))*(/\(G1|\(GI\)|\(Jpn1/.test(r.race)?1:/\(G(II|III|2|3)|Jpn[23]/.test(r.race)?0.85:0.7);
  const avg=a=>a.reduce((t,r)=>t+q(r),0)/a.length,why=[];let sc=0;
  const all=avg(R),rec=R.slice(-3),d=avg(rec)-all;
  if(R.length>=4){if(d>=0.12){sc+=1;why.push('近走上昇')}else if(d<=-0.12){sc-=1;why.push('近走不振')}}
  const last=R[R.length-1];if(last.fin<=3&&/\(G/.test(last.race)){sc+=0.5;why.push('前走好走')}else if(last.field>1&&last.fin>last.field*0.6){if(last.dist>=3000)why.push('前走は長距離で度外視');else{sc-=0.5;why.push('前走大敗')}}
  const day=s=>{const m=String(s||'').match(/(\d{4})\D(\d{1,2})\D(\d{1,2})/);return m?Date.UTC(+m[1],m[2]-1,+m[3]):NaN};
  const gap=(day((F.meta&&F.meta.date)||RC.date||'2026-12-27')-day(last.date))/864e5;
  if(gap>0){if(gap<=20){sc-=0.5;why.push('間隔が詰まる')}else if(gap>=120){sc-=1;why.push('休み明け')}else if(gap>=25&&gap<=63){sc+=0.25}}
  if(sim.ground>=2){if(h.mud>=65){sc+=1;why.push('道悪巧者')}else if(h.mud<=35){sc-=1;why.push('道悪は苦手')}}
  const jk=String(h.jockey||'').replace(/\s/g,''),key=jk.replace(/^[A-Z]\./,'');
  if(key){const rides=R.filter(r=>r.jockey&&(r.jockey===jk||r.jockey.endsWith(key)||key.startsWith(r.jockey)));
    if(rides.length>=2){const dj=avg(rides)-all;if(dj>=0.08){sc+=1;why.push('騎手と好相性')}else if(dj<=-0.08&&rides.length>=3){sc-=0.5;why.push('騎手と相性いまひとつ')}else why.push('騎手は継続')}
    else if(!rides.length&&R.some(r=>r.jockey)){sc-=0.25;why.push('初コンビ')}}
  return{lv:clamp(Math.round(sc),-2,2)||0,why:why.length?why:['特記なし']}}
function newCard(F){F=F||field();const cond={},why={};
  F.list.forEach(h=>{const e=evalCond(h,F);cond[h.no]=e.lv;why[h.no]=e.why});
  card={key:fkey(F),cond,why,ok:null,p:null,p3:null,job:null};bets=[];pick=[];rc=null;lastRes=null;q('payout').textContent='';computeOdds(F)}
function computeOdds(F){const N=F.list.length,win=Array(N).fill(0),top3=Array(N).fill(0),T=600,ok=sim.ground+'|'+sim.weather,job=++mcJob;let k=0;card.job=job;
  const base=777;
  const chunk=()=>{if(job!==mcJob||!card||card.job!==job)return;
    for(let j=0;j<40&&k<T;j++,k++){const r=makeRace(F.list,sim.ground,sim.weather,base+k*7919+13,card.cond);let n=0;while(!r.done&&n++<3000)step(r,0.25);
      r.order.forEach((x,p)=>{if(p===0)win[x.i]++;if(p<3)top3[x.i]++})}
    q('ost').textContent=k<T?`オッズ計算中… ${Math.round(k/T*100)}%`:`馬場${['良','稍重','重','不良'][sim.ground]}・${['晴','曇','雨','雪'][sim.weather]}`;
    if(k<T){setTimeout(chunk,0);return}
    const sm=win.map(w=>w+0.3),tot=sm.reduce((a,b)=>a+b,0);
    card.p={};card.p3={};F.list.forEach((h,i)=>{card.p[h.no]=sm[i]/tot;card.p3[h.no]=Math.min(0.97,(top3[i]+0.5)/(T+0.5*N/3))});
    card.ok=ok;card.job=null;mcRes={win,top3,T};picksUI();oddsUI();betUI()};
  oddsUI();chunk()}
const rnd1=x=>Math.max(1.1,Math.floor(x*10)/10);
function hv(o){const p=card.p;let q1=1,pr=1;for(const n of o){const v=p[n]||0;pr*=v/Math.max(1e-6,q1);q1-=v}return pr}
function perms(a){return a.length<=1?[a]:a.flatMap((x,i)=>perms(a.filter((_,j)=>j!==i)).map(r=>[x,...r]))}
function probOf(type,sel){const p=card.p,F=field();
  if(type==='単勝')return p[sel[0]];
  if(type==='複勝')return card.p3[sel[0]];
  if(type==='枠連'){const fr=framesOf(F),A=fr[sel[0]]||[],B=fr[sel[1]]||[];let t=0;
    if(sel[0]!==sel[1]){for(const i of A)for(const j of B)t+=hv([i,j])+hv([j,i])}else{for(let x=0;x<A.length;x++)for(let y=x+1;y<A.length;y++)t+=hv([A[x],A[y]])+hv([A[y],A[x]])}return t}
  if(type==='馬単')return hv(sel);
  if(type==='馬連')return hv(sel)+hv([sel[1],sel[0]]);
  if(type==='3連単')return hv(sel);
  if(type==='3連複')return perms(sel).reduce((a,o)=>a+hv(o),0);
  if(type==='ワイド'){let t=0;for(const h of F.list){if(sel.includes(h.no))continue;t+=perms([...sel,h.no]).reduce((a,o)=>a+hv(o),0)}return t}
  return 0}
function oddsOf(type,sel){if(!card||!card.p)return null;const pr=probOf(type,sel);if(!pr)return 9999.9;return Math.min(9999.9,rnd1(BT[type][1]/pr))}
function oddsUI(){const F=field(),N=F.list.length,tb=q('odds');if(!card){tb.innerHTML='';return}
  tb.innerHTML=F.list.map(h=>{const[wc,tc]=wk(h.no,N),c=CONDN[card.cond[h.no]];
    const w=card.p?oddsOf('単勝',[h.no]):null,pl=card.p?oddsOf('複勝',[h.no]):null;
    return`<tr><td><span class="ar-wk" style="background:${wc};color:${tc}">${h.no}</span></td><td>${esc(h.name)} <span class="ar-cd ${c[2]}" title="${c[1]}">${c[0]}</span><br><span class="ar-note">${esc(h.jockey||'')}${h.jockey?'・':''}${STY[h.style|0]}<br>${c[1]}${(card.why[h.no]||[]).length?'：'+esc(card.why[h.no].join('・')):''}</span></td><td>${card.p?(card.p[h.no]*100).toFixed(1)+'%':'…'}</td><td><b class="ar-o">${w!=null?w.toFixed(1):'…'}</b></td><td>${pl!=null?pl.toFixed(1):'…'}</td></tr>`}).join('')}
const amtV=()=>{const v=Math.round(+String(q('amt').value).replace(/[^\d]/g,''));return v>0?v:0};
function names(){const P=preds();return{p1:P[0].name,p2:P[1].name}}
/* JRAと同じ買い方：通常・ボックス・ながし（マルチ）・フォーメーション */
let bs={type:'単勝',method:'通常',dir:'1',axN:1,pos:'1',multi:false,rows:[[],[],[]]};
const METHODS=t=>BT[t][0]===1?['通常']:['通常','ボックス','ながし','フォーメーション'];
function framesOf(F){const N=F.list.length,m={};F.list.forEach(h=>{const w=wakuOf(h.no,N);(m[w]=m[w]||[]).push(h.no)});return m}
function rowsDef(b){const T=b.type,need=BT[T][0],o=BT[T][2],m=b.method,L1=o?['1着','2着','3着']:['1頭目','2頭目','3頭目'],U=T==='枠連'?'枠':'馬';
  if(need===1)return[[U,1]];
  if(m==='通常')return L1.slice(0,need).map(l=>[l,1]);
  if(m==='ボックス')return[[`ボックス（${need}${U==='枠'?'枠':'頭'}以上）`,99]];
  if(m==='フォーメーション')return L1.slice(0,need).map(l=>[l,99]);
  if(need===2)return T==='馬単'&&!b.multi?[[b.dir==='2'?'2着（軸）':'1着（軸）',1],['相手',99]]:[['軸',1],['相手',99]];
  if(T==='3連複')return b.axN===2?[['軸1',1],['軸2',1],['相手',99]]:[['軸',1],['相手',99]];
  const P=b.pos;if(b.multi)return P.length===1?[['軸',1],['相手',99]]:[['軸1',1],['軸2',1],['相手',99]];
  return P.length===1?[[`${P}着（軸）`,1],['相手',99]]:[[`${P[0]}着（軸）`,1],[`${P[1]}着（軸）`,1],['相手',99]]}
function combosOf(b,F){const T=b.type,need=BT[T][0],o=BT[T][2],R=b.rows,out=[],fr=T==='枠連'?framesOf(F):null;
  const add=a=>{if(T==='枠連'){if(a[0]===a[1]&&(fr[a[0]]||[]).length<2)return;out.push(a.slice().sort((x,y)=>x-y));return}
    if(new Set(a).size!==a.length)return;out.push(o?a.slice():a.slice().sort((x,y)=>x-y))};
  const prod=rs=>rs.reduce((acc,r)=>acc.flatMap(a=>r.map(x=>[...a,x])),[[]]);
  const comb=(arr,k)=>k===0?[[]]:arr.flatMap((x,i)=>comb(arr.slice(i+1),k-1).map(r=>[x,...r]));
  if(need===1){R[0].forEach(x=>add([x]))}
  else if(b.method==='通常'){if(R.slice(0,need).every(r=>r.length===1))add(R.slice(0,need).map(r=>r[0]))}
  else if(b.method==='ボックス'){(o?comb(R[0],need).flatMap(perms):comb(R[0],need)).forEach(add)}
  else if(b.method==='フォーメーション'){prod(R.slice(0,need)).forEach(add)}
  else if(need===2){const a=R[0][0];if(a!=null)R[1].forEach(x=>{if(T==='馬単'){if(b.multi){add([a,x]);add([x,a])}else add(b.dir==='2'?[x,a]:[a,x])}else add([a,x])})}
  else if(T==='3連複'){if(b.axN===2){const a=R[0][0],c=R[1][0];if(a!=null&&c!=null)R[2].forEach(x=>add([a,c,x]))}else{const a=R[0][0];if(a!=null)comb(R[1].filter(x=>x!==a),2).forEach(p=>add([a,...p]))}}
  else{const P=b.pos;
    if(P.length===1){const a=R[0][0];if(a!=null)comb(R[1].filter(x=>x!==a),2).forEach(([x,y])=>{if(b.multi)perms([a,x,y]).forEach(add);else[[x,y],[y,x]].forEach(([u,v])=>{const s=[],ai=+P-1,rest=[0,1,2].filter(i=>i!==ai);s[ai]=a;s[rest[0]]=u;s[rest[1]]=v;add(s)})})}
    else{const a=R[0][0],c=R[1][0];if(a!=null&&c!=null)R[2].forEach(x=>{if(b.multi)perms([a,c,x]).forEach(add);else{const s=[],i1=+P[0]-1,i2=+P[1]-1;s[i1]=a;s[i2]=c;s[[0,1,2].find(i=>i!==i1&&i!==i2)]=x;add(s)}})}}
  const seen=new Set();return out.filter(a=>{const k=a.join('-');if(seen.has(k))return false;seen.add(k);return true})}
function labelOf(b){const o=BT[b.type][2],sep=o?'→':'-',R=rowsDef(b);
  let s=b.type+' '+(b.method==='ながし'?(b.type==='馬単'&&!b.multi?(b.dir==='2'?'2着ながし':'1着ながし'):b.type==='3連単'?(b.multi?`軸${b.pos.length}頭ながし`:`${b.pos.split('').join('・')}着ながし`):b.type==='3連複'?`軸${b.axN}頭ながし`:'ながし'):b.method==='通常'||BT[b.type][0]===1?'':b.method)+(b.multi?' マルチ':'');
  if(b.method==='通常'||BT[b.type][0]===1)return s.trim()+' '+b.rows.slice(0,R.length).map(r=>r.join(',')).join(sep);
  if(b.method==='ボックス')return s+' '+b.rows[0].join(',');
  return s+' '+R.map((d,i)=>`${d[0].replace(/（.*）/,'')}:${b.rows[i].join(',')}`).join(' / ')}
function betUI(){const F=field();if(!F.list.length)return;const nm=names(),locked=rc&&!rc.done,N=F.list.length;
  q('who').innerHTML=['p1','p2'].map((k,i)=>`<button class="w${i+1}" data-w="${k}" aria-pressed="${who===k}">${esc(nm[k])}　${yen(wal[k])}</button>`).join('');
  const T=bs.type,need=BT[T][0];if(!METHODS(T).includes(bs.method))bs.method='通常';
  let op=`<label>方式 <select data-o="method">${METHODS(T).map(m=>`<option${m===bs.method?' selected':''}>${m}</option>`).join('')}</select></label>`;
  if(bs.method==='ながし'){
    if(T==='馬単')op+=`<label>軸 <select data-o="dir"${bs.multi?' disabled':''}><option value="1"${bs.dir==='1'?' selected':''}>1着ながし</option><option value="2"${bs.dir==='2'?' selected':''}>2着ながし</option></select></label>`;
    if(T==='3連複')op+=`<label>軸 <select data-o="axN"><option value="1"${bs.axN===1?' selected':''}>1頭</option><option value="2"${bs.axN===2?' selected':''}>2頭</option></select></label>`;
    if(T==='3連単')op+=`<label>軸 <select data-o="pos">${(bs.multi?[['1','1頭'],['12','2頭']]:[['1','1着'],['2','2着'],['3','3着'],['12','1・2着'],['13','1・3着'],['23','2・3着']]).map(([v,t])=>`<option value="${v}"${(bs.multi?(bs.pos.length===v.length):bs.pos===v)?' selected':''}>${t}</option>`).join('')}</select></label>`;
    if(T==='馬単'||T==='3連単')op+=`<label class="ar-chk"><input type="checkbox" data-o="multi"${bs.multi?' checked':''}> マルチ</label>`}
  q('bopt').innerHTML=op;
  const fr=T==='枠連'?framesOf(F):null,vals=fr?Object.keys(fr).map(Number).sort((a,b)=>a-b):F.list.map(h=>h.no);
  q('rows').innerHTML=rowsDef(bs).map(([lab,max],ri)=>`<div class="ar-row"><div class="ar-rl">${lab}${max>1?'<small>（複数可）</small>':''}</div><div class="ar-chips">${vals.map(v=>{const on=bs.rows[ri].includes(v);
    const bg=fr?WAKU[v-1]:null;return`<button data-r2="${ri}" data-n="${v}" aria-pressed="${on}"${bg&&!on?` style="background:${bg[0]};color:${bg[1]}"`:''}>${v}</button>`}).join('')}</div></div>`).join('');
  const cs=card&&card.p?combosOf(bs,F):[],amt=amtV(),cost=cs.length*amt,os=cs.map(s=>oddsOf(T,s));
  const lo=os.length?Math.min(...os):0,hi=os.length?Math.max(...os):0;
  q('quote').innerHTML=!card||!card.p?'オッズ計算中…':!cs.length?'買い目を選んでください':cs.length===1?`${esc(labelOf(bs))}<br>1点　${lo.toFixed(1)}倍（${yen(amt)}で${yen(amt*lo)}）`:`${cs.length}点 × ${yen(amt)} ＝ ${yen(cost)}<br>オッズ ${lo.toFixed(1)}〜${hi.toFixed(1)}倍`;
  const bad=!cs.length||!card||!card.p||locked||amt<100||amt%100!==0||wal[who]<cost||cs.length>3000;
  q('buy').disabled=bad;q('buy').textContent=locked?'レース中は買えません':cs.length>3000?'点数が多すぎます':amt<100||amt%100!==0?'金額は100円単位で':cs.length&&wal[who]<cost?'所持金が足りません':cs.length?`${cs.length}点 ${yen(cost)}で買う`:'この馬券を買う';
  q('amtl').textContent=need===1||cs.length<=1?'金額':'1点あたり';
  const ws=q('wset'),af=document.activeElement;if(!(af&&ws.contains(af)&&af.tagName==='INPUT'))ws.innerHTML=['p1','p2'].map(k=>`<label><span>${esc(nm[k])}</span><input type="text" inputmode="numeric" data-wi="${k}" value="${wal[k]}" aria-label="${esc(nm[k])}の所持金"><button data-ws="${k}">設定</button></label>`).join('')+'<span class="ar-note">金額を入れて「設定」。その人の未レースの馬券は取り消されます（返金なし）。</span>';
  q('slip').innerHTML=bets.length?bets.map((b,i)=>`<li><span style="color:${b.w==='p1'?'var(--ar-p1)':'var(--ar-p2)'}">${esc(nm[b.w])}</span><span>${esc(b.label)}<br><small>${b.combos.length}点×${yen(b.amt)}＝${yen(b.combos.length*b.amt)}${b.combos.length===1?`　${b.combos[0].o.toFixed(1)}倍`:''}</small></span>${locked?'':`<button data-x="${i}" aria-label="取り消し">取消</button>`}</li>`).join(''):'<li class="ar-note">まだ馬券がありません。スタート前に買ってください。</li>'}
function buy(){const F=field(),amt=amtV(),cs=combosOf(bs,F),cost=cs.length*amt;if(!cs.length||!card||!card.p||(rc&&!rc.done)||wal[who]<cost||amt<100||cs.length>3000)return;
  bets.push({w:who,type:bs.type,label:labelOf(bs),amt,combos:cs.map(s=>({s,o:oddsOf(bs.type,s)}))});seed=0;wal[who]-=cost;saveW();bs.rows=[[],[],[]];betUI()}
function hit(type,s,fo,F){const t3=fo.slice(0,3);
  switch(type){case'単勝':return fo[0]===s[0];case'複勝':return t3.includes(s[0]);
    case'枠連':{const N=F.list.length,w=[wakuOf(fo[0],N),wakuOf(fo[1],N)].sort((a,b)=>a-b);return w[0]===s[0]&&w[1]===s[1]}
    case'馬連':return s.includes(fo[0])&&s.includes(fo[1]);case'馬単':return fo[0]===s[0]&&fo[1]===s[1];
    case'ワイド':return t3.includes(s[0])&&t3.includes(s[1]);case'3連複':return s.every(n=>t3.includes(n));case'3連単':return s.every((n,i)=>fo[i]===n)}return false}
function settle(){if(!bets.length)return;const F=field(),fo=ord.map(x=>x.h.no),nm=names(),sum={p1:[0,0],p2:[0,0]};
  const lines=bets.map(b=>{const sep=BT[b.type][2]?'→':'-',hs=b.combos.filter(c=>hit(b.type,c.s,fo,F)),pay=hs.reduce((t,c)=>t+Math.round(b.amt*c.o/10)*10,0),cost=b.combos.length*b.amt;
    sum[b.w][0]+=cost;sum[b.w][1]+=pay;wal[b.w]+=pay;
    return`<div${pay?' class="ar-hit"':''}>${esc(nm[b.w])}：${esc(b.label)}（${b.combos.length}点）${pay?`的中！ ${hs.map(c=>c.s.join(sep)+' '+c.o.toFixed(1)+'倍').join('、')} → ${yen(pay)}`:'はずれ'}</div>`});
  saveW();bets=[];
  q('payout').innerHTML=lines.join('')+['p1','p2'].filter(k=>sum[k][0]).map(k=>`<div>${esc(nm[k])}の収支：${sum[k][1]-sum[k][0]>=0?'+':''}${yen(sum[k][1]-sum[k][0])}（所持金 ${yen(wal[k])}）</div>`).join('');betUI()}
function setStat(k,v){const F=field();if(F.demo)return;
  if(F.fixed){const ov=ov25[mode]||{};ov25={...ov25,[mode]:{...ov,[selNo]:{...(ov[selNo]||{}),[k]:v}}};rc=null;mcRes=null;card&&(card.ok=null);return}const h=F.list.find(x=>x.no===selNo);if(!h)return;
  const cur=sim.stats[selNo]||{};const base={};['style','sex','age','coat',...NUMK.map(a=>a[0])].forEach(x=>base[x]=h[x]);
  sim.stats={...sim.stats,[selNo]:{...base,...cur,[k]:v}};rc=null;mcRes=null;save()}

function mount(target,o){
  el=target;opt=o||{};
  if(!document.getElementById('ar-css')){const s=document.createElement('style');s.id='ar-css';s.textContent=CSS;document.head.appendChild(s);
    const f=document.createElement('link');f.rel='stylesheet';f.href='https://fonts.googleapis.com/css2?family=DotGothic16&display=swap';document.head.appendChild(f)}
  el.classList.add('ar');el.innerHTML=HTML;
  q=r=>el.querySelector(`[data-r="${r}"]`);
  W=(el.clientWidth||innerWidth)<560?320:480;
  const cv=q('cv');cv.width=W;cv.style.setProperty('--ar-asp',W+'/'+H);cx=cv.getContext('2d');mx=q('mm').getContext('2d');
  loadLocal();
  q('mode').onclick=e=>{const b=e.target.closest('[data-m]');if(!b||b.dataset.m===mode)return;mode=b.dataset.m;rc=null;ord=[];lastRes=null;mcRes=null;resetMC();
    card=null;bets.forEach(b=>wal[b.w]+=b.amt*b.combos.length);bets=[];pick=[];saveW();q('payout').textContent='';
    q('call').textContent=mode==='s2025'?'2025年有馬記念の16頭がゲートイン。スタートを押してください':mode==='p2026'?'2026年の予想メンバー16頭がゲートイン。スタートを押してください':'ゲートイン完了。スタートを押してください';update()};
    q('who').onclick=e=>{const b=e.target.closest('[data-w]');if(!b)return;who=b.dataset.w;betUI()};
  q('btype').onchange=()=>{bs={...bs,type:q('btype').value,method:'通常',multi:false,pos:'1',dir:'1',axN:1,rows:[[],[],[]]};betUI()};
  q('bopt').onchange=e=>{const t=e.target,k=t.dataset.o;if(!k)return;if(k==='multi'){bs.multi=t.checked;if(bs.multi)bs.pos=bs.pos.length===1?'1':'12'}else if(k==='axN')bs.axN=+t.value;else bs[k]=t.value;bs.rows=[[],[],[]];betUI()};q('amt').addEventListener('input',betUI);
  q('qa').onclick=e=>{const b=e.target.closest('[data-qa]');if(!b)return;const a=q('amt'),cur=amtV(),v=b.dataset.qa;
    const np=Math.max(1,card&&card.p?combosOf(bs,field()).length:1),mx=Math.floor(wal[who]/np/100)*100;a.value=v==='all'?mx:v==='clr'?0:Math.min(cur+(+v),mx);betUI()};
  q('rows').onclick=e=>{const b=e.target.closest('[data-n]');if(!b)return;const n=+b.dataset.n,ri=+b.dataset.r2,max=rowsDef(bs)[ri][1],r=bs.rows[ri],k=r.indexOf(n);
    if(k>=0)r.splice(k,1);else if(max===1)bs.rows[ri]=[n];else r.push(n);bs.rows[ri].sort((a,b)=>a-b);betUI()};
  q('buy').onclick=buy;
  q('slip').onclick=e=>{const b=e.target.closest('[data-x]');if(!b||(rc&&!rc.done))return;const x=bets.splice(+b.dataset.x,1)[0];if(x){wal[x.w]+=x.amt*x.combos.length;saveW()}betUI()};
  q('wset').onclick=e=>{const b=e.target.closest('[data-ws]');if(!b)return;const k=b.dataset.ws,inp=q('wset').querySelector(`[data-wi="${k}"]`),v=Math.round(+String(inp.value).replace(/[^\d]/g,''));
    if(!(v>=0&&v<=1e9)){inp.focus();return}bets=bets.filter(x=>x.w!==k);wal[k]=v;saveW();betUI();b.textContent='設定しました';setTimeout(()=>b.textContent='設定',1200)};
  q('start').onclick=()=>start(false);
  q('replay').onclick=()=>start(true);
  q('spd').onclick=e=>{const b=e.target.closest('button');if(!b)return;speed=+b.dataset.s;q('spd').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))};
  q('mc').onclick=runMC;
  q('gnd').onchange=e=>{sim.ground=e.target.selectedIndex;mcRes=null;resetMC();save();if(card){card.ok=null;ensureCard()}};
  q('wx').onchange=e=>{sim.weather=e.target.selectedIndex;mcRes=null;resetMC();save();if(card){card.ok=null;ensureCard()}};
  q('hsel').onchange=e=>{selNo=+e.target.value;editor()};
  q('ed').addEventListener('input',e=>{const t=e.target,k=t.dataset.k;if(!k)return;
    if(t.type==='range'){t.nextElementSibling.textContent=t.value;setStat(k,+t.value)}});
  q('ed').addEventListener('change',e=>{const t=e.target,k=t.dataset.k;if(!k||t.type==='range')return;
    let v=t.value;if(k==='age')v=clamp(+v||4,2,12);if(k==='style')v=+v;setStat(k,v);editor()});
  q('copy').onclick=async()=>{try{await navigator.clipboard.writeText(q('json').value);q('jst').textContent='コピーしました'}catch(e){q('json').select();q('jst').textContent='選択しました。手動でコピーしてください'}};
  q('load').onclick=()=>{try{const a=JSON.parse(q('json').value);if(!Array.isArray(a))throw 0;const F=field();if(F.demo||F.fixed)throw 1;
      const st={...sim.stats};let n=0;
      a.forEach(o=>{const no=+o.no;if(!F.list.some(h=>h.no===no))return;const s={};
        s.style=clamp(+o.style|0,0,3);s.sex=['牡','牝','セ'].includes(o.sex)?o.sex:'牡';s.age=clamp(+o.age||4,2,12);s.coat=COATS[o.coat]?o.coat:'鹿毛';
        NUMK.forEach(([k])=>s[k]=clamp(+o[k]||50,0,100));st[no]=s;n++});
      sim.stats=st;rc=null;mcRes=null;save();update();q('jst').textContent=`${n}頭分を読み込みました`}
    catch(e){q('jst').textContent=e===1?(mode!=='live'?'このモードでは読み込めません':'出走馬を登録してから読み込んでください'):'読み込めませんでした。JSONの形を確認してください'}};
  if(opt.db)setDb(opt.db);
  mounted=true;update();requestAnimationFrame(loop);
}
window.ArimaRace={mount,update,setDb,derive,_t:{makeRace,step,field,setMode:m=>{mode=m},probOf:(t,s)=>probOf(t,s),getCard:()=>card}};
})();
