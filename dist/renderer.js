import {STATIONS,OPS,byRecipe} from './model.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const shade=(hex,n)=>{const a=hex.replace('#','');return '#'+[0,2,4].map(i=>clamp(parseInt(a.slice(i,i+2),16)+n,0,255).toString(16).padStart(2,'0')).join('');};
const SPACE_PHRASES=[
  'Ебашь Витя',
  'Смена только началась',
  'Премия сама не заработается',
  'Витя, шпиндель сам себя не раскрутит',
  'Меньше пизди — точнее точи',
  'Оливье подождёт. Заказ горит',
  'Брак — это минус к мандаринам',
  'Пока куранты бьют — Грошев точит',
  'Дед Мороз деталей не привезёт',
  'Начальник верит в тебя. И в сверхурочные',
  'Отдыхать будешь в январе',
  'Один Витя — шесть станков',
  'Заказ горит ярче гирлянды',
  'Точи, пока не передумали платить',
  'До праздника два болта и нервный срыв',
  'Не проеби новогоднюю премию',
  'С Новым годом! А гайку кто сдавать будет?',
  'Грошев, ты не устал. Тебе показалось'
];
export class Renderer{
  constructor(canvas){
    this.canvas=canvas;this.c=canvas.getContext('2d');this.hero=new Image();this.hero.src=document.querySelector('.menu-hero').src;this.s=1;this.ox=0;this.oy=0;this.particles=[];
    this.space={time:0,lastTime:null,nextPhrase:8+Math.random()*7,phrase:null,bag:[],lastPhrase:null,lastStyle:-1,
      stars:Array.from({length:44},()=>({offset:Math.random(),y:Math.random(),speed:100+Math.random()*170,length:12+Math.random()*42,brightness:.07+Math.random()*.15})),
      parts:Array.from({length:16},(_,i)=>({offset:Math.random(),y:.06+Math.random()*.88,speed:130+Math.random()*140,size:11+Math.random()*16,spin:(Math.random()-.5)*1.1,angle:Math.random()*Math.PI*2,wave:Math.random()*Math.PI*2,shape:i%8}))};
    this.reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;this.resize();
  }
  resize(){const dpr=Math.min(devicePixelRatio||1,2);this.w=innerWidth;this.h=innerHeight;this.canvas.width=this.w*dpr;this.canvas.height=this.h*dpr;this.dpr=dpr;const hud=document.getElementById('hud'),top=hud&&!hud.hidden?hud.getBoundingClientRect().bottom+14:145,bottom=matchMedia('(pointer:coarse)').matches?224:88,available=this.h-top-bottom;this.s=Math.max(.24,Math.min(this.w/1080,available/522));this.ox=this.w/2-42*this.s;this.oy=top+60*this.s+(available-522*this.s)/2;}
  p(x,y,z=0){return {x:(x-y)*42,y:(x+y)*21-z*43};}
  toScreen(x,y,z=0){const p=this.p(x,y,z);return {x:this.ox+p.x*this.s,y:this.oy+p.y*this.s};}
  toWorld(x,y){const a=(x-this.ox)/this.s/42,b=(y-this.oy)/this.s/21;return {x:(a+b)/2,y:(b-a)/2};}
  makeSpacePhrase(now){
    const c=this.c;
    if(!this.space.bag.length){this.space.bag=[...SPACE_PHRASES];for(let i=this.space.bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[this.space.bag[i],this.space.bag[j]]=[this.space.bag[j],this.space.bag[i]];}if(this.space.bag.at(-1)===this.space.lastPhrase)[this.space.bag[0],this.space.bag[this.space.bag.length-1]]=[this.space.bag.at(-1),this.space.bag[0]];}
    const phrase=this.space.bag.pop();this.space.lastPhrase=phrase;
    const font=this.w<600?20:24,maxWidth=Math.min(360,this.w*.72),lines=[];let line='';c.font=`800 ${font}px Arial`;
    for(const word of phrase.split(' ')){const candidate=line?line+' '+word:word;if(line&&c.measureText(candidate).width>maxWidth){lines.push(line);line=word;}else line=candidate;}if(line)lines.push(line);
    const width=Math.max(...lines.map(text=>c.measureText(text).width))+64,height=lines.length*font*1.3+44;
    const style=(this.space.lastStyle+1+Math.floor(Math.random()*3))%4;this.space.lastStyle=style;
    const lanes=[.17,.29,.41,.58,.74,.86],y=lanes[Math.floor(Math.random()*lanes.length)]+(Math.random()-.5)*.045;
    const margin=Math.hypot(width,height)/2+34,speed=this.w<600?45+Math.random()*10:65+Math.random()*15;
    return {lines,font,width,height,style,y,margin,angle:(Math.random()>.5?1:-1)*(.045+Math.random()*.105),wave:Math.random()*Math.PI*2,born:now,duration:this.reducedMotion?15:(this.w+margin*2)/speed};
  }
  drawSpaceSign(phrase){
    const c=this.c,w=phrase.width,h=phrase.height,left=-w/2,top=-h/2,style=phrase.style;
    c.shadowColor='#030e16';c.shadowBlur=14;c.shadowOffsetY=5;
    if(style===0){
      // Enamel workshop plate: clipped corners, double rim and slotted rivets.
      const points=[[left+12,top],[w/2-12,top],[w/2,top+12],[w/2,h/2-12],[w/2-12,h/2],[left+12,h/2],[left,h/2-12],[left,top+12]].map(([x,y])=>({x,y}));
      this.poly(points,'#274c50','#c8b67e');c.shadowBlur=0;c.shadowOffsetY=0;
      this.roundRect(left+7,top+7,w-14,h-14,6,null,'#8ba69a');
      for(const x of [left+15,w/2-15])for(const y of [top+15,h/2-15]){this.ellipse(x,y,3,3,'#b4b8a0');this.line([{x:x-1.6,y:y+1},{x:x+1.6,y:y-1}],'#486062',1);}
    }else if(style===1){
      // A warm paper sticker, with a folded corner and torn lower edge.
      const points=[{x:left,y:top+5},{x:w/2-19,y:top},{x:w/2,y:top+19},{x:w/2,y:h/2-5}];
      for(let x=w/2;x>=left;x-=12)points.push({x,y:h/2-((Math.round((w/2-x)/12)%2)*5)});
      points.push({x:left,y:h/2-5});this.poly(points,'#d9b96f','#f3d996');c.shadowBlur=0;c.shadowOffsetY=0;
      this.poly([{x:w/2-19,y:top},{x:w/2-19,y:top+20},{x:w/2,y:top+19}],'#927840');
      this.line([{x:left+14,y:top+12},{x:left+44,y:top+12}],'#7e5741',3);
    }else if(style===2){
      // Neon comic panel with an offset rim and a little speech tail.
      this.roundRect(left+5,top+5,w,h,17,'#503e58','#b98ca9');
      this.roundRect(left,top,w,h,17,'#253c4a','#d7a2c2');c.shadowBlur=0;c.shadowOffsetY=0;
      this.poly([{x:left+25,y:h/2-1},{x:left+19,y:h/2+13},{x:left+48,y:h/2-1}],'#253c4a','#d7a2c2');
      this.text('✦',left+16,top+16,14,'#e3b2cc');this.text('✦',w/2-16,h/2-15,11,'#e3b2cc');
    }else{
      // Industrial warning tag with diagonal stripes at both ends.
      this.roundRect(left,top,w,h,9,'#253f41','#c7aa66');c.shadowBlur=0;c.shadowOffsetY=0;
      c.save();c.beginPath();c.roundRect(left+3,top+3,w-6,h-6,7);c.clip();
      for(const x of [left+3,w/2-18]){c.fillStyle='#b79853';c.fillRect(x,top+3,15,h-6);for(let y=top-16;y<h/2+16;y+=19)this.line([{x:x-3,y:y+13},{x:x+18,y:y}],'#283e3d',7);}
      c.restore();
      this.line([{x:left+28,y:top+8},{x:w/2-28,y:top+8}],'#8b885d',1);
      this.line([{x:left+28,y:h/2-8},{x:w/2-28,y:h/2-8}],'#8b885d',1);
    }
    c.font=`800 ${phrase.font}px Arial`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=style===1?'#3e3a32':style===2?'#f4d8e6':'#f1dfb2';
    phrase.lines.forEach((text,i)=>c.fillText(text,0,(i-(phrase.lines.length-1)/2)*phrase.font*1.3));
  }
  drawSpaceBackdrop(t,mode){
    const c=this.c,space=this.space,delta=space.lastTime===null?0:clamp(t-space.lastTime,0,.1);space.lastTime=t;
    const motionTime=this.reducedMotion?0:t;
    c.save();
    for(const star of space.stars){
      const span=this.w+160,x=((motionTime*star.speed+star.offset*span)%span)-80,y=star.y*this.h;
      c.globalAlpha=star.brightness;
      this.line([{x:x-star.length,y},{x,y}],'#b4d2ce',.7);
    }
    const shapes=['bolt','nut','gear','tube','ring','shaft','flange','bracket'];
    for(const part of space.parts){
      const span=this.w+180,phase=(motionTime*part.speed+part.offset*span)/span,x=(phase%1)*span-90,y=part.y*this.h+Math.sin(motionTime*.35+part.wave)*12;
      c.save();c.globalAlpha=.22+part.size*.006;c.translate(x,y);c.rotate(part.angle+motionTime*part.spin);this.part(0,0,shapes[(part.shape+Math.floor(phase))%shapes.length],part.size);c.restore();
    }
    c.globalAlpha=1;
    if(mode==='playing'){
      space.time+=delta;
      if(space.phrase&&space.time-space.phrase.born>=space.phrase.duration){space.phrase=null;space.nextPhrase=space.time+16+Math.random()*24;}
      if(!space.phrase&&space.time>=space.nextPhrase){space.phrase=this.makeSpacePhrase(space.time);if(!space.phrase)space.nextPhrase=space.time+8+Math.random()*10;}
      const phrase=space.phrase;
      if(phrase){
        const age=space.time-phrase.born,p=age/phrase.duration;
        const x=this.reducedMotion?this.w/2:-phrase.margin+p*(this.w+phrase.margin*2),y=phrase.y*this.h+(this.reducedMotion?0:Math.sin(p*Math.PI*2+phrase.wave)*9);
        c.save();c.globalAlpha=this.reducedMotion ? .87*Math.max(0,Math.min(1,age,(phrase.duration-age)/1.5)) : .87;c.translate(x,y);c.rotate(phrase.angle);this.drawSpaceSign(phrase);c.restore();
      }
    }
    c.restore();
  }
  poly(points,fill,stroke){const c=this.c;c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=.8;c.stroke();}}
  line(points,color,width=1){const c=this.c;c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke();}
  ellipse(x,y,rx,ry,color){const c=this.c;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();}
  box(x,y,z,w,d,h,color){const p=(a,b,c)=>this.p(a,b,c);this.poly([p(x,y,z+h),p(x+w,y,z+h),p(x+w,y+d,z+h),p(x,y+d,z+h)],shade(color,20),'#17372d18');this.poly([p(x,y+d,z),p(x+w,y+d,z),p(x+w,y+d,z+h),p(x,y+d,z+h)],shade(color,-15),'#17372d22');this.poly([p(x+w,y,z),p(x+w,y+d,z),p(x+w,y+d,z+h),p(x+w,y,z+h)],shade(color,-38),'#17372d22');}
  cylinder(x,y,z,r,h,color){const c=this.c,p=this.p(x,y,z),top=this.p(x,y,z+h),rx=r*48,ry=r*24;c.fillStyle=shade(color,-25);c.beginPath();c.ellipse(p.x,p.y,rx,ry,0,0,Math.PI);c.lineTo(top.x-rx,top.y);c.ellipse(top.x,top.y,rx,ry,0,Math.PI,0);c.fill();this.ellipse(top.x,top.y,rx,ry,shade(color,20));}
  text(text,x,y,size=12,color='#fff4d8',bold=true){const c=this.c;c.font=`${bold?'700':'400'} ${size}px Arial`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(text,x,y);}
  roundRect(x,y,w,h,r,fill,stroke){const c=this.c;c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}}
  worldLabel(text,x,y,z,color='#fff4dc'){const p=this.p(x,y,z);const c=this.c;c.font='700 10px Arial';const w=c.measureText(text).width+18;this.roundRect(p.x-w/2,p.y-10,w,20,6,'#24493eea','#e5d2ad44');this.text(text,p.x,p.y,10,color);}
  wallWindow(axis,along){const p=(u,z)=>axis==='x'?this.p(u,.025,z):this.p(.025,u,z);const left=along,right=along+2.05,bottom=.9,top=2.7;
    this.poly([p(left-.1,bottom-.1),p(right+.1,bottom-.1),p(right+.1,top+.1),p(left-.1,top+.1)],'#dfc794');
    this.poly([p(left,bottom),p(right,bottom),p(right,top),p(left,top)],'#769caf');
    this.poly([p(left,bottom),p(right,bottom),p(right,1.3),p(left,1.15)],'#e3edf0');
    for(let i=0;i<5;i++){const u=left+.25+i*.36;this.poly([p(u-.15,1.18),p(u+.15,1.18),p(u,1.9+(i%2)*.2)],'#648d8b');}
    this.line([p(left,bottom),p(right,bottom),p(right,top),p(left,top),p(left,bottom)],'#f5dfb1',5);
    this.line([p((left+right)/2,bottom),p((left+right)/2,top)],'#e9d1a1',3);this.line([p(left,1.83),p(right,1.83)],'#e9d1a1',3);
    const c=this.c;for(let i=0;i<15;i++){const u=left+.12+((i*37)%175)/100,z=1+((i*23)%155)/100,q=p(u,z);this.ellipse(q.x,q.y,1,1,'#ffffffaa');}
  }
  walls(t){
    this.poly([this.p(0,0),this.p(12,0),this.p(12,0,3.3),this.p(0,0,3.3)],'#d2c3a2');
    this.poly([this.p(0,0),this.p(0,10),this.p(0,10,3.3),this.p(0,0,3.3)],'#c4b897');
    this.poly([this.p(0,0),this.p(12,0),this.p(12,0,.5),this.p(0,0,.5)],'#537567');
    this.poly([this.p(0,0),this.p(0,10),this.p(0,10,.5),this.p(0,0,.5)],'#476f60');
    this.line([this.p(12,0,3.3),this.p(0,0,3.3),this.p(0,10,3.3)],'#eee0bb',7);
    this.line([this.p(12,0,.53),this.p(0,0,.53),this.p(0,10,.53)],'#a5ac87',3);
    this.wallWindow('x',5.2);this.wallWindow('x',9.2);this.wallWindow('y',3.4);this.wallWindow('y',7.1);
    // Workshop toolboard, each object is fixed to the back wall.
    this.poly([this.p(1.05,.03,1.3),this.p(3.9,.03,1.3),this.p(3.9,.03,2.6),this.p(1.05,.03,2.6)],'#947a53','#806a4a');
    for(let i=0;i<7;i++){const x=1.3+i*.36;this.line([this.p(x,.06,2.35),this.p(x,.06,1.7)],i<4?'#b8c5bd':'#c06646',4);const q=this.p(x,.06,2.4);this.ellipse(q.x,q.y,4,4,'#c4cabe');this.ellipse(q.x,q.y,2,2,'#947a53');}
    // Warm garland running along both walls.
    for(const axis of ['x','y']){const length=axis==='x'?12:10,points=[];for(let u=0;u<=length;u+=.25){const z=3.12-.13*Math.abs(Math.sin(u*.75));points.push(axis==='x'?this.p(u,.06,z):this.p(.06,u,z));}this.line(points,'#335d43',4);
      for(let u=.3;u<length;u+=.65){const z=3.08-.13*Math.abs(Math.sin(u*.75)),q=axis==='x'?this.p(u,.09,z):this.p(.09,u,z);const color=['#f6d184','#d96950','#dfebbb'][Math.floor(u*2)%3];this.c.shadowColor=color;this.c.shadowBlur=8+(Math.sin(t*2+u)+1)*3;this.ellipse(q.x,q.y+3,2.4,3.5,color);this.c.shadowBlur=0;}}
    // Clock on the far wall.
    const q=this.p(8.15,.04,2.35);this.ellipse(q.x,q.y,18,23,'#506c5a');this.ellipse(q.x,q.y,14,19,'#f4e3ba');this.line([{x:q.x,y:q.y},{x:q.x+6,y:q.y+4}],'#3e5a48',2);this.line([{x:q.x,y:q.y},{x:q.x-2,y:q.y-12}],'#3e5a48',2);
  }
  floor(){const p=this.p(6,5);this.ellipse(p.x,p.y+80,480,210,'#061e271b');this.box(0,0,-.25,12,10,.25,'#9b957c');
    for(let x=0;x<12;x++)for(let y=0;y<10;y++){const col=(x+y)%2?'#b7b397':'#bcb89b';this.poly([this.p(x,y),this.p(x+1,y),this.p(x+1,y+1),this.p(x,y+1)],col,'#9eaa8e66');}
    // Lit working lanes, with a subtle winter sunbeam.
    this.poly([this.p(6.5,.1,.005),this.p(8,.1,.005),this.p(9,8,.005),this.p(6.7,8,.005)],'#fff4bd15');
    this.line([this.p(.2,9.7,.01),this.p(11.7,9.7,.01)],'#dbcf9866',2);
  }
  shadow(s){const p=this.p(s.x+.12,s.y+.15);this.ellipse(p.x,p.y+6,s.w*31,s.d*18,'#17382925');}
  machine(s,m,t,near,needed){
    const x=s.x-s.w/2,y=s.y-s.d/2;const running=m.remaining>0;this.shadow(s);
    if(near||needed){const pad=.15;this.poly([this.p(x-pad,y-pad,.025),this.p(x+s.w+pad,y-pad,.025),this.p(x+s.w+pad,y+s.d+pad,.025),this.p(x-pad,y+s.d+pad,.025)],near?'#f7d38888':'#e6d5a333',near?'#fff1c6':'#b9d1a7');}
    if(s.id==='turn'){
      this.box(x,y,0,s.w,s.d,.17,'#3b5f51');this.box(x+.15,y+.1,.17,.48,s.d-.2,.75,'#568d7b');this.box(x+s.w-.65,y+.1,.17,.5,s.d-.2,.75,'#568d7b');
      this.box(x,y,.9,s.w,s.d,.15,'#699a86');this.box(x+.05,y+.1,1.05,.6,s.d-.18,.8,'#508c7b');
      for(let i=0;i<2;i++)this.box(x+.6,y+.28+i*.45,1.05,s.w-.8,.1,.15,'#b3bca7');
      this.box(x+s.w-.45,y+.3,1.05,.32,.6,.5,'#72a28e');
      const q=this.p(x+.69,y+.5,1.46);this.ellipse(q.x,q.y,11,14,'#b8c1b6');this.ellipse(q.x,q.y,5,8,'#5d7269');
      this.line([this.p(x+.7,y+.5,1.46),this.p(x+s.w-.4,y+.5,1.46)],'#d8dbcd',5);
      this.box(x+1.15,y+.75,1.05,.4,.45,.25,'#99aa93');
      const wheel=this.p(x+1.42,y+s.d+.03,1.15);this.wheel(wheel.x,wheel.y,9,t,running);
      for(let i=0;i<5;i++){const q=this.p(x+.85+i*.16,y+.8+(i%2)*.18,1.09);this.line([{x:q.x,y:q.y},{x:q.x+4,y:q.y-2},{x:q.x+5,y:q.y+1}],'#c4caba',1.4);}
      this.button(x+.19,y+s.d+.01,1.53,'#bf5a45');this.button(x+.39,y+s.d+.01,1.53,'#eed888');
    }else if(s.id==='drill'){
      this.box(x,y,0,s.w,s.d,.22,'#4e6f69');this.box(x+.48,y+.15,.22,.35,.4,1.9,'#7c978b');this.box(x+.1,y+.1,1.9,1.05,.85,.45,'#769f88');this.box(x+.05,y+.38,.9,1.15,.8,.13,'#b0b7a0');
      this.line([this.p(x+.5,y+.68,1.97),this.p(x+.5,y+.68,1.12)],'#becabe',5);
      const q=this.p(x+1,y+.9,1.92);this.line([{x:q.x,y:q.y},{x:q.x+14,y:q.y+7}],'#536a5c',2);this.ellipse(q.x+14,q.y+7,4,4,'#c5684a');
      this.box(x+.28,y+.45,1.03,.4,.3,.1,'#6c7d71');
    }else if(s.id==='mill'){
      this.box(x,y,0,s.w,s.d,.25,'#555d6d');this.box(x+.1,y+.12,.25,s.w-.2,s.d-.24,.8,'#8e8d9e');this.box(x+.15,y+.05,1.05,.5,.5,1.1,'#9698ac');this.box(x+.15,y+.05,1.85,1.18,.7,.42,'#9296ab');
      this.box(x+.15,y+.3,1,s.w-.3,.95,.18,'#b9c0b9');for(let i=0;i<3;i++)this.line([this.p(x+.25,y+.45+i*.2,1.19),this.p(x+s.w-.25,y+.45+i*.2,1.19)],'#7e8d85',2);
      this.line([this.p(x+.97,y+.65,1.86),this.p(x+.97,y+.65,1.27)],'#bac3bd',7);const q=this.p(x+s.w+.03,y+.8,.86);this.wheel(q.x,q.y,9,t,running);
    }else if(s.id==='thread'){
      this.box(x,y,0,s.w,s.d,.9,'#51819a');this.box(x-.04,y-.04,.9,s.w+.08,s.d+.08,.14,'#93b7bd');this.box(x+.06,y+.15,1.04,.4,.75,.53,'#588fa5');this.box(x+s.w-.45,y+.15,1.04,.35,.75,.53,'#588fa5');
      this.line([this.p(x+.4,y+.55,1.4),this.p(x+s.w-.35,y+.55,1.4)],'#ced4c6',8);for(let i=0;i<7;i++){const q=this.p(x+.48+i*.09,y+.55,1.4);this.line([{x:q.x-2,y:q.y-4},{x:q.x+2,y:q.y+4}],'#698287',1);}
      const q=this.p(x+s.w+.05,y+.5,1.4);this.wheel(q.x,q.y,10,t,running);this.button(x+.25,y+s.d+.02,.65,'#d7b572');
    }else if(s.id==='heat'){
      this.box(x,y,0,s.w,s.d,1.45,'#aa7855');this.box(x-.04,y-.04,1.45,s.w+.08,s.d+.08,.16,'#caa274');this.box(x+.15,y+s.d-.03,.3,s.w-.3,.08,.91,'#546057');
      this.box(x+.25,y+s.d+.06,.45,s.w-.5,.03,.54,running?'#e7a34e':'#715e48');
      if(running){const q=this.p(s.x,y+s.d+.1,.75);this.c.shadowColor='#efab50';this.c.shadowBlur=20;this.ellipse(q.x,q.y,15,12,'#ffc86a');this.c.shadowBlur=0;}
      this.line([this.p(x+s.w-.23,y+s.d+.13,.45),this.p(x+s.w-.23,y+s.d+.13,.95)],'#d9c29b',3);this.box(x+.18,y+.15,1.61,.3,.3,.6,'#67756c');
    }else if(s.id==='polish'){
      this.box(x,y,0,s.w,s.d,.9,'#bb9652');this.box(x-.04,y-.04,.9,s.w+.08,s.d+.08,.13,'#d2b56c');this.box(x+.6,y+.2,1.03,.45,.5,.45,'#d0a557');
      for(const a of [.25,1.35]){const q=this.p(x+a,y+.5,1.4);this.ellipse(q.x,q.y,12,17,'#a9ada2');this.ellipse(q.x,q.y,8,13,'#737e76');this.ellipse(q.x,q.y,3,4,'#d4d7c7');if(running)this.line([{x:q.x-6*Math.cos(t*10),y:q.y-10*Math.sin(t*10)},{x:q.x+6*Math.cos(t*10),y:q.y+10*Math.sin(t*10)}],'#c0c6b6',2);}
      this.button(x+.4,y+s.d+.01,.7,'#416d54');
    }else if(s.id.startsWith('table')||s.id==='delivery'){
      for(const a of [.1,s.w-.23])for(const b of [.08,s.d-.2])this.box(x+a,y+b,0,.13,.13,.9,'#5e7660');
      this.box(x,y,.85,s.w,s.d,.18,s.id==='delivery'?'#78945d':'#bda16e');
      if(s.id==='delivery'){
        this.box(x+.1,y+s.d-.05,.27,s.w-.2,.07,.45,'#617d4b');
        this.cylinder(x+s.w-.35,y+.3,1.03,.12,.12,'#d2b465');const p=this.p(x+s.w-.35,y+.3,1.25);this.ellipse(p.x,p.y,3,3,'#e9ca75');this.box(x+.3,y+.2,1.03,.55,.42,.025,'#e5d9b8');
        const badge=this.p(s.x,s.y);badge.y+=44;this.roundRect(badge.x-40,badge.y-11,80,23,5,'#fff0ce','#a78e5d');this.text('✓',badge.x-29,badge.y,14,'#438052');this.text('ВЫДАЧА',badge.x+6,badge.y,11,'#38543e');
      }else{this.box(x+.08,y+.12,1.03,.3,.27,.15,'#5e7582');const q=this.p(x+s.w-.3,y+.25,1.06);this.line([{x:q.x-7,y:q.y},{x:q.x+7,y:q.y-4}],'#d2d3bb',3);}
    }else if(s.id==='stock'){
      this.box(x,y,0,s.w,s.d,.2,'#4e6d52');for(const a of [0,s.w-.12])this.box(x+a,y,0,.12,s.d,1.5,'#667e59');
      for(let level=0;level<3;level++){this.box(x,y,.25+level*.47,s.w,s.d,.08,'#8d9a6e');for(let j=0;j<4;j++){this.box(x+.13+j*.28,y+.1,.33+level*.47,.17,1.1,.15,'#a6b0a7');const q=this.p(x+.21+j*.28,y+1.23,.4+level*.47);this.ellipse(q.x,q.y,3,4,'#d3d5c2');}}
    }else if(s.id==='trash'){
      this.box(x,y,0,s.w,s.d,.75,'#658379');this.box(x-.04,y-.04,.75,s.w+.08,s.d+.08,.08,'#8aa08a');const q=this.p(s.x,s.y,.85);this.ellipse(q.x,q.y,13,6,'#395b50');
    }
    const arriving=this.transfer?.station===s.id&&['place','deliver'].includes(this.transfer.kind)&&this.transfer.age<.45;
    if(m.part&&s.id!=='stock'&&!arriving){
      const q=this.p(s.x,s.y,s.id==='heat'?1.1:1.2);this.part(q.x,q.y,byRecipe(m.part.recipe).shape,13);
    }
    if(running&&(s.id==='polish'||s.id==='turn')&&Math.sin(t*30)>.05){const q=this.p(s.x,s.y,1.25);for(let i=0;i<4;i++){const a=t*7+i*2.7;this.line([{x:q.x,y:q.y},{x:q.x+Math.cos(a)*20,y:q.y+Math.abs(Math.sin(a))*15}],'#f6d487',1);}}
  }
  machineOverlay(s,m,t,near){
    const running=m.remaining>0;
    if(OPS[s.id]){
      const height=s.id==='drill'||s.id==='mill'?2.65:s.id==='heat'?2.55:2.2,q=this.p(s.x,s.y,height);
      this.roundRect(q.x-17,q.y-15,34,29,8,m.part&&m.remaining===0?'#d4edbd':'#fff3d6','#b9ac8a');this.text(m.part&&m.remaining===0?'✓':OPS[s.id].symbol,q.x,q.y,19,m.part&&m.remaining===0?'#43805b':'#36594c');
      if(m.part){this.roundRect(q.x-22,q.y+19,44,5,3,'#315a4b');const ratio=running?1-m.remaining/OPS[s.id].time:1;this.roundRect(q.x-21,q.y+20,42*ratio,3,2,running?'#f0c576':'#c6e8aa');}
      if(running){this.roundRect(q.x+21,q.y-10,40,20,6,'#24493eea','#e5d2ad44');this.text(Math.ceil(m.remaining)+' с',q.x+41,q.y,10,'#f1d49b');}
      if(near)this.worldLabel(s.name,s.x,s.y,height+.75);
    }else if(s.id==='stock'){
      const badge=this.p(s.x,s.y,2.2);this.roundRect(badge.x-51,badge.y-11,102,23,5,'#fff0ce','#a78e5d');this.text('ЗАГОТОВКИ',badge.x,badge.y,11,'#38543e');
    }
    if(near){const q=this.p(s.access[0],s.access[1],.12);this.roundRect(q.x-10,q.y-10,20,20,5,'#fff0c8','#8e8f69');this.text('E',q.x,q.y,12,'#3f5d45');}
  }
  button(x,y,z,color){const q=this.p(x,y,z);this.ellipse(q.x,q.y,3,4,'#35594c');this.ellipse(q.x,q.y-1,2.4,3,color);}
  wheel(x,y,r,t,running){const c=this.c;c.beginPath();c.ellipse(x,y,r,r*1.1,0,0,Math.PI*2);c.strokeStyle='#c2c7af';c.lineWidth=2;c.stroke();for(let i=0;i<3;i++){const a=i*Math.PI*2/3+(running?t*5:0);this.line([{x,y},{x:x+Math.cos(a)*r,y:y+Math.sin(a)*r*1.1}],'#c2c7af',1.5);}this.ellipse(x,y,3,3,'#859b85');}
  part(x,y,shape,size=15){const c=this.c;c.save();c.translate(x,y);const k=size/15;c.scale(k,k);
    const g=c.createLinearGradient(-13,-12,14,15);g.addColorStop(0,'#f4f3dc');g.addColorStop(.4,'#bfc9bf');g.addColorStop(.6,'#7e9892');g.addColorStop(1,'#d3dbcd');
    c.shadowColor='#102b2340';c.shadowBlur=3;c.shadowOffsetY=3;
    if(['nut','ring','flange','gear','star','pulley'].includes(shape)){
      if(shape==='ring'||shape==='pulley'){this.ellipse(0,2,14,9,'#788f87');this.ellipse(0,-2,14,9,g);}else{
        const n=shape==='star'?10:shape==='gear'?24:shape==='nut'?6:12;const pts=[];for(let i=0;i<n;i++){const a=i*Math.PI*2/n-Math.PI/2,r=shape==='star'?(i%2?7:16):shape==='gear'?(i%2?12:15):15;pts.push({x:Math.cos(a)*r,y:Math.sin(a)*r*.8});}this.poly(pts,g,'#83988c');}
      c.shadowBlur=0;this.ellipse(0,-2,shape==='flange'?5:6,shape==='flange'?4:4,'#586f65');this.ellipse(-1,-3,3.8,2.3,'#2d4d48');
      if(shape==='flange')for(let i=0;i<4;i++){const a=i*Math.PI/2;this.ellipse(Math.cos(a)*10,Math.sin(a)*7,1.6,1.6,'#5b756b');}
    }else if(['bolt','thread','rod','shaft','nozzle'].includes(shape)){
      c.rotate(-.65);this.roundRect(-5,-16,10,31,2,g,'#879c90');if(shape!=='rod')for(let i=-9;i<14;i+=3)this.line([{x:-5,y:i+2},{x:5,y:i-1}],'#7a9289',1);
      if(shape==='bolt')this.poly([{x:-10,y:-16},{x:-5,y:-21},{x:6,y:-21},{x:10,y:-16},{x:6,y:-11},{x:-6,y:-11}],g,'#81958a');
      if(shape==='shaft'||shape==='nozzle')this.roundRect(-8,-8,16,10,2,g,'#81958a');
    }else if(shape==='block'||shape==='bracket'){
      this.poly([{x:-14,y:-6},{x:6,y:-14},{x:14,y:-8},{x:-6,y:0}],g);this.poly([{x:-14,y:-6},{x:-6,y:0},{x:-6,y:13},{x:-14,y:7}],'#a2b3a5');this.poly([{x:-6,y:0},{x:14,y:-8},{x:14,y:6},{x:-6,y:13}],'#7c968b');if(shape==='bracket')this.ellipse(5,-1,3,4,'#354f48');
    }else{
      this.roundRect(-11,-9,22,25,4,g,'#8a9e90');this.ellipse(0,-8,11,6,g);this.ellipse(0,-8,6,3,'#47635b');if(shape==='piston'){this.line([{x:-10,y:0},{x:10,y:0}],'#728e7f',2);this.line([{x:-10,y:4},{x:10,y:4}],'#728e7f',2);}
    }c.restore();
  }
  tree(x,y,t){const p=this.p(x,y);this.ellipse(p.x,p.y+4,42,19,'#214c3a22');this.cylinder(x,y,0,.12,.4,'#816c4a');for(let i=0;i<4;i++){const z=.35+i*.5,w=39-i*7,q=this.p(x,y,z);this.poly([{x:q.x-w,y:q.y},{x:q.x,y:q.y-40},{x:q.x+w,y:q.y}],i%2?'#41795d':'#386e55','#315e49');}
    const top=this.p(x,y,2.6);this.text('★',top.x,top.y,23,'#efca7e');for(let i=0;i<13;i++){const z=.5+(i%4)*.43,q=this.p(x,y,z),a=Math.sin(i*7)*(.7-z*.2)*39;const color=i%3?'#e6c57f':'#ca6450';this.c.shadowColor=color;this.c.shadowBlur=4+Math.sin(t*2+i)*3;this.ellipse(q.x+a,q.y-8,3,3,color);this.c.shadowBlur=0;}
    this.box(x-.8,y+.2,0,.5,.45,.4,'#ba6850');this.box(x-.61,y+.2,0,.08,.45,.41,'#e2c47e');this.box(x+.2,y+.3,0,.5,.5,.32,'#acb38b');this.box(x+.39,y+.3,0,.08,.5,.33,'#f3d9a0');
  }
  heroLayer(points,pivot=[0,0],angle=0){
    // A small cutout rig animates the existing art without changing the face.
    const c=this.c;c.save();c.translate(...pivot);c.rotate(angle);c.translate(-pivot[0],-pivot[1]);
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();c.drawImage(this.hero,0,0,100,150);c.restore();
  }
  carriedPart(x,y,part,t,size=17){
    this.part(x,y,byRecipe(part.recipe).shape,size);
  }
  heroArm(side,upperAngle,elbowAngle){
    const left=side==='left',pivot=left?[34,46]:[66,47],elbow=left?[26,73]:[70,75],c=this.c;
    const upper=left?[[27,40],[38,42],[40,53],[34,65],[32,75],[20,77],[20,66],[22,54]]:[[62,42],[72,44],[75,55],[77,68],[76,79],[65,79],[63,66],[63,52]];
    const forearm=left?[[21,70],[33,71],[33,83],[32,89],[34,97],[32,104],[23,102],[20,94],[20,82]]:[[65,72],[76,71],[77,82],[80,91],[79,101],[71,104],[66,99],[67,89],[65,81]];
    c.save();c.translate(...pivot);c.rotate(upperAngle);c.translate(-pivot[0],-pivot[1]);this.heroLayer(upper);this.heroLayer(forearm,elbow,elbowAngle);c.restore();
  }
  character(player,state,t,near){
    const c=this.c,q=this.p(player.x,player.y),h=128,k=h/150,facing=player.facing||1;
    const action=player.action,progress=action?clamp(action.age/action.duration,0,1):0;
    const ease=v=>.5-.5*Math.cos(Math.PI*clamp(v,0,1));
    const transfer=action&&['pickup','place','deliver'].includes(action.kind);
    const transferProgress=transfer?ease(action.age/.45):0;
    const celebration=action?.kind==='deliver'?clamp((action.age-.45)/.75,0,1):0;
    const happy=celebration>0?Math.sin(celebration*Math.PI):0;
    const carrying=Boolean(state.held),carry=action?.kind==='pickup'?transferProgress:transfer?1-transferProgress:carrying?1:0;
    const stride=player.moving?Math.sin(player.gait||0):0;
    const bob=player.moving?-Math.abs(Math.cos(player.gait||0))*1.8:Math.sin(t*2.2)*.45;
    const hop=happy*7,working=!carrying&&!player.moving&&near&&OPS[near]&&state.machines[near].remaining>0;
    const reach=transfer?Math.sin(Math.PI*clamp(action.age/.55,0,1)):0;
    const lean=reach*.04+(working?Math.sin(t*4)*.018:0);
    this.ellipse(q.x,q.y+2,18-hop*.3,7-hop*.1,'#163c3250');
    if(this.hero.complete&&this.hero.naturalWidth){
      c.save();c.translate(q.x,q.y-hop);c.scale(facing*k,k);c.translate(-50,-150+bob);c.translate(50,90);c.rotate(stride*.018+lean);c.translate(-50,-90);
      // Alternating feet and knees; stride is driven by actual distance travelled.
      this.heroLayer([[49,78],[66,78],[69,108],[68,129],[77,143],[76,150],[50,150],[50,134],[50,116]],[58,82],-stride*.15);
      this.heroLayer([[33,78],[53,79],[53,105],[49,122],[49,137],[49,150],[26,150],[26,136],[29,118],[31,102]],[43,82],stride*.15);
      const leftSwing=stride*.2*(1-carry),rightSwing=-stride*.2*(1-carry);
      // Empty arms swing behind the torso; carrying arms bend in front of it.
      if(carry<.01&&!working&&!reach&&!happy){this.heroArm('left',leftSwing,Math.max(0,-stride)*-.16);this.heroArm('right',rightSwing,Math.max(0,stride)*.16);}
      this.heroLayer([[40,36],[63,36],[69,43],[66,55],[66,70],[68,84],[33,84],[34,70],[34,58],[30,46],[36,41]]);
      const headShake=action?.kind==='reject'?Math.sin(progress*Math.PI*4)*.045:0;
      this.heroLayer([[31,0],[69,0],[69,32],[66,39],[62,42],[38,41],[32,36]],[50,38],Math.sin(t*1.6)*.009+reach*.055-happy*.045+headShake);
      if(carry>.01||working||reach||happy){
        const inspect=working?Math.sin(t*5)*.11:0;
        this.heroArm('left',leftSwing-carry*.17-reach*.12,-carry*1.58-reach*.22+inspect);
        this.heroArm('right',rightSwing+carry*.14+reach*.12,carry*1.59+reach*.25-happy*1.4-inspect);
      }
      if(carrying&&!transfer){
        this.carriedPart(50,67,state.held,t);
        // Fingers sit over the lower edge so the part reads as held, not floating.
        this.ellipse(42,73,2.4,1.9,'#d7a17b');this.ellipse(57,73,2.4,1.9,'#e4b58b');
      }
      c.restore();
    }else{this.box(player.x-.18,player.y-.18,0,.36,.36,1.6,'#336dac');const head=this.p(player.x,player.y,2);this.ellipse(head.x,head.y,13,16,'#e1bd9a');}
    if(transfer&&action.age<.45){
      const s=STATIONS.find(s=>s.id===action.station),hand={x:q.x,y:q.y+(67-150+bob)*k-hop};
      const station=this.p(s.x,s.y,s.id==='stock'?1.1:s.id==='trash'?.8:1.2);
      const a=action.kind==='pickup'?station:hand,b=action.kind==='pickup'?hand:station;
      const x=a.x+(b.x-a.x)*transferProgress,y=a.y+(b.y-a.y)*transferProgress-Math.sin(transferProgress*Math.PI)*9;
      this.carriedPart(x,y,action.part,t,17*k);
    }else if(carrying&&transfer){
      this.carriedPart(q.x,q.y+(67-150+bob)*k-hop,state.held,t,17*k);
    }
    if(happy>0){for(let i=0;i<4;i++){const a=i*Math.PI/2+celebration*2;this.text('✦',q.x+Math.cos(a)*(18+celebration*15),q.y-h*.7+Math.sin(a)*22-celebration*15,9,'#f3d17e');}}
    if(state.held){const recipe=byRecipe(state.held.recipe),next=recipe.ops[state.held.step];this.roundRect(q.x-13,q.y-h-26,26,20,6,next?'#fff1d2':'#c9e6b4','#b0ad8e');this.text(next?OPS[next].symbol:'✓',q.x,q.y-h-16,13,'#355d48');}
  }
  draw(state,player,t,near,path,mode){const c=this.c;c.setTransform(this.dpr,0,0,this.dpr,0,0);const bg=c.createLinearGradient(0,0,this.w,this.h);bg.addColorStop(0,'#172f35');bg.addColorStop(.6,'#132b2f');bg.addColorStop(1,'#0b2028');c.fillStyle=bg;c.fillRect(0,0,this.w,this.h);
    this.drawSpaceBackdrop(t,mode);
    c.save();c.translate(this.ox,this.oy);c.scale(this.s,this.s);this.floor();this.walls(t);
    if(path.length){for(let i=0;i<path.length;i+=2){const q=this.p(path[i].x,path[i].y,.02);this.ellipse(q.x,q.y,2.2,1.3,'#f5e1b080');}}
    this.transfer=player.action;
    const animationTime=mode==='menu'?t:state.time;
    const objects=STATIONS.map(s=>({depth:s.x+s.y,draw:()=>{const recipe=state.held&&byRecipe(state.held.recipe);this.machine(s,state.machines[s.id],animationTime,near===s.id,recipe?.ops[state.held.step]===s.id);}}));
    objects.push({depth:10.1,draw:()=>this.tree(.65,9.45,t)});objects.push({depth:player.x+player.y+.15,draw:()=>this.character(player,state,animationTime,near)});
    objects.sort((a,b)=>a.depth-b.depth);objects.forEach(o=>o.draw());
    for(let i=this.particles.length-1;i>=0;i--){const a=this.particles[i],age=t-a.t;if(age>1.6){this.particles.splice(i,1);continue;}c.globalAlpha=Math.max(0,1-age/1.6);this.text(a.text,a.x,a.y-age*35,18,'#fff2bf');}c.globalAlpha=1;
    // Neither the character nor completion effects can cover station status.
    for(const s of STATIONS)this.machineOverlay(s,state.machines[s.id],animationTime,near===s.id);
    c.restore();
  }
  burst(text,x,y,t){const p=this.p(x,y,1.8);this.particles.push({text,x:p.x,y:p.y,t});}
}
export function partSVG(shape){
  const defs='<defs><linearGradient id="metal" x2="1" y2="1"><stop stop-color="#f5f2df"/><stop offset=".4" stop-color="#b5c1b6"/><stop offset=".7" stop-color="#78938a"/><stop offset="1" stop-color="#d6dbcd"/></linearGradient></defs>';
  let s='';
  if(['nut','ring','gear','flange','star','pulley'].includes(shape)){
    if(shape==='ring'||shape==='pulley')s='<ellipse cx="24" cy="26" rx="19" ry="14"/><ellipse cx="24" cy="21" rx="19" ry="14"/>';
    else{const n=shape==='star'?10:shape==='gear'?24:6;const pts=[];for(let i=0;i<n;i++){const a=i*Math.PI*2/n-Math.PI/2,r=shape==='star'?(i%2?10:22):shape==='gear'?(i%2?17:22):21;pts.push(`${24+Math.cos(a)*r},${24+Math.sin(a)*r*.85}`);}s=`<polygon points="${pts.join(' ')}"/>`;}
    s+='<ellipse cx="24" cy="22" rx="8" ry="6" fill="#3e655c" stroke="#d5d9c5" stroke-width="2"/>';
  }else if(['bolt','thread','rod','shaft','nozzle'].includes(shape)){
    s='<g transform="rotate(35 24 24)"><rect x="18" y="7" width="12" height="36" rx="3"/>';
    if(shape!=='rod')for(let i=17;i<40;i+=4)s+=`<path d="M18 ${i+2}l12 -4" stroke="#729086"/>`;
    if(shape==='bolt')s+='<path d="M12 5l6 -4h12l6 4v10l-6 4H18l-6 -4z"/>';if(shape==='nozzle'||shape==='shaft')s+='<rect x="13" y="17" width="22" height="12" rx="2"/>';s+='</g>';
  }else if(['block','bracket'].includes(shape))s='<path d="M4 17L29 5l15 10v19L19 46 4 35z"/><path d="M4 17l15 10 25-12M19 27v19" fill="none"/><ellipse cx="29" cy="27" rx="5" ry="7" fill="#476a5c"/>';
  else s='<rect x="9" y="11" width="30" height="31" rx="6"/><ellipse cx="24" cy="11" rx="15" ry="8"/><ellipse cx="24" cy="11" rx="8" ry="4" fill="#496a61"/>';
  return `<svg viewBox="0 0 48 48" aria-hidden="true">${defs}<g fill="url(#metal)" stroke="#859e8e" stroke-width="1">${s}</g></svg>`;
}
