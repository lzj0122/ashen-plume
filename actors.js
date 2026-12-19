'use strict';
const gold=0xb99053,night=0x172033,silver=0x91a8bc,ebony=0x13121d,cerulean=0x48cfff;
const faceMap=tex(768,(c,w)=>{
  c.fillStyle='#ffcebb';c.fillRect(0,0,w,w);c.translate(576,379);c.scale(1.04,1.29);
  for(let s of [-1,1]){
    c.save();c.scale(s,1);
    let g=c.createRadialGradient(61,63,1,61,63,40);g.addColorStop(0,'#ed8c82ac');g.addColorStop(1,'#ffb8b300');c.fillStyle=g;c.fillRect(18,18,94,90);
    c.beginPath();c.moveTo(17,23);c.quadraticCurveTo(36,-14,74,7);c.quadraticCurveTo(64,64,17,23);c.fillStyle='#fffaf5';c.fill();
    c.save();c.clip();let eye=c.createLinearGradient(0,2,0,43);eye.addColorStop(0,'#1c0d18');eye.addColorStop(.7,'#8a4540');eye.addColorStop(1,'#f6aa79');
    c.fillStyle=eye;c.beginPath();c.ellipse(43,17,18,28,0,0,TAU);c.fill();
    c.fillStyle='#291421';c.beginPath();c.ellipse(43,16,9,17,0,0,TAU);c.fill();
    c.fillStyle='#fff';c.beginPath();c.arc(35,9,5,0,TAU);c.arc(53,29,2.7,0,TAU);c.fill();c.restore();
    c.fillStyle='#1f131c';c.beginPath();c.moveTo(15,25);c.quadraticCurveTo(31,-16,69,1);c.lineTo(82,-4);c.lineTo(70,16);c.quadraticCurveTo(39,-4,15,25);c.fill();
    c.strokeStyle='#39212b';c.lineWidth=4;c.beginPath();c.moveTo(19,-21);c.quadraticCurveTo(51,-45,71,-36);c.stroke();
    c.restore();
  }
  c.strokeStyle='#b36062';c.lineWidth=3;c.beginPath();c.moveTo(-13,86);c.quadraticCurveTo(0,83,13,86);c.stroke();
  c.fillStyle='#ca7d71';c.beginPath();c.ellipse(0,59,2,4,0,0,TAU);c.fill();
});
const shadowMap=tex(128,c=>{
  let g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#000000eb');g.addColorStop(.48,'#02040aaa');g.addColorStop(1,'#02030700');c.fillStyle=g;c.fillRect(0,0,128,128);
});
// 带中脊的弧形羽片，可用于披风、鬓发和翼骨。
function plume(p,col,a,b,bend,w,k='plain',axis=V(1,0,0)){
  let g=new T.BufferGeometry(),points=[],idx=[];
  for(let i=0;i<=6;i++){
    let t=i/6,mid=a.clone().lerp(b,t).addScaledVector(bend,sin(PI*t)),r=w*(.42*(1-t)+sin(PI*t)*.78);
    let n=axis.clone().cross(b.clone().sub(a)).normalize();
    for(let j=-1;j<=1;j++){
      let v=mid.clone().addScaledVector(axis,r*j).addScaledVector(n,j===0?.32*r:0);
      points.push(v.x,v.y,v.z);
    }
    if(i)for(let j=0;j<2;j++){let m=i*3+j;idx.push(m-3,m-2,m,m,m-2,m+1)}
  }
  g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();
  part(p,g,col,0,0,0,1,1,1,k);
}
function heroineHead(p){
  let h=group(p,0,.811,-.048);
  mesh(h,new T.SphereGeometry(.253,36,32),new T.MeshPhongMaterial({map:faceMap,specular:0x190e0c,emissive:0x432626}),0,0,-.029).scale.set(1,1.14,1);
  orb(h,0x241f2a,0,.074,.062,.291,.279,.265);
  for(let i=-5;i<=5;i++){
    let a=i*.222;
    plume(h,[0x251d27,0x1f1a25,0x302636][abs(i)%3],V(.11*sin(a),.319,-.005),V(sin(a)*.286-.034,abs(i)>3?-.09:.054-.036*cos(i*2.1),-.293*cos(a)),V(.055*sin(a+.39),.03,-.07*cos(a)),.061,'plain',V(cos(a),0,sin(a)));
  }
  for(let i=0;i<21;i++){
    let a=1.11+i*(TAU-2.22)/20;
    let rad=.28+.029*sin(i*3.42);
    let col=[0x17151f,0x2b242e,0x221e2c,0x362c33][i%4];
    plume(h,col,V(.04*sin(a),.334,.03-.04*cos(a)),V(rad*sin(a),-.248-.091*cos(i*2.5),.076-(rad+.02)*cos(a)),V(.152*sin(a),.005,-.16*cos(a)),.082,'plain',V(cos(a),0,sin(a)));
  }
  for(let s of [-1,1]){
    plume(h,0x281f2b,V(.225*s,.189,-.072),V(.214*s,-.313,-.177),V(.06*s,0,-.05),.069);
    gem(h,gold,.26*s,-.13,-.021,.028,.081,.027,'metal');
  }
  for(let i=0;i<8;i++){
    let a=i*PI/4;
    gem(h,i%2?0x2a74ef:0x74dbff,.309,.06+.075*sin(a),-.075+.076*cos(a),.041,.04,i%2?.09:.125,'glow').rotation.x=-a;
  }
  gem(h,0xeaffff,.341,.06,-.074,.045,.061,.049,'glow');glow(h,.34,.07,-.11,cerulean,.52,.44);
  batch(h);return h;
}
function blade(arm,tier){
  let good=tier<0,boss=tier===3,dem=tier>=2;
  const s=group(arm,0,-.561,-.02);
  s.rotation.x=-PI/2;
  const edge=good?0xcceafa:dem?0xe3934a:0x89929a,shine=good?cerulean:dem?0xff580c:0xa64026;
  const length=good?1.29:boss?1.59:1.11,w=good?.086:dem?.18:.106;
  cyl(s,ebony,0,0,0,.034,.49,1,8);
  for(let y of [-.22,.16,.22])cyl(s,gold,0,y,0,.053,.058,1,8,'metal');
  gem(s,shine,0,-.264,0,.053,.08,.053,'glow');
  for(let d of [-1,1]){
    pole(s,gold,V(0,.21,0),V(d*.24,.16,0),.069,.38,6,'metal');
    pole(s,gold,V(d*.22,.16,0),V(d*.32,.235,0),.037,.02,6,'metal');
    pole(s,edge,V(d*w*.8,.24,0),V(d*w*.63,length,0),.022,.53,5,'metal');
    pole(s,edge,V(d*w*.63,length,0),V(0,length+.31,0),.012,0,4,'metal');
    if(dem)for(let j=0;j<4;j++)pole(s,0x342130,V(d*.09,.31+j*.18,0),V(d*.24,.18+j*.18,0),.06,.02,5);
  }
  gem(s,gold,0,.23,0,.108,.184,.067,'metal');
  gem(s,shine,0,.235,0,.067,.08,.088,'glow');
  const steel=good?0x587ca3:0x322538;
  cyl(s,steel,0,(length+.22)*.5,0,w,length-.22,.8,4,'metal').scale.z=.038;
  cyl(s,steel,0,length+.155,0,w*.8,.31,0,4,'metal').scale.z=.031;
  for(let d of [-1,1]){
    pole(s,shine,V(0,.32,d*.04),V(0,length+.18,d*.02),.014,.31,4,'glow');
    for(let i=0;i<4;i++)gem(s,shine,0,.46+i*.15,d*.035,.026,.052,.008,'glow');
  }
  batch(s);return s;
}
function makeActor(tier,x,z){
  const good=tier<0,boss=tier===3,dem=tier>=2,armor=good?0x293648:dem?0x382232:0x4a4650;
  const trim=good||boss?gold:tier===0?0x736252:0xac6934,accent=good?cerulean:boss?0xffcd51:0xff471f;
  const scale=good?1:[.96,1.17,1.41,1.98][tier];
  let root=group(scene,x,0,z),pivot=group(root,0,.9,0),body=group(pivot),cape=group(body,0,.46,.146);
  root.scale.setScalar(scale);
  const shadow=mesh(root,new T.PlaneGeometry(2.1,1.6),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}),0,.036,0);
  shadow.rotation.x=-PI/2;
  const a={root,pivot,body,cape,tier,scale,arms:[],legs:[],walk:0,step:0,flash:0,sword:null,dead:0,action:null,dx:0,dz:0};
  const c=cyl(body,armor,0,.29,0,.184,.51,1.52,12,'metal');c.scale.z=.135;
  orb(body,armor,0,.392,0,.293,.214,.203,'metal');
  cyl(body,night,0,.072,0,.214,.185,.9,12);
  for(let i=0;i<3;i++)cyl(body,i===1?ebony:trim,0,.086-i*.046,0,.224,.048,1,12,'metal').scale.z=.195;
  cyl(body,night,0,-.073,0,.32,.25,.65,12).scale.z=.252;
  cyl(body,trim,0,-.197,0,.326,.02,1,12,'metal').scale.z=.251;
  for(let y of [.24,.32,.4])for(let s of [-1,1])pole(body,trim,V(0,y-.07,-.205),V(.2*s,y+.035,-.093),.014,.75,5,'metal');
  gem(body,accent,0,.41,-.212,.067,.119,.043,'glow');
  gem(body,trim,0,.033,-.208,.086,.076,.028,'metal');
  let fur=good?0xeee1c9:dem?0x691d25:0x3d1d24;
  for(let i=0;i<19;i++){
    const t=i*TAU/19;
    orb(body,fur,.26*sin(t),.53+.024*cos(t),.186*cos(t),.107,.09,.082);
    gem(body,fur,.327*sin(t),.504,.238*cos(t),.074,good?.088:.124,.071).rotation.x=.71*cos(t);
  }
  // 披风的两排飞羽和背部金色纹章。
  for(let layer=0;layer<3;layer++)for(let i=-5;i<=5;i++){
    let q=i/5,len=(good?1.17:1.09)-layer*.23-abs(q)*.27+.08*sin(i*8);
    let edge=.51-layer*.047;
    plume(cape,[0x111625,0x1c2535,0x273041,0x161d29][(i+6+layer)%4],V(q*.27,.02,.01),V(q*edge,-len,.26+layer*.048-.15*q*q),V(.048*q,.02,.146),.083);
  }
  for(let s of [-1,1]){
    for(let i=0;i<3;i++)plume(cape,trim,V(0,-.36-.05*i,.362),V(s*(.224-i*.045),-.15-i*.109,.295),V(0,-.006,.045),.018,'metal');
    plume(cape,good?0x942639:0x4b1827,V(s*.18,-.34,.32),V(s*.37,-1.18,.52),V(-s*.07,.05,.06),.055);
  }
  gem(cape,trim,0,-.318,.35,.079,.169,.037,'metal');gem(cape,accent,0,-.317,.388,.043,.103,.022,'glow');
  if(good){
    a.head=heroineHead(body);
  }else{
    const h=group(body,0,.742,0);a.head=h;
    cyl(h,ebony,0,-.025,0,.177,.37,1.29,9);
    orb(h,armor,0,.059,.015,.249,.23,.237,'metal');
    cyl(h,armor,0,.207,0,.234,.17,.05,8,'metal');
    for(let s of [-1,1]){
      gem(h,accent,s*.084,-.009,-.209,.094,.023,.029,'glow').rotation.z=s*.17;
      gem(h,armor,s*.16,-.084,-.152,.08,.195,.075,'metal').rotation.z=.21*s;
      pole(h,trim,V(0,.018,-.235),V(.218*s,.092,-.148),.023,1,6,'metal');
      if(tier>0){
        const m=V(s*.365,.24,.001);
        pole(h,trim,V(s*.16,.065,0),m,.098,.68,6,'metal');
        pole(h,dem?0x251625:trim,m,V(s*.395,.53,-.086),.068,.04,6);
      }
    }
    if(boss)for(let i=-2;i<=2;i++)gem(h,trim,i*.09,.265,-.159,.057,.36-.07*abs(i),.091,'metal');
    gem(h,trim,0,.026,-.222,.034,.232,.037,'metal');
    glow(h,0,0,-.25,accent,.59,.56);batch(h);
  }
  for(let s of [-1,1]){
    let leg=group(pivot,s*.143,-.062,0);
    let shin=group(leg,0,-.391,0);
    a.legs.push({leg,shin});
    cyl(leg,ebony,0,-.196,0,.098,.413,1.24,9);
    cyl(shin,armor,0,-.176,0,.07,.37,1.46,9,'metal');
    gem(shin,armor,0,-.009,-.078,.123,.151,.081,'metal');
    cyl(shin,trim,0,-.045,0,.115,.034,1,10,'metal');
    orb(shin,0x181926,0,-.367,-.054,.105,.084,.184);
    box(shin,trim,0,-.414,-.067,.177,.049,.273,'metal');
    batch(leg);batch(shin);
    let arm=group(body,s*.315,.433,0);
    a.arms.push(arm);
    let pauldron=dem?.228:.156;
    orb(arm,armor,.018*s,0,0,pauldron,.132,.173,'metal');
    for(let i=0;i<2;i++){
      cyl(arm,armor,.027*s,-.051-i*.061,0,pauldron,.089,.83,9,'metal');
      cyl(arm,trim,.027*s,-.087-i*.061,0,pauldron,.023,1,9,'metal');
    }
    cyl(arm,ebony,0,-.214,0,.088,.279,1,9);
    cyl(arm,armor,0,-.397,0,.084,.215,1.26,8,'metal');
    cyl(arm,trim,0,-.32,0,.109,.041,1,8,'metal');
    orb(arm,night,0,-.537,0,.091,.101,.09);
    if(s===1)a.sword=blade(arm,tier);
    if(dem)for(let i=0;i<3;i++)pole(arm,trim,V(.13*s,0,.09*i-.09),V(.33*s,.34,.14*i-.12),.062,.02,5,'metal');
    if(tier===1&&s===-1){
      cyl(arm,trim,0,-.41,-.16,.318,.09,1,8,'metal').rotation.x=PI/2;
      cyl(arm,night,0,-.41,-.221,.28,.07,1,8,'metal').rotation.x=PI/2;
      gem(arm,accent,0,-.413,-.268,.058,.189,.03,'glow');
    }
    batch(arm);
    if(dem){
      let wing=group(body,.19*s,.43,.19);
      for(let i=0;i<9;i++){
        let f=i/9;
        plume(wing,i%2?0x281827:0x401e2c,V(0,0,0),V(s*(1.39-.65*f),.74-f*1.73,.59),V(s*.04,.26+.22*f,.01),.157,'metal',V(.38*s,1,0));
      }
      pole(wing,trim,V(),V(1.34*s,.83,.59),.077,.04,5,'metal');batch(wing);
      if(!boss)wing.scale.setScalar(.6);
      (a.wings??=[]).push(wing);
    }
  }
  batch(cape);batch(body);
  return a;
}
function animateActor(a,dt,t){
  const {pivot,body,cape,arms,legs,head,action}=a;
  const v=a.walk=lerp(a.walk,min(1,hypot(a.dx,a.dz)/2.5),min(1,dt*11));
  a.step+=dt*(a.tier<0?12:8)*(.5+v*.5);
  const b=sin(a.step),breath=sin(2.5*t+a.scale);
  const swing=action&&action.kind!=='dodge',f=action?min(1,action.time/action.duration):0;
  pivot.position.y=.9+abs(b)*.053*v+.014*breath;
  pivot.rotation.x=0;
  body.rotation.set(-.14*v,.14*b*v,0);head.rotation.y=-body.rotation.y*.53;
  cape.rotation.x=-.08-v*.48-.06*sin(t*4.2);cape.rotation.z=.054*sin(t*3.2);
  if(a.wings)for(let i=0;i<2;i++)a.wings[i].rotation.y=(i?1:-1)*(.07+.24*breath);
  for(let i=0;i<2;i++){
    let s=i?1:-1;
    legs[i].leg.rotation.x=s*b*.79*v+.084;
    legs[i].shin.rotation.x=-.14-max(0,s*cos(a.step))*.99*v;
    arms[i].rotation.set(i?.27-b*.27*v:.17+b*.54*v,0,s*(.16+.06*v),'YXZ');
  }
  a.sword.rotation.set(-2.28,.11,a.tier<0?-1.02:-.68,'YXZ');
  if(a.stun>0)body.rotation.x=.32;
  if(swing){
    const {kind,wind,duration,time}=action;
    let reverse=action.alt?-1:1,heavy=kind==='heavy'||kind==='slam',charge=min(1,time/wind);
    let strike=clamp((time-wind*.74)/(.31*duration),0,1);strike=strike*strike*(3-2*strike);
    let lift=min(1,charge*3,(1-f)*3);
    body.rotation.y=(-.85+strike*1.7)*reverse*lift;
    body.rotation.x=(.18-.56*strike)*lift;
    arms[1].rotation.x=.28+lift*(heavy?2.5-2.04*strike:1.12-.38*strike);
    arms[1].rotation.y=(-.92+1.72*strike)*reverse*lift;
    arms[1].rotation.z=lift*(heavy?.3:.51);
    arms[0].rotation.x=heavy?arms[1].rotation.x*.8:-.44*lift;
    a.sword.rotation.x=-2.67+lift*.26;a.sword.rotation.z=.18;
    if(kind==='skill')body.rotation.y+=TAU*f;
  }else if(action){
    pivot.rotation.x=-TAU*f;
    pivot.position.y=.87+.25*sin(f*PI);
    for(let l of legs){l.leg.rotation.x=1.24;l.shin.rotation.x=-1.72}
    arms[1].rotation.x=.9;
  }
  if(a.dead){
    pivot.position.y=.9-a.dead*1.5;pivot.rotation.x=-a.dead*2.6;
    a.root.scale.setScalar(a.scale*max(.01,1-a.dead*.93));
  }
}
