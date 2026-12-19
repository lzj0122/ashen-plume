'use strict';
const icons={
 speaker:'<path d="M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14"/>',
 muted:'<path d="M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6"/>',
 screen:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
 close:'<path d="m5 5 14 14M19 5 5 19"/>',
 feather:'<path d="M3 22 17 6M6 18q-3-9 8-15l7-1-1 8-5 2h4l-4 4-5 1 2 1-6 1Z"/>',
 sword:'<path d="M5 16 17 3l5-1-1 5L8 19m-5-6 8 8m-5-3-4 4M9 15l8-8"/>',
 heavy:'<path d="m2 3 6 1 14 18m0-19-6 1L2 22M2 3l1 6 6 5m13-11-1 6-6 5M2 13l9 8m11-8-9 8"/>',
 shield:'<path d="M12 2q5 4 9 4v5q-1 7-9 11-8-4-9-11V6q5 0 9-4Zm0 4-3 6 3 5 3-5Z"/>',
 pause:'<path stroke-width="3" d="M8 5v14m8-14v14"/>',
 heal:'<path d="M9 3h6v3H9zM10 6v3a7 7 0 1 0 4 0V6M5 15q3-2 7 0t7 0M12 13v5m-2-2h4"/>',
 dodge:'<circle cx="16" cy="5" r="2"/><path d="M7 6h4l4 5 5 1M13 9l-5 6 5 2-2 5m-3-7-3 4H1M2 10h5m-6 3h3"/>',
 skill:'<path d="M12 1 14 9 21 5 17 12 22 19 14 16 12 23 10 16 2 19 7 12 3 5 10 9Z"/><circle cx="12" cy="12" r="2"/>',
 lock:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/>'
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const game=$('#game'),modal=$('#modal'),menu=$('#menu');
game.classList.toggle('mob',isTouch);
const controls=[['light','sword','攻击','J'],['heavy','heavy','重击','K'],['skill','skill','霜羽风暴','Q'],['dodge','dodge','翻滚','空格'],['heal','heal','治疗','E'],['lock','lock','锁定','Tab']];
$('#actions').innerHTML=controls.map(([id,ic,name,key])=>'<button class="action" id="'+id+'" title="'+name+' ('+key+')" aria-label="'+name+'">'+icon(ic)+'<b>'+key+'</b><span></span><em hidden></em></button>').join('');
$('#guide').innerHTML=[['W A S D','移动'],['拖动','视角'],['Esc','暂停'],['I','装备']].map(([k,v])=>'<span><kbd>'+k+'</kbd>'+v+'</span>').join('');
let menuIndex=0,panel='',toastTimer,ac,bus,noise,nextNote=0,note=0;
const touches=new Map();
function toast(s){
  $('#toast').textContent=s;$('#toast').style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').style.opacity=0,2800);
}
function initAudio(){
  if(!opt.sound)return;
  try{
    if(!ac){
      ac=new (window.AudioContext||window.webkitAudioContext)();bus=ac.createGain();bus.gain.value=opt.volume;bus.connect(ac.destination);
      noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
      let data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    }
    if(ac.state==='suspended')ac.resume().catch(()=>{});
  }catch{}
}
function tone(f,end,d,v,type='sine',wait=0){
  if(!ac||!opt.sound||!bus)return;
  const t=ac.currentTime+wait,o=type==='noise'?ac.createBufferSource():ac.createOscillator(),g=ac.createGain();
  if(type==='noise'){
    let filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.setValueAtTime(f,t);filter.frequency.exponentialRampToValueAtTime(end,t+d);
    o.buffer=noise;o.connect(filter);filter.connect(g);
  }else{
    o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d);o.connect(g);
  }
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+min(.036,d*.16));g.gain.exponentialRampToValueAtTime(.0001,t+d);
  g.connect(bus);o.start(t);o.stop(t+d);
}
function sound(k){
  if(!opt.sound||!ac)return;
  if(k==='menu')tone(680,480,.19,.07);
  if(k==='enter'||k==='gate'||k==='heal')[293.66,440,587.33,880].forEach((f,i)=>tone(f,f,1.64,.098,'sine',i*.108));
  if(k==='warn')tone(148,249,.39,.12,'triangle');
  if(k==='rage'||k==='hurt'||k==='enemy'){tone(105,32,.51,.37,'triangle');tone(1100,113,.47,.32,'noise')}
  if(['slash','power','dodge','skill'].includes(k))tone(k==='slash'?3100:1500,110,.48,.32,'noise');
  if(k==='skill'||k==='power')tone(140,910,.6,.12,'triangle');
  if(k==='hit'||k==='kill'){tone(155,42,.23,.52);tone(4000,120,.26,.52,'noise');tone(1960,1160,.34,.086)}
  if(k==='kill')tone(786,392,.95,.14);
}
function ambience(){
  if(!opt.sound||!ac||ac.currentTime<nextNote||document.hidden)return;
  let seq=[146.83,220,293.66,329.63,261.63,220,174.61,164.81,130.81,196,246.94,220,146.83,220,174.61,164.81];
  let n=seq[note%16];
  if(note%4===0){tone(n*.5,n*.493,5,.085,'triangle');tone(n*.75,n*.76,4,.045)}
  tone(n,n*.998,2.5,.058);tone(n*2,n*2.01,2.1,.024,'sine',.17);
  note++;nextNote=ac.currentTime+(mode==='play'&&stage===4?.625:1.13);
}
function prefs(){
  write('prefs',opt);
  if(bus)bus.gain.value=opt.sound?opt.volume:0;
  $('[data-do=sound]').innerHTML=icon(opt.sound?'speaker':'muted');
  $('[data-do=sound]').ariaLabel=opt.sound?'关闭声音':'开启声音';
}
function highlight(i,fx=true){
  const list=menu.children;
  if(!list.length)return;
  i=(i+list.length)%list.length;
  if(menuIndex!==i&&fx)sound('menu');
  menuIndex=i;Array.from(list).forEach((b,k)=>b.classList.toggle('active',k===i));
}
function home(){
  resetInput();mode='home';hidePanel();$('#home').hidden=false;$('#hud').hidden=true;$('#injury').style.opacity=0;
  const list=save&&!save.won?[['continue','继续旅程'],['new','新的旅程']]:[['new',save?.won?'再启旅程':'开始游戏']];
  list.push(['book','旅人手记'],['settings','游戏设置']);
  menu.innerHTML=list.map(([action,name])=>'<button class="choice" data-do="'+action+'"><i></i><span>'+name+'</span><i></i></button>').join('');
  Array.from(menu.children).forEach((b,i)=>{
    b.onpointerenter=()=>highlight(i);b.onfocus=()=>highlight(i);
  });highlight(0,false);
}
function showPanel(key,title,html,close=true,wide=false){
  panel=key;modal.hidden=false;
  let sec=modal.firstElementChild;sec.classList.toggle('wide',wide);
  sec.innerHTML=(close?'<button class="close" data-do="back" aria-label="返回">'+icon('close')+'</button>':'')+
    '<h2><i class="rule"></i>'+title+'<i class="rule"></i></h2>'+html;
  sec.scrollTop=0;
}
function hidePanel(){modal.hidden=true;panel='';document.activeElement?.blur()}
const cta=(action,label,primary=false)=>'<button class="cta '+(primary?'primary':'')+'" data-do="'+action+'">'+label+'</button>';
const line=(a,b)=>'<div class="line"><span>'+a+'</span><div>'+b+'</div></div>';
function statsView(r){
  const s=stats(r);
  return '<div class="stats">'+[['等级',r.index+1],['生命',s.maxhp],['攻击',s.atk],['减伤',Math.round(s.reduction*100)+'%'],['灵力',s.maxmp]].map(([k,v])=>'<div><small>'+k+'</small>'+v+'</div>').join('')+'</div>';
}
function pauseMenu(){
  if(!['play','pause'].includes(mode))return;
  resetInput();mode='pause';
  showPanel('pause','旅途暂歇','<p class="story">第'+nums[stage]+'关　'+stages[stage].name+'</p>'+
    cta('back','继续游戏',true)+cta('gear','角色装备')+cta('book','旅人手记')+cta('settings','游戏设置')+cta('leave','返回标题')+
    '<small style="margin-top:14px;text-align:center">已保存至本关入口</small>');
}
function back(){
  if(mode==='home'){hidePanel();return}
  if(mode==='pause'){
    if(panel==='pause'){hidePanel();mode='play';resetInput()}
    else pauseMenu();
  }
}
function showGear(){
  mode='pause';resetInput();let s=stats(run);
  showPanel('gear','守烬人 · 翎',statsView(run)+gear.map(([ic,name],i)=>'<div class="rack"><i>'+icon(ic)+'</i><div><strong>'+name+'　+'+run.eq[i]+'</strong><small>'+['第三击回旋斩，长按攻击可连续挥剑。','抵御伤害，每关补足三瓶药剂。','霜羽风暴消耗 45 灵力，冷却 '+s.cool+' 秒。'][i]+'</small></div></div>').join('')+cta('back','返回'));
}
function book(tab=0){
  const rows=isTouch?[
    ['移动 / 调整视角','左侧摇杆 / 右侧滑动'],['轻击 / 重击','长按单剑 / 点双剑'],['翻滚 / 锁定','奔跑图标 / 准星'],['霜羽风暴 / 恢复','星芒 / 药瓶'],['进入传送门','靠近后点入口提示']
  ]:[['移动 / 转动视角','WASD / 拖动鼠标或 ← →'],['轻击 / 重击','J 或鼠标左键 / K'],['闪避翻滚 / 锁定','空格 / Tab'],['霜羽风暴 / 恢复','Q / E'],['装备 / 暂停 / 过门','I / Esc / F']];
  const tabs='<div class="tabs">'+['战斗操作','敌人图鉴','长夜传说'].map((n,i)=>'<button class="'+(i===tab?'on':'')+'" data-do="tab'+i+'">'+n+'</button>').join('')+'</div>';
  const body=[rows.map(([a,b])=>line(a,b)).join('')+'<p>长按攻击可使出三连斩。绿条是耐力，停止出招即可恢复。命中敌人能补充蓝色灵力。红圈合拢前翻滚可躲避伤害。</p>',
    names.map((name,i)=>'<div class="rack"><i>'+icon(['sword','shield','heavy','skill'][i])+'</i><div><strong>'+kinds[i]+' · '+name+'</strong><small>'+['行动迟缓，当心被围攻。','披甲持盾，用重击打断蓄力。','翼骨燃烧，留意大范围震地。','半血后召来落火，红圈出现时持续移动。'][i]+'</small></div></div>').join(''),
    '<p>王城最后一口钟沉入黑夜，守烬人翎从废墟中醒来。她的发间还别着母亲留下的蓝晶羽饰，那是世间仅存的一点晨光。</p><p>穿过五道门，熄灭无冕之王的蚀日之火。每片净土都会赠予一次锻造机会。带着你的选择，替长夜里的人们找回黎明。</p><p>每关入口自动记录进度。清除全部敌人后，循着蓝色指引进入传送门。</p>'][tab];
  showPanel('book','旅人手记',tabs+body+cta('back','返回'));
}
function settings(){
  const swaps=(k,arr)=>'<div class="swaps">'+arr.map(([v,n])=>'<button class="'+(opt[k]===v?'on':'')+'" data-pref="'+k+'" data-value="'+v+'">'+n+'</button>').join('')+'</div>';
  const range=(k,m,x)=>'<input type="range" min="'+m+'" max="'+x+'" step=".05" aria-label="'+(k==='volume'?'音量':'视角灵敏度')+'" value="'+opt[k]+'" data-range="'+k+'">';
  showPanel('settings','游戏设置',
    line('游戏声音',swaps('sound',[[true,'开启'],[false,'关闭']]))+line('整体音量',range('volume',0,1))+
    line('渲染画质',swaps('quality',[[0,'流畅'],[1,'标准'],[2,'精细']]))+
    line('镜头震动',swaps('shake',[[true,'开启'],[false,'关闭']]))+
    line('视角灵敏度',range('sensitivity',.35,2))+
    cta('back','完成',true));
}
function deathPanel(){
  showPanel('dead','余烬未熄','<p class="story">翎倒在了'+stages[stage].name+'。<br>避开红圈，耐心等候反击的时机。</p>'+cta('retry','重试本关',true)+cta('leave','返回标题'),false);
}
function rewardPanel(){
  showPanel('reward','余烬锻造','<p class="story">'+stages[stage].name+'已净化，选择一件装备强化。</p>'+
    '<div class="options">'+gear.map(([ic,name,tip],i)=>'<button class="relic" data-do="up'+i+'"><i>'+icon(ic)+'</i><strong>'+name+' +'+(run.eq[i]+1)+'</strong><small>'+tip+'</small></button>').join('')+'</div>'+
    statsView(run)+'<small style="text-align:center">选择后升至 '+(stage+2)+' 级，恢复状态并进入'+stages[stage+1].name+'。</small>',false,true);
}
function winPanel(){
  showPanel('won','长夜破晓','<p class="story">第五声钟响，王城重见天光。<br>翎解下发间的蓝羽，把它留在黎明里。</p>'+
    '<div class="stats"><div><small>通过关卡</small>5 / 5</div><div><small>击败敌人</small>'+run.kills+'</div><div><small>战斗用时</small>'+Math.floor(run.time/60)+'分'+Math.floor(run.time%60)+'秒</div></div>'+
    cta('new','再启旅程',true)+cta('leave','返回标题'),false);
}
function failure(err){
  console.error(err);home();showPanel('error','无法启动 3D 画面','<p>请使用支持 WebGL 2 的浏览器，并确认硬件加速已开启。</p>'+cta('back','返回'));
}
function route(k){
  initAudio();sound('menu');
  if(k==='new'&&save&&!save.won)return showPanel('new','新的旅程','<p class="story">现有进度在第'+nums[save.index]+'关。<br>开始新旅程会替换这个存档。</p>'+cta('fresh','确认重新开始',true)+cta('back','取消'));
  if(k==='new'||k==='fresh')start({index:0,eq:[0,0,0],kills:0,time:0});
  if(k==='retry'||k==='continue')start(save);
  if(k==='leave')home();
  if(k==='portal')enterGate();
  if(k==='back')back();
  if(k==='pause')pauseMenu();
  if(k==='gear')showGear();
  if(k==='settings')settings();
  if(k==='book')book();
  if(k.startsWith('tab'))book(+k[3]);
  if(k.startsWith('up')&&mode==='reward'){run.eq[+k[2]]++;run.index++;start(run)}
  if(k==='sound'){opt.sound=!opt.sound;initAudio();prefs();sound('menu')}
  if(k==='screen'){
    try{
      let req=document.fullscreenElement?document.exitFullscreen():game.requestFullscreen();
      req?.catch(()=>toast('当前浏览器未允许全屏'));
    }catch{toast('当前浏览器不支持全屏')}
  }
}
game.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b){if(e.target===modal)back();return}
  if(b.dataset.do)route(b.dataset.do);
  if(b.dataset.pref){
    opt[b.dataset.pref]=JSON.parse(b.dataset.value);prefs();initAudio();resize();settings();sound('menu');
  }
});
game.addEventListener('input',e=>{if(e.target.dataset.range){opt[e.target.dataset.range]=+e.target.value;prefs();initAudio()}});
const bindings={KeyJ:'light',KeyK:'heavy',KeyQ:'skill',KeyE:'heal',Space:'dodge',Tab:'lock'};
addEventListener('keydown',e=>{
  const k=e.code;
  initAudio();
  if(!modal.hidden){
    if(k==='Escape'){back();e.preventDefault()}
    if(k==='KeyI'&&panel==='gear'){hidePanel();mode='play'}
    if(k==='Tab'){
      const nodes=[...modal.querySelectorAll('button,input')];
      let n=nodes.indexOf(document.activeElement);nodes[(n+(e.shiftKey?-1:1)+nodes.length)%nodes.length].focus();e.preventDefault();
    }
    return;
  }
  if(mode==='home'){
    if(['ArrowUp','KeyW','ArrowDown','KeyS'].includes(k)){e.preventDefault();highlight(menuIndex+(['ArrowUp','KeyW'].includes(k)?-1:1))}
    if(k==='Enter'&&!e.repeat){e.preventDefault();menu.children[menuIndex].click()}
    return;
  }
  if(mode!=='play')return;
  if(k==='Escape'){e.preventDefault();pauseMenu();return}
  if(k==='KeyI'){showGear();return}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(bindings[k]||k.startsWith('Arrow')||k==='Enter')e.preventDefault();
  keys[k]=true;
  if(['KeyW','KeyA','KeyS','KeyD'].includes(k))awake=true;
  if(e.repeat)return;
  if(bindings[k]){doAction(bindings[k]);if(k==='KeyJ')held=true}
  if(k==='KeyF'||k==='Enter')enterGate();
});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyJ')held=false});
game.addEventListener('contextmenu',e=>e.preventDefault());
function walkInput(e){
  const rect=$('#walk').getBoundingClientRect(),x=e.clientX-rect.x-rect.width/2,y=e.clientY-rect.y-rect.height/2;
  const mag=max(rect.width*.39,hypot(x,y));joy={x:x/mag,y:y/mag};awake=true;
  $('#stick').style.transform='translate('+joy.x*78+'%,'+joy.y*78+'%)';
}
game.addEventListener('pointerdown',e=>{
  initAudio();
  if(mode!=='play')return;
  let btn=e.target.closest('button'),touch=e.pointerType!=='mouse';
  let rec={x:e.clientX,y:e.clientY,kind:'look',click:false};
  if(btn){
    if(!btn.classList.contains('action'))return;
    rec.kind=btn.id;doAction(rec.kind);
    if(rec.kind==='light')held=true;
  }else if(touch&&e.clientX<innerWidth*.42&&e.clientY>innerHeight*.47){
    rec.kind='walk';walkInput(e);
  }else if(!touch&&e.button===0)rec.click=true;
  if(touch)game.classList.add('mob');
  touches.set(e.pointerId,rec);game.setPointerCapture(e.pointerId);e.preventDefault();
});
game.addEventListener('pointermove',e=>{
  const rec=touches.get(e.pointerId);if(!rec||mode!=='play')return;
  if(rec.kind==='walk')walkInput(e);
  if(rec.kind!=='look')return;
  const dx=e.clientX-rec.x,dy=e.clientY-rec.y;
  if(rec.click&&abs(dx)+abs(dy)<4)return;
  rec.click=false;gateFocus=0;
  yaw-=dx*.006*opt.sensitivity;pitch=clamp(pitch+dy*.004*opt.sensitivity,.03,.92);rec.x=e.clientX;rec.y=e.clientY;lock=null;
});
function endTouch(e){
  const rec=touches.get(e.pointerId);if(!rec)return;
  if(rec.click&&e.type==='pointerup')doAction('light');
  if(rec.kind==='walk'){joy.x=joy.y=0;$('#stick').style.transform=''}
  if(rec.kind==='light')held=false;
  touches.delete(e.pointerId);
}
for(let k of ['pointerup','pointercancel','lostpointercapture'])game.addEventListener(k,endTouch);
game.addEventListener('wheel',e=>{if(mode==='play')zoom=clamp(zoom+e.deltaY*.005,3.9,8.8)});
addEventListener('blur',()=>{if(mode==='play')pauseMenu()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(mode==='play')pauseMenu();ac?.suspend().catch(()=>{})}
  else if(ac&&opt.sound)ac.resume().catch(()=>{});
});
const motes=$('#motes'),ctx=motes.getContext('2d'),sparks=Array.from({length:82},()=>[Math.random(),Math.random(),.5+Math.random()*1.55,Math.random()*5]);
function size(){motes.width=innerWidth;motes.height=innerHeight;resize()}
function ash(t){
  ctx.clearRect(0,0,innerWidth,innerHeight);ctx.shadowBlur=8;ctx.shadowColor='#ff8432';
  for(let [x,y,r,i] of sparks){
    let u=x*innerWidth+sin(t*.42+i)*22,v=(y*innerHeight+innerHeight-(t*(r+1)*6)%innerHeight)%innerHeight;
    ctx.fillStyle='rgba(255,155,75,'+(.42+.36*sin(i*9+t*2))*clamp(v/innerHeight+.21,0,1)+')';
    ctx.beginPath();ctx.ellipse(u,v,r*.65,r*1.45,.79,0,TAU);ctx.fill();
  }
}
let previous=0;
function tick(ms){
  let dt=clamp((ms-previous)*.001,0,.12);previous=ms;
  if(mode==='home')ash(ms*.001);
  if(mode==='play'){
    for(let left=dt;left>0;left-=1/60)update(min(left,1/60));
    if(mode==='play')renderFrame(dt);
  }
  ambience();requestAnimationFrame(tick);
}
addEventListener('resize',size);size();prefs();home();requestAnimationFrame(tick);
