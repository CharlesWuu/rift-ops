'use strict';
const black=0x151e29, iron=0x344254, steel=0x546278, yellow=0xffac0a;
const glow=new T.MeshBasicMaterial({color:0xff5128});
function buildBot(){
  const red=0x705d44, iron=0x393936,black=0x202221,steel=0x554f44;
  const root=new T.Group(),body=group(root,0,1.24,0),boots=[];
  for(let s of [-1,1]){
    const leg=group(root,.206*s,.95,0);
    box(leg,iron,0,-.26,0,.25,.46,.28);
    box(leg,black,0,-.69,0,.25,.49,.3);
    box(leg,red,0,-.61,.081,.295,.32,.22);
    box(leg,black,0,-.852,.085,.31,.18,.46);
    box(leg,steel,0,-.45,.148,.21,.15,.12);
    bake(leg);boots.push(leg);
    box(body,iron,s*.446,.04,0,.22,.4,.28).rotation.z=s*.27;
    box(body,red,s*.428,.184,.01,.288,.254,.38).rotation.z=s*-.22;
    box(body,black,s*.4,-.103,.233,.254,.22,.49).rotation.y=-s*.45;
    box(body,red,s*.23,.12,.032,.274,.37,.433).rotation.z=-s*.21;
  }
  box(body,black,0,-.26,0,.51,.25,.34);
  box(body,iron,0,-.09,0,.57,.27,.375);
  box(body,red,0,.184,0,.61,.317,.478);
  box(body,black,0,.14,.235,.31,.145,.06);
  box(body,milk,0,.14,.28,.169,.05,.03);
  box(body,iron,0,.41,0,.23,.2,.23);
  box(body,red,0,.65,0,.52,.41,.45);
  box(body,black,0,.622,.092,.54,.26,.38);
  box(body,steel,0,.48,.154,.316,.11,.24);
  box(body,glow,0,.66,.292,.47,.095,.03);
  box(body,new T.MeshBasicMaterial({color:0xffeda5}),0,.659,.309,.22,.028,.009);
  for(const side of [-1,1]){
    box(body,iron,.269*side,.584,0,.075,.208,.191);
    box(body,black,.176*side,.838,.222,.09,.026,.09);
    box(body,milk,.45*side,.212,.208,.18,.054,.015);
  }
  box(body,red,0,.787,.24,.52,.067,.105);
  box(body,black,0,.476,.284,.15,.069,.031);
  box(body,red,0,.87,-.07,.39,.07,.3);
  box(body,black,.19,0,.485,.241,.23,.66);
  box(body,steel,.19,.08,.645,.26,.1,.41);
  tube(body,black,.19,.026,.881,.078,.078,.25).rotation.x=PI/2;
  tube(body,0x565341,0,.798,0,.192,.326,.235,10);
  box(body,black,0,.83,.244,.206,.14,.064);
  box(body,0x827a55,0,.874,.281,.134,.039,.023);
  box(body,0xe06523,.439,.221,.01,.298,.095,.397);
  box(body,0xe06523,-.439,.221,.01,.298,.095,.397);
  box(body,0x5b553c,0,.029,-.299,.607,.619,.258);
  for(const s of [-1,1]){
    box(body,black,.22*s,.15,.262,.089,.385,.068).rotation.z=-s*.19;
    for(let i=0;i<3;i++)box(body,0x786646,s*(.052+.096*i),-.021,.285,.084,.185,.089);
  }
  distress(bake(body).material);
  const muzzle=mesh(body,sphere,glow,.19,.025,1.04,.12,.12,.12);
  muzzle.visible=false;
  shadow(root,0,0,2.4,1.65);
  const cast=shadow(scene,0,0,1.35,3.55);
  cast.rotation.order='YXZ';cast.rotation.y=-.52;
  cast.material.opacity=.81;
  cast.visible=false;
  root.traverse(m=>{m.castShadow=false});
  return {root,body,boots,muzzle,cast};
}
const botPool=Array.from({length:6},buildBot);
const steelDark=0x25292b, edgeMetal=0x505255, gunBlack=0x121617, parker=0x383c3d;
const walnut=0x9c4925, varnish=0xbd6936, coyote=0x847157;
function receiver(p,color,x,y,z,w,h,d,b=.014){
  const shape=new T.Shape();
  const r=w*.5,a=h*.5;
  shape.moveTo(-r+b,-a);
  for(const [u,v] of [[r-b,-a],[r,-a+b],[r,a-b],[r-b,a],[-r+b,a],[-r,a-b],[-r,-a+b],[-r+b,-a]])shape.lineTo(u,v);
  const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelSize:.002,bevelThickness:.002,bevelSegments:1});
  return mesh(p,geo,color,x,y,z-d/2);
}
function screw(p,x,y,z,r=.009){
  tube(p,edgeMetal,x,y,z,r,r,.009,10).rotation.z=PI/2;
  tube(p,gunBlack,x-.005,y,z,r*.46,r*.46,.003,6).rotation.z=PI/2;
}
function glove(p,ak){
  const color=0x453e30;
  rod(p,0x4b4f3b,V(-.51,-.59,-.14),V(-.167,-.219,-.732),.117);
  rod(p,gunBlack,V(-.17,-.231,-.706),V(-.09,-.124,-.746),.095);
  rod(p,0x242721,V(-.184,-.241,-.697),V(-.154,-.20,-.717),.109);
  for(let i=0;i<5;i++){
    const v=gem(p,i%2?0x333828:0x64604d,-.234-i*.032,-.285-i*.032,-.663+i*.04,.116,.082,.07);
    v.rotation.x=.61;
  }
  gem(p,gunBlack,-.071,-.081,-.752,.111,.128,.156);
  for(let j=0;j<4;j++){
    const pad=receiver(p,color,-.112,-.057,-.834+j*.052,.065,.123,.047,.014);
    pad.rotation.z=.17;
    box(p,steelDark,-.146,-.05,-.834+j*.052,.011,.054,.035).rotation.z=.18;
  }
  receiver(p,gunBlack,-.11,.006,-.69,.065,.061,.188).rotation.x=.44;
  box(p,color,-.139,.003,-.69,.016,.037,.106).rotation.x=.44;
  rod(p,gunBlack,V(.059,-.119,-.218),V(.119,-.27,-.102),.111);
}
function akBody(p){
  receiver(p,steelDark,0,.006,-.268,.158,.164,.59);
  receiver(p,gunBlack,0,.099,-.277,.154,.063,.548,.029);
  tube(p,parker,0,.092,-.245,.073,.073,.48,20).rotation.x=PI/2;
  for(const z of [-.062,-.225,-.374]){
    tube(p,steelDark,0,.092,z,.077,.077,.016,20).rotation.x=PI/2;
  }
  receiver(p,steelDark,0,.074,.013,.159,.144,.09,.031);
  receiver(p,edgeMetal,0,.101,.073,.068,.041,.034);
  receiver(p,gunBlack,0,.104,.093,.058,.028,.017,.005);
  receiver(p,walnut,0,.021,.219,.161,.176,.36,.042);
  for(const s of [-1,1]){
    for(const [y,z] of [[.04,-.13],[.064,-.17],[.041,-.42],[.019,-.498],[-.034,-.478]])screw(p,s*.085,y,z);
    box(p,gunBlack,s*.081,.029,-.318,.009,.046,.119);
    box(p,edgeMetal,s*.086,.028,-.318,.006,.026,.089);
    box(p,steelDark,s*.089,-.04,-.35,.021,.027,.281);
  }
  receiver(p,gunBlack,0,.122,-.528,.135,.119,.157,.025);
  receiver(p,edgeMetal,0,.189,-.494,.079,.015,.151,.004).rotation.x=-.062;
  for(const s of [-1,1])box(p,parker,s*.028,.204,-.429,.038,.028,.029);
  receiver(p,walnut,0,-.023,-.797,.161,.136,.459,.035);
  receiver(p,varnish,0,.083,-.79,.136,.082,.374,.029);
  for(const s of [-1,1]){
    box(p,0x67331e,s*.075,.038,-.808,.013,.016,.324);
    for(let j=0;j<3;j++)box(p,gunBlack,s*.071,.052,-.91+.095*j,.015,.022,.046);
  }
  receiver(p,steelDark,0,.001,-1.008,.175,.195,.044,.032);
  rod(p,parker,V(0,.086,-1.02),V(0,.086,-1.122),.038);
  rod(p,parker,V(0,.086,-1.122),V(0,.015,-1.19),.04);
  receiver(p,gunBlack,0,.011,-1.19,.092,.092,.092);
  for(let j=0;j<8;j++){
    const m=receiver(p,j%2?steelDark:parker,0,-.114-j*.048,-.442-.0029*j*j,.112,.075,.196);
    m.rotation.x=.081*j;
  }
}
function mBody(p){
  receiver(p,parker,0,.018,-.302,.172,.212,.563,.031);
  receiver(p,gunBlack,0,.003,-.063,.191,.209,.115,.033);
  receiver(p,steelDark,0,.018,.144,.154,.164,.373,.038);
  receiver(p,0x645844,0,-.006,-.687,.153,.157,.48,.029);
  receiver(p,steelDark,0,.036,-.786,.14,.133,.51,.023);
  for(const s of [-1,1]){
    for(let j=0;j<10;j++){
      const z=-.998+j*.045;
      box(p,gunBlack,s*.073,.051,z,.016,.054,.029).rotation.x=-.29;
      box(p,edgeMetal,s*.075,.012,z,.013,.017,.031);
    }
    receiver(p,gunBlack,s*.092,.035,-.341,.018,.064,.261,.006);
    receiver(p,edgeMetal,s*.096,.036,-.343,.019,.032,.21,.005);
    receiver(p,steelDark,s*.092,-.034,-.215,.033,.057,.326);
    for(const j of [0,1,2])box(p,coyote,s*.109,-.036,-.341+j*.024,.006,.023,.012).rotation.x=-.35;
    for(let j=0;j<4;j++)screw(p,s*.098,.002,-.105-j*.134);
  }
  receiver(p,gunBlack,0,-.217,-.438,.105,.335,.199,.016).rotation.x=.14;
  receiver(p,gunBlack,0,.117,-.548,.104,.045,.96);
  for(let j=0;j<31;j++)box(p,edgeMetal,0,.141,-.993+j*.03,.105,.019,.017);
  receiver(p,steelDark,0,.168,-.325,.188,.068,.215);
  for(const s of [-1,1]){
    receiver(p,coyote,s*.084,.221,-.342,.029,.143,.12,.008);
    receiver(p,coyote,s*.064,.297,-.342,.029,.071,.12,.009).rotation.z=s*.79;
    box(p,gunBlack,s*.071,.238,-.283,.012,.104,.022);
    screw(p,s*.102,.217,-.321,.016);
  }
  box(p,coyote,0,.32,-.342,.098,.03,.12);
  receiver(p,gunBlack,0,.304,-.295,.106,.012,.035,.003);
  tube(p,steelDark,-.108,.181,-.359,.041,.041,.06,16).rotation.z=PI/2;
  screw(p,-.14,.181,-.359,.021);
  receiver(p,gunBlack,0,.155,-.16,.146,.044,.078);
  for(let i of [-1,1])box(p,edgeMetal,i*.035,.174,-.145,.027,.02,.029);
}
function buildGun(ak){
  const gun=group(hands);
  const barrel=(z,r,len,c,y=.015)=>tube(gun,c,0,y,z,r,r,len,16).rotation.x=PI/2;
  barrel(-1.12,.032,.745,parker);
  barrel(-1.439,.046,.166,gunBlack);barrel(-1.37,.05,.037,edgeMetal);
  for(let j=0;j<3;j++)barrel(-1.423-j*.031,.048,.014,steelDark);
  receiver(gun,steelDark,0,.076,-1.291,.064,.132,.077);
  receiver(gun,parker,0,.136,-1.292,.088,.034,.077);
  for(const s of [-1,1]){
    box(gun,steelDark,s*.036,.176,-1.292,.015,.073,.065).rotation.z=-s*.095;
  }
  box(gun,gunBlack,0,.174,-1.292,.013,.049,.015);
  if(ak)akBody(gun);else mBody(gun);
  glove(gun,ak);
  const baked=bake(gun);
  baked.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.28});
  distress(baked.material,true);
  const flash=group(gun,0,.014,-1.603);
  const hot=new T.MeshBasicMaterial({color:0xffe67b});
  for(let i=0;i<7;i++){
    const spike=gem(flash,i%2?hot:glow,0,0,0,.031,.22,.238);
    spike.rotation.z=PI*i/7;
  }
  const flareMap=paint(128,128,g=>{
    const ramp=g.createRadialGradient(64,64,0,64,64,64);
    ramp.addColorStop(0,'#fffde2');ramp.addColorStop(.16,'#ffc15ad5');
    ramp.addColorStop(.48,'#ff881e53');ramp.addColorStop(1,'#e6490000');
    g.fillStyle=ramp;g.fillRect(0,0,128,128);
  });
  const glowSprite=new T.Sprite(new T.SpriteMaterial({map:flareMap,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false}));
  glowSprite.scale.set(.89,.89,1);flash.add(glowSprite);
  flash.visible=false;
  return {gun,flash};
}
const loadout=[buildGun(true),buildGun(false)];
const rim=new T.DirectionalLight(0xffd89a,3.6);
rim.position.set(1,3,-4);hands.add(rim);
