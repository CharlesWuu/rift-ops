'use strict';
let equipped=0, magazines=[30,30], swapTime=0;
const rifles=[
  {name:'AK-47',interval:.113,kick:1.12,damage:1.5,tone:130},
  {name:'M416',interval:.082,kick:.6,damage:1,tone:209}
];
function selectGun(i){
  if(i!==equipped){
    magazines[equipped]=combat.ammo;
    combat.ammo=magazines[i];combat.loading=0;
    equipped=i;
    if(mode==='play'){swapTime=.34;effect(620,205,.14,.1)}
  }
  $('ak').setAttribute('aria-pressed',String(!equipped));
  $('m4').setAttribute('aria-pressed',String(!!equipped));
  $('switchGun').textContent=(touch?'':(equipped+1)+'  /  ')+rifles[equipped].name;
  loadout.forEach(({gun},j)=>gun.visible=i===j);
}
const keys=new Set(), bots=[], shots=[], particles=[];
let mode='menu', combat=new Combat(), yaw=0,pitch=0, sim=0, walk=0, speed=0, zoom=0;
let trigger=false,fireHeld=false, aiming=false, recoil=0, redFlash=0, marker=0, next=0, noticeTime=0, feedTime=0;
let sound=true,ctx,best=0,lookDrag=null,stickId=null,stickX=0,stickY=0;
const touch=matchMedia('(pointer: coarse)').matches;
const lock=()=>document.pointerLockElement===canvas;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const player=V(0,1.68,14), aimVec=V(), ray=new T.Ray(),temp=V();
const radar=$('radar').getContext('2d');
const key='rift-ops.best.v1';
try{best=Number(localStorage.getItem(key))||0}catch{best=0}
$('best').textContent=best;
$('touchGuide').hidden=!touch;$('keys').hidden=touch;$('touch').hidden=!touch;
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,1900/innerWidth));
  renderer.setSize(innerWidth,innerHeight,false);
  view.aspect=camera.aspect=innerWidth/innerHeight;
  view.fov=view.aspect<.85?67:56;
  view.updateProjectionMatrix();
}
resize();addEventListener('resize',resize);
function audioStart(){
  if(!sound||!window.AudioContext)return;
  if(!ctx)ctx=new AudioContext();
  if(ctx.state==='suspended')ctx.resume();
}
function effect(freq,end,length,level,noise=false){
  if(!sound||!ctx)return;
  const src=noise?ctx.createBufferSource():ctx.createOscillator(), t=ctx.currentTime;
  const amp=ctx.createGain();
  if(noise){
    const buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*length),ctx.sampleRate);
    const data=buf.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    src.buffer=buf;
    const filter=ctx.createBiquadFilter();filter.frequency.value=freq;src.connect(filter).connect(amp);
  }else{
    src.type='triangle';src.frequency.setValueAtTime(freq,t);
    src.frequency.exponentialRampToValueAtTime(end,t+length);src.connect(amp);
  }
  amp.gain.setValueAtTime(level,t);
  amp.gain.exponentialRampToValueAtTime(.0001,t+length);amp.connect(ctx.destination);
  src.start();src.stop(t+length);
}
function announce(msg,duration=1.55){
  $('notice').textContent=msg;noticeTime=duration;
}
function clearInputs(){
  keys.clear();trigger=fireHeld=aiming=false;lookDrag=stickId=null;stickX=stickY=0;
  $('stick').firstElementChild.style.transform='';
}
function switchMode(state){
  mode=state;clearInputs();
  const playing=mode==='play',paused=mode==='pause';
  $('menu').hidden=playing;$('hud').hidden=!playing;
  if(playing){
    audioStart();
    if(!touch && !lock() && canvas.requestPointerLock){
      try{canvas.requestPointerLock()?.catch(dragHelp)}catch{dragHelp()}
    }else if(!touch&&!lock())dragHelp();
    canvas.style.cursor='crosshair';
    return;
  }
  canvas.style.cursor='default';
  if(lock())document.exitPointerLock();
  const home=mode==='menu', win=mode==='win';
  $('arsenal').hidden=!home;
  $('home').hidden=home;$('guide').hidden=!home&&!paused;
  $('title').textContent=home?'沙港突袭':paused?'行动暂停':win?'行动成功':'防线失守';
  $('kicker').textContent=home?'OPERATION  /  01':paused?'PAUSED':win?'MISSION COMPLETE':'MISSION FAILED';
  $('start').querySelector('span').textContent=home?'开始行动':paused?'继续行动':'再次行动';
  $('description').textContent=home?'守住港口，击退三波战斗机器人。':paused?'战斗已暂停，准备好后继续。':win?'所有敌人已被清除，港口安全。':'利用货箱躲避火力，注意雷达上的敌人。';
  $('stats').hidden=home;
  $('stats').textContent='波次 '+combat.wave+' / 3　 击毁 '+combat.kills+'　 得分 '+combat.score;
  if(!home&&!paused&&combat.score>best){
    best=combat.score;$('best').textContent=best;
    try{localStorage.setItem(key,best)}catch{ /* Memory-only record on restricted origins. */ }
  }
}
function dragHelp(){
  if(mode==='play'&&!lock())announce('拖动转向 · 空格开火',3);
}
function clearScene(){
  for(const b of bots){scene.remove(b.root);b.cast.visible=false}
  for(const a of [...shots,...particles])scene.remove(a.mesh);
  bots.length=shots.length=particles.length=0;
}
const spawns=[[0,3],[-2.3,.5],[1.9,-5],[-7.6,9],[7.1,11],[-2,-11],[2,-12],[8,-8],[-8,-1],[1,14],[-14,11.5],[14,8],[-2,8],[5,13]];
function addBot(x,z){
  const b=botPool[bots.length];
  b.cast.visible=true;b.root.position.set(x,0,z);b.root.rotation.y=0;b.body.rotation.z=0;
  b.hp=3;b.cool=2.25+bots.length*.72;b.phase=bots.length*2;b.muzzle.visible=false;
  b.boots.forEach(l=>l.rotation.x=0);
  scene.add(b.root);bots.push(b);
}
function spawn(){
  const n=[3,4,6][combat.wave-1];
  const positions=spawns.filter(([x,z])=>dist(player,{x,z})>8&&clearPath({x,z},{x,z},padded));
  if(combat.wave>1) positions.sort((a,b)=>dist(player,{x:a[0],z:a[1]})-dist(player,{x:b[0],z:b[1]}));
  positions.slice(0,n).forEach(([x,z])=>addBot(x,z));
  announce('第 '+combat.wave+' 波  /  3');
}
function reset(home=false){
  clearScene();combat=new Combat();magazines=[30,30];swapTime=0;selectGun(equipped);player.set(0,1.68,14);
  sim=walk=speed=zoom=recoil=redFlash=marker=next=noticeTime=feedTime=0;
  yaw=0;pitch=-.024;
  $('feed').textContent='';$('status').textContent='';
  if(home){
    addBot(.79,4.54);addBot(-1.77,.6);addBot(-.7,-6.2);
    switchMode('menu');
  }else{
    spawn();switchMode('play');hud();
  }
}
function pause(){if(mode==='play')switchMode('pause')}
function reload(){
  if(combat.reload())effect(750,175,.17,.13);
}
function look(x,y){
  const scale=(aiming?.0013:.0026)*(touch?1.6:1);
  yaw-=x*scale;pitch=clamp(pitch-y*scale,-1.26,1.26);
}
$('ak').onclick=()=>selectGun(0);
$('m4').onclick=()=>selectGun(1);
$('switchGun').onclick=()=>selectGun(1-equipped);
$('start').onclick=()=>mode==='pause'?switchMode('play'):reset();
$('home').onclick=()=>reset(true);
$('guide').onclick=()=>$('manual').showModal();
$('close').onclick=()=>$('manual').close();
$('pauseGame').onclick=pause;
$('audio').onclick=()=>{
  sound=!sound;
  $('audio').querySelector('use').setAttribute('href',sound?'#speaker':'#silent');
  $('audio').title=sound?'关闭音效':'开启音效';$('audio').setAttribute('aria-label',$('audio').title);
  if(sound){audioStart();effect(720,930,.12,.09)}
};
$('screen').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{
    $('screen').title='当前浏览器不支持全屏';
    $('screen').disabled=true;
  }
};
document.addEventListener('fullscreenchange',()=>{
  $('screen').querySelector('use').setAttribute('href',document.fullscreenElement?'#shrink':'#expand');
  $('screen').title=document.fullscreenElement?'退出全屏':'全屏';$('screen').setAttribute('aria-label',$('screen').title);
});
document.addEventListener('pointerlockchange',()=>{if(!lock())pause()});
document.addEventListener('pointerlockerror',dragHelp);
addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{
  if($('manual').open)return;
  if(e.code==='KeyP'||e.code==='Escape'){
    if(!e.repeat)pause();return;
  }
  if(mode!=='play')return;
  if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();
  keys.add(e.code);
  if(e.code==='Digit1'||e.code==='Digit2')selectGun(e.code==='Digit1'?0:1);
  if(e.code==='KeyR')reload();
  if(e.code==='Space'&&!e.repeat)trigger=true;
});
addEventListener('keyup',e=>keys.delete(e.code));
canvas.addEventListener('pointerdown',e=>{
  if(mode!=='play')return;
  if(e.pointerType==='touch'&&e.clientX<innerWidth*.43){
    stickId={id:e.pointerId,x:e.clientX,y:e.clientY};return;
  }
  if(!lock())lookDrag={id:e.pointerId,x:e.clientX,y:e.clientY};
});
canvas.addEventListener('mousedown',e=>{
  if(mode!=='play')return;
  if(e.button===0){fireHeld=true;trigger=true}
  if(e.button===2)aiming=true;
});
addEventListener('mouseup',e=>{
  if(e.button===0)fireHeld=false;
  if(e.button===2)aiming=false;
});
document.addEventListener('mousemove',e=>{
  if(mode==='play'&&lock())look(e.movementX,e.movementY);
});
addEventListener('pointermove',e=>{
  if(mode!=='play'||lock())return;
  if(stickId?.id===e.pointerId){
    stickX=clamp((e.clientX-stickId.x)/36,-1,1);stickY=clamp((e.clientY-stickId.y)/36,-1,1);
    $('stick').firstElementChild.style.transform='translate('+25*stickX+'px,'+25*stickY+'px)';
  }else if(lookDrag?.id===e.pointerId){
    look(e.clientX-lookDrag.x,e.clientY-lookDrag.y);lookDrag.x=e.clientX;lookDrag.y=e.clientY;
  }
});
function release(e){
  if(e.pointerId===stickId?.id){stickId=null;stickX=stickY=0;$('stick').firstElementChild.style.transform=''}
  if(e.pointerId===lookDrag?.id)lookDrag=null;
  if(e.pointerType!=='touch'){
    fireHeld=!!(e.buttons&1);aiming=!!(e.buttons&2);
  }
}
addEventListener('pointerup',release);addEventListener('pointercancel',release);
$('shoot').onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);trigger=fireHeld=true};
$('shoot').onlostpointercapture=()=>fireHeld=false;
$('ammo').onpointerdown=reload;
function movePlayer(dt){
  const down=k=>keys.has(k)?1:0;
  yaw+=(down('ArrowLeft')-down('ArrowRight'))*dt*1.7;
  pitch=clamp(pitch+(down('ArrowUp')-down('ArrowDown'))*dt*.98,-1.26,1.26);
  let x=down('KeyD')-down('KeyA')+stickX,z=down('KeyS')-down('KeyW')+stickY;
  const len=Math.hypot(x,z),step=(aiming?2.9:down('ShiftLeft')||down('ShiftRight')?7.6:4.9)*dt;
  speed=Math.min(len,1);walk+=step*speed*2.3;
  const s=Math.sin(yaw),c=Math.cos(yaw),scale=step/Math.max(len,1);
  moveBody(player,(c*x+s*z)*scale,(c*z-s*x)*scale,walls,.38);
  player.y=1.68+.038*Math.sin(walk)*speed;
  zoom+=((aiming&&!combat.loading?1:0)-zoom)*Math.min(1,dt*14);
}
// Rebuild a shared navigation field only when the player changes cells.
const field=new Int16Array(37*37),cells=[];
for(let z=-18;z<=18;z++)for(let x=-18;x<=18;x++){
  cells.push(walls.some(b=>x>b.x1-.43&&x<b.x2+.43&&z>b.z1-.43&&z<b.z2+.43)?null:{x,z});
}
const cell=p=>Math.round(p.x)+18+37*(Math.round(p.z)+18);
let lastCell=-1;
function route(){
  const id=cell(player);
  if(lastCell===id)return;
  lastCell=id;field.fill(-1);
  let dest=id;
  if(!cells[id]){
    let near=Infinity;
    cells.forEach((c,i)=>{if(c&&dist(c,player)<near){near=dist(c,player);dest=i}});
  }
  const queue=[dest];field[dest]=0;
  for(let i=0;i<queue.length;i++){
    const c=queue[i];
    for(const n of [c-1,c+1,c-37,c+37]){
      if(cells[n]&&field[n]===-1){field[n]=field[c]+1;queue.push(n)}
    }
  }
}
const padded=walls.map(b=>({x1:b.x1-.41,x2:b.x2+.41,z1:b.z1-.41,z2:b.z2+.41}));
function waypoint(p){
  const k=cell(p);
  let target=player,best=Infinity;
  // Use walkable cell centres in sight, even when rounding falls inside cover.
  for(let row=-3;row<=3;row++)for(let col=-3;col<=3;col++){
    const i=k+row*37+col, pt=cells[i];
    if(!pt || field[i]<0)continue;
    const distance=dist(p,pt), cost=field[i]+distance*.82;
    if(cost>=best || distance<.08 || !clearPath(p,pt,padded))continue;
    target=pt;best=cost;
  }
  return target;
}
const bulletMat=new T.MeshBasicMaterial({color:0xff3811});
function launch(p){
  const start=V(p.x,1.38,p.z),velocity=player.clone().sub(start);
  velocity.x+=(Math.random()-.5)*.6;velocity.z+=(Math.random()-.5)*.6;
  velocity.normalize().multiplyScalar(8+combat.wave*1.7);
  const m=gem(scene,bulletMat,p.x,1.38,p.z,.11,.11,.32);
  m.castShadow=false;m.lookAt(start.add(velocity));
  shots.push({mesh:m,velocity,ttl:5});
  effect(380,85,.22,.08);
}
function updateBot(b,dt){
  const p=b.root.position,d=dist(p,player);
  const canSee=clearPath(p,player,walls);
  b.root.rotation.y=Math.atan2(player.x-p.x,player.z-p.z);
  b.cool=Math.max(0,b.cool-dt);
  b.muzzle.visible=canSee&&b.cool<.5;
  b.muzzle.scale.setScalar(.08+.055*Math.sin(sim*30));
  if(canSee&&!b.cool&&!next){
    launch(p);b.cool=3.3-combat.wave*.36+Math.random()*.9;
  }
  let dx=0,dz=0;
  if(!canSee||d>8){
    const pt=clearPath(p,player,padded)?player:waypoint(p);
    dx=pt.x-p.x;dz=pt.z-p.z;
    const k=(1.15+combat.wave*.35)/Math.max(.2,Math.hypot(dx,dz));dx*=k;dz*=k;
  }else{
    const a=Math.sin(sim*1.4+b.phase)*.9,back=d<4?-1:0;
    dx=((player.x-p.x)*back+(player.z-p.z)*a)/Math.max(.1,d);
    dz=((player.z-p.z)*back-(player.x-p.x)*a)/Math.max(.1,d);
  }
  for(const other of bots){
    if(b===other)continue;
    const q=other.root.position,sep=dist(q,p);
    if(sep<1.65){dx+=(p.x-q.x)*1.75;dz+=(p.z-q.z)*1.75}
  }
  moveBody(p,dx*dt,dz*dt,walls,.41);
  b.body.position.y=1.24+.04*Math.sin(sim*9+b.phase);
  b.body.rotation.z*=Math.exp(-12*dt);
  b.boots[0].rotation.x=.42*Math.sin(sim*8+b.phase);
  b.boots[1].rotation.x=-b.boots[0].rotation.x;
}
const sparkMat=new T.MeshBasicMaterial({color:0xffc141});
function sparks(p,n){
  for(let i=0;i<n;i++){
    const m=gem(scene,i%2?glow:sparkMat,p.x,p.y,p.z,.04,.045,.04);
    m.castShadow=false;
    particles.push({mesh:m,v:V(Math.random()-.5,Math.random()*.85,Math.random()-.5).multiplyScalar(6),t:.22+Math.random()*.24});
  }
}
function projectiles(dt){
  for(let i=shots.length-1;i>=0;i--){
    const a=shots[i],p=a.mesh.position;
    p.addScaledVector(a.velocity,dt);a.ttl-=dt;
    const blocked=!clearPath(p,p,walls);
    const hit=!blocked&&dist(player,p)<.48&&p.y>0&&p.y<2;
    if(hit){
      combat.damage(6+combat.wave*2);redFlash=1;effect(180,45,.28,.24);
    }
    if(hit||blocked||a.ttl<=0){
      if(blocked)sparks(p,4);
      scene.remove(a.mesh);shots.splice(i,1);
    }
  }
  for(let i=particles.length-1;i>=0;i--){
    const a=particles[i];a.v.y-=11*dt;a.mesh.position.addScaledVector(a.v,dt);
    a.t-=dt;if(a.t<=0){scene.remove(a.mesh);particles.splice(i,1)}
  }
}
const worldRay=new T.Raycaster(),targetBox=new T.Box3();
function fire(){
  if(swapTime>0||!combat.fire())return;
  const rifle=rifles[equipped];
  combat.cooldown=rifle.interval;
  recoil=1;effect(rifle.tone,37,.2,.36);effect(4500,0,.14,.28,true);
  aimVec.set(0,0,-1).applyEuler(new T.Euler(pitch,yaw,0,'YXZ'));
  ray.set(player,aimVec);
  worldRay.set(player,aimVec);
  const impact=worldRay.intersectObject(world,true)[0];
  let near=impact?impact.distance:100, victim=null,head=false;
  for(const b of bots){
    const p=b.root.position;
    for(const top of [false,true]){
      const r=top?.305:.46;
      targetBox.min.set(p.x-r,top?b.body.position.y+.42:.1,p.z-r);
      targetBox.max.set(p.x+r,top?b.body.position.y+.93:b.body.position.y+.42,p.z+r);
      const point=ray.intersectBox(targetBox,temp);
      if(point&&point.distanceTo(player)<near){
        near=point.distanceTo(player);victim=b;head=top;
      }
    }
  }
  if(near<55)sparks(ray.at(near,temp),victim?9:4);
  pitch=Math.min(1.26,pitch+rifle.kick*.005*(aiming?.6:1));
  if(!victim)return;
  victim.hp-=head?3:rifle.damage;victim.body.rotation.z=.14;marker=.17;
  $('marker').style.color=head?'#ffcc32':'white';
  effect(960,420,.11,.14);
  if(victim.hp>0)return;
  combat.hit(head);sparks(temp,18);victim.cast.visible=false;scene.remove(victim.root);bots.splice(bots.indexOf(victim),1);
  $('feed').textContent=head?'爆头  +150':'击毁  +100';feedTime=1.15;
  if(!bots.length){
    shots.forEach(a=>scene.remove(a.mesh));shots.length=0;
    next=combat.wave===3?.75:3.5;
  }
}
function update(dt){
  swapTime=Math.max(0,swapTime-dt);
  sim+=dt;noticeTime-=dt;feedTime-=dt;marker-=dt;redFlash=Math.max(0,redFlash-dt*2.5);
  recoil=Math.max(0,recoil-dt*8.6);
  const loading=combat.loading;
  combat.tick(dt);
  if(loading&&!combat.loading)effect(370,930,.11,.11);
  movePlayer(dt);route();
  if(next>0){
    next-=dt;
    if(next<=0){
      if(combat.wave===3){switchMode('win');return}
      combat.nextWave();magazines=[30,30];spawn();
    }else if(combat.wave<3)announce('区域清空  ·  '+Math.ceil(next)+' 秒后补给',.3);
  }else if(trigger||fireHeld||keys.has('Space'))fire();
  trigger=false;
  if(!combat.ammo&&!combat.cooldown)reload();
  for(const b of bots)updateBot(b,dt);
  projectiles(dt);
  if(!combat.hp)switchMode('loss');
  hud();
}
function drawRadar(){
  const g=radar;
  g.clearRect(0,0,240,240);g.fillStyle='#0a2031cf';g.fillRect(0,0,240,240);
  g.save();g.translate(120,120);g.rotate(yaw);g.scale(6,6);
  g.fillStyle='#c4e4ef45';
  for(const w of walls)g.fillRect(w.x1-player.x,w.z1-player.z,w.x2-w.x1,w.z2-w.z1);
  g.restore();g.fillStyle='#ffffff33';g.beginPath();g.moveTo(120,120);g.arc(120,120,118,-2.23,-.91);g.fill();
  g.fillStyle='#ffcc36';g.beginPath();g.moveTo(120,104);g.lineTo(131,131);g.lineTo(120,126);g.lineTo(109,131);g.fill();
  for(const b of bots){
    const p=b.root.position,a=Math.atan2(p.z-player.z,p.x-player.x)+yaw;
    const r=Math.min(108,dist(p,player)*6);
    g.beginPath();g.arc(120+r*Math.cos(a),120+r*Math.sin(a),7,0,TAU);
    g.fillStyle='#ff4a30';g.fill();g.lineWidth=2;g.strokeStyle='#ffa888';g.stroke();
  }
}
function hud(){
  drawRadar();
  $('wave').textContent='第 '+combat.wave+' / 3 波';
  $('left').textContent='剩余 '+bots.length;
  $('points').textContent=combat.score;$('life').textContent=combat.hp;
  $('rounds').textContent=combat.ammo;$('health').style.width=combat.hp+'%';
  $('health').style.background=combat.hp<=30?'#ff4433':'#fff';
  $('mag').style.width=(combat.ammo/30*100)+'%';
  $('hit').style.opacity=redFlash;
  $('hurt').style.opacity=combat.hp<30?.3:0;
  $('marker').style.opacity=marker>0?1:0;
  $('reticle').style.setProperty('--spread',(11+recoil*7-5*zoom)+'px');
  $('status').textContent=combat.loading?'换弹中  '+combat.loading.toFixed(1)+'s':combat.ammo<=6?(touch?'点按弹药换弹':'按 R 换弹'):'';
  if(noticeTime<=0)$('notice').textContent='';
  if(feedTime<=0)$('feed').textContent='';
}
function render(t){
  clockTime.value=t;
  for(const b of bots)b.cast.position.set(b.root.position.x-.52,.018,b.root.position.z+.92);
  const {gun,flash}=loadout[equipped];
  const kick=recoil*rifles[equipped].kick;
  const menu=mode==='menu',narrow=camera.aspect<.8;
  camera.fov=(narrow?76:63)-zoom*21;
  camera.updateProjectionMatrix();
  camera.position.copy(player);
  camera.rotation.set(menu?(narrow?-.125:.009):pitch,menu?(narrow?-.095:camera.aspect<1.2?.087:.004):yaw,0,'YXZ');
  if(menu){
    for(const b of bots){
      b.root.rotation.y=Math.atan2(player.x-b.root.position.x,player.z-b.root.position.z);
      b.body.position.y=1.24+.025*Math.sin(t*2+b.phase);
    }
  }
  const load=Math.max(Math.sin(PI*combat.loading/1.6),Math.sin(PI*swapTime/.34));
  const idle=Math.sin(t*2.2)*.003, bob=speed*.012;
  const offset=Math.min(.305,.266*view.aspect);
  gun.position.set((offset+bob*Math.sin(walk))*(1-zoom),
    -.426+zoom*(equipped?.184:.209)+idle+bob*Math.cos(walk)-load*.17+kick*.016,
    -.51+zoom*.14+kick*.044+load*.12);
  gun.rotation.set(.088*(1-zoom)+kick*.061+load*.45,Math.min(.159,offset*.65)*(1-zoom),-.122*(1-zoom)+load*.88);
  flash.visible=recoil>.63;flash.rotation.z=t*17;
  rim.intensity=3.6+(flash.visible?6:0);
  renderer.clear();renderer.render(scene,camera);renderer.clearDepth();renderer.render(hands,view);
}
let last=performance.now();
function frame(now){
  const dt=Math.min(.075,(now-last)/1000);last=now;
  if(mode==='play'){
    const n=Math.ceil(dt/.016);
    for(let i=0;i<n&&mode==='play';i++)update(dt/n);
  }
  render(now/1000);requestAnimationFrame(frame);
}
reset(true);requestAnimationFrame(frame);
