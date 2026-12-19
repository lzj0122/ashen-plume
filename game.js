'use strict';
const isTouch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
function read(key){try{return JSON.parse(localStorage.getItem('plume-'+key))}catch{return null}}
function write(key,v){try{localStorage.setItem('plume-'+key,JSON.stringify(v))}catch{if(key==='save')toast('浏览器未允许存档，本次进度仅保留在当前页面。')}}
const opt={sound:true,volume:.53,quality:isTouch?0:1,sensitivity:1,shake:true,...read('prefs')};
let save=read('save'),run,enemies=[],effects=[],pops=[],hazards=[],mode='home',awake=false,battleTime=0;
let lock=null,keys={},joy={x:0,y:0},held=false,buffer='',bufTime=0,cleared=false,warnTime=0,hitStop=0,red=0,clock=0,phaseTime=0;
const gear=[
  ['sword','霜辉长剑','攻击力 +8'],['shield','玄羽胸甲','生命上限 +40，减伤 +4%'],['feather','蓝晶羽饰','技能冷却 −1.5 秒，灵力上限 +12']
];
const dist=(a,b)=>hypot(a.root.position.x-b.root.position.x,a.root.position.z-b.root.position.z);
const angle=(a,b)=>atan2(a.root.position.x-b.root.position.x,a.root.position.z-b.root.position.z);
const delta=(a,b)=>atan2(sin(b-a),cos(b-a));
const turn=(a,y,k)=>a.root.rotation.y+=delta(a.root.rotation.y,y)*min(1,k);
const living=()=>enemies.filter(e=>!e.dead);
const nearest=()=>living().sort((a,b)=>dist(hero,a)-dist(hero,b))[0];
function stats(r){
  const [w,a,f]=r.eq;
  return {maxhp:180+r.index*18+a*40,atk:31+r.index*4+w*8,reduction:.08+.04*a,maxmp:100+f*12,cool:11-f*1.5};
}
function border(p,r=arenaRadius){
  if(stage===2)p.x=clamp(p.x,-8.34,8.34);
  let l=hypot(p.x,p.z);
  if(l>r){p.x*=r/l;p.z*=r/l}
}
function move(a,y,d){
  let p=a.root.position;p.x-=sin(y)*d;p.z-=cos(y)*d;border(p);
}
function start(r){
  mode='load';hidePanel();resetInput();
  try{init3D()}catch(err){failure(err);return}
  run=structuredClone(r);stage=r.index;
  $('#labels').replaceChildren();effects=[];pops=[];hazards=[];yaw=0;pitch=.28;zoom=5.35;
  red=hitStop=quake=battleTime=clock=warnTime=phaseTime=0;lock=null;awake=cleared=false;
  buildStage();
  hero=makeActor(-1,0,9);
  let base=stats(run);
  Object.assign(hero,base,{hp:base.maxhp,sp:100,mp:base.maxmp,pots:3,invul:0,stun:0,delay:0,cooldown:0,dodge:0,combo:0,chain:0,heal:0});
  const pointSets=[
    [[0,1],[-5,-4],[5,-5]],
    [[-2,1],[3,-.5],[0,-6],[-7,-7],[7,-9]],
    [[-3,1],[3,1],[6,-5],[-2,-8],[-6,-4]],
    [[-3,2],[2,0],[6,-5],[-5,-6],[0,-11],[6,-11]],
    [[0,-3]]
  ];
  enemies=stages[stage].foes.map((tier,i)=>{
    const e=makeActor(tier,...pointSets[stage][i]);
    const hp=[101+stage*17,207+stage*25,364+stage*28,1900][tier];
    Object.assign(e,{hp,maxhp:hp,atk:[18+stage*2,29+stage,37,44][tier],stun:0,delay:.85+random(),sleep:true,count:0,phase:1,guard:0,cast:3.5+i*.48});
    e.root.rotation.y=angle(e,hero);
    const tag=document.createElement('div');tag.className='tag';
    if(tier!==3)tag.innerHTML='<span>'+kinds[tier]+' · Lv.'+(stage+1+tier)+'</span><div class="meter"><b></b></div>';
    $('#labels').append(tag);e.tag=tag;
    return e;
  });
  $('#home').hidden=true;$('#hud').hidden=false;
  $('#boss').hidden=stage!==4;$('#bossName').textContent=names[3]+'　Lv.8';
  $('#chapter').textContent='第'+nums[stage]+'关 · '+stages[stage].name;
  $('#intro').innerHTML='<small>第 '+nums[stage]+' 关</small>'+stages[stage].name;
  $('#intro').style.opacity='1';$('#notice').style.opacity=0;
  $('#level').textContent=stage+1;
  $('#portalHint').hidden=true;
  mode='play';save=structuredClone(run);write('save',save);
  cameraMove(0,true);hud();renderFrame(0);sound('enter');
}
function resetInput(){
  keys={};joy.x=joy.y=0;held=false;buffer='';bufTime=0;
  $('#stick').style.transform='';touches.clear();
}
function doAction(k){
  if(mode!=='play')return;
  awake=true;
  if(k==='lock'){lock=lock?null:nearest();return}
  if(k==='heal'){
    if(hero.heal>0||hero.hp<=0)return;
    if(hero.hp===hero.maxhp||!hero.pots){notice(hero.pots?'生命已满':'药剂已用尽');return}
    hero.pots--;hero.heal=1.3;
    let n=min(hero.maxhp-hero.hp,Math.round(hero.maxhp*.53));hero.hp+=n;
    pop(hero,'+'+n,'#a9ffbf');burst(hero.root.position,0x66ffb7,1.2);sound('heal');return;
  }
  buffer=k;bufTime=.34;
}
function notice(str,t=1.45){
  $('#notice').textContent=str;$('#notice').style.opacity='1';warnTime=t;
}
function numberEffect(pos,txt,color){
  const el=document.createElement('div');el.className='hit';el.textContent=txt;el.style.color=color;
  $('#labels').append(el);pops.push({pos,el,life:.72});
}
function pop(a,txt,color='#ffe3aa'){numberEffect(a.root.position.clone().add(V(Math.random()*.44-.22,1.57*a.scale,0)),txt,color)}
function fx(o,life,fn){effects.push({o,life,t:0,fn})}
function burst(pos,c,size=1){
  const o=group(scene,pos.x,pos.y+size*.86,pos.z);
  for(let i=0;i<20;i++){
    const v=V(Math.random()-.5,Math.random()-.32,Math.random()-.5).normalize();
    let m=gem(o,c,v.x*.6,v.y*.64,v.z*.6,.018,.035+Math.random()*.145,.02,'glow');
    m.quaternion.setFromUnitVectors(V(0,1,0),v);
  }
  batch(o);let flash=glow(o,0,0,0,c,2.7);
  fx(o,.33,(u)=>{o.scale.setScalar((.24+u)*size);flash.material.opacity=(1-u)**3; o.position.y-=.013*u});
}
function wave(pos,r,c,d=.48){
  const o=ring(scene,1,.056,c,.078);o.position.x=pos.x;o.position.z=pos.z;
  fx(o,d,u=>{o.scale.setScalar(.15+r*sqrt(u));o.material.opacity=1-u*u});
}
function slash(a,r,color,alt=false,full=false){
  let g=group(scene,...a.root.position.toArray());
  g.position.y=.97*a.scale;g.rotation.y=a.root.rotation.y;
  const o=group(g);o.rotation.z=(alt?-1:1)*.18;
  for(let i=0;i<3;i++){
    let m=mesh(o,new T.RingGeometry(r*(.81+.077*i),r*(.93+.04*i),54,1,full?0:.26+i*.24,full?TAU:2.65-i*.32),new T.MeshBasicMaterial({color,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false}));
    m.rotation.x=-PI/2;
  }
  fx(g,.27,u=>{
    o.rotation.y=(alt?1:-1)*(.5-u*1.1);o.scale.setScalar(.77+.28*sqrt(u));
    o.children.forEach((m,i)=>m.material.opacity=(1-u)**2*(.22+i*.32));
  });
}
function wound(e,n,heavy=false){
  if(e.dead)return;
  if(e.tier===1){
    if(heavy)e.guard=3.6;
    else if(e.guard<=0&&!e.action&&abs(delta(e.root.rotation.y,angle(e,hero)))<1.15){
      n=Math.round(n*.35);pop(e,'格挡','#bbd7ff');
      if(warnTime<=0)notice(isTouch?'使用双剑重击破盾':'按 K 重击破盾');
    }
  }
  e.hp=max(0,e.hp-n);
  burst(e.root.position,heavy?0x72deff:0xffc483,e.scale);
  quake=max(quake,heavy?.096:.055);hitStop=heavy?.049:.027;
  pop(e,n,heavy?'#9cecff':'#fff0cc');
  e.sleep=false;
  if(e.hp===0){
    e.dead=.001;e.tag.remove();
    if(lock===e)lock=nearest()||null;
    clearTelegraph(e);e.action=null;
    sound('kill');run.kills++;
    hero.mp=min(hero.maxmp,hero.mp+24);
    if(!living().length)openGate();
    return;
  }
  if(e.tier===3&&e.phase===1&&e.hp<e.maxhp*.5){
    e.phase=2;clearTelegraph(e);e.action=null;e.delay=.8;phaseTime=1.5;
    $('#bossName').textContent='蚀日化身 · 莫砺　Lv.8';
    notice('第二阶段 · 躲开落火',2.3);
    wave(e.root.position,13,0xff4b0a,.85);sound('rage');
    return;
  }
  if((!e.action&&e.tier===0)||(heavy&&e.tier<3)){
    e.stun=heavy?.51:.15;
    if(heavy){clearTelegraph(e);e.action=null;e.delay=.6}
    move(e,angle(hero,e),heavy?.62:.19);
  }
}
function damage(n){
  if(hero.invul>0||hero.hp<=0||cleared)return;
  n=Math.round(n*(1-hero.reduction));
  hero.hp=max(0,hero.hp-n);hero.invul=.69;hero.stun=.16;red=.95;quake=.165;sound('hurt');
  pop(hero,'−'+n,'#ff8978');burst(hero.root.position,0xff5656,.75);
  if(!hero.hp){mode='dead';hero.dead=.001;resetInput();deathPanel()}
}
function openGate(){
  cleared=true;portal.visible=true;seal.visible=false;lock=null;
  for(let h of hazards)disposeTree(h.obj);hazards=[];
  $('#boss').hidden=true;
  notice(stage===4?'长夜已尽 · 进入归途之门':'此地已净 · 传送门开启',2.6);
  sound('gate');
  // 清场后引导视线朝向出口，玩家拖动可随时取消。
  gateFocus=.82;
}
function byGate(){return cleared&&hypot(hero.root.position.x,hero.root.position.z-gateZ)<2.75}
function enterGate(){
  if(!byGate()||mode!=='play')return;
  run.time+=battleTime;sound('enter');resetInput();
  if(stage===4){
    mode='won';run.won=true;save=structuredClone(run);write('save',save);winPanel();
  }else{mode='reward';rewardPanel()}
}
function action(a,kind,duration,wind,extra={}){
  a.action={kind,duration,wind,time:0,done:false,...extra};
}
function attack(kind,y){
  const h=hero,roll=kind==='dodge',power=kind==='heavy',skill=kind==='skill';
  if(roll&&h.dodge>0)return;
  if(skill&&(h.cooldown>.01||h.mp<45)){notice(h.cooldown>0?'霜羽风暴尚未冷却':'灵力不足');return}
  let cost=roll?22:power?27:skill?0:10;
  if(h.sp<cost){if(!held||kind!=='light')notice('耐力不足',.75);return}
  h.sp-=cost;h.delay=.36;
  if(roll){
    const dir=y??h.root.rotation.y;
    h.root.rotation.y=dir;
    h.dodge=.65;h.invul=.42;action(h,'dodge',.46,0,{dir});
    wave(h.root.position,1.2,0x55ccff,.29);sound('dodge');return;
  }
  const target=lock||nearest();
  if(target&&dist(h,target)<6.6)h.root.rotation.y=angle(h,target);
  if(skill){
    h.mp-=45;h.cooldown=h.cool;h.invul=.68;
    action(h,kind,.83,.33);sound('skill');
  }else if(power){
    action(h,kind,.79,.42);sound('power');
  }else{
    h.combo=h.chain>0?(h.combo+1)%3:0;h.chain=.97;
    action(h,'light',h.combo===2?.53:.385,h.combo===2?.25:.16,{alt:h.combo===1});
    sound('slash');
  }
}
function heroHit(act){
  let skill=act.kind==='skill',power=act.kind==='heavy',last=!power&&!skill&&hero.combo===2;
  let range=skill?6.5:power?3.64:2.72;
  let multi=skill?2.55:power?2.15:last?1.49:1;
  slash(hero,skill?3:range,skill?0x31caff:power?0xffc46d:0xb6eeff,act.alt,skill||last);
  if(skill){
    for(let i=0;i<4;i++)wave(hero.root.position,range-i*.34,0x56cdff,.44+i*.091);
    for(let i=0;i<13;i++)burst(hero.root.position.clone().add(V(4.4*sin(i*.484),0,4.4*cos(i*.484))),cerulean,1.54);
    quake=.14;
  }
  let hit=false;
  for(let e of living()){
    if(dist(e,hero)>range+.32*e.scale)continue;
    if(skill||last||abs(delta(hero.root.rotation.y,angle(hero,e)))<1.73){
      wound(e,Math.round(hero.atk*multi),skill||power);
      if(!skill)hero.mp=min(hero.maxmp,hero.mp+7);
      hit=true;
    }
  }
  if(hit)sound('hit');
}
function heroStep(dt){
  const h=hero;
  for(let k of ['invul','stun','delay','cooldown','dodge','chain','heal'])h[k]=max(0,h[k]-dt);
  h.mp=min(h.maxmp,h.mp+dt*3.2);
  if(!h.delay)h.sp=min(100,h.sp+dt*32);
  const x=(+!!keys.KeyD)-(+!!keys.KeyA)+joy.x,y=(+!!keys.KeyS)-(+!!keys.KeyW)+joy.y;
  let input=hypot(x,y)>.14;
  const dir=input?yaw+atan2(-x,-y):null;
  let kind=bufTime>0?buffer:held?'light':'';
  if(kind&&(!h.action||kind==='dodge'&&h.action.kind!=='dodge')&&!h.stun){
    attack(kind,dir);bufTime=0;
  }
  bufTime-=dt;
  const act=h.action;
  h.dx=h.dz=0;
  if(act){
    act.time+=dt;
    if(act.kind==='dodge')move(h,act.dir,dt*(10-6*act.time/act.duration));
    else{
      if(act.time<act.wind){
        const t=lock||nearest();if(t&&dist(h,t)<5.8)turn(h,angle(h,t),dt*16);
        if(!t||dist(h,t)>1.44)move(h,h.root.rotation.y,dt*(act.kind==='heavy'?3.3:3.8));
      }
      if(!act.done&&act.time>=act.wind){act.done=true;heroHit(act)}
      if(act.time>act.wind&&input)move(h,dir,dt*2.1);
    }
    if(act.time>=act.duration)h.action=null;
  }else if(input&&!h.stun){
    let speed=5.85*min(1,hypot(x,y));
    h.dx=sin(dir)*speed;h.dz=cos(dir)*speed;move(h,dir,speed*dt);
    turn(h,lock?angle(h,lock):dir,dt*16);
  }else if(lock)turn(h,angle(h,lock),dt*13);
  if(byGate()&&(keys.KeyF||keys.Enter))enterGate();
}
function telegraph(pos,r){
  const o=group(scene,pos.x,.064,pos.z);
  let fill=mesh(o,new T.CircleGeometry(r,60),new T.MeshBasicMaterial({color:0xff270b,transparent:true,opacity:.135,depthWrite:false}));
  fill.rotation.x=-PI/2;
  ring(o,r,.065,0xff5b37,.003);
  ring(o,r,.04,0xffbb77,.005);
  return o;
}
function pulse(obj,f){
  obj.children[0].material.opacity=.08+.27*f*f;
  obj.children[2].scale.setScalar(f);
}
function clearTelegraph(e){if(e.zone){disposeTree(e.zone);e.zone=null}}
function curse(offset=0,r=2.6){
  const pos=hero.root.position.clone().add(V(cos(yaw)*offset,0,-sin(yaw)*offset)),obj=telegraph(pos,r);
  hazards.push({pos,obj,t:0,r});sound('warn');
}
function enemyAttack(e,r,smash){
  let wind=[.79,.72,.91,.85][e.tier]*(smash?1.39:1)/(e.phase===2?1.24:1);
  action(e,smash?'slam':'swing',wind+.56,wind,{range:r,alt:e.count%2===0});
  e.zone=telegraph(e.root.position,r);
  e.count++;sound('warn');
}
function enemyStep(e,dt){
  e.dx=e.dz=0;
  if(e.dead){if(e.root.visible&&(e.dead+=dt*1.72)>1)e.root.visible=false;return}
  if(!awake)return;
  let d=dist(e,hero),boss=e.tier===3;
  if(e.sleep&&d>(boss?16:10.8)&&living().some(other=>!other.sleep))return;
  if(e.sleep&&d>11&&!boss&&nearest()!==e)return;
  e.sleep=false;
  e.delay-=dt;e.stun-=dt;e.guard-=dt;e.cast-=dt;
  if(e.stun>0||phaseTime>0)return;
  if(e.action){
    const act=e.action;act.time+=dt;
    if(!act.done){
      pulse(e.zone,min(1,act.time/act.wind));
      if(act.time>=act.wind){
        clearTelegraph(e);act.done=true;
        slash(e,act.range,0xff642e,act.alt,true);
        const smash=act.kind==='slam';
        if(smash){wave(e.root.position,act.range,0xff5633);quake=.13}
        if(d<=act.range)damage(e.atk*(smash?1.26:1));
        sound('enemy');
      }
    }
    if(act.time>=act.duration){
      e.action=null;e.delay=[1.49,1.04,.93,.67][e.tier]/e.phase;
      if(boss&&e.phase===2){curse();if(e.count%2===0){curse(-4.5);curse(4.5)}}
    }
    return;
  }
  const face=angle(e,hero);
  turn(e,face,dt*6);
  if(e.tier===2&&e.cast<0&&d>4&&d<13){
    curse(0,2.05);e.cast=6.8;e.delay=.83;return;
  }
  const smash=e.tier>=2&&e.count%3===1;
  const range=smash?(boss?5.9:4.9):[2.03,2.49,2.94,3.74][e.tier];
  if(e.delay<=0&&d<range-.26){
    enemyAttack(e,range,smash);return;
  }
  if(d>range-.82){
    let speed=[1.68,2.04,1.86,2.29][e.tier]*(e.phase===2?1.41:1);
    e.dx=speed*sin(face);e.dz=speed*cos(face);move(e,face,dt*speed);
  }
}
function separate(){
  let list=[hero,...living()];
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j],d=dist(a,b),need=.47*(a.scale+b.scale);
    if(d>=need||a.action?.kind==='dodge')continue;
    const y=angle(a,b);
    let ratio=b.zone?1:a.zone?0:i===0?.68:.5;
    move(a,y,(d-need)*ratio);move(b,y,(need-d)*(1-ratio));
  }
}
let gateFocus=0,camLift=0;
function cameraMove(dt,instant=false){
  if(instant)gateFocus=camLift=0;
  if(gateFocus>0){
    const pos=hero.root.position;
    yaw+=delta(yaw,atan2(pos.x,pos.z-gateZ))*min(1,dt*7);
    gateFocus-=dt;
  }
  if(lock&&!lock.dead)yaw+=delta(yaw,angle(hero,lock))*min(1,dt*6.9);
  else yaw+=((keys.ArrowLeft?1:0)-(keys.ArrowRight?1:0))*dt*2.42;
  let target=nearest();
  camLift=lerp(camLift,target?clamp((6.5-dist(hero,target))*.21,0,1):0,min(1,dt*3));
  const finalDuel=stage===4&&!cleared;
  const p=hero.root.position,d=zoom*(camera.aspect<1?1.24:1)*(finalDuel?1.25:1),look=V(p.x,finalDuel?1.92:1.55-.32*camLift,p.z);
  const a=pitch+.24*camLift;
  const v=V(sin(yaw)*cos(a)*d,sin(a)*d,cos(yaw)*cos(a)*d);
  const dest=look.clone().add(v);
  // 保持相机在围墙以内，靠墙时提高视角。
  const rad=hypot(dest.x,dest.z);
  if(rad>18.55){
    const k=V(sin(yaw),0,cos(yaw)),b=p.dot(k),length=sqrt(b*b+18.55**2-p.lengthSq())-b;
    dest.copy(look).addScaledVector(k,length);dest.y+=v.y+(d*cos(a)-length)*.49;
  }
  camera.position.copy(dest);camera.lookAt(look);
  if(opt.shake&&!instant)camera.position.add(V(Math.random()-.5,Math.random()-.5,0).multiplyScalar(quake));
  quake=max(0,quake-dt*.52);
}
function update(dt){
  if(mode!=='play')return;
  clock+=dt;
  if(awake)battleTime+=dt;
  phaseTime-=dt;warnTime-=dt;red=max(0,red-dt*1.59);
  if(hitStop>0){hitStop-=dt;return}
  heroStep(dt);
  if(mode!=='play')return;
  for(let e of enemies)enemyStep(e,dt);
  separate();
  hazards=hazards.filter(h=>{
    h.t+=dt;pulse(h.obj,h.t);
    if(h.t<1)return true;
    disposeTree(h.obj);wave(h.pos,h.r,0xff7032);burst(h.pos,0xff5220,2);
    if(h.pos.distanceTo(hero.root.position)<h.r)damage(32);
    return false;
  });
  effects=effects.filter(e=>{
    e.t+=dt;
    if(e.t>=e.life){disposeTree(e.o);return false}
    e.fn(e.t/e.life);return true;
  });
  for(let a of [hero,...enemies])if(a.root.visible)animateActor(a,dt,clock);
  cameraMove(dt);
  weather(clock,dt);
}
function place(el,pos,raise=0){
  const v=pos.clone().project(camera);
  el.hidden=v.z>1||v.z<0||abs(v.x)>1.1||abs(v.y)>1.1;
  if(!el.hidden)el.style.transform='translate(-50%,-100%) translate('+Math.round((v.x+1)*innerWidth/2)+'px,'+Math.round((1-v.y)*innerHeight/2-raise)+'px)';
}
function meter(el,f){el.style.width=clamp(f*100,0,100)+'%'}
function hud(){
  const h=hero,n=living().length;
  camera.updateMatrixWorld();
  $('#hpValue').textContent=h.hp+' / '+h.maxhp;
  meter($('.health b'),h.hp/h.maxhp);meter($('.stamina b'),h.sp/100);meter($('.mana b'),h.mp/h.maxmp);
  $('#injury').style.opacity=red;
  $('#intro').style.opacity=clock<1.9&&battleTime<.38?'1':'0';
  if(warnTime<=0){
    const teach=stage===0&&clock>2.2&&(!awake||battleTime<1.2);
    if(teach)$('#notice').textContent=isTouch?'左手移动，右手滑动视角，长按单剑攻击':'按住 W 前进，靠近后长按 J 连击';
    $('#notice').style.opacity=teach?1:0;
  }
  $('#objective').textContent=cleared?(stage===4?'进入归途之门':'前往传送门'):(stage===4?'击败无冕之王':'肃清敌人　'+(enemies.length-n)+' / '+enemies.length);
  $('#portalHint').hidden=!byGate();
  if(byGate())$('#portalHint').textContent=(isTouch?'轻触':'[F] ')+(stage===4?' 归还余火':' 进入传送门');
  const bounds=[];
  for(let e of living().sort((a,b)=>dist(a,h)-dist(b,h))){
    let pos=e.root.position.clone();pos.y=2.19*e.scale;
    e.tag.classList.toggle('locked',lock===e);
    const v=pos.clone().project(camera),x=(v.x+1)*innerWidth*.5,y=(1-v.y)*innerHeight*.5;
    let offset=0;
    while(offset<110&&bounds.some(b=>abs(b.x-x)<100&&abs(b.y-y+offset)<34))offset+=34;
    place(e.tag,pos,offset);
    if(x<30||x>innerWidth-30||y-offset<34)e.tag.hidden=true;
    if(!e.tag.hidden)bounds.push({x,y:y-offset});
    if(e.tier===3)meter($('#boss b'),e.hp/e.maxhp);else meter(e.tag.querySelector('b'),e.hp/e.maxhp);
  }
  const target=lock||nearest(),dir=$('#direction');
  const to=target?target.root.position:V(0,0,gateZ),theta=-delta(yaw,atan2(h.root.position.x-to.x,h.root.position.z-to.z));
  const off=to.clone().add(V(0,1,0)).project(camera);
  dir.hidden=byGate()||!cleared&&off.z<1&&off.z>0&&abs(off.x)<.96&&abs(off.y)<1;
  if(!dir.hidden){
    dir.style.left=(50+49*sin(theta))+'%';dir.style.top=(50-47*cos(theta))+'%';
    dir.style.transform='translate(-50%,-50%)';
    dir.innerHTML='<div style="color:'+(cleared?'#9beaff':'#ff9c79')+';transform:rotate('+theta+'rad)">▲</div>'+(cleared?'传送门 ':'')+Math.round(to.distanceTo(h.root.position))+' m';
  }
  $('#heal span').textContent=h.pots;
  $('#lock').style.color=lock?'#7adaff':'';
  for(let [id,k] of [['skill','cooldown'],['heal','heal'],['dodge','dodge']]){
    let el=$('#'+id+' em');el.hidden=h[k]<=0;
    if(!el.hidden)el.textContent=Math.ceil(h[k]);
  }
}
function renderFrame(dt){
  pops=pops.filter(p=>{
    p.life-=dt;
    if(p.life<=0){p.el.remove();return false}
    place(p.el,p.pos,(.72-p.life)*87);p.el.style.opacity=min(1,p.life*3);return true;
  });
  hud();renderer.render(scene,camera);
}
