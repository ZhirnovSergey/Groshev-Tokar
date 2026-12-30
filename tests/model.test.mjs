import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OPS,RECIPES,STATIONS,byRecipe,orderStatus,createState,addOrder,tickState,interact,findPath,walkable,movePosition,advanceWaypoint,deadlineFor} from '../dist/model.js';

test('all 24 different recipes can be manufactured and delivered',()=>{
  assert.equal(RECIPES.length,24);assert.equal(new Set(RECIPES.map(r=>r.id)).size,24);
  for(const recipe of RECIPES){
    const s=createState(),limit=deadlineFor(recipe,0);s.orders=[{id:1,recipe:recipe.id,remaining:limit,limit,started:false}];s.selected=1;s.spawnIn=1000;
    assert.ok(!interact(s,'stock').error);assert.equal(s.held.recipe,recipe.id);
    for(let i=0;i<recipe.ops.length;i++){
      const op=recipe.ops[i];assert.ok(OPS[op]);assert.ok(!interact(s,op).error);assert.equal(s.held,null);
      assert.equal(s.machines[op].part.step,i+1);assert.ok(s.machines[op].remaining>0);
      tickState(s,OPS[op].time+.01);assert.ok(!interact(s,op).error);assert.equal(s.held.step,i+1);
    }
    const result=interact(s,'delivery');assert.equal(result.delivered,true,recipe.name);assert.equal(s.delivered,1);assert.ok(s.score>0);assert.equal(s.orders.length,0);
  }
});
test('wrong operations, busy hands, early delivery and duplicate stock cannot corrupt work',()=>{
  const s=createState();s.orders=[{id:1,recipe:'nut',remaining:100,limit:100,started:false}];s.selected=1;
  interact(s,'stock');assert.ok(interact(s,'turn').error);assert.equal(s.held.step,0);assert.ok(interact(s,'delivery').error);
  interact(s,'drill');assert.ok(interact(s,'stock').error);assert.equal(s.machines.drill.part.recipe,'nut');
  assert.ok(!interact(s,'drill').picked);assert.equal(s.held,null);
});
test('tables preserve progress and scrap permits a replacement blank',()=>{
  const s=createState();addOrder(s,()=>0);interact(s,'stock');const id=s.held.orderId;
  interact(s,'table1');assert.equal(s.held,null);interact(s,'table1');assert.equal(s.held.orderId,id);
  interact(s,'trash');assert.equal(s.held,null);assert.equal(s.orders[0].started,false);assert.ok(!interact(s,'stock').error);
});
test('expiry cleans machines and hands, three misses end the shift',()=>{
  const s=createState();s.spawnIn=1000;s.orders=[{id:1,recipe:'pin',remaining:1},{id:2,recipe:'nut',remaining:2},{id:3,recipe:'ring',remaining:3}];
  s.held={orderId:1,recipe:'pin',step:0};s.machines.drill={part:{orderId:2,recipe:'nut',step:1},remaining:10};
  tickState(s,1.1);assert.equal(s.held,null);assert.equal(s.misses,1);tickState(s,1);assert.equal(s.machines.drill.part,null);tickState(s,1);assert.equal(s.ended,true);assert.equal(s.misses,3);
  const time=s.time;tickState(s,10);assert.equal(s.time,time);
});
test('every station is reachable from spawn and every other station',()=>{
  const start={x:5.7,y:6.8};assert.ok(walkable(start.x,start.y));
  for(const s of STATIONS){assert.ok(walkable(...s.access),s.id+' access blocked');assert.ok(findPath(start,{x:s.access[0],y:s.access[1]}).length,s.id+' unreachable');}
  for(const a of STATIONS)for(const b of STATIONS)if(a!==b)assert.ok(findPath({x:a.access[0],y:a.access[1]},{x:b.access[0],y:b.access[1]}).length,a.id+' to '+b.id);
});

function walkRoute(start,end,dt=1/60){
  const path=findPath(start,end);assert.ok(path.length,'route exists');
  let position={...start},idle=0;
  for(let frame=0;path.length&&frame<3000;frame++){
    const next=advanceWaypoint(position,path[0],dt);
    if(Math.hypot(next.x-position.x,next.y-position.y)<1e-8&&!next.reached)idle++;else idle=0;
    assert.ok(idle<20,'actor stuck at '+JSON.stringify({position,next:path[0]}));
    position={x:next.x,y:next.y};assert.ok(walkable(position.x,position.y));if(next.reached)path.shift();
  }
  assert.equal(path.length,0,'actor finishes route');return position;
}

test('heat-furnace route passes the table corner without stalling',()=>{
  const start={x:9,y:6.9};
  for(const end of [{x:6.795741751136139,y:1.4300749431504287},{x:6.251318833814617,y:3.0058079349835434},{x:7.725313149637223,y:4.19550679689064}]){
    for(const dt of [1/60,1/30,.05]){const final=walkRoute(start,end,dt);assert.ok(final.y<4.4);}
  }
});

test('actor physically completes routes between every pair of stations',()=>{
  for(const a of STATIONS)for(const b of STATIONS)if(a!==b)walkRoute({x:a.access[0],y:a.access[1]},{x:b.access[0],y:b.access[1]});
});

test('keyboard movement can slide past the table above the furnace',()=>{
  let p={x:9,y:6.9};for(let frame=0;frame<150;frame++){p=movePosition(p,-1,-1,3.1/60);assert.ok(walkable(p.x,p.y));}
  assert.ok(p.x<6.35||p.y<4.4,'actor clears the table');
});
test('shuffle bag avoids immediate repetition and deadlines retain travel allowance',()=>{
  const s=createState(),ids=[];for(let i=0;i<6;i++)ids.push(addOrder(s,()=>.42).recipe);assert.equal(new Set(ids).size,6);
  for(const r of RECIPES){const process=r.ops.reduce((n,op)=>n+OPS[op].time,0);assert.ok(deadlineFor(r,10000)>=process+r.ops.length*5+12);assert.ok(deadlineFor(r,10000)<=deadlineFor(r,0));}
});
test('difficulty unlocks every recipe and active orders stay capped',()=>{
  const s=createState();s.time=200;const ids=new Set();for(let i=0;i<24;i++)ids.add(addOrder(s,()=>.5).recipe);assert.equal(ids.size,24);
  const t=createState();for(let i=0;i<70;i++)tickState(t,1);assert.equal(t.orders.length,3);
});

test('opening routes cover all six stations immediately and four recipes per station overall',()=>{
  const first=Object.keys(OPS).map(op=>RECIPES.filter(r=>r.tier===0&&r.ops[0]===op).length);
  assert.deepEqual(first,[1,1,1,1,1,1]);
  for(const op of Object.keys(OPS))assert.equal(RECIPES.filter(r=>r.ops[0]===op).length,4,op);
});

test('opening order pair provides a long job and a different quick job across random seeds',()=>{
  for(let seed=1;seed<=40;seed++){
    let value=seed;const random=()=>{value=(value*16807)%2147483647;return value/2147483647;};
    const s=createState(),a=byRecipe(addOrder(s,random).recipe),b=byRecipe(addOrder(s,random).recipe);
    assert.ok(OPS[a.ops[0]].time>=18);assert.ok(OPS[b.ops[0]].time<=13);assert.notEqual(a.ops[0],b.ops[0]);
    const initial=[a,b];for(let i=0;i<4;i++)initial.push(byRecipe(addOrder(s,random).recipe));assert.equal(new Set(initial.map(r=>r.ops[0])).size,6);
    const late=createState();late.time=200;const firstSix=[];for(let i=0;i<6;i++)firstSix.push(byRecipe(addOrder(late,random).recipe).ops[0]);assert.equal(new Set(firstSix).size,6);
  }
});

test('a short order can be completed while the first long operation still runs',()=>{
  const s=createState();s.spawnIn=1000;
  s.orders=['pin','washer'].map((recipe,i)=>({id:i+1,recipe,remaining:deadlineFor(byRecipe(recipe),0),limit:deadlineFor(byRecipe(recipe),0),started:false}));
  s.selected=1;interact(s,'stock');interact(s,'heat');tickState(s,4);
  s.selected=2;interact(s,'stock');interact(s,'drill');tickState(s,OPS.drill.time);
  assert.ok(s.machines.heat.remaining>0);assert.equal(s.machines.drill.remaining,0);
  interact(s,'drill');interact(s,'polish');tickState(s,OPS.polish.time);interact(s,'polish');
  assert.equal(interact(s,'delivery').delivered,true);assert.equal(s.delivered,1);assert.ok(s.machines.heat.remaining>=15);assert.equal(s.misses,0);
  tickState(s,s.machines.heat.remaining);interact(s,'heat');interact(s,'polish');tickState(s,OPS.polish.time);interact(s,'polish');
  assert.equal(interact(s,'delivery').delivered,true);assert.equal(s.delivered,2);assert.equal(s.misses,0);
});

test('deadlines shrink without removing time needed for processing and travel',()=>{
  for(const recipe of RECIPES){
    const work=recipe.ops.reduce((n,op)=>n+OPS[op].time,0);
    assert.ok(deadlineFor(recipe,0)>deadlineFor(recipe,400));
    assert.ok(deadlineFor(recipe,400)>deadlineFor(recipe,1200));
    assert.ok(deadlineFor(recipe,1200)>work+recipe.ops.length*7+14);
  }
});

test('held badge follows the actual order rather than the selected card',()=>{
  const s=createState();s.spawnIn=1000;s.orders=[1,2].map(id=>({id,recipe:'washer',remaining:200,limit:200,started:false}));
  s.selected=1;interact(s,'stock');s.selected=2;
  assert.equal(orderStatus(s,s.orders[0]).label,'В руках');assert.equal(orderStatus(s,s.orders[1]).kind,'new');
  interact(s,'table1');interact(s,'stock');
  assert.equal(orderStatus(s,s.orders[0]).label,'На столе');assert.equal(orderStatus(s,s.orders[1]).label,'В руках');
  assert.equal(s.orders.filter(o=>orderStatus(s,o).kind==='held').length,1);
});

test('order cards show processing, pickup, table storage and ready-to-deliver states',()=>{
  const s=createState();s.spawnIn=1000;s.orders=[{id:1,recipe:'washer',remaining:200,limit:200,started:false}];s.selected=1;
  interact(s,'stock');assert.equal(orderStatus(s,s.orders[0]).detail,OPS.drill.name);
  interact(s,'drill');let status=orderStatus(s,s.orders[0]);assert.equal(status.label,'В станке');assert.equal(status.step,0);assert.ok(status.detail.includes('9 с'));
  tickState(s,OPS.drill.time);assert.equal(orderStatus(s,s.orders[0]).label,'Забрать');
  interact(s,'drill');interact(s,'table1');assert.equal(orderStatus(s,s.orders[0]).label,'На столе');
  interact(s,'table1');interact(s,'polish');tickState(s,OPS.polish.time);assert.equal(orderStatus(s,s.orders[0]).ready,true);
  interact(s,'polish');status=orderStatus(s,s.orders[0]);assert.equal(status.label,'В руках');assert.equal(status.detail,'На выдачу');assert.equal(status.ready,true);
  interact(s,'delivery');assert.equal(s.orders.length,0);
});
