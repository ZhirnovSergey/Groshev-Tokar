import {OPS,RECIPES,STATIONS,byRecipe,nextStockOrder,orderStatus,createState,addOrder,tickState,interact,movePosition,advanceWaypoint,findPath,tierAt} from './model.js';
import {Renderer,partSVG} from './renderer.js';
const $=id=>document.getElementById(id);
const backgroundMusic=$('background-music');
let musicEnabled=true;
try{musicEnabled=localStorage.getItem('groshev-winter-music')!=='off';}catch{}
backgroundMusic.loop=true;backgroundMusic.volume=.25;backgroundMusic.muted=!musicEnabled;
const soundClips={start:$('sfx-start'),order:$('sfx-order'),order2:$('sfx-order2'),order3:$('sfx-order3'),order4:$('sfx-order4'),timeend1:$('sfx-timeend1'),timeend2:$('sfx-timeend2'),good1:$('sfx-good1'),good2:$('sfx-good2'),good3:$('sfx-good3'),good4:$('sfx-good4')};
const soundQueue=[];let activeSound=null;
function playNextSound(){
  if(activeSound||!soundQueue.length)return;
  const entry=soundQueue.shift(),clip=soundClips[entry.name];
  if(!clip){playNextSound();return;}
  activeSound=entry;clip.volume=.95;clip.currentTime=0;backgroundMusic.volume=.08;
  const finish=()=>{if(activeSound!==entry)return;activeSound=null;backgroundMusic.volume=.25;playNextSound();};
  clip.onended=finish;clip.onerror=finish;
  clip.play().catch(error=>{
    if(activeSound!==entry)return;
    activeSound=null;backgroundMusic.volume=.25;
    if(error.name==='NotAllowedError')soundQueue.unshift(entry);
    else playNextSound();
  });
}
function playSound(name){soundQueue.push({name});playNextSound();}
function updateMusicButtons(){
  const icon='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3Z"/>'+(musicEnabled?'<path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>':'<path d="m16 9 5 6m0-6-5 6"/>')+'</svg>';
  for(const button of document.querySelectorAll('.music-toggle')){button.innerHTML=icon;button.setAttribute('aria-label',musicEnabled?'Выключить музыку':'Включить музыку');button.setAttribute('aria-pressed',String(musicEnabled));}
}
function ensureMusicPlayback(){
  if(musicEnabled&&backgroundMusic.paused)backgroundMusic.play().catch(()=>{});
}
function toggleMusic(){musicEnabled=!musicEnabled;backgroundMusic.muted=!musicEnabled;try{localStorage.setItem('groshev-winter-music',musicEnabled?'on':'off');}catch{}updateMusicButtons();if(musicEnabled)ensureMusicPlayback();}
for(const button of document.querySelectorAll('.music-toggle'))button.onclick=toggleMusic;
// Reuse one looping track across menu, pause, results and new shifts.
addEventListener('pointerdown',event=>{if(!event.target.closest('.music-toggle'))ensureMusicPlayback();playNextSound();},{capture:true});
addEventListener('keydown',()=>{ensureMusicPlayback();playNextSound();},{capture:true});
updateMusicButtons();ensureMusicPlayback();
const renderer=new Renderer($('world'));
new ResizeObserver(()=>renderer.resize()).observe($('hud'));
let state=createState(),player={x:5.7,y:6.8,moving:false},mode='menu',path=[],targetStation=null,near=null,dialogReturn='menu',last=performance.now(),realTime=0,uiTime=0,toastTimer;
const keys=new Set();let best={score:0,delivered:0,time:0},storageAvailable=true;
let lastHeldOrder=null;
try{const saved=JSON.parse(localStorage.getItem('groshev-winter-best')||'null');if(saved&&Number.isFinite(saved.score)&&saved.score>=0)best={score:saved.score,delivered:Number(saved.delivered)||0,time:Number(saved.time)||0};}catch{storageAvailable=false;}
const formatTime=t=>`${String(Math.floor(t/60)).padStart(2,'0')}:${String(Math.floor(t%60)).padStart(2,'0')}`;
const stages=['Спокойное утро','Заказы набирают ход','Работа кипит','Горячая смена','Новогодний аврал'];
function renderRecord(){$('menu-record').textContent=best.score?`${best.score.toLocaleString('ru-RU')} очков · ${best.delivered} деталей · ${formatTime(best.time)}`:'Первая смена впереди';}
renderRecord();
function toast(text,error=false){$('toast').textContent=text;$('toast').className='visible'+(error?' error':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').className='',3500);}
function routeHTML(recipe,step=-1){return recipe.ops.map((op,i)=>`${i?'<span class="route-arrow">›</span>':''}<span class="op ${i<step?'done':i===step?'next':''}" title="${OPS[op].name} · ${OPS[op].time} с">${OPS[op].symbol}</span>`).join('');}
function updateHUD(){
  $('clock').textContent=formatTime(state.time);$('score').innerHTML=`${state.score.toLocaleString('ru-RU')} <small>очков</small>`;
  $('lives').innerHTML=[0,1,2].map(i=>`<span class="${i<state.misses?'lost':''}" aria-label="${i<state.misses?'Потерянная':'Оставшаяся'} попытка">♥</span>`).join('');
  $('shift-stage').textContent=stages[tierAt(state.time)];$('delivered').textContent='Сдано: '+state.delivered;
  // Keep the order buttons mounted so timers do not interrupt clicks or focus.
  for(const node of [...$('orders').children])if(!state.orders.some(o=>o.id===Number(node.dataset.id)))node.remove();
  $('orders').style.setProperty('--order-count',Math.max(1,state.orders.length));
  for(const order of state.orders){
    const recipe=byRecipe(order.recipe);let el=$('orders').querySelector(`[data-id="${order.id}"]`);
    if(!el){el=document.createElement('button');el.dataset.id=order.id;el.innerHTML=`<div class="order-head"><span class="part-icon">${partSVG(recipe.shape)}</span><div><span class="order-name">${recipe.name}</span><small class="order-worth">Заказ №${order.id}</small></div></div><div class="route"></div><div class="order-workline"><div class="order-detailbox"><small class="order-caption"></small><span class="order-detail"></span></div><span class="order-state"></span></div><div class="order-timer"><div class="time-track"><div class="time-fill"></div></div><span class="time-number"></span></div>`;el.onclick=()=>{state.selected=order.id;updateHUD();};$('orders').append(el);}
    const status=orderStatus(state,order),urgent=order.remaining<15;
    el.className='order state-'+status.kind+(order.id===state.selected?' selected':'')+(status.ready?' ready':'')+(urgent?' urgent':'');
    el.setAttribute('aria-pressed',String(order.id===state.selected));el.setAttribute('aria-label',`${recipe.name}. ${status.label}. ${status.detail}. Осталось ${Math.ceil(order.remaining)} секунд.`);
    el.querySelector('.order-state').textContent=status.label;el.querySelector('.order-caption').textContent=status.caption;el.querySelector('.order-detail').textContent=status.detail;
    el.querySelector('.route').innerHTML=routeHTML(recipe,status.step);if(status.kind==='processing')el.querySelector('.op.next')?.classList.add('running');
    el.querySelector('.time-number').textContent=formatTime(Math.max(0,order.remaining));const fill=el.querySelector('.time-fill');fill.style.width=(100*Math.max(0,order.remaining)/order.limit)+'%';fill.className='time-fill'+(urgent?' urgent':'');
  }
  const heldId=state.held?.orderId??null;
  if(heldId!==lastHeldOrder&&heldId&&$('orders').scrollWidth>$('orders').clientWidth)$('orders').querySelector(`[data-id="${heldId}"]`)?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});
  lastHeldOrder=heldId;
  updateContext();
}
function updateContext(){
  $('context').hidden=mode!=='playing'||!near;if(!near)return;const s=STATIONS.find(s=>s.id===near),m=state.machines[near];let desc='';
  const recipe=state.held&&byRecipe(state.held.recipe),next=recipe?.ops[state.held.step];
  if(near==='stock'){const o=nextStockOrder(state);desc=state.held?'Сначала освободите руки':o?'Взять заготовку: '+byRecipe(o.recipe).name:state.orders.length?'Все заказы уже в работе':'Пока нет заказов';}
  else if(near==='delivery')desc=next?'Сначала: '+OPS[next].name:recipe?'Сдать: '+recipe.name:'Принесите готовую деталь';else if(near==='trash')desc=state.held?'Убрать деталь и освободить руки':'Руки свободны';
  else if(m.remaining>0)desc='Обработка: '+Math.ceil(m.remaining)+' с';else if(m.part)desc='Забрать: '+byRecipe(m.part.recipe).name;
  else if(near.startsWith('table'))desc=state.held?'Положить: '+recipe.name:'Стол свободен';else desc=!state.held?'Принесите заготовку':!next?'Деталь готова — на выдачу':next===near?'Запустить · '+OPS[near].time+' с':'Нужен другой станок: '+OPS[next].name;
  if(m.part&&m.remaining===0&&state.held)desc='Руки заняты — положите деталь на стол';
  $('context-title').textContent=s.name;$('context-desc').textContent=desc;
}
function showGame(show){for(const id of ['hud','game-footer','shift-banner','touch-controls'])$(id).hidden=!show;}
function start(){playSound('start');state=createState();player={x:5.7,y:6.8,moving:false};path=[];targetStation=null;keys.clear();near=null;mode='playing';addOrder(state);addOrder(state);$('menu').hidden=true;$('dialog').hidden=true;$('result').hidden=true;$('orders').innerHTML='';showGame(true);updateHUD();toast('Запустите долгую операцию и займитесь вторым заказом. Удачной смены!');}
function perform(id){
  if(mode!=='playing')return;
  const before=state.held?{...state.held}:null;
  const result=interact(state,id),station=STATIONS.find(s=>s.id===id);
  const screenDirection=station?(station.x-player.x)-(station.y-player.y):0;
  if(Math.abs(screenDirection)>.15)player.facing=screenDirection<0?-1:1;
  if(result.error)player.action={kind:'reject',age:0,duration:.36};
  else if(!before&&state.held)player.action={kind:'pickup',age:0,duration:.55,part:{...state.held},station:id};
  else if(before&&!state.held)player.action={kind:result.delivered?'deliver':'place',age:0,duration:result.delivered?1.2:.55,part:before,station:id};
  if(result.error||result.delivered)toast(result.text,result.error);if(result.delivered){playSound('good'+(1+Math.floor(Math.random()*4)));renderer.burst('+'+result.points,player.x,player.y,realTime);}updateHUD();
}
function nearest(){let found=null,dist=Infinity;for(const s of STATIONS){const d=Math.hypot(player.x-s.access[0],player.y-s.access[1]);if(d<1.12&&d<dist){found=s.id;dist=d;}}return found;}
function finish(){mode='result';keys.clear();path=[];player.moving=false;$('context').hidden=true;const record=state.score>best.score;
  if(record){best={score:state.score,delivered:state.delivered,time:state.time};try{localStorage.setItem('groshev-winter-best',JSON.stringify(best));}catch{storageAvailable=false;}renderRecord();}
  $('result-caption').textContent=`Три заказа не дождались выдачи. Зато ${state.delivered?state.delivered+' деталей успели к празднику!':'следующая смена точно пойдёт лучше.'}`;
  $('result-stats').innerHTML=`<div><strong>${state.score.toLocaleString('ru-RU')}</strong><small>ОЧКОВ</small></div><div><strong>${state.delivered}</strong><small>ДЕТАЛЕЙ</small></div><div><strong>${formatTime(state.time)}</strong><small>ВРЕМЯ СМЕНЫ</small></div>`;
  $('new-record').hidden=!record;$('new-record').textContent=storageAvailable?'✦ Новый личный рекорд':'✦ Новый рекорд этой игры (сохранение недоступно)';$('result').hidden=false;
}
function openDialog(kind){if(mode==='result')return;if(mode!=='dialog')dialogReturn=mode;mode='dialog';keys.clear();path=[];targetStation=null;player.moving=false;$('context').hidden=true;
  if(kind==='help')$('dialog-content').innerHTML=`<div class="eyebrow">ПАМЯТКА ТОКАРЯ</div><h2>Смена начинается с Вити</h2><p>Один цех, 24 детали и всё меньше времени на заказы. Продержитесь дольше и заработайте больше очков.</p><div class="help-steps"><div class="help-step"><b>01 · Возьмите заготовку</b><p>Подойдите к складу «Заготовки» и нажмите E. Витя автоматически возьмёт заготовку для самого старого ещё не начатого заказа. Выбирать карточку мышкой не нужно.</p></div><div class="help-step"><b>02 · Обойдите станки</b><p>Значки на карточке — маршрут детали. E кладёт деталь в нужный станок. Он работает сам; после завершения заберите деталь той же кнопкой.</p></div><div class="help-step"><b>03 · Работайте параллельно</b><p>Пока станок занят, возьмите другой заказ. В руках одна деталь; два рабочих стола помогают освободить руки. Металлолом позволяет начать деталь заново.</p></div><div class="help-step"><b>04 · Успейте на выдачу</b><p>Все операции закончены? Несите деталь на зелёный прилавок. Три просрочки завершают смену. Чем быстрее сдача, тем больше очков.</p></div></div><div class="help-note"><b>Управление:</b> WASD / стрелки — движение по экрану, E / пробел — действие. Или кликните по станку: Витя сам дойдёт и выполнит действие. Клик по полу — просто идти. Esc / P — пауза, Tab — рецепты.<br><b>Сложность:</b> каждые 50 секунд открываются новые рецепты. Сроки плавно сокращаются, заказы приходят чаще. Справочник и пауза останавливают время.</div><div class="help-actions"><button class="primary-button" id="help-continue">${dialogReturn==='menu'?'Понятно, начинаем':'Вернуться к работе'} <span>⏵</span></button></div>`;
  else if(kind==='catalog')$('dialog-content').innerHTML=`<div class="eyebrow">ОТ ШАЙБЫ ДО НОВОГОДНЕЙ ЗВЕЗДЫ</div><h2>Каталог деталей</h2><p>24 разных заказа. Новые группы открываются на 00:50, 01:40, 02:30 и 03:20. Маршруты условные, игровые.</p><div class="catalog-legend">${Object.values(OPS).map(op=>`<span><b class="op">${op.symbol}</b>${op.name}</span>`).join('')}</div><div class="catalog-grid">${RECIPES.map(r=>`<div class="catalog-item"><span class="part-icon">${partSVG(r.shape)}</span><div><strong>${r.name}</strong><small>${r.tier?'С '+formatTime(r.tier*50):'С начала смены'}</small><div class="route">${routeHTML(r)}</div></div></div>`).join('')}</div>`;
  else $('dialog-content').innerHTML=`<div class="eyebrow">ВИТЯ ПЬЁТ ЧАЙ</div><h2>Станки подождут</h2><p>Смена на паузе. Заказы и обработка остановлены.</p><div class="help-actions pause-actions"><button id="resume" class="primary-button">Продолжить <span>⏵</span></button><button id="pause-help" class="secondary-button">Как играть</button><button id="quit" class="secondary-button quit-button">Закончить смену</button></div>`;
  if(kind==='help')$('dialog-content').querySelector('.help-note').insertAdjacentHTML('beforeend','<br><b>Параллельная работа:</b> фрезеровка занимает 26 с, закалка — 38 с. Пока они идут, начните другой заказ. На складе подготовленные заготовки, поэтому первые операции у деталей разные.');
  if(kind==='catalog')for(const [i,el] of [...$('dialog-content').querySelectorAll('.catalog-legend>span')].entries())el.append(' · '+Object.values(OPS)[i].time+' с');
  $('dialog').hidden=false;
  if($('help-continue'))$('help-continue').onclick=()=>dialogReturn==='menu'?start():closeDialog();
  if($('resume'))$('resume').onclick=closeDialog;
  if($('pause-help'))$('pause-help').onclick=()=>openDialog('help');
  if($('quit'))$('quit').onclick=()=>{$('dialog-content').innerHTML='<div class="eyebrow">НЕЗАКОНЧЕННАЯ СМЕНА</div><h2>Уйти на праздник?</h2><p>Текущий результат не будет записан. Можно продолжить смену или вернуться в меню.</p><div class="help-actions"><button id="stay" class="primary-button">Продолжить</button><button id="confirm-quit" class="text-button">В меню</button></div>';$('stay').onclick=closeDialog;$('confirm-quit').onclick=toMenu;};
  requestAnimationFrame(()=>$('close-dialog').focus());
}
function closeDialog(){if(mode!=='dialog')return;mode=dialogReturn;$('dialog').hidden=true;keys.clear();updateContext();}
function toMenu(){mode='menu';keys.clear();path=[];targetStation=null;$('menu').hidden=false;$('dialog').hidden=true;$('result').hidden=true;$('context').hidden=true;showGame(false);renderRecord();}
$('start').onclick=start;$('restart').onclick=start;$('back-menu').onclick=toMenu;$('menu-help').onclick=()=>openDialog('help');$('menu-catalog').onclick=()=>openDialog('catalog');$('help-button').onclick=()=>openDialog('help');$('catalog-button').onclick=()=>openDialog('catalog');$('pause').onclick=()=>openDialog('pause');$('close-dialog').onclick=closeDialog;
$('dialog').addEventListener('click',e=>{if(e.target===$('dialog'))closeDialog();});
const movementCodes=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'];
addEventListener('keydown',e=>{
  const form=['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);if(form)return;
  if(e.code==='KeyM'&&!e.repeat){e.preventDefault();toggleMusic();return;}
  if(e.code==='Escape'){e.preventDefault();if(mode==='playing')openDialog('pause');else if(mode==='dialog')closeDialog();return;}
  if(mode==='dialog'){if(e.code==='Tab')return;if(e.code==='KeyP'){e.preventDefault();closeDialog();}return;}
  if(mode!=='playing')return;
  if(e.code==='Tab'){e.preventDefault();openDialog('catalog');return;}
  if(e.code==='KeyP'){e.preventDefault();openDialog('pause');return;}
  if(movementCodes.includes(e.code)){e.preventDefault();keys.add(e.code);path=[];targetStation=null;}
  if((e.code==='KeyE'||e.code==='Space')&&!e.repeat){if(e.code==='Space'&&document.activeElement?.tagName==='BUTTON')return;e.preventDefault();near=nearest();if(near)perform(near);else toast('Подойдите к станку или кликните по нему');}
});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();if(mode==='playing')openDialog('pause');});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')openDialog('pause');});
addEventListener('resize',()=>renderer.resize());
function pointAtStation(x,y){let picked=null;for(const s of STATIONS){const p=renderer.toScreen(s.x,s.y,OPS[s.id]?1.05:.65);const floor=renderer.toScreen(s.x,s.y);const dx=(x-p.x)/(s.w*45*renderer.s+13),dy=(y-(p.y+floor.y)/2)/(60*renderer.s+12);if(dx*dx+dy*dy<1)picked=s;}return picked;}
$('world').addEventListener('pointerdown',e=>{
  if(mode!=='playing')return;const s=pointAtStation(e.clientX,e.clientY);keys.clear();const end=s?{x:s.access[0],y:s.access[1]}:renderer.toWorld(e.clientX,e.clientY);
  path=findPath(player,end);targetStation=s?.id??null;
  if(!path.length){if(s&&Math.hypot(player.x-end.x,player.y-end.y)<1.12){perform(s.id);targetStation=null;}else{targetStation=null;toast('Выберите свободный проход или станок');}}
});
const dirCode={up:'KeyW',left:'KeyA',down:'KeyS',right:'KeyD'};
for(const b of document.querySelectorAll('[data-dir]')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(mode!=='playing')return;keys.add(dirCode[b.dataset.dir]);path=[];targetStation=null;});const release=()=>keys.delete(dirCode[b.dataset.dir]);b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release);}
$('touch-action').onclick=()=>{near=nearest();if(near)perform(near);};
function move(dt){let sx=0,sy=0;const down=(...codes)=>codes.some(k=>keys.has(k));if(down('KeyA','ArrowLeft'))sx--;if(down('KeyD','ArrowRight'))sx++;if(down('KeyW','ArrowUp'))sy--;if(down('KeyS','ArrowDown'))sy++;
  const previousX=player.x,previousY=player.y;
  if(sx||sy){const next=movePosition(player,sx+sy,sy-sx,3.1*dt);player.x=next.x;player.y=next.y;}
  else if(path.length){
    const next=advanceWaypoint(player,path[0],dt);player.x=next.x;player.y=next.y;
    if(next.reached){path.shift();if(!path.length&&targetStation){near=nearest();if(near===targetStation)perform(targetStation);targetStation=null;}}
  }
  const travelled=Math.hypot(player.x-previousX,player.y-previousY);
  player.moving=travelled>.0001;
  player.gait=(player.gait||0)+travelled*5.1;
  const screenDx=(player.x-previousX)-(player.y-previousY);
  if(Math.abs(screenDx)>.001)player.facing=screenDx<0?-1:1;
  if(player.action){player.action.age+=dt;if(player.action.age>=player.action.duration)player.action=null;}
  near=nearest();
}
function loop(now){const dt=Math.min((now-last)/1000,.05);last=now;realTime+=dt;
  if(mode==='playing'){
    move(dt);for(const ev of tickState(state,dt)){
      if(ev.type==='tier')toast(stages[ev.tier]+'! Открыты новые детали.');
      if(ev.type==='ready'){const s=STATIONS.find(s=>s.id===ev.id);renderer.burst('✓ Готово',s.x,s.y,realTime);}
      if(ev.type==='order'){playSound(['order','order2','order3','order4'][Math.floor(Math.random()*4)]);toast('Новый заказ! Заготовка ждёт на складе.');}
      if(ev.type==='expired'){playSound(Math.random()<.5?'timeend1':'timeend2');toast('Заказ «'+byRecipe(ev.order.recipe).name+'» просрочен. Осталось попыток: '+(3-state.misses)+'.',true);}
      if(ev.type==='end')finish();
    }
    uiTime+=dt;if(uiTime>.12){updateHUD();uiTime=0;}
  }else player.moving=false;
  renderer.draw(state,player,realTime,mode==='playing'?near:null,path,mode);requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
