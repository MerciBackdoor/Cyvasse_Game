const $=id=>document.getElementById(id);
// Юниты от слабейшего к сильнейшему: [название, эмодзи, ходов за ход]
const T={rabble:['Ополченец','🧑‍🌾',1],spear:['Копейщик','🔱',1],crossbow:['Арбалетчик','🏹',1],lighthorse:['Лёгкая конница','🐎',3],heavyhorse:['Тяжёлая конница','🐴',2],elephant:['Слон','🐘',1],catapult:['Катапульта','🪨',1],trebuchet:['Требюше','🏗️',1],dragon:['Дракон','🐉',0],king:['Король','👑',1]};
const RK=Object.keys(T);
const CNT=Object.fromEntries(RK.map(k=>[k,1]));
// Клетки местности на каждого игрока: горы, вода, лес, крепость
const TB={m:6,w:5,f:6,t:1},TN={m:'⛰️',w:'💧',f:'🌲',t:'🏰',r:'🏚️'};
const CL={m:'mt',w:'wa',f:'fo',t:'ft',r:'ft rn'};
const FIG={...Object.fromEntries(RK.map(k=>[k,k])),m:'mountain',w:'water',f:'forest',t:'fortress',r:'fortress_ruined'};
// Дома: папка figures/<id>/ с моделями <юнит>.png (rabble, spear, crossbow, lighthorse, heavyhorse, elephant, catapult, trebuchet, dragon, king).
// Местность лежит в figures/terrain/ (mountain, water, forest, fortress, fortress_ruined). Нет файла — показывается эмодзи.
// motto — девиз дома (можно править)
const HOUSES=[
 {id:'Targaryen',name:'Таргариены',motto:'Пламя и кровь'},
 {id:'Bolton',name:'Болтоны',motto:'Наши клинки остры'},
 {id:'Martell',name:'Мартеллы',motto:'Неподвластные, непреклонные, несломленные'},
 {id:'Stark',name:'Старки',motto:'Зима близко'},
 {id:'Lannister',name:'Ланнистеры',motto:'Услышь мой рёв'},
 {id:'Baratheon',name:'Баратеоны',motto:'Нам ярость'},
 {id:'Greyjoy',name:'Грейджои',motto:'Мы не сеем'},
 {id:'Nights_Watch',name:'Ночной Дозор',motto:'Я — щит, охраняющий царство людей'},
 {id:'Free_Folk',name:'Вольный народ',motto:'Мы не преклоняем колен'}];
let mineH=null,oppH=null,pickH=null;
// Гербы: figures/sigils/<id дома>.png
const sig=id=>'<img class="sg" src="figures/sigils/'+id+'.png" alt="" draggable="false" onerror="this.outerHTML=\'<i class=sg>🛡️</i>\'">';
const hMotto=id=>(HOUSES.find(h=>h.id===id)||{}).motto||'';
const hBlock=id=>'<div class="hd">'+sig(id)+'<span><b>'+hName(id)+'</b><em class="mo">«'+hMotto(id)+'»</em></span></div>';
const hName=id=>(HOUSES.find(h=>h.id===id)||{name:'—'}).name;
const tok=(k,side)=>'<img src="figures/'+(side===undefined?'terrain':side===me?mineH:oppH)+'/'+FIG[k]+'.png" alt="" draggable="false" data-e="'+(T[k]?T[k][1]:TN[k])+'" onerror="this.outerHTML=this.dataset.e">';
const RANGED=['crossbow','catapult','trebuchet'];
const D=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
const inb=(y,x)=>y>=0&&y<8&&x>=0&&x<8;
let B,ter,ruin,turn,me=0,sel,opts,over,ph='conn',tool='king',ready,opp,peer,conn,last;

function reset(){B=Array.from({length:8},()=>Array(8).fill(null));ter={};ruin={};sel=null;opts=[];over=null;ready=false;opp=null;last=null;ph='setup';tool='king';}
const mine=r=>me===0?r>=4:r<4;
const front=r=>me===0?r===4:r===3;
const left=u=>CNT[u]-B.flat().filter(o=>o&&o.p===me&&o.t===u).length;
const tused=k=>Object.entries(ter).filter(([p,v])=>v===k&&mine(+p.split(',')[0])).length;
// размер группы гор, смежных (в т.ч. по диагонали) с клеткой k
function mgroup(k){
 const seen=new Set([k]),st=[k];
 while(st.length){const [y,x]=st.pop().split(',').map(Number);
  for(const d of D){const n=(y+d[0])+','+(x+d[1]);if(ter[n]==='m'&&!seen.has(n)){seen.add(n);st.push(n);}}}
 return seen.size;
}
function place(r,c){
 if(ready||!mine(r))return;
 const k=r+','+c,o=B[r][c],msg=$('info');msg.textContent='';
 if(tool==='e'){if(o)B[r][c]=null;else delete ter[k];return;}
 if(TB[tool]!==undefined){
  if(ter[k]===tool){delete ter[k];return;}
  if(tused(tool)>=TB[tool]){msg.textContent='Лимит этих клеток исчерпан';return;}
  if(tool==='m'){
   if(o&&o.t!=='dragon'){msg.textContent='На горах стоит только дракон';return;}
   if(front(r)){msg.textContent='Горы нельзя ставить на передовой ряд';return;}
   const old=ter[k];ter[k]='m';
   if(mgroup(k)>2){if(old)ter[k]=old;else delete ter[k];msg.textContent='Не более двух смежных гор';return;}
   return;
  }
  ter[k]=tool;return;
 }
 if(o&&o.t===tool){B[r][c]=null;return;}
 if(left(tool)<=0){msg.textContent='Этот юнит уже расставлен';return;}
 if(ter[k]==='m'&&tool!=='dragon'){msg.textContent='На горы можно поставить только дракона';return;}
 B[r][c]={t:tool,p:me,f:[me?1:-1,0]};
}

// Зона дальнего боя (горы перекрывают линию огня)
function zone(r,c){
 const a=B[r][c],z=[];
 if(ter[r+','+c]==='w')return z;
 const mt=(y,x)=>ter[y+','+x]==='m';
 if(a.t==='crossbow')for(const d of D){const y=r+d[0],x=c+d[1];if(inb(y,x))z.push([y,x]);}
 if(a.t==='catapult')for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
  const y=r+dy,x=c+dx;if(!inb(y,x)||(!dy&&!dx))continue;
  if(Math.max(Math.abs(dy),Math.abs(dx))===2){
   const ys=[Math.floor(dy/2),Math.ceil(dy/2)],xs=[Math.floor(dx/2),Math.ceil(dx/2)];
   if(ys.every(Y=>xs.every(X=>mt(r+Y,c+X))))continue;}
  z.push([y,x]);}
 if(a.t==='trebuchet')for(let i=1;i<=3;i++){const y=r+a.f[0]*i,x=c+a.f[1]*i;if(!inb(y,x))break;z.push([y,x]);if(mt(y,x))break;}
 return z;
}
// Может ли a захватить o (стоящего в клетке y,x)
function cap(a,o,y,x){
 if(a.t==='dragon'&&ter[y+','+x]==='f')return false;
 if(o.t==='king')return o.p!==a.p;
 if(o.t==='dragon')return ['crossbow','catapult','trebuchet','king'].includes(a.t);
 if(a.t==='king')return true;
 if((a.t==='lighthorse'||a.t==='heavyhorse')&&o.t==='spear')return false;
 return RK.indexOf(o.t)<=RK.indexOf(a.t)+1;
}
function acts(r,c){
 const a=B[r][c],out=[];
 if(a.w>0)return out;
 if(a.t==='dragon'){
  for(const [dy,dx] of D){let y=r+dy,x=c+dx;
   while(inb(y,x)){const o=B[y][x];
    if(o&&o.t==='dragon'&&o.p!==a.p)break;
    if(!o)out.push({t:[y,x],k:'m'});else if(cap(a,o,y,x))out.push({t:[y,x],k:'x',via:[y-dy,x-dx]});
    y+=dy;x+=dx;}}
  return out;
 }
 const N=T[a.t][2],best=new Map([[r+','+c,0]]),dir=new Map(),xs=new Set(),q=[[r,c,0]];
 while(q.length){
  const [cy,cx,s]=q.shift();
  if(s>best.get(cy+','+cx)||s>=N)continue;
  for(const d of D){
   const y=cy+d[0],x=cx+d[1],k=y+','+x;
   if(!inb(y,x)||ter[k]==='m')continue;
   const o=B[y][x];
   if(o){if(!RANGED.includes(a.t)&&cap(a,o,y,x)&&!xs.has(k)){xs.add(k);out.push({t:[y,x],k:'x',d,via:[cy,cx]});}continue;}
   const ns=s+1+(ter[k]==='f'?1:0); // лес отнимает один шаг запаса хода
   if(!best.has(k)||ns<best.get(k)){best.set(k,ns);dir.set(k,d);if(ter[k]!=='w')q.push([y,x,ns]);} // вода останавливает
  }}
 for(const [k] of best){if(k===r+','+c)continue;out.push({t:k.split(',').map(Number),k:'m',d:dir.get(k)});}
 for(const [y,x] of zone(r,c)){const o=B[y][x];if(o&&cap(a,o,y,x))out.push({t:[y,x],k:'r'});}
 return out;
}
const cellEl=(r,c)=>$('board').children[(me?7-r:r)*8+(me?7-c:c)];
function apply(f,act){
 const a=B[f[0]][f[1]],[y,x]=act.t,tg=B[y][x],k=y+','+x,s=cellEl(f[0],f[1]).getBoundingClientRect();
 B.flat().forEach(u=>{if(u&&u.p===a.p&&u.w)u.w=0;}); // отсидевшие в воде снова свободны
 const saved=tg&&ter[k]==='t'&&!ruin[k];
 let dest=null;
 if(saved){ruin[k]=1;if(act.k!=='r')dest=act.via;} // крепость спасает юнит и разрушается
 else{if(tg&&tg.t==='king')over=a.p;if(act.k==='r')B[y][x]=null;else dest=[y,x];}
 const moved=dest&&(dest[0]!==f[0]||dest[1]!==f[1]);
 if(moved){B[f[0]][f[1]]=null;B[dest[0]][dest[1]]=a;if(ter[dest.join()]==='w'&&a.t!=='dragon')a.w=1;}
 if(a.t==='trebuchet'&&act.d&&act.k!=='r')a.f=act.d;
 last=dest||[y,x];turn=1-turn;sel=null;opts=[];render();
 if(moved){
  const el=cellEl(dest[0],dest[1]).querySelector('.p'),e=el.getBoundingClientRect();
  el.style.zIndex=5;
  el.animate([{transform:'translate('+(s.left-e.left)+'px,'+(s.top-e.top)+'px)'},{transform:'none'}],{duration:320,easing:'ease-in-out'}).onfinish=()=>el.style.zIndex='';
 }else if(!dest)cellEl(y,x).animate([{filter:'brightness(2.2)'},{filter:'none'}],{duration:350});
}
function deselect(){sel=null;opts=[];$('info').textContent='';}
function click(r,c){
 if(ph==='setup'){place(r,c);render();return;}
 if(ph!=='play'||over!==null||turn!==me)return;
 const op=opts.find(z=>z.t[0]===r&&z.t[1]===c);
 if(op&&sel){const m={f:sel,a:op};send({mv:m});apply(m.f,m.a);return;}
 const o=B[r][c];
 if(o&&o.p===me&&!(sel&&sel[0]===r&&sel[1]===c)){ // повторный клик по выбранному юниту снимает выбор
  sel=[r,c];opts=acts(r,c);
  const mv=opts.filter(z=>z.k==='m').length,at=opts.length-mv;
  $('info').textContent=o.w>0?T[o.t][0]+': пропускает ход (вода)':T[o.t][0]+': ходов — '+mv+', атак — '+at+(RANGED.includes(o.t)?' (оранжевая зона — дальность)':'');
 }else deselect();
 render();
}
// клик вне клеток поля снимает выбор
document.addEventListener('click',()=>{if(sel){deselect();render();}});
function render(){
 fit();hideTip();
 if(ph==='house'){showHouses();return;}
 $('hs').classList.add('hide');$('wrap').classList.remove('hide');
 const bd=$('board');bd.innerHTML='';
 const zs=new Set(sel&&B[sel[0]][sel[1]]?zone(sel[0],sel[1]).map(z=>z.join()):[]);
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){
  const r=me?7-i:i,c=me?7-j:j,k=r+','+c,el=document.createElement('div');
  el.className='c '+((r+c)%2?'d':'l');
  if(ph==='setup'&&!mine(r)){el.classList.add('fog');bd.appendChild(el);continue;}
  if(ph==='setup'&&i===4)el.classList.add('edge');
  const o=B[r][c],tk=ter[k]==='t'&&ruin[k]?'r':ter[k];
  if(tk){el.classList.add(...CL[tk].split(' '));el.innerHTML='<span class="t">'+tok(tk)+'</span>';}
  if(o){const p=document.createElement('div');p.className='p '+(o.p?'b':'w')+(o.w?' wt':'');p.innerHTML=tok(o.t,o.p);
   if(o.t==='trebuchet'){const f=document.createElement('span');f.className='f';f.textContent=({'-1,0':'▲','1,0':'▼','0,-1':'◀','0,1':'▶'})[o.f.join()];p.appendChild(f);}
   el.appendChild(p);}
  if(zs.has(k))el.classList.add('z');
  if(sel&&sel[0]===r&&sel[1]===c)el.classList.add('sel');
  const op=opts.find(z=>z.t[0]===r&&z.t[1]===c);
  if(op){el.classList.add(op.k==='m'?'m':'x');if(op.k==='r')el.classList.add('r');}
  if(last&&last[0]===r&&last[1]===c)el.style.filter='brightness(1.2)';
  el.onclick=ev=>{ev.stopPropagation();click(r,c);};bd.appendChild(el);
 }
 $('cname').innerHTML=hBlock(mineH)+'<span>против</span>'+hBlock(oppH);
 const s=$('status');
 $('pal').classList.toggle('hide',ph!=='setup'||ready);
 $('rd').classList.toggle('hide',ph!=='setup'||ready);
 $('nw').classList.toggle('hide',over===null);
 if(ph==='setup'){
  s.textContent=ready?'⏳ Ждём готовности соперника…':'🛠 Расставьте армию на своей половине';
  if(!ready)buildPal();
 }else if(over!==null)s.textContent=over===me?'🏆 Победа! Вражеский король пал':'💀 Ваш король захвачен';
 else s.textContent=turn===me?'⚔ Ваш ход ('+(me?'чёрные':'белые')+')':'⏳ Ход соперника…';
}
// Описания фигур для панели расстановки (кого бьёт — считается из правил cap автоматически)
const DESC={
 rabble:'Ходит на 1 клетку в любую сторону.',
 spear:'Ходит на 1 клетку. Конница не может его взять.',
 crossbow:'Ходит на 1 клетку. Стреляет по 8 соседним клеткам, не сходя с места. В рукопашную не бьёт.',
 lighthorse:'Ходит на 3 клетки за ход. Не может брать копейщиков.',
 heavyhorse:'Ходит на 2 клетки за ход. Не может брать копейщиков.',
 elephant:'Ходит на 1 клетку. Самая сильная рукопашная фигура.',
 catapult:'Ходит на 1 клетку. Стреляет на 2 клетки вокруг себя. Горы перекрывают огонь.',
 trebuchet:'Ходит на 1 клетку. Стреляет на 3 клетки по прямой в сторону взгляда (▲▼◀▶). Горы перекрывают огонь.',
 dragon:'Летает по прямым и диагоналям на любое расстояние, стоит на горах. Берут его только стрелки, осадные орудия и король. Цель в лесу ему недоступна.',
 king:'Ходит на 1 клетку. Берёт любую фигуру. Потеря короля — поражение.'};
const TDESC={m:'Только дракон. Не на передовой, не более 2 смежных.',w:'Остановка и пропуск хода.',f:'−1 к ходу.',t:'Один раз спасает юнит.'};
const TNAME={m:'Горы',w:'Вода',f:'Лес',t:'Крепость'};
const beats=u=>RK.filter(t=>t!=='king'&&cap({t:u,p:0},{t,p:1},0,0)).map(t=>T[t][1]).join(' ');
function buildPal(){
 const p=$('pal');p.innerHTML='';
 const U=document.createElement('div'),R=document.createElement('div');U.className='pu';R.className='pt';
 p.appendChild(U);p.appendChild(R);
 const add=(box,id,txt,cls)=>{const b=document.createElement('button');b.innerHTML=txt;b.className=(tool===id?'on':'s')+(cls?' '+cls:'');b.onclick=e=>{e.stopPropagation();tool=id;render();};box.appendChild(b);return b;};
 RK.forEach((u,i)=>{
  const n=left(u),atk=u==='king'?'всех':(RANGED.includes(u)?'издали: ':'')+beats(u);
  add(U,u,'<span class="uh">'+tok(u,me)+'<span class="un"><em>Сила '+(i+1)+'</em><em>ход '+(T[u][2]||'∞')+'</em></span><span class="ucn">'+n+'</span></span><b class="unm">'+T[u][0]+'</b>'
   +'<span class="ud">'+DESC[u]+'</span><span class="ua">Бьёт: '+atk+'</span>','uc'+(n?'':' done'));
 });
 for(const k in TB)add(R,k,'<span class="uh">'+tok(k)+'<span class="un"></span><span class="ucn">'+(TB[k]-tused(k))+'</span></span><b class="unm">'+TNAME[k]+'</b><span class="ud">'+TDESC[k]+'</span>','tc');
 add(R,'e','🧹 Стереть','tc er');
 $('rd').disabled=Object.keys(CNT).some(u=>left(u)>0);
}
$('rd').onclick=()=>{
 const u=[];B.forEach((row,r)=>row.forEach((o,c)=>{if(o&&o.p===me)u.push([r,c,o.t]);}));
 const t={};for(const k in ter)if(mine(+k.split(',')[0]))t[k]=ter[k];
 ready=true;sel=null;send({ready:{u,t}});render();tryStart();
};
function tryStart(){
 if(me===0&&ready&&opp&&ph==='setup'){const f=Math.random()<.5?0:1;send({go:f});begin(f);}
}
function begin(first){
 for(const [r,c,t] of opp.u)B[r][c]={t,p:1-me,f:[me?-1:1,0]};
 Object.assign(ter,opp.t);ph='play';turn=first;
 $('info').textContent='Первый ход определён случайно: '+(first===me?'ходите вы':'ходит соперник');
 render();
}
function send(m){if(conn&&conn.open)conn.send(m);}
function onData(m){
 if(m.house){if(mineH===m.house){if(me===0){send({deny:m.house});return;}mineH=null;}oppH=m.house;if(pickH===m.house)pickH=null;chkHouses();}
 else if(m.deny){if(mineH===m.deny)mineH=null;render();}
 else if(m.ready){opp=m.ready;tryStart();}
 else if(m.go!==undefined){begin(m.go);}
 else if(m.mv)apply(m.mv.f,m.mv.a);
 else if(m.again){reset();render();}
}
function link(c){
 if(conn)return;conn=c;
 const go=()=>{$('conn').classList.add('hide');reset();mineH=oppH=pickH=null;ph='house';render();};
 c.open?go():c.on('open',go);
 c.on('data',onData);
 c.on('close',()=>{$('status').textContent='Соединение потеряно';});
}
$('nw').onclick=e=>{e.stopPropagation();send({again:1});reset();render();};
function chkHouses(){if(mineH&&oppH)reset();render();}
function showHouses(){
 $('wrap').classList.add('hide');$('hs').classList.remove('hide');
 const l=$('hl');l.innerHTML='';
 for(const h of HOUSES){
  const b=document.createElement('button'),taken=h.id===oppH;
  b.className=(pickH===h.id||mineH===h.id)?'on':'s';b.disabled=taken||!!mineH;
  b.innerHTML=sig(h.id)+'<span>'+h.name+(taken?' (занят)':'')+'</span><em class="mo">«'+h.motto+'»</em>';
  b.onclick=()=>{pickH=h.id;showHouses();};l.appendChild(b);
 }
 $('hc').disabled=!pickH||!!mineH;
 $('hi').textContent=mineH?'Ждём выбор соперника…':oppH?'Соперник выбрал: '+hName(oppH):'';
}
$('mt').onchange=()=>document.body.classList.toggle('nomo',!$('mt').checked);
$('hc').onclick=()=>{mineH=pickH;send({house:mineH});chkHouses();};
// Подсказка у курсора: название фигуры и дом
const tip=$('tip');
function hideTip(){tip.classList.add('hide');}
$('board').addEventListener('mousemove',e=>{
 const cell=e.target.closest('.c');if(!cell||ph==='conn'||ph==='house')return hideTip();
 const idx=[...$('board').children].indexOf(cell),i=idx>>3,j=idx&7,r=me?7-i:i,c=me?7-j:j,o=B[r]&&B[r][c];
 if(!o||cell.classList.contains('fog'))return hideTip();
 tip.innerHTML=tok(o.t,o.p)+'<div><b>'+T[o.t][0]+'</b><span>'+hName(o.p===me?mineH:oppH)+(o.p===me?' · ваш':' · враг')+'</span>'+(o.w?'<span>💤 пропускает ход</span>':'')+'</div>';
 tip.classList.remove('hide');
 const w=tip.offsetWidth,h=tip.offsetHeight;
 tip.style.left=Math.min(e.clientX+18,innerWidth-w-8)+'px';
 tip.style.top=Math.min(e.clientY+18,innerHeight-h-8)+'px';
});
$('board').addEventListener('mouseleave',hideTip);
// Масштаб интерфейса: подгоняется под окно, плюс ручная подстройка кнопками A− / A+
let K=1;try{K=+localStorage.getItem('kv')||1;}catch(e){}
function fit(){
 const w=innerWidth,h=innerHeight,bp=ph==='setup'||ph==='play';
 document.body.classList.toggle('inplay',bp);
 let z;
 if(bp){const pt=w/h<=1.1;z=Math.min(w/(pt?628:992),h/(pt?1100:628));}
 else z=Math.min(w/620,h/680);
 document.documentElement.style.fontSize=16*Math.max(.5,Math.min(5,z))*K+'px';
}
const setK=f=>e=>{e.stopPropagation();K=Math.max(.5,Math.min(2.5,K*f));try{localStorage.setItem('kv',K);}catch(x){}fit();};
$('zm').onclick=setK(1/1.15);$('zp').onclick=setK(1.15);
addEventListener('resize',fit);fit();
const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function host(){
 const code=Array.from({length:5},()=>ABC[Math.random()*ABC.length|0]).join('');
 me=0;peer=new Peer('kaivassa-'+code);
 peer.on('open',()=>{$('code').textContent=code;$('hostbox').classList.remove('hide');$('cs').textContent='Ждём соперника…';});
 peer.on('connection',link);
 peer.on('error',e=>{if(e.type==='unavailable-id'){peer.destroy();host();}else $('cs').textContent='Ошибка: '+e.type;});
}
$('bh').onclick=()=>{$('bh').disabled=true;host();};
$('bj').onclick=()=>{
 const code=$('ci').value.trim().toUpperCase();if(code.length<5)return;
 me=1;$('cs').textContent='Подключаюсь…';
 peer=new Peer();
 peer.on('open',()=>link(peer.connect('kaivassa-'+code)));
 peer.on('error',e=>{$('cs').textContent=e.type==='peer-unavailable'?'Игра с таким кодом не найдена':'Ошибка: '+e.type;});
};
