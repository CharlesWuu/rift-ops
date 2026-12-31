'use strict';
const T=THREE, $=id=>document.getElementById(id);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const PI=Math.PI, TAU=2*PI;
const canvas=$('world');
let renderer;
try {
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
} catch(err) {
  $('error').hidden=false;
  throw err;
}
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
renderer.autoClear=false;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(65,1,.05,170);
const hands=new T.Scene(), view=new T.PerspectiveCamera(56,1,.01,6);
scene.background=new T.Color(0x9bddfa);
scene.fog=new T.FogExp2(0xd5b497,.021);
const light=new T.DirectionalLight(0xffdeb0,3.5);
light.position.set(12,18,-21);
light.castShadow=true;
Object.assign(light.shadow.camera,{left:-29,right:29,top:28,bottom:-28,near:.1,far:90});
light.shadow.mapSize.set(2048,2048);
light.shadow.normalBias=.024;
light.shadow.bias=-.00018;
scene.add(light,new T.HemisphereLight(0xbfd6ed,0xeec999,1.56));
const fill=new T.DirectionalLight(0xfff2d2,2.3);
fill.position.set(-4,7,1);
hands.add(fill,new T.HemisphereLight(0xe5f7ff,0xc1ac9c,1.75));
let seed=180;
function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
const pick=arr=>arr[Math.floor(rand()*arr.length)];
const materials=new Map(), cube=new T.BoxGeometry(), sphere=new T.IcosahedronGeometry(1,0);
function mat(c){
  if(c.isMaterial)return c;
  if(!materials.has(c)) materials.set(c,new T.MeshLambertMaterial({color:c,flatShading:true}));
  return materials.get(c);
}
function group(p,x=0,y=0,z=0){
  const g=new T.Group();p.add(g);g.position.set(x,y,z);return g;
}
function mesh(p,geo,c,x,y,z,w=1,h=1,d=1){
  const m=new T.Mesh(geo,mat(c));m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);
  m.castShadow=true;m.receiveShadow=true;return m;
}
const box=(p,c,x,y,z,w,h,d)=>mesh(p,cube,c,x,y,z,w,h,d);
const gem=(p,c,x,y,z,w,h,d)=>mesh(p,sphere,c,x,y,z,w,h,d);
function tube(p,c,x,y,z,rt,rb,h,n=10){
  return mesh(p,new T.CylinderGeometry(rt,rb,h,n),c,x,y,z);
}
function rod(p,c,a,b,r){
  const mid=a.clone().lerp(b,.5),axis=b.clone().sub(a);
  const m=tube(p,c,mid.x,mid.y,mid.z,r,r,axis.length(),6);
  m.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize());return m;
}
// Bake solid meshes into one vertex-coloured buffer per rigid part.
function bake(root){
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert(),positions=[],normals=[],colors=[],todo=[];
  root.traverse(m=>{
    if(!m.isMesh || m.material.map || !m.material.isMeshLambertMaterial)return;
    const g=m.geometry, a=g.attributes;
    const matrix=inv.clone().multiply(m.matrixWorld),nm=new T.Matrix3().getNormalMatrix(matrix);
    const v=V(),c=m.material.color;
    for(let i=0;i<(g.index?g.index.count:a.position.count);i++){
      const k=g.index?g.index.getX(i):i;
      v.fromBufferAttribute(a.position,k).applyMatrix4(matrix);positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(a.normal,k).applyNormalMatrix(nm);normals.push(v.x,v.y,v.z);
      colors.push(c.r,c.g,c.b);
    }
    todo.push(m);
  });
  todo.forEach(m=>m.removeFromParent());
  const geo=new T.BufferGeometry();
  for(const [name,arr] of Object.entries({position:positions,normal:normals,color:colors}))
    geo.setAttribute(name,new T.Float32BufferAttribute(arr,3));
  const result=mesh(root,geo,new T.MeshLambertMaterial({vertexColors:true}),0,0,0);
  return result;
}
function paint(w,h,draw){
  const el=document.createElement('canvas');el.width=w;el.height=h;draw(el.getContext('2d'),w,h);
  const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
const flat=new T.PlaneGeometry();
function decal(p,map,x,y,z,w,h){
  const m=mesh(p,flat,new T.MeshLambertMaterial({map,transparent:true,depthWrite:false}),x,y,z,w,h);
  m.castShadow=false;return m;
}
const shade=paint(128,128,ctx=>{
  const g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#221522a0');g.addColorStop(1,'#22152200');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
});
function shadow(p,x,z,w,d){
  const m=decal(p,shade,x,.014,z,w,d);m.rotation.x=-PI/2;return m;
}
const world=group(scene),walls=[];
function wall(x,z,w,d){walls.push({x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2})}
const cream=0xc7b294, milk=0xd4cbb8,blue=0x394b4c,navy=0x1d2526,red=0xad4523,wood=0x624633;
function sky(){
  warSky();
  // Seagulls along the breakwater.
  for (const [x,y,z] of [[1,8,-22],[3.6,9.2,-26],[-1.2,9,-24],[9,10,-27],[-9,11,-30]]) {
    for(const side of [-1,1]){
      const tip=V(x+side*.47,y+.24,z);
      rod(world,navy,V(x,y,z),tip,.055);
      rod(world,navy,tip,V(x+side*.85,y+.21,z+.14),.036);
    }
  }
  box(world,0x29bace,0,-1.65,0,185,.2,185);
  for(let i=0;i<85;i++){
    const a=rand()*TAU,r=49+rand()*22;
    gem(world,pick([0x778796,0x829eaf,0x95a4af]),Math.sin(a)*r,-3,Math.cos(a)*r,6+rand()*12,5+rand()*10,9);
  }
}
function floor(){
  const map=paint(1024,1024,(ctx,w,h)=>{
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      ctx.fillStyle=pick(['#a4937c','#9e8f7a','#9d907b','#a59880','#958879']);
      ctx.fillRect(i*128,j*128,128,128);
      ctx.strokeStyle='#32251765';ctx.strokeRect(i*128,j*128,128,128);
    }
    for(let j=0;j<90;j++){
      ctx.beginPath();let x=rand()*w,y=rand()*h;ctx.moveTo(x,y);
      for(let k=0;k<8;k++){x+=rand()*25-10;y+=rand()*17;ctx.lineTo(x,y)}
      ctx.strokeStyle='#34241549';ctx.lineWidth=rand()*1.4;ctx.stroke();
    }
    for(let i=0;i<62000;i++){
      ctx.fillStyle=pick(['#71401d1c','#fffbe238','#ac6e3014']);
      ctx.fillRect(rand()*w,rand()*h,rand()*4,rand()*2);
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(5,5);
  const groundMat=new T.MeshLambertMaterial({map});distress(groundMat);
  const geo=new T.BoxGeometry(38,1.2,38);geo.translate(0,-.6,0);
  mesh(world,geo,groundMat,0,0,0);
  for(let i of [-1,1]){
    box(world,cream,0,.46,i*18.6,38,.92,.8);
    box(world,milk,0,.94,i*18.6,38,.12,.91);
    wall(0,i*18.75,42,1.5);wall(i*18.75,0,1.5,42);
    box(world,cream,i*18.6,.46,0,.8,.92,38);
    for(let j=-16;j<=16;j+=4){
      box(world,cream,j,.6,i*18.6,.67,1.2,1);
      box(world,milk,j,1.2,i*18.6,.77,.14,1.1);
    }
  }
  for(let i=0;i<180;i++){
    const x=rand()*36-18,z=rand()*36-18;
    gem(world,pick([0xbd9469,0xe0b580,0xffe4ba]),x,.02,z,.025+rand()*.09,.025+rand()*.04,.08);
  }
  for(const x of [-3,3])for(let z=-16;z<18;z+=3){
    box(world,0xcb9a50,x,.006,z,.10,.009,1.65);
  }
}
function balcony(p,x,y,z){
  box(p,milk,x,y,z+.47,2.8,.16,1.15);
  box(p,blue,x,y+.96,z+1,2.78,.1,.1);
  for(let j=-5;j<=5;j++)box(p,navy,x+j*.26,y+.47,z+1,.04,.95,.04);
  for(let i of [-1,1])box(p,blue,x+i*1.32,y+.96,z+.5,.08,.1,1.04);
}
function facade(p,w,h,d,c){
  const z=d/2;
  box(p,c,0,h/2,0,w,h,d);
  box(p,milk,0,h,0,w+.38,.24,d+.38);
  box(p,c,0,h+.37,0,w,.54,d);
  box(p,cream,0,h+.68,0,w+.18,.11,d+.18);
  box(p,0x746153,0,.26,0,w+.09,.52,d+.09);
  for(let x=-w/2+1.6;x<w/2-.6;x+=3.05){
    const high=h>5, door=rand()>.58;
    const v=door?1.39:1.84,dh=door?2.78:1.48;
    box(p,milk,x,v,z,1.77,dh+.3,.2);
    box(p,navy,x,v,z+.105,1.5,dh,.07);
    for(let i of [-1,1]){
      box(p,blue,x+i*.37,v,z+.16,.7,dh-.05,.09);
      for(let k=1;k<dh/.16-1;k++)box(p,0x435553,x+i*.37,v-dh/2+k*.16,z+.21,.6,.055,.04);
    }
    if(high){
      box(p,milk,x,h-1.53,z,1.58,2.26,.28);
      box(p,navy,x,h-1.55,z+.15,1.29,2,.05);
      box(p,blue,x,h-1.55,z+.19,.08,2,.06);
      for(let i of [-1,1])box(p,blue,x+i*.96,h-1.55,z+.12,.48,2,.15);
      if(rand()>.34)balcony(p,x,h-2.56,z);
    }
  }
  const px=w/2-.3;
  tube(p,0x94694e,px,h/2,z+.16,.075,.075,h);
  for(let y=1;y<h;y+=2)box(p,wood,px,y,z+.14,.21,.09,.27);
}
function house(x,z,w,d,h,c,turn=0){
  const p=group(world,x,0,z);p.rotation.y=turn;
  facade(p,w,h,d,c);damageHouse(p,w,h,d);
  const side=turn!==0;
  wall(x,z,(side?d:w)+.36,(side?w:d)+.36);
  if(h>5){
    box(p,milk,-1,h+.8,0,w*.45,1.7,d*.55);
    rod(p,navy,V(-1,h,0),V(-1,h+3.4,0),.04);
    for(let i=0;i<3;i++)box(p,navy,-1,h+2.7+i*.3,0,1.45,.037,.04);
  }
  shadow(world,x,z,1.7*(side?d:w),1.7*(side?w:d));
  return p;
}
function banner(p,x,y,z,letter){
  const map=paint(256,440,ctx=>{
    ctx.fillStyle='#ee441b';ctx.fillRect(0,0,256,440);
    ctx.fillStyle='#fff2cb';ctx.textAlign='center';ctx.font='1000 220px Arial';ctx.fillText(letter,128,265);
    for(let i=0;i<3;i++)ctx.fillRect(10,374+i*17,236,8);
  });
  decal(p,map,x,y,z,1.98,3.42);
  box(p,navy,x,y+1.7,z,2.25,.09,.1);
}
function palm(x,z,h){
  const g=group(world,x,0,z);
  const bark=[0x975c31,0x7a4626,0xb78041];
  for(let i=0;i<13;i++){
    tube(g,bark[i%3],0,(i+.5)*h/13,0,.25-i*.006,.21-i*.006,h/13+.015,8);
  }
  for(let i=0;i<15;i++){
    const p=group(g,0,h-.28,0);p.rotation.y=i*2.4;
    p.rotation.z=.45+rand()*.83;
    const tint=pick([0x485331,0x625e34,0x777336,0x343d22]);
    const point=t=>V(t*3.65,-t*t*2.98,0);
    const blades=[];
    for(let j=0;j<10;j++)rod(p,tint,point(j/10),point((j+1)/10),.034-j*.002);
    for(let j=0;j<30;j++){
      const t=j/30;
      for(let s of [-1,1]){
        const root=point(t);
        const span=(.44+.36*Math.sin(PI*t))*(.8+.2*Math.sin(i*j*2+s))*(1-t*t*.76);
        const mid=root.clone().add(V(.22,-.045-t*.29,s*span*.63));
        const tip=root.clone().add(V(.46,-.44-t*.37,s*span));
        const wide=V(.068,-.028,0);
        const u=mid.clone().sub(wide),v=mid.clone().add(wide);
        for(const pt of [root,u,v,u,tip,v,v,u,root,v,tip,u])blades.push(pt.x,pt.y,pt.z);
      }
    }
    const frond=new T.BufferGeometry();
    frond.setAttribute('position',new T.Float32BufferAttribute(blades,3));frond.computeVertexNormals();
    mesh(p,frond,tint,0,0,0);
  }
  wall(x,z,.45,.45);shadow(world,x,z,2,2);
}
function crate(x,z,n=1,metal=false){
  const size=1.86;
  wall(x,z,size,size);shadow(world,x,z,3.6,3.6);
  for(let i=0;i<n;i++){
    const p=group(world,x,.93+i*size,z);
    const edge=metal?0x353736:0x675439,panel=metal?0x63644f:0x98815d;
    box(p,panel,0,0,0,1.8,1.8,1.8);
    for(let j=0;j<4;j++){
      const f=group(p);f.rotation.y=j*PI/2;
      for(let k of [-1,1]){
        box(f,edge,0,k*.81,.906,1.82,.18,.08);
        box(f,edge,k*.81,0,.906,.18,1.74,.08);
      }
      for(let k=-2;k<=2;k++)box(f,edge,k*.29,0,.91,.022,1.5,.02);
      box(f,edge,0,0,.93,.17,2.01,.07).rotation.z=-PI/4;
      box(f,0xb9af8d,-.45,.47,.948,.32,.21,.03);
      box(f,navy,-.47,.48,.966,.18,.05,.02);
      for(let k=0;k<4;k++)box(f,navy,-.56+k*.054,.424,.966,.026,.027,.023);
      for(let k of [-1,1]){
        box(f,0x363733,k*.816,.766,.962,.22,.268,.032);
        box(f,0x363733,k*.816,-.766,.962,.22,.268,.032);
        for(const b of [-1,1])gem(f,0xa39985,k*.814,b*.788,.982,.037,.037,.017);
      }
    }
  }
}
function wire(a,b){
  let last=a;
  for(let j=1;j<=18;j++){
    const t=j/18,pt=a.clone().lerp(b,t);pt.y-=Math.sin(t*PI)*1.1;
    rod(world,0x142538,last,pt,.022);last=pt;
  }
}
function lighthouse(){
  const g=group(world,5.8,-1.1,-37);
  for(let i=0;i<28;i++)gem(g,pick([0x886850,0xb79377,0x846c60]),rand()*14-7,0,rand()*9,3,rand()*3+1,3);
  for(let j=0;j<5;j++)tube(g,j%2?red:milk,0,3+j*2.16,0,2.1-j*.18,2.28-j*.18,2.16,16);
  tube(g,navy,0,13,0,2,1.6,.46,16);
  tube(g,0x406277,0,14.1,0,1.13,1.13,1.9);
  tube(g,red,0,15.6,0,.1,1.65,1.2);
  for(let i=0;i<12;i++){
    const x=Math.cos(i*PI/6),z=Math.sin(i*PI/6);
    box(g,navy,x*1.84,13.5,z*1.84,.075,.85,.075);
    box(g,milk,x*1.12,14,z*1.12,.092,2,.092);
  }
  tube(g,navy,0,13.9,0,1.92,1.92,.08,16);
  tube(g,navy,0,16.6,0,.04,.04,2);
}
function buildMap(){
  sky();floor();lighthouse();
  const a=house(10,1,10,7,6.35,0xb9a489,-PI/2);

  const sign=group(a,5.05,0,.95);sign.rotation.y=PI/2;
  banner(sign,0,4.62,.04,'A');
  box(a,milk,5.02,3.62,0,.19,.19,7.2);
  box(a,blue,5.06,1.35,-1.5,.18,2.7,1.7);
  const b=house(-10,-7,9,7.5,6.9,0xb5a690);
  banner(b,0,4.99,4.92,'B');
  house(-13,6,8,6,4.4,0x998877,PI/2);
  house(11,-13.5,8,7,4.6,0xb6a995);
  house(-10,15.5,8,5,6,cream);
  house(13,14.5,7,6,4.1,milk);
  house(-21,-3,5,8,8,cream,PI/2);
  house(22,-5,6,5,7,milk,-PI/2);
  palm(5.7,5.9,6.2);palm(-4.9,-5.9,6.9);palm(-9,8,5.5);
  palm(15.9,-9,7);palm(8.3,14.9,6.7);palm(-16,15,5.5);
  palm(7.35,-14.5,5.65);
  wire(V(-10,7.4,-4),V(8,7.1,4));
  wire(V(-11,7.4,-5),V(9,7.25,4));
  wire(V(-10,7,14),V(-9,7,-5));
  for(const a of [[4.7,7.6,2],[2.81,7.6,1,true],[4.7,9.48],[-5,3.1],
    [4,-8.9],[-10,-14],[-12,-14,2,true],[12,-7,2],
    [-13,-2],[-4,13],[-5.9,13,2]])crate(...a);
  wreckage();
  distress(bake(world).material);
  renderer.shadowMap.needsUpdate=true;
}
