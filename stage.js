'use strict';
const T=THREE, TAU=Math.PI*2, PI=Math.PI, {sin,cos,min,max,abs,sqrt,hypot,atan2}=Math;
const clamp=(x,a,b)=>max(a,min(x,b)), lerp=(a,b,t)=>a+(b-a)*t;
const $=s=>document.querySelector(s);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const stages=[
  {name:'沉钟庭院',sky:0x101e38,haze:0x637e9c,sun:0xcce4ff,rock:0x3e4556,fire:0xff8742, foes:[0,0,0]},
  {name:'枯烬林地',sky:0x220f23,haze:0xad6552,sun:0xffcc89,rock:0x46363b,fire:0xff6124,foes:[0,0,1,0,0]},
  {name:'霜骨古桥',sky:0x162a46,haze:0xa2c9d9,sun:0xe4ffff,rock:0x586679,fire:0x57dfff,foes:[1,0,0,2,0]},
  {name:'紫夜圣堂',sky:0x180e30,haze:0x775e96,sun:0xf1c1ff,rock:0x382c48,fire:0xd077ff,foes:[0,1,0,2,1,2]},
  {name:'蚀日王座',sky:0x200e18,haze:0xb54a37,sun:0xff7930,rock:0x432a2f,fire:0xff541e,foes:[3]}
];
const kinds=['普通','精英','恶魔','首领'];
const names=['失魂卫兵','残誓骑士','狱火魔','无冕之王 · 莫砺'];
const nums=['一','二','三','四','五'];
let renderer,camera,scene,hero,stage,zone,random,sky,portal,seal,flames=[],dust,arenaRadius=17,gateZ=-15.7;
let yaw=0,pitch=.32,zoom=5.6,quake=0;
function seed(n){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
function group(parent,x=0,y=0,z=0){
  const o=new T.Group(); parent.add(o);o.position.set(x,y,z);return o;
}
function mesh(p,geo,m,x=0,y=0,z=0){
  const o=new T.Mesh(geo,m);p.add(o);o.position.set(x,y,z);return o;
}
function tex(size,draw){
  const c=document.createElement('canvas');c.width=c.height=size;
  draw(c.getContext('2d'),size);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
}
const glowMap=tex(128,c=>{
  let g=c.createRadialGradient(64,64,0,64,64,64);
  for(const [t,a] of [[0,1],[.12,.77],[.34,.34],[.6,.12],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,128,128);
});
const fireMap=tex(256,c=>{
  let rng=seed(745);
  c.globalCompositeOperation='lighter';
  for(let n=0;n<110;n++){
    let x=127+(rng()-.5)*123,top=195-rng()*(204-abs(x-127)*1.6);
    let g=c.createLinearGradient(0,245,0,top);
    g.addColorStop(0,'#ffffff13');g.addColorStop(.7,'#ffffef18');g.addColorStop(1,'#ffffef10');
    c.fillStyle=g;c.beginPath();c.moveTo(x-20,235);
    c.bezierCurveTo(x-34,180,x+35,top+47,x+12,top);
    c.bezierCurveTo(x+56,top+34,x+2,180,x+20,235);c.fill();
  }
});
const mistMap=tex(256,c=>{
  let rng=seed(938);
  for(let i=0;i<250;i++){
    const x=128+(rng()-.5)*165,y=128+(rng()-.5)*104,r=12+rng()*35,g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#ffffff18');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
});
const stone=tex(512,(c,w)=>{
  let r=seed(124),d=c.createImageData(w,w);
  for(let y=0;y<w;y++)for(let x=0;x<w;x++){
    let k=(y*w+x)*4,g=190+r()*60+sin(x*.1+sin(y*.09)*2)*9+cos(y*.32+x*.03)*5+sin((x+y)*.037)*9;
    d.data.set([g,g,g,255],k)
  }
  c.putImageData(d,0,0);
  for(let i=0;i<3600;i++){
    c.fillStyle=r()<.5?'#06101b30':'#ffffff27';c.fillRect(w*r(),w*r(),r()*6,r()*2);
  }
  for(let i=0;i<17;i++){
    let x=r()*w,y=r()*w;c.beginPath();c.moveTo(x,y);
    for(let j=0;j<18;j++)c.lineTo(x+=r()*14-4,y+=r()*21-10);
    c.strokeStyle='#23212d60';c.lineWidth=r()*2;c.stroke();
  }
});
stone.wrapS=stone.wrapT=T.RepeatWrapping;
const materials={
 rock:new T.MeshPhongMaterial({map:stone,bumpMap:stone,bumpScale:.018,vertexColors:true,shininess:8,specular:0x171624}),
 plain:new T.MeshPhongMaterial({vertexColors:true,specular:0x15121c,shininess:16,side:T.DoubleSide}),
 metal:new T.MeshPhongMaterial({vertexColors:true,specular:0x888ba7,shininess:29,side:T.DoubleSide}),
 glow:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
};
const shapes={box:new T.BoxGeometry(),orb:new T.SphereGeometry(1,12,9),gem:new T.OctahedronGeometry(1),rock:new T.DodecahedronGeometry(1)};
const cylinder=(ratio=1,sides=10)=>shapes['c'+ratio+'_'+sides]??=new T.CylinderGeometry(ratio,1,1,sides);
function part(p,geo,col,x,y,z,w,h,d,kind='plain'){
  const m=mesh(p,geo,materials[kind],x,y,z);m.scale.set(w,h,d);m.tint=new T.Color(col);return m;
}
const box=(p,col,x,y,z,w,h,d,k)=>part(p,shapes.box,col,x,y,z,w,h,d,k);
const orb=(p,col,x,y,z,w,h,d,k)=>part(p,shapes.orb,col,x,y,z,w,h,d,k);
const gem=(p,col,x,y,z,w,h,d,k)=>part(p,shapes.gem,col,x,y,z,w,h,d,k);
const cyl=(p,col,x,y,z,r,h,ratio=1,n=10,k)=>part(p,cylinder(ratio,n),col,x,y,z,r,h,r,k);
function pole(p,col,a,b,r,top=.8,n=8,k){
  const v=b.clone().sub(a),o=cyl(p,col,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,r,v.length(),top,n,k);
  o.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return o;
}
// 按材质合并静态顶点，保留骨骼关节的独立变换。
function batch(parent){
  const bins={};
  for(const m of [...parent.children]){
    if(!m.tint)continue;
    const k=m.material.uuid,b=bins[k]??={mat:m.material,pos:[],norm:[],uv:[],color:[],idx:[]};
    m.updateMatrix();
    const g=m.geometry,{position,normal,uv}=g.attributes,normalM=new T.Matrix3().getNormalMatrix(m.matrix);
    const offset=b.pos.length/3,vec=V();
    for(let j=0;j<position.count;j++){
      vec.fromBufferAttribute(position,j).applyMatrix4(m.matrix);
      b.pos.push(vec.x,vec.y,vec.z);
      vec.fromBufferAttribute(normal,j).applyNormalMatrix(normalM);
      b.norm.push(vec.x,vec.y,vec.z);
      b.uv.push(uv?.getX(j)||0,uv?.getY(j)||0);
      b.color.push(m.tint.r,m.tint.g,m.tint.b);
    }
    if(g.index)for(let j=0;j<g.index.count;j++) b.idx.push(offset+g.index.getX(j));
    else for(let j=0;j<position.count;j++)b.idx.push(offset+j);
    parent.remove(m);
  }
  for(const b of Object.values(bins)){
    const g=new T.BufferGeometry();
    for(const [key,data,size] of [['position',b.pos,3],['normal',b.norm,3],['uv',b.uv,2],['color',b.color,3]])g.setAttribute(key,new T.Float32BufferAttribute(data,size));
    g.setIndex(b.idx);mesh(parent,g,b.mat);
  }
  return parent;
}
function glow(p,x,y,z,color,size,opacity=.7){
  const o=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}));
  p.add(o);o.position.set(x,y,z);o.scale.set(size,size,1);return o;
}
function ring(p,r,width,col,y=0,opacity=.8,n=90){
  const o=mesh(p,new T.RingGeometry(r-width,r,n),new T.MeshBasicMaterial({color:col,opacity,transparent:true,side:T.DoubleSide,depthWrite:false}),0,y,0);
  o.rotation.x=-PI/2;return o;
}
function disposeTree(root){
  if(!root)return;
  root.traverse(o=>{
    if(o.geometry&&!o.isSprite&&!Object.values(shapes).includes(o.geometry))o.geometry.dispose();
    if(o.material&&!Object.values(materials).includes(o.material)){
      if(o.material.map?.userData.unique)o.material.map.dispose();
      o.material.dispose();
    }
  });
  root.removeFromParent();
}
function resize(){
  if(!renderer)return;
  const w=innerWidth,h=innerHeight;
  const pixels=[720,1100,1660][opt.quality];
  renderer.setPixelRatio(min(devicePixelRatio||1,pixels/min(w,h),Math.sqrt(pixels*pixels*1.65/(w*h)),opt.quality===0?.9:1.8));
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w<h?66:55;camera.updateProjectionMatrix();
}
function init3D(){
  if(renderer)return;
  renderer=new T.WebGLRenderer({canvas:$('#world'),antialias:true,alpha:false,powerPreference:'high-performance'});
  camera=new T.PerspectiveCamera(55,1,.055,175);
  resize();
}
function skyDome(s){
  const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    uniforms:{high:{value:new T.Color(s.sky)},low:{value:new T.Color(s.haze)},sun:{value:new T.Color(s.sun)},eclipse:{value:stage===4?1:0}},
    vertexShader:`varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 high,low,sun; uniform float eclipse; varying vec3 dir;
    float hash(vec2 v){return fract(sin(dot(v, vec2(13.7,91.7)))*413.345);}
    float noise(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);vec2 i=floor(p);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
    float fbm(vec2 p){return .55*noise(p)+.26*noise(p*2.2)+.13*noise(p*4.6)+.06*noise(p*9.);}
    void main(){
      vec3 v=normalize(dir);
      float d=distance(v,normalize(vec3(.29,.235,-1.)));
      float m=1.-smoothstep(.093,.096,d);
      vec3 col=mix(low,high,smoothstep(-.05,.51,v.y));
      col+=sun*(.56*exp(-6.*d)+.22*exp(-15.*d)+1.6*exp(-210.*abs(d-.093)));
      vec2 a=vec2(v.x+v.z*1.5,v.y*2.8)*6.;
      float n=fbm(a+fbm(a*1.5)*1.4);
      col=mix(col,mix(sun*(1.8-.95*fbm(v.xy*48.)),high*.23,eclipse),m);
      col=mix(col,mix(low,high,n),smoothstep(.43,.83,n)*.88);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`});
  sky=mesh(scene,new T.SphereGeometry(125,40,24),mat);
}
function ground(){
  const bridge=stage===2;
  const tile=tex(1024,(c,w)=>{
    c.fillStyle='#151821';c.fillRect(0,0,w,w);
    for(let j=0;j<8;j++)for(let i=-1;i<7;i++){
      let x=i*171+(j%2)*85,y=j*128,b=95+random()*46;
      c.fillStyle='rgb('+b+','+(b+4)+','+(b+11)+')';
      c.beginPath();c.roundRect(x+1,y+1,169,126,random()*9);c.fill();
      c.strokeStyle='#fcfcff68';c.stroke();
      c.globalCompositeOperation='multiply';c.drawImage(stone.image,x,y,171,128);c.globalCompositeOperation='source-over';
      for(let l=0;l<2;l++){
        c.beginPath();c.moveTo(x+random()*170,y);
        for(let h=1;h<7;h++)c.lineTo(x+80+random()*55,y+random()*h*18);
        c.strokeStyle='#0b0d1618';c.stroke();
      }
    }
  });
  tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.repeat.set(bridge?3:6,6);tile.userData.unique=true;tile.anisotropy=4;
  const mat=new T.MeshPhongMaterial({map:tile,bumpMap:tile,bumpScale:.065,color:[0xa3a0a5,0x95694c,0xf3ffff,0x72608a,0x614844][stage],specular:0x52525e,shininess:14});
  let floor=mesh(scene,bridge?new T.PlaneGeometry(19.2,39.2):new T.CircleGeometry(19.6,100),mat);
  floor.rotation.x=-PI/2;
  const ink=stage===4?0xff713a:stage===3?0xe79eff:0xb99660;
  const circles=[[3.8,4,4.4,10,10.13,16.9,17.1],[16.99],[],[4.4,4.6,10,10.13,16.9,17.1],[4,10.13,16.9]][stage];
  for(let r of circles)ring(scene,r,.025,ink,.011,.52);
  for(let i=0;i<96&&!bridge&&stage!==1;i++){
    let a=i*TAU/96,r=i%3===0?10.38:4.19;
    gem(zone,ink,sin(a)*r,.012,cos(a)*r,.047,.008,i%4?.13:.22,'metal').rotation.y=a;
    if(i%3===0)box(zone,ink,sin(a)*16.69,.01,cos(a)*16.69,.03,.01,.48,'metal').rotation.y=a;
  }
  for(let i=0;i<1150;i++){
    const a=random()*TAU,r=sqrt(random())*19.1,sz=.012+random()**3*(r>16?.44:.09);
    if(bridge&&abs(r*sin(a))>9)continue;
    part(zone,shapes.gem,stage===2?0xc7dfe3:random()>.7?0x877154:0x434044,r*sin(a),.01,r*cos(a),sz*1.15,sz*.55,sz*.68,'rock').rotation.y=random()*PI;
  }
  // 墙脚碎石和草丛，场地中央留足闪避空间。
  for(let i=0;i<(stage===1?360:99);i++){
    let a=random()*TAU,r=12+random()*6.3,x=r*sin(a),z=r*cos(a);
    if(bridge&&abs(x)>9)continue;
    if(stage===1){let l=random()*.7+.28;x*=l;z*=l}
    for(let j=0;j<13;j++){
      let h=.1+random()*.39,t=random()*TAU;
      gem(zone,stage===2?0x567689:stage===1?0x843527:0x514440,x+sin(t)*random(),h*.4,z+cos(t)*random(),.035,h*.57,.024).rotation.z=sin(t)*.71;
    }
  }
  if(bridge){
    for(let side of [-1,1]){
      box(zone,0x495465,9.2*side,-.9,0,.82,2.48,39,'rock');
      for(let j=-9;j<=9;j++){
        let x=9.2*side,z=j*2;
        box(zone,0xbed1e2,x,.36,z,.89,.18,1.98,'rock');
        box(zone,0x4f6175,x*.33,.012,z,.096,.012,2,'metal');
        if(j%3===0){
          box(zone,0x889baa,x,.5,z,.93,1,.89,'rock');
          gem(zone,0x91e9ff,x,1.3,z,.235,.62,.235,'glow');glow(scene,x,1.3,z,0x8edfff,2.1);
        }
      }
    }
  }
  if(stage===4){
    for(let i=0;i<23;i++){
      let a=random()*TAU,x=16.8*sin(a),z=16.8*cos(a),c=0xff7234;
      for(let j=0;j<21;j++){
        let x2=x-sin(a)*.55+random()-.5,z2=z-cos(a)*.55+random()-.5;
        pole(zone,c,V(x,.006,z),V(x2,.006,z2),.047-j*.002,.75,4,'glow');
        x=x2;z=z2;
      }
    }
  }
  if(stage===3){
    for(let i=0;i<8;i++){
      let a=i*PI/4;
      box(zone,ink,0,.018,0,.034,.011,19,'glow').rotation.y=a;
      for(let side of [-1,1])box(zone,ink,sin(a)*6.9,.019,cos(a)*6.9,.032,.01,13.8,'glow').rotation.y=a+PI/2+side*.01;
    }
  }
}
function arch(p,x,y,z,rad,height,col,thick=.36){
  for(let side of [-1,1]){
    const ox=x+side*rad;
    box(p,col,ox,y+height/2,z,thick*1.4,height,thick*1.5,'rock');
    for(let h of [0,.3,height-.39,height-.15]){
      box(p,col,ox,y+h+.11,z,thick*1.9,.21,thick*2,'rock');
    }
    const point=t=>V(x+side*rad*(1-t*t),y+height+rad*(1.45*t-.2*t*t),z);
    for(let j=0;j<8;j++)pole(p,col,point(j/8),point((j+1)/8),thick,.98,8,'rock');
  }
}
function pine(x,z,h,bare,col){
  let root=V(x,-1,z);
  pole(zone,0x201d25,root,V(x,h,z),h*.041,.08,6);
  if(!bare){
    for(let i=0;i<6;i++)cyl(zone,col,x,h*(.22+i*.125),z,h*(.25-i*.028),h*.5,.02,8);
  }else{
    for(let k=0;k<8;k++){
      let a=k*2.4,l=h*(.35-k*.026),tip=V(x+sin(a)*l,h*(.51+.06*k),z+cos(a)*l);
      let mid=V(x+sin(a)*l*.59,tip.y-h*.13,z+cos(a)*l*.55);
      pole(zone,col,V(x,tip.y-h*.2,z),mid,h*.021,.6,5);
      pole(zone,col,mid,tip,h*.013,.07,5);
      pole(zone,col,mid,V(mid.x-.35,tip.y+.4,mid.z),h*.011,.02,5);
    }
  }
}
function tower(x,z,h,r,col){
  cyl(zone,col,x,h*.5-3,z,r,h+6,.92,8,'rock');
  cyl(zone,col,x,h,z,r*1.13,r*.42,1,8,'rock');
  cyl(zone,col,x,h+r*1.85,z,r*1.1,3.6*r,0,8,'rock');
  for(let i=0;i<8;i++){
    let a=i*PI/4;
    cyl(zone,col,x+r*.91*sin(a),h,z+r*.91*cos(a),r*.18,r*3,.12,5,'rock');
    if(i%2===0)box(zone,0xffbc72,x+r*.94*sin(a),h-2.2,z+r*.94*cos(a),.14,1,.14,'glow');
  }
}
function fire(x,z,h){
  const y=h+.55;
  cyl(zone,0x242331,x,h/2,z,.31,h,.78,7,'rock');
  cyl(zone,0x5a4436,x,h,z,.3,.4,1.6,9,'metal');
  for(let i=0;i<6;i++)cyl(zone,0x211c25,x+.42*sin(i*TAU/6),h+.31,z+.42*cos(i*TAU/6),.061,.55,0,5,'metal');
  let col=stages[stage].fire;
  let o=group(scene,x,y,z);
  for(let i=0;i<2;i++){
    const f=new T.Sprite(new T.SpriteMaterial({color:i?0xffefbb:col,map:fireMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    f.position.y=i?.12:.36;f.scale.set(i?.97:1.64,i?.76:1.48,1);o.add(f);
  }
  glow(o,0,.11,0,col,4.7,.87);
  const splash=mesh(scene,new T.PlaneGeometry(7,7),new T.MeshBasicMaterial({map:glowMap,color:col,transparent:true,opacity:.57,blending:T.AdditiveBlending,depthWrite:false}),x,.03,z);
  splash.rotation.x=-PI/2;flames.push(o);
}
function environment(s){
  const col=s.rock,r=random;
  for(let i=0;i<48;i++){
    let a=i*TAU/48,d=49+r()*29,h=6+r()**2*23;
    part(zone,shapes.rock,col,sin(a)*d,-6,cos(a)*d,10+r()*6,h,11,'rock').rotation.y=a;
  }
  for(let i=0;i<15;i++){
    let a=r()*TAU,d=31+r()*18;
    tower(sin(a)*d,cos(a)*d,4+r()*13,1+r()*1.8,col);
  }
  for(let i=0;i<9;i++)tower(-15+r()*14,-36-r()*9,8+r()*16,1.1+r()*1.8,col);
  for(let i=0;i<100;i++){
    let a=i*TAU/100,d=22+r()*14;
    if(stage===1||stage===2||r()<.3)pine(sin(a)*d,cos(a)*d,3+r()*(stage===1?13:7),stage!==2,stage===2?0x21384a:0x241a22);
  }
  for(let i=0;i<28;i++){
    let a=i*TAU/28,d=19.2,h=.44+r()*.72;
    let x=sin(a)*d,z=cos(a)*d;
    box(zone,col,x,h*.5-.25,z,4.35,h+.5,.75,'rock').rotation.y=a;
    box(zone,col,x,h,z,4.32,.16,1,'rock').rotation.y=a;
    if(i===14)continue;
    if(i%3===0&&stage!==1){
      const banner=group(scene,x*.98,0,z*.98);banner.rotation.y=a;
      cyl(banner,col,0,2.87,0,.29,5.75,1,7,'rock');
      cyl(banner,0xa08345,0,5.96,0,.19,1.11,0,6,'metal');
      box(banner,0xb0864f,0,5.24,-.36,2,.075,.08,'metal');
      for(let j=-3;j<=3;j++){
        let l=2.85-.15*abs(j)+r()*.26;
        box(banner,j===-3||j===3?0x865039:0x641b2a,.196*j,5.23-l*.5,-.42,.2,l,.066);
        gem(banner,0xba8441,.196*j,4.31-.12*abs(j),-.468,.062,.28,.025,'metal');
      }
      batch(banner);
    }
    if(stage===3||stage===0&&i%3||stage===4&&i%2){
      const b=group(scene,x,0,z);b.rotation.y=a;arch(b,0,0,0,2.12,stage===3?8:4.7,col,.3);
      if(stage===3){
        arch(b,0,10.61,0,2.12,3,col,.22);cyl(b,col,2.12,10,0,.6,22,.32,7,'rock');
        box(b,0x221831,0,4.5,.4,4.44,10,.24,'rock');
        for(let j=-2;j<=2;j++){
          const u=j*.64;
          gem(b,j%2?0x694eae:0xb071ec,u,6,.16,.294,4.32-abs(u),.21,'glow');
          gem(b,0xffdeac,u,6.5-.66*abs(u),-.072,.107,.55,.1,'glow');
        }
      }
      batch(b);
    }else if(stage===4||stage===2){
      let hh=4+r()*9;
      gem(zone,stage===2?0x86bad4:0x2d1924,x,1,z,1.15,hh,1.2,'metal').rotation.z=sin(a)*.25;
    }
    if(stage===2&&i%7!==0&&abs(sin(a))>.55)box(zone,0x708992,x,4,z,1.8,11,1.8,'rock').rotation.y=a;
    if(i%3===1)fire(sin(a)*17.6,cos(a)*17.6,1.35);
  }
  for(let i=0;i<12;i++){
    let a=i*TAU/12;
    let cloud=new T.Sprite(new T.SpriteMaterial({color:s.haze,map:mistMap,transparent:true,opacity:.44,depthWrite:false}));
    cloud.position.set(20*sin(a),.85+r()*1.15,20*cos(a));cloud.scale.set(23,5,1);scene.add(cloud);
  }
  for(let i=0;i<70;i++){
    let a=r()*TAU,d=17.5+r()*1.4,w=.14+r()*.7;
    part(zone,shapes.rock,col,sin(a)*d,.04,cos(a)*d,w,w*.9,w,'rock');
  }
  for(let a of [-1,1]){
    tower(a*6,-22,10,1.5,col);fire(3.5*a,gateZ,1.15);
    for(let i=0;i<3;i++){
      let x=a*(3.5+.32*i),z=gateZ-.7-i*.48;
      cyl(zone,col,x,3,z,.47,9+i,.74,7,'rock');
      cyl(zone,0x232733,x,9,z,.75,4,0,6,'metal');
    }
  }
  arch(zone,0,-.1,gateZ-.45,2.3,3.2,0x5f5760,.53);
  arch(zone,0,-.1,gateZ-.51,2.95,3.5,col,.31);
  seal=group(scene,0,2.45,gateZ);
  for(let i=0;i<5;i++)box(seal,0x51402f,(i-2)*.72,-.06,0,.13,4.9,.16,'metal');
  for(let i=0;i<3;i++)box(seal,0x967a4d,0,-1.7+i*1.6,0,4.42,.11,.14,'metal');
  gem(seal,0xeb5b3c,0,0,.12,.29,.62,.18,'glow');batch(seal);glow(seal,0,0,.24,0xff3c0d,3);
  portal=group(scene,0,2.42,gateZ+.14);
  portal.scale.y=1.2;
  const swirl=tex(512,(c,w)=>{
    let g=c.createRadialGradient(256,256,3,256,256,256);
    ['#fbffff','#35e6ff','#1e4c94','#091b49','#268ce9','#baffff'].forEach((v,i)=>g.addColorStop(i*.2,v));
    c.fillStyle=g;c.fillRect(0,0,w,w);
    c.translate(256,256);
    for(let i=0;i<150;i++){
      c.rotate(r());c.strokeStyle='rgba(137,239,255,'+r()*.55+')';c.lineWidth=r()*4;c.beginPath();let a=r()*226;c.arc(0,20,a,0,1.2+r()*3);c.stroke();
    }
  });swirl.userData.unique=true;
  mesh(portal,new T.CircleGeometry(2.02,84),new T.MeshBasicMaterial({map:swirl,side:T.DoubleSide}));
  for(let i=0;i<32;i++)gem(portal,0x98ffff,2.13*sin(i*PI/16),2.13*cos(i*PI/16),0,.044,.14,.07,'glow').rotation.z=-i*PI/16;
  batch(portal);glow(portal,0,0,.25,0x48daff,8);portal.visible=false;
  batch(zone);
}
function buildStage(){
  if(scene)disposeTree(scene);
  scene=new T.Scene();const s=stages[stage];random=seed(4523+stage);zone=group(scene);flames=[];
  scene.background=new T.Color(s.sky);scene.fog=new T.FogExp2(s.haze,stage===1?.033:.025);
  scene.add(new T.HemisphereLight(0xd8ebff,0xa28a91,1.65));
  const light=new T.DirectionalLight(s.sun,2.32);light.position.set(6,9,-6);scene.add(light);
  const rim=new T.DirectionalLight(0x90c0ff,1.18);rim.position.set(-3,4,6);scene.add(rim);
  skyDome(s);ground();environment(s);
  const g=new T.BufferGeometry(),count=650,a=new Float32Array(count*3);
  for(let i=0;i<a.length;i+=3){a[i]=random()*40-20;a[i+1]=random()*16;a[i+2]=random()*40-20}
  g.setAttribute('position',new T.BufferAttribute(a,3));
  dust=new T.Points(g,new T.PointsMaterial({size:stage===2?.14:.095,map:glowMap,color:stage===2?0xdfffff:0xffb274,transparent:true,opacity:.96,blending:T.AdditiveBlending,depthWrite:false}));
  scene.add(dust);
}
function weather(t,dt){
  sky.position.copy(camera.position);
  for(let f of flames)f.scale.y=.9+.16*sin(t*13+f.position.z)+.12*sin(t*18+f.position.x);
  const a=dust.geometry.attributes.position;
  for(let i=0;i<a.count;i++){
    a.array[i*3]+=.14*sin(i+t)*dt;
    a.array[i*3+1]=(a.array[i*3+1]+16+dt*(stage===2?-1:.55)*(1+i%4*.3))%16;
  }
  a.needsUpdate=true;
  portal.children[0].rotation.z=-t*.85;
}
