export const OPS = {
  turn:{name:'Проточка',short:'Токарный',symbol:'↔',color:'#5a9c90',time:18},
  drill:{name:'Сверление',short:'Сверлильный',symbol:'⤓',color:'#728dba',time:9},
  thread:{name:'Резьба',short:'Резьбонарезной',symbol:'≋',color:'#5b92b4',time:13},
  mill:{name:'Фрезеровка',short:'Фрезерный',symbol:'✣',color:'#9584af',time:26},
  heat:{name:'Закалка',short:'Печь',symbol:'♨',color:'#cf7955',time:38},
  polish:{name:'Зачистка',short:'Зачистной',symbol:'✧',color:'#c6a05b',time:6}
};
const r=(id,name,shape,ops,tier=0)=>({id,name,shape,ops:ops.split(' '),tier});
export const RECIPES = [
  r('washer','Шайба','ring','drill polish'),r('pin','Штифт','rod','heat polish'),
  r('spacer','Проставка','tube','turn drill'),r('cap','Заглушка','cap','polish turn'),
  r('rivet','Заклёпка','bolt','mill polish'),r('ring','Кольцо','ring','thread polish'),
  r('nut','Гайка','nut','drill thread polish',1),r('bolt','Болт','bolt','turn thread polish',1),
  r('bushing','Втулка','tube','drill turn polish',1),r('stud','Шпилька','thread','thread turn polish',1),
  r('roller','Ролик','tube','polish drill turn',1),r('plug','Пробка','cap','polish thread turn',1),
  r('shaft','Вал','shaft','turn mill heat polish',2),r('key','Шпонка','block','heat mill polish',2),
  r('square-nut','Квадратная гайка','block','mill drill thread',2),r('flange','Фланец','flange','drill mill turn polish',2),
  r('coupling','Муфта','tube','thread drill turn polish',3),r('pulley','Шкив','pulley','polish turn mill drill',3),
  r('gear','Шестерня','gear','heat turn drill mill',3),r('bracket','Кронштейн','bracket','mill drill heat polish',3),
  r('nozzle','Штуцер','nozzle','thread turn drill heat polish',4),r('piston','Поршень','piston','turn mill drill heat polish',4),
  r('screw','Ходовой винт','thread','heat mill turn thread polish',4),r('star','Звезда на ёлку','star','mill drill heat polish',4)
];
export const STATIONS = [
  {id:'stock',name:'Заготовки',x:1.15,y:7.6,w:1.4,d:1.4,access:[2.35,7.6]},
  {id:'turn',name:'Токарный',x:1.8,y:1.65,w:2.4,d:1.35,access:[1.8,3.05]},
  {id:'drill',name:'Сверлильный',x:5.15,y:1.4,w:1.35,d:1.2,access:[5.15,2.7]},
  {id:'mill',name:'Фрезерный',x:8.6,y:1.5,w:1.6,d:1.5,access:[8.6,3]},
  {id:'thread',name:'Резьбонарезной',x:10.4,y:4.05,w:1.45,d:1.35,access:[9,4.05]},
  {id:'heat',name:'Закалочная печь',x:10.4,y:6.9,w:1.5,d:1.4,access:[9,6.9]},
  {id:'polish',name:'Зачистной',x:7.9,y:8.95,w:1.65,d:1.15,access:[7.9,7.75]},
  {id:'table1',name:'Рабочий стол',x:4,y:4.9,w:1.5,d:1,access:[4,6]},
  {id:'table2',name:'Рабочий стол',x:7.35,y:5.15,w:1.5,d:1,access:[7.35,6.2]},
  {id:'delivery',name:'Выдача заказов',x:4.4,y:8.95,w:2,d:1.1,access:[4.4,7.75]},
  {id:'trash',name:'Металлолом',x:1,y:5.2,w:.75,d:.75,access:[2,5.2]}
];
export const byRecipe=id=>RECIPES.find(r=>r.id===id);
export const nextStockOrder=state=>state.orders.find(order=>!order.started&&order.remaining>0)??null;
export function orderStatus(state,order){
  const recipe=byRecipe(order.recipe);
  const nextDetail=part=>recipe.ops[part.step]?OPS[recipe.ops[part.step]].name:'На выдачу';
  if(state.held?.orderId===order.id)return {kind:'held',label:'В руках',caption:'ДАЛЕЕ',detail:nextDetail(state.held),step:state.held.step,ready:state.held.step>=recipe.ops.length};
  for(const [id,m] of Object.entries(state.machines))if(m.part?.orderId===order.id){
    if(m.remaining>0)return {kind:'processing',label:'В станке',caption:'ОБРАБОТКА',detail:OPS[id].name+' · '+Math.ceil(m.remaining)+' с',step:m.part.step-1,ready:false};
    if(id.startsWith('table'))return {kind:'stored',label:'На столе',caption:'ДАЛЕЕ',detail:nextDetail(m.part),step:m.part.step,ready:m.part.step>=recipe.ops.length};
    return {kind:'waiting',label:'Забрать',caption:'СТАНОК',detail:OPS[id].short,step:m.part.step,ready:m.part.step>=recipe.ops.length};
  }
  const next=nextStockOrder(state)?.id===order.id;
  return {kind:'new',label:next?'Следующий':'В очереди',caption:'ЗАГОТОВКА',detail:next?'Взять на складе':'Ожидает очереди',step:-1,ready:false};
}
export const tierAt=time=>Math.min(4,Math.floor(time/50));
export function deadlineFor(recipe,time){
  const processing=recipe.ops.reduce((n,op)=>n+OPS[op].time,0);
  const travel=14+recipe.ops.length*7;
  const grace=(50+recipe.ops.length*7)*(1-Math.min(time/900,.55));
  return processing+travel+grace;
}
export function createState(){return {time:0,score:0,delivered:0,misses:0,orders:[],machines:Object.fromEntries(STATIONS.map(s=>[s.id,{part:null,remaining:0}])),held:null,selected:null,spawnIn:12,nextId:1,bag:[],lastOpening:null,lastTier:0,ended:false};}
export function addOrder(state,random=Math.random){
  const pool=RECIPES.filter(r=>r.tier<=tierAt(state.time));
  const active=new Set(state.orders.map(o=>o.recipe));
  const available=pool.filter(r=>!active.has(r.id));
  state.bag=state.bag.filter(id=>available.some(r=>r.id===id));
  if(!state.bag.length){state.bag=(available.length?available:pool).map(r=>r.id);for(let i=state.bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[state.bag[i],state.bag[j]]=[state.bag[j],state.bag[i]];}}
  // Spread opening operations across active orders, with a slow/fast pair at the start.
  const openingLoad=recipe=>{
    const first=recipe.ops[0];
    let load=state.orders.filter(o=>byRecipe(o.recipe).ops[0]===first).length*4;
    if(state.machines[first].part)load+=2;
    if(first===state.lastOpening)load++;
    if(state.time<1){
      if(state.orders.length===0&&OPS[first].time<18)load+=10;
      if(state.orders.length===1&&OPS[first].time>13)load+=10;
    }
    return load;
  };
  let index=state.bag.length-1;
  for(let i=index-1;i>=0;i--)if(openingLoad(byRecipe(state.bag[i]))<openingLoad(byRecipe(state.bag[index])))index=i;
  const recipe=byRecipe(state.bag.splice(index,1)[0]);state.lastOpening=recipe.ops[0];const limit=deadlineFor(recipe,state.time);
  const order={id:state.nextId++,recipe:recipe.id,remaining:limit,limit,started:false};state.orders.push(order);
  if(!state.selected)state.selected=order.id;return order;
}
export function tickState(state,dt){
  if(state.ended)return [];
  const events=[];state.time+=dt;
  const tier=tierAt(state.time);
  if(tier!==state.lastTier){state.lastTier=tier;state.bag=[];events.push({type:'tier',tier});}
  for(const [id,m] of Object.entries(state.machines)){if(m.remaining>0){m.remaining=Math.max(0,m.remaining-dt);if(m.remaining===0)events.push({type:'ready',id});}}
  for(const order of [...state.orders]){order.remaining-=dt;if(order.remaining<=0){
    state.orders=state.orders.filter(o=>o.id!==order.id);state.misses++;
    if(state.held?.orderId===order.id)state.held=null;
    for(const m of Object.values(state.machines))if(m.part?.orderId===order.id){m.part=null;m.remaining=0;}
    if(state.selected===order.id)state.selected=state.orders[0]?.id??null;
    events.push({type:'expired',order});
    if(state.misses>=3){state.ended=true;events.push({type:'end'});return events;}
  }}
  state.spawnIn-=dt;
  if(state.spawnIn<=0&&state.orders.length<Math.min(4,3+Math.floor(state.time/100))){addOrder(state);state.spawnIn=Math.max(10,19-state.time/35);events.push({type:'order'});}
  return events;
}
export function interact(state,id){
  const m=state.machines[id];if(!m)return {text:'Подойдите к станции ближе',error:true};
  if(id==='stock'){
    if(state.held)return {text:'Сначала освободите руки',error:true};
    const order=nextStockOrder(state);
    if(!order)return {text:state.orders.length?'Все заказы уже в работе':'Пока нет заказов',error:true};
    state.selected=order.id;order.started=true;state.held={orderId:order.id,recipe:order.recipe,step:0};return {text:'Заготовка: '+byRecipe(order.recipe).name};
  }
  if(id==='trash'){
    if(!state.held)return {text:'Руки уже свободны'};
    const order=state.orders.find(o=>o.id===state.held.orderId);if(order)order.started=false;state.held=null;return {text:'Деталь в металлоломе. Можно взять новую заготовку.'};
  }
  if(id==='delivery'){
    if(!state.held)return {text:'Принесите готовую деталь',error:true};
    const recipe=byRecipe(state.held.recipe);
    if(state.held.step<recipe.ops.length)return {text:'Ещё нужна операция: '+OPS[recipe.ops[state.held.step]].name,error:true};
    const order=state.orders.find(o=>o.id===state.held.orderId);
    if(!order){state.held=null;return {text:'Этот заказ уже просрочен',error:true};}
    const points=recipe.ops.length*70+Math.ceil(order.remaining*2);
    state.score+=points;state.delivered++;state.orders=state.orders.filter(o=>o.id!==order.id);state.held=null;
    if(state.selected===order.id)state.selected=state.orders[0]?.id??null;
    state.spawnIn=Math.min(state.spawnIn,3);return {text:'Заказ «'+recipe.name+'» сдан! +'+points,delivered:true,points};
  }
  if(m.part){
    if(m.remaining>0)return {text:'Обработка: ещё '+Math.ceil(m.remaining)+' с. Можно заняться другим заказом.'};
    if(state.held)return {text:'Руки заняты. Положите деталь на стол.',error:true};
    state.held=m.part;m.part=null;return {text:'Деталь в руках',picked:true};
  }
  if(!state.held)return {text:id.startsWith('table')?'На столе пока ничего нет':'Принесите заготовку',error:true};
  if(id.startsWith('table')){m.part=state.held;state.held=null;return {text:'Деталь на столе'};}
  const recipe=byRecipe(state.held.recipe);const next=recipe.ops[state.held.step];
  if(next!==id)return {text:next?'Следующая операция: '+OPS[next].name:'Деталь готова — несите на выдачу',error:true};
  m.part=state.held;m.part.step++;m.remaining=OPS[id].time;state.held=null;return {text:OPS[id].name+' запущена',processing:true};
}
export function walkable(x,y,radius=.25){
  if(x<.4||y<.4||x>11.45||y>9.6)return false;
  const epsilon=1e-8;
  return !STATIONS.some(s=>Math.abs(x-s.x)<s.w/2+radius-epsilon&&Math.abs(y-s.y)<s.d/2+radius-epsilon);
}
export function movePosition(position,dx,dy,distance){
  const length=Math.hypot(dx,dy);let {x,y}=position;
  if(length===0||distance<=0)return {x,y};
  const nx=x+dx/length*distance,ny=y+dy/length*distance;
  if(walkable(nx,ny))return {x:nx,y:ny};
  if(walkable(nx,y))x=nx;
  if(walkable(x,ny))y=ny;
  return {x,y};
}
export function advanceWaypoint(position,waypoint,dt){
  const dx=waypoint.x-position.x,dy=waypoint.y-position.y,distance=Math.hypot(dx,dy);
  const next=movePosition(position,dx,dy,Math.min(3.1*dt,distance));
  // Reach the corner itself before turning. A broad arrival radius cuts corners.
  const reached=Math.hypot(next.x-waypoint.x,next.y-waypoint.y)<1e-6;
  return reached?{x:waypoint.x,y:waypoint.y,reached:true}:{...next,reached:false};
}
export function findPath(start,end){
  const step=.4,clearance=.3,toCell=v=>Math.round(v/step),key=(x,y)=>x+','+y;
  const sx=toCell(start.x),sy=toCell(start.y),ex=toCell(end.x),ey=toCell(end.y);
  if(!walkable(ex*step,ey*step,clearance))return [];
  const queue=[[sx,sy]],seen=new Set([key(sx,sy)]),prev=new Map();let found=false;
  for(let n=0;n<queue.length;n++){const [x,y]=queue[n];if(x===ex&&y===ey){found=true;break;}
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=key(nx,ny);if(!seen.has(k)&&walkable(nx*step,ny*step,clearance)){seen.add(k);prev.set(k,[x,y]);queue.push([nx,ny]);}}
  }
  if(!found)return [];const path=[];let at=[ex,ey];while(at[0]!==sx||at[1]!==sy){path.push({x:at[0]*step,y:at[1]*step});at=prev.get(key(...at));if(!at)return [];}
  return path.reverse();
}
