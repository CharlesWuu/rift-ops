'use strict';
// Periodic noise at multiple scales. Reused by dust, plaster, metal and clouds.
function buildNoise(){
  const size=512, data=new Uint8Array(size*size*4);
  const src=Float32Array.from({length:size*size},()=>rand());
  const lerp=(x,y,t)=>x+(y-x)*t;
  function n(x,y,scale){
    const step=size/scale;
    const a=Math.floor(x/step),b=Math.floor(y/step),u=x/step-a,v=y/step-b;
    const get=(i,j)=>src[(i%scale)+size*(j%scale)];
    return lerp(lerp(get(a,b),get(a+1,b),u),lerp(get(a,b+1),get(a+1,b+1),u),v);
  }
  for(let i=0;i<size*size;i++){
    const x=i%size,y=Math.floor(i/size);
    const detail=n(x,y,128)*.45+n(x,y,256)*.32+src[i]*.23;
    const rough=n(x,y,8)*.38+n(x,y,16)*.24+n(x,y,32)*.16+n(x,y,64)*.12+detail*.1;
    data.set([rough*255,detail*255,src[i]*255,255],4*i);
  }
  const tex=new T.DataTexture(data,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}
const noiseMap=buildNoise(),clockTime={value:0};
function distress(material,weapon=false){
  material.onBeforeCompile=shader=>{
    shader.uniforms.surfaceNoise={value:noiseMap};
    const vary='varying vec3 vCoord; varying vec3 vAxis;\n';
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvCoord=position; vAxis=normal;');
    shader.fragmentShader=vary+'uniform sampler2D surfaceNoise;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      vec3 axis=abs(normalize(vAxis));
      vec2 plane=axis.y>max(axis.x,axis.z)?vCoord.xz:(axis.x>axis.z?vCoord.zy:vCoord.xy);
      ${weapon?`
        vec3 pat=texture2D(surfaceNoise,plane*2.6).rgb;
        float streak=texture2D(surfaceNoise,plane*vec2(.7,13.)).r;
        float wear=smoothstep(.77,.88,pat.g)*.1;
        bool timber=diffuseColor.r>diffuseColor.b*2.0;
        diffuseColor.rgb*=.70+pat.b*.38+pat.r*.23;
        if(timber)diffuseColor.rgb*=.47+streak*1.06;
        else diffuseColor.rgb+=wear+max(0.,streak-.69)*.09;
      `:`
        vec3 pat=texture2D(surfaceNoise,plane*.235).rgb;
        vec3 dirt=texture2D(surfaceNoise,plane*.077).rgb;
        float runs=texture2D(surfaceNoise,plane*vec2(.68,.045)).r;
        float chips=smoothstep(.64,.81,pat.r*.6+pat.g*.4);
        float base=1.-smoothstep(-.22,1.4,vCoord.y+dirt.r*.62);
        float shade=(.45+pat.g*.58+pat.b*.32+pat.r*.23);
        shade*=.59+dirt.r*.7+(runs-.5)*.29;
        shade*=1.-.47*chips-.32*base;
        diffuseColor.rgb*=max(.18,shade);
      `}`);
  };
  material.customProgramCacheKey=()=>weapon?'brushed':'weathered';
}
function warSky(){
  const sky=new T.Mesh(new T.SphereGeometry(136,40,30),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{noiseMap:{value:noiseMap},time:clockTime},
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D noiseMap; uniform float time; varying vec3 dir;
    void main(){
      vec3 d=normalize(dir);
      float h=max(.01,d.y);
      vec3 sun=normalize(vec3(.315,.395,-1.));
      float r=distance(sun,d);
      vec3 air=mix(vec3(1.,.80,.59),vec3(.29,.44,.54),smoothstep(.02,.62,h));
      air=mix(air,vec3(.12,.23,.34),smoothstep(.5,1.,h));
      vec2 coord=d.xz/(h+.07)*.145+vec2(time*.0014,0.);
      float billow=texture2D(noiseMap,coord).r*.75+texture2D(noiseMap,coord*2.85).r*.25;
      float mask=smoothstep(.40,.62,billow)*smoothstep(.01,.18,h);
      vec3 cloud=mix(vec3(.99,.85,.68),vec3(.29,.34,.39),smoothstep(.43,.78,billow));
      vec3 col=mix(air,cloud,.94*mask);
      col+=vec3(1.,.74,.37)*(.52*exp(-r*5.)+.20*exp(-r*2.));
      col+=vec3(1.,.81,.55)*(.57*exp(-r*18.)+1.-smoothstep(.026,.03,r));
      gl_FragColor=vec4(col,1.);
    }`
  }));
  scene.add(sky);
}
function smoke(x,y,z,w,h,hot){
  const plume=new T.Mesh(flat,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{noiseMap:{value:noiseMap},time:clockTime,offset:{value:rand()*30},hot:{value:hot}},
    vertexShader:`varying vec2 coord;void main(){coord=uv;
    vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
    p.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
    gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 coord;uniform float time,offset,hot;uniform sampler2D noiseMap;
    void main(){
      vec2 uv=coord;float h=uv.y;
      vec2 p=vec2(uv.x,h-time*.036)+offset;
      float f=texture2D(noiseMap,p*.95).r;
      float n=texture2D(noiseMap,p*1.85+vec2(f*.24,-time*.023)).r;
      float d=abs(uv.x-.29-.34*h+(n-.5)*.27+(f-.5)*.13);
      float m=(.18+h*.52)*(f*.78+n*.45);
      float a=(1.-smoothstep(.15*m,m,d))*(1.-smoothstep(.32,1.,h))*smoothstep(0.,.06,h);
      float fire=(1.-smoothstep(.02,.10+.07*n,h))*(.75+.25*sin(time*21.+n*34.))*hot;
      vec3 col=mix(vec3(.11,.102,.105),vec3(.49,.45,.42),smoothstep(.25,.85,f*.4+n*.6));
      col+=vec3(1.,.39,.03)*fire*1.95;
      gl_FragColor=vec4(col,a*.93);
    }`
  }));
  plume.scale.set(w,h,1);plume.position.set(x+.21*w,y+h/2,z);scene.add(plume);
}
function atmosphere(){
  smoke(-3.2,0,-19,10,27,1);
  smoke(-4,0,-21,12,19,1);
  smoke(12,4,-12,10,21,1);
  smoke(-10,5,15,12,28,1);
  smoke(-13,3,-8,9,12,1);
  const ash=new T.BufferGeometry(),points=[];
  for(let i=0;i<580;i++)points.push(rand()*46-23,rand()*13-1,rand()*46-23);
  ash.setAttribute('position',new T.Float32BufferAttribute(points,3));
  scene.add(new T.Points(ash,new T.ShaderMaterial({
    uniforms:{time:clockTime},transparent:true,depthWrite:false,
    vertexShader:`uniform float time; varying float seed;
    void main(){
      seed=fract(position.x*37.);
      vec3 p=position;p.x=mod(p.x+23.+time*(.45+seed*.55),46.)-23.;
      p.y+=sin(time+p.z)*.27;
      vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
      gl_PointSize=clamp(18./max(1.,-v.z),1.,4.);
    }`,
    fragmentShader:`varying float seed;void main(){
      float a=1.-smoothstep(.05,.5,distance(gl_PointCoord,vec2(.5)));
      gl_FragColor=vec4(mix(vec3(.98,.91,.76),vec3(1.,.42,.03),step(.82,seed)),a*.66);
    }`
  })));
}
function scorchMap(){
  return paint(256,256,(g,w,h)=>{
    const grad=g.createRadialGradient(128,128,5,128,128,125);
    grad.addColorStop(0,'#171515ec');grad.addColorStop(.32,'#271c1591');grad.addColorStop(1,'#24171200');
    g.fillStyle=grad;g.fillRect(0,0,w,h);
    for(let j=0;j<1400;j++){
      const r=rand()*117,a=rand()*TAU;
      g.fillStyle=pick(['#47362dad','#17131180','#61504099']);
      g.fillRect(128+Math.cos(a)*r,128+Math.sin(a)*r,rand()*4,rand()*3);
    }
  });
}
const scorch=scorchMap();
function barrier(x,z,len,rot=0){
  const p=group(world,x,0,z);p.rotation.y=rot;
  if(rot)wall(x,z,1,len);else wall(x,z,len,1);
  box(p,0x938878,0,.52,0,len,1.04,.85);
  box(p,0xb2a895,0,1.43,0,len,.86,.55);
  for(const s of [-1,1]){
    box(p,0x928677,0,1.11,s*.326,len,.5,.17).rotation.x=-s*.3;
    box(p,0x363736,0,1.59,s*.28,len-.2,.28,.018);
    for(let j=-len/2+.36;j<len/2-.2;j+=.52)
      box(p,0xe49936,j,1.59,s*.303,.21,.315,.016).rotation.z=-.5;
    for(const k of [-.34,.34])box(p,0x272423,k*len,.37,s*.432,.26,.16,.015);
    decal(p,scorch,-s*.64,.82,s*.46,1.3,1.2).rotation.y=s>0?0:PI;
  }
  shadow(world,x,z,len*1.6,2.5);
}
function bags(x,z,len){
  const p=group(world,x,0,z);
  wall(x,z,len,.9);
  for(let row=0;row<6;row++){
    for(let i=0;i<len;i++){
      const pos=i-(len-1)/2+(row%2-.5)*.24;
      const c=pick([0x8e7951,0x9c895f,0x7c714e,0xb09a70]);
      const bag=mesh(p,new T.SphereGeometry(1,9,6),c,pos,.165+row*.303,rand()*.07,.64,.215,.457);
      bag.rotation.y=(rand()-.5)*.28;bag.rotation.z=(rand()-.5)*.12;
      box(p,0x554c38,pos,.165+row*.303,.44,.78,.015,.029).rotation.z=bag.rotation.z;
    }
  }
  shadow(world,x,z,len*1.8,2);
}
function debris(x,z,r){
  const m=decal(world,scorch,x,.023,z,r*2.5,r*2.5);m.rotation.x=-PI/2;
  for(let j=0;j<42;j++){
    const d=rand()*r,a=rand()*TAU,s=(.06+rand()*.24)*(1-d/(r*1.3));
    const rock=mesh(world,j%3?cube:sphere,pick([0x716453,0x9e8267,0x594539,0xb5a58d]),x+d*Math.cos(a),.02,z+d*Math.sin(a),s*1.6,s*.79,s);
    rock.rotation.set(rand(),a,rand());
  }
}
function wreckage(){
  bags(-4.9,5,4);bags(4.4,-7,3);bags(10,9,3);
  barrier(-2.9,-4,3.8);barrier(.3,-14,4);barrier(-12,0,4);
  for(const [x,z] of [[4.2,9],[-4.3,2],[2.5,-5.7],[-3.9,-8],[9,9.5],[11,-6],[-12,12],[-1.6,8.7],[6,3],[0,-14]])debris(x,z,1.9);
  for(let j=-16;j<=15;j+=4){
    // Defensive wire over the seawall
    const post=V(j,1.93,-18.49);
    rod(world,0x393938,V(j,1,-18.5),post,.044);
    for(let k=0;k<2;k++)rod(world,0x514740,V(j,1.5+.39*k,-18.5),V(j+4,1.5+.39*k,-18.5),.014);
    let old=post;
    for(let n=1;n<=76;n++){
      const a=n*.59;
      const v=V(j+n/19,1.62+.33*Math.cos(a),-18.5+.28*Math.sin(a));
      rod(world,0x56473a,old,v,.012);old=v;
    }
  }
  for(let n=0;n<13;n++){
    const x=n-9,h=1+rand()*3;
    box(world,0x514c45,x,h*.45,-22,1,h,2);
    for(let j=0;j<3;j++)rod(world,0x322d26,V(x-.35+j*.33,h*.9,-22),V(x-.4+j*.3+rand()*.4,h+rand()*1.3,-22),.032);
  }
  for(let j=0;j<3;j++){
    const p=group(world,-6+j*4,0,-16.7);
    for(let k=0;k<3;k++){
      const girder=group(p,0,.79,0);girder.rotation.y=k*TAU/3;
      girder.rotation.x=.95;
      box(girder,0x3f3935,0,0,0,.19,2.75,.09);
      for(let s of [-1,1])box(girder,0x584837,s*.106,0,0,.04,2.75,.22);
    }
    wall(p.position.x,p.position.z,1.5,1.5);
  }
  atmosphere();
}
function damageHouse(p,w,h,d){
  for(let side of [0,PI/2,PI,-PI/2]){
    const face=group(p);face.rotation.y=side;
    const depth=side%PI?w/2:d/2,width=side%PI?d:w;
    for(let j=0;j<5;j++){
      const x=(rand()-.5)*(width-1.7),y=rand()*(h-1)+.54,sz=rand()*1.34+.42;
      decal(face,scorch,x,y,depth+.024,sz,sz);
      for(let k=0;k<7;k++){
        const gx=x+(rand()-.5)*.64,gy=y+(rand()-.5)*.54;
        gem(face,0x5a493a,gx,gy,depth+.016,.065,.069,.021);
        gem(face,0x282421,gx,gy,depth+.032,.036,.036,.02);
      }
    }
    for(let j=0;j<11;j++){
      const x=(rand()-.5)*width;
      const slab=box(face,pick([0x66594b,0xa6937b,0x7b7160]),x,h+.66,depth-.32,.4+rand()*.85,rand()*.78,.58);
      slab.rotation.z=(rand()-.5)*.68;
      if(j%4===0)rod(face,0x40392e,V(x,h+.6,depth-.2),V(x+rand()*.5,h+1.45,depth-.2),.029);
    }
  }
}

buildMap();
