import {OPS,RECIPES,STATIONS,byRecipe,createState,addOrder,tickState,interact,movePosition,advanceWaypoint,findPath,tierAt} from './model.js';
import {Renderer,partSVG} from './renderer.js';
const $=id=>document.getElementById(id);
const renderer=new Renderer($('world'));
let state=createState(),player={x:5.7,y:6.8,moving:false},mode='menu',path=[],targetStation=null,near=null,dialogReturn='menu',last=performance.now(),realTime=0,uiTime=0,toastTimer;
const keys=new Set();let best={score:0,delivered:0,time:0},storageAvailable=true;
try{const saved=JSON.parse(localStorage.getItem('groshev-winter-best')||'null');if(saved&&Number.isFinite(saved.score)&&saved.score>=0)best={score:saved.score,delivered:Number(saved.delivered)||0,time:Number(saved.time)||0};}catch{storageAvailable=false;}
const formatTime=t=>`${String(Math.floor(t/60)).padStart(2,'0')}:${String(Math.floor(t%60)).padStart(2,'0')}`;
const stages=['Спокойное утро','Заказы набирают ход','Работа кипит','Горячая смена','Новогодний аврал'];
function renderRecord(){$('menu-record').textContent=best.score?`${best.score.toLocaleString('ru-RU')} очков · ${best.delivered} деталей · ${formatTime(best.time)}`:'Первая смена впереди';}
renderRecord();
function toast(text,error=false){$('toast').textContent=text;$('toast').className='visible'+(error?' error':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').className='',3500);}
function routeHTML(recipe,step=-1){return recipe.ops.map((op,i)=>`${i?'<span class="route-arrow">›</span>':''}<span class="op ${i<step?'done':i===step?'next':''}" title="${OPS[op].name} · ${OPS[op].time} с">${OPS[op].symbol}</span>`).join('');}
function partStep(order){if(state.held?.orderId===order.id)return state.held.step;for(const m of Object.values(state.machines))if(m.part?.orderId===order.id)return m.part.step-(m.remaining>0?1:0);return -1;}
function updateHUD(){
  $('clock').textContent=formatTime(state.time);$('score').innerHTML=`${state.score.toLocaleString('ru-RU')} <small>очков</small>`;
  $('lives').innerHTML=[0,1,2].map(i=>`<span class="${i<state.misses?'lost':''}" aria-label="${i<state.misses?'Потерянная':'Оставшаяся'} попытка">♥</span>`).join('');
  $('shift-stage').textContent=stages[tierAt(state.time)];$('delivered').textContent='Сдано: '+state.delivered;
  // Keep the order buttons mounted so timers do not interrupt clicks or focus.
  for(const node of [...$('orders').children])if(!state.orders.some(o=>o.id===Number(node.dataset.id)))node.remove();
  for(const order of state.orders){
    const recipe=byRecipe(order.recipe);let el=$('orders').querySelector(`[data-id="${order.id}"]`);
    if(!el){el=document.createElement('button');el.dataset.id=order.id;el.innerHTML=`<div class="order-head"><span class="part-icon">${partSVG(recipe.shape)}</span><div><span class="order-name">${recipe.name}</span><small class="order-worth">${recipe.ops.length} операции · заказ №${order.id}</small></div></div><div class="route"></div><div class="order-timer"><div class="time-track"><div class="time-fill"></div></div><span class="time-number"></span></div>`;el.onclick=()=>{state.selected=order.id;updateHUD();toast(order.started?'Деталь этого заказа уже в работе':'Выбран заказ «'+recipe.name+'». Возьмите заготовку на складе.');};$('orders').append(el);}
    const urgent=order.remaining<15;el.className='order'+(order.id===state.selected?' selected':'')+(urgent?' urgent':'');el.setAttribute('aria-label',`${recipe.name}, осталось ${Math.ceil(order.remaining)} секунд. Выбрать заказ.`);
    el.querySelector('.route').innerHTML=routeHTML(recipe,partStep(order));el.querySelector('.time-number').textContent=formatTime(Math.max(0,order.remaining));const fill=el.querySelector('.time-fill');fill.style.width=(100*Math.max(0,order.remaining)/order.limit)+'%';fill.className='time-fill'+(urgent?' urgent':'');
  }
  if(state.held){const r=byRecipe(state.held.recipe),next=r.ops[state.held.step];$('held').className='carrying'+(next?'':' finished');$('held').innerHTML=`<span class="part-icon">${partSVG(r.shape)}</span><div><small>В РУКАХ</small><strong>${r.name}</strong><span class="held-next">${next?'Далее: '+OPS[next].name:'✓ Готово к выдаче'}</span></div>`;}
  else{$('held').className='';$('held').innerHTML='<span class="held-icon">✋</span><div><small>В РУКАХ</small><strong>Ничего</strong></div>';}
  updateContext();
}
function updateContext(){
  $('context').hidden=mode!=='playing'||!near;if(!near)return;const s=STATIONS.find(s=>s.id===near),m=state.machines[near];let desc='';
  if(near==='stock'){const o=state.orders.find(o=>o.id===state.selected);desc=o?'Взять заготовку: '+byRecipe(o.recipe).name:'Выберите заказ сверху';}
  else if(near==='delivery')desc='Сдать готовую деталь';else if(near==='trash')desc='Убрать деталь и освободить руки';
  else if(m.remaining>0)desc='Обработка: '+Math.ceil(m.remaining)+' с';else if(m.part)desc='Забрать: '+byRecipe(m.part.recipe).name;
  else if(near.startsWith('table'))desc=state.held?'Положить деталь':'Стол свободен';else desc=state.held?'Запустить обработку':'Принесите заготовку';
  $('context-title').textContent=s.name;$('context-desc').textContent=desc;
}
function showGame(show){for(const id of ['hud','game-footer','shift-banner','touch-controls'])$(id).hidden=!show;}
function start(){state=createState();player={x:5.7,y:6.8,moving:false};path=[];targetStation=null;keys.clear();near=null;mode='playing';addOrder(state);addOrder(state);$('menu').hidden=true;$('dialog').hidden=true;$('result').hidden=true;$('orders').innerHTML='';showGame(true);updateHUD();toast('Запустите долгую операцию и займитесь вторым заказом. Удачной смены!');}
function perform(id){
  if(mode!=='playing')return;
  const before=state.held?{...state.held}:null;
  const result=interact(state,id),station=STATIONS.find(s=>s.id===id);
  const screenDirection=station?(station.x-player.x)-(station.y-player.y):0;
  if(Math.abs(screenDirection)>.15)player.facing=screenDirection<0?-1:1;
  if(result.error)player.action={kind:'reject',age:0,duration:.36};
  else if(!before&&state.held)player.action={kind:'pickup',age:0,duration:.55,part:{...state.held},station:id};
  else if(before&&!state.held)player.action={kind:result.delivered?'deliver':'place',age:0,duration:result.delivered?1.2:.55,part:before,station:id};
  toast(result.text,result.error);if(result.delivered)renderer.burst('+'+result.points,player.x,player.y,realTime);updateHUD();
}
function nearest(){let found=null,dist=Infinity;for(const s of STATIONS){const d=Math.hypot(player.x-s.access[0],player.y-s.access[1]);if(d<1.12&&d<dist){found=s.id;dist=d;}}return found;}
function finish(){mode='result';keys.clear();path=[];player.moving=false;$('context').hidden=true;const record=state.score>best.score;
  if(record){best={score:state.score,delivered:state.delivered,time:state.time};try{localStorage.setItem('groshev-winter-best',JSON.stringify(best));}catch{storageAvailable=false;}renderRecord();}
  $('result-caption').textContent=`Три заказа не дождались выдачи. Зато ${state.delivered?state.delivered+' деталей успели к празднику!':'следующая смена точно пойдёт лучше.'}`;
  $('result-stats').innerHTML=`<div><strong>${state.score.toLocaleString('ru-RU')}</strong><small>ОЧКОВ</small></div><div><strong>${state.delivered}</strong><small>ДЕТАЛЕЙ</small></div><div><strong>${formatTime(state.time)}</strong><small>ВРЕМЯ СМЕНЫ</small></div>`;
  $('new-record').hidden=!record;$('new-record').textContent=storageAvailable?'✦ Новый личный рекорд':'✦ Новый рекорд этой игры (сохранение недоступно)';$('result').hidden=false;
}
function openDialog(kind){if(mode==='result')return;if(mode!=='dialog')dialogReturn=mode;mode='dialog';keys.clear();path=[];targetStation=null;player.moving=false;$('context').hidden=true;
  if(kind==='help')$('dialog-content').innerHTML=`<div class="eyebrow">ПАМЯТКА ТОКАРЯ</div><h2>Смена начинается с Вити</h2><p>Один цех, 24 детали и всё меньше времени на заказы. Продержитесь дольше и заработайте больше очков.</p><div class="help-steps"><div class="help-step"><b>01 · Выберите заказ</b><p>Нажмите карточку сверху. Затем подойдите к складу «Заготовки» и нажмите E. Заготовка привязана к выбранному заказу.</p></div><div class="help-step"><b>02 · Обойдите станки</b><p>Значки на карточке — маршрут детали. E кладёт деталь в нужный станок. Он работает сам; после завершения заберите деталь той же кнопкой.</p></div><div class="help-step"><b>03 · Работайте параллельно</b><p>Пока станок занят, возьмите другой заказ. В руках одна деталь; два рабочих стола помогают освободить руки. Металлолом позволяет начать деталь заново.</p></div><div class="help-step"><b>04 · Успейте на выдачу</b><p>Все операции закончены? Несите деталь на зелёный прилавок. Три просрочки завершают смену. Чем быстрее сдача, тем больше очков.</p></div></div><div class="help-note"><b>Управление:</b> WASD / стрелки — движение по экрану, E / пробел — действие. Или кликните по станку: Витя сам дойдёт и выполнит действие. Клик по полу — просто идти. Esc / P — пауза, Tab — рецепты.<br><b>Сложность:</b> каждые 50 секунд открываются новые рецепты. Сроки плавно сокращаются, заказы приходят чаще. Справочник и пауза останавливают время.</div><div class="help-actions"><button class="primary-button" id="help-continue">${dialogReturn==='menu'?'Понятно, начинаем':'Вернуться к работе'} <span>⏵</span></button></div>`;
  else if(kind==='catalog')$('dialog-content').innerHTML=`<div class="eyebrow">ОТ ШАЙБЫ ДО НОВОГОДНЕЙ ЗВЕЗДЫ</div><h2>Каталог деталей</h2><p>24 разных заказа. Новые группы открываются на 00:50, 01:40, 02:30 и 03:20. Маршруты условные, игровые.</p><div class="catalog-legend">${Object.values(OPS).map(op=>`<span><b class="op">${op.symbol}</b>${op.name}</span>`).join('')}</div><div class="catalog-grid">${RECIPES.map(r=>`<div class="catalog-item"><span class="part-icon">${partSVG(r.shape)}</span><div><strong>${r.name}</strong><small>${r.tier?'С '+formatTime(r.tier*50):'С начала смены'}</small><div class="route">${routeHTML(r)}</div></div></div>`).join('')}</div>`;
  else $('dialog-content').innerHTML=`<div class="eyebrow">ВИТЯ ПЬЁТ ЧАЙ</div><h2>Станки подождут</h2><p>Смена на паузе. Заказы и обработка остановлены.</p><div class="help-actions"><button id="resume" class="primary-button">Продолжить <span>⏵</span></button><button id="pause-help" class="text-button">Как играть</button><button id="quit" class="text-button">Закончить смену</button></div>`;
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
      if(ev.type==='order')toast('Новый заказ! Выберите карточку сверху.');
      if(ev.type==='expired')toast('Заказ «'+byRecipe(ev.order.recipe).name+'» просрочен. Осталось попыток: '+(3-state.misses)+'.',true);
      if(ev.type==='end')finish();
    }
    uiTime+=dt;if(uiTime>.12){updateHUD();uiTime=0;}
  }else player.moving=false;
  renderer.draw(state,player,realTime,mode==='playing'?near:null,path,mode);requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

