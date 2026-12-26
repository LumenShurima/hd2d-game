'use strict';
// A miniature clearing in world units. Only the actor texture changes while
// editing; vegetation, masonry and lantern geometry are batched once.
function makeStage(canvas){
  const T=THREE;
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene();
  scene.background=new T.Color(0x304c50);
  scene.fog=new T.FogExp2(0x214852,.043);
  const camera=new T.OrthographicCamera(-2,2,2,-2,.05,32);
  const target=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  target.depthTexture=new T.DepthTexture(1,1);
  const post=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const uniforms={frame:{value:target.texture},texel:{value:new T.Vector2()},depthMap:{value:target.depthTexture},lightUV:{value:new T.Vector2()},lampUV:{value:new T.Vector2()}};
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`uniform sampler2D frame;
      uniform vec2 texel;
      uniform sampler2D depthMap; uniform vec2 lightUV; uniform vec2 lampUV;
      varying vec2 vUv;
      void main(){
        vec2 uv=vUv;
        float tilt=smoothstep(.22,.52,abs(uv.y-.49));
        float protect=1.-smoothstep(.14,.29,abs(uv.x-.5));
        float depth=texture2D(depthMap,uv).r;
        float farBlur=smoothstep(.257,.36,depth);
        float radius=max(farBlur*.009,tilt*(1.-protect*.96)*.011)/texel.y;
        vec3 c=texture2D(frame,uv).rgb;
        if(radius>.48){
          vec3 sum=c*2.;
          for(int i=0;i<8;i++){
            float a=float(i)*2.39996;
            vec2 offset=vec2(cos(a),sin(a))*sqrt((float(i)+1.)/8.);
            sum+=texture2D(frame,uv+texel*radius*offset).rgb;
          }
          c=sum/10.;
        }
        vec2 metric=vec2(texel.y/texel.x,1.);
        float d=min(length((uv-lightUV)*metric),length((uv-lampUV)*metric));
        c+=vec3(1.,.36,.045)*(1.1*exp(-d*32.)+.16*exp(-d*8.));
        c=pow(c,vec3(1.09))*vec3(1.05,1.04,1.);
        c*=1.-.68*smoothstep(.25,.73,distance(uv,vec2(.5,.48)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })));
  let seed=781;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const pick=colors=>colors[Math.floor(rand()*colors.length)];
  const tau=Math.PI*2;
  const cube=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(.5,0);
  const log=new T.CylinderGeometry(.39,.55,1,8), disk=new T.CylinderGeometry(.5,.5,1,16);
  const leaves=[0x214035,0x354e29,0x496e25,0x77a12d,0x9dae23,0xc0ba35];
  const stones=[0x686966,0x797870,0x79796c,0x666965,0x858473];
  const wood=[0x1a2221,0x302521,0x3a2c21,0x252328];
  const batches=new Map(),obj=new T.Object3D();
  function add(geometry,color,x,y,z,w,h,d,ry=0,rz=0,rx=0){
    if(!batches.has(geometry)) batches.set(geometry,[]);
    obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz);obj.updateMatrix();
    batches.get(geometry).push([obj.matrix.clone(),new T.Color(color)]);
  }
  function bush(x,y,z,s,flower){
    for(let i=0;i<10;i++){
      const a=i*2.4,l=(.2+rand()*.36)*s;
      add(rock,pick(leaves),x+Math.cos(a)*s*.16,y+l*.24,z+Math.sin(a)*s*.16,
        .13*s,l,.15*s,a,.45+rand()*.75);
    }
    if(flower) for(let j=0;j<4;j++){
      const px=x+(rand()-.5)*.4*s,pz=z+(rand()-.5)*.4*s,h=(.25+rand()*.22)*s;
      add(cube,0x719040,px,y+h/2,pz,.016,h,.016);
      add(rock,pick([0xffb941,0xf5d16d,0xffefc6,0xd96f36]),px,y+h,pz,.1*s,.08*s,.1*s);
    }
  }
  function tree(x,z,w){
    const bark=pick(wood);
    add(log,bark,x,2,z,w,6,w,rand(),(rand()-.5)*.16);
    for(let j=0;j<9;j++){
      const a=j*tau/9;
      add(log,pick(wood),x+Math.sin(a)*w*.44,.3,z+Math.cos(a)*w*.44,w*.24,2.1,w*.24,a,0,-.43);
    }
    for(let j=0;j<9;j++){
      add(rock,pick(leaves.slice(0,3)),x+(rand()-.5)*2,2.7+rand(),z+rand(),1.6,1.3,1.8);
    }
  }
  add(cube,0x334633,0,-.79,0,24,.54,22);
  for(let i=0;i<38;i++) tree((rand()-.5)*19,-3-rand()*7,.48+rand());
  for(const s of [-1,1]){
    tree(s*2.76,-1.1,1.08);
    tree(s*4.5,.32,1.65);
    for(let i=0;i<5;i++){
      const x=s*(1.54+i*.18),z=-2.4-rand()*.8,n=2+Math.floor(rand()*6);
      for(let j=0;j<n;j++)add(cube,pick(stones),x,j*.35-.35,z,.51,.34,.57,i*.18);
      add(cube,0x57673e,x,n*.35-.47,z,.63,.14,.68,i*.18);
    }
  }
  for(let i=0;i<250;i++){
    const x=rand()*12-6,z=rand()*7-5.3;
    if(Math.abs(x)<1.68 && z> -1.7)continue;
    const h=.24+rand()*.95;
    add(rock,pick([0x2c4637,0x4b5d47,0x435245,0x556a39]),x,-.45,z,h*1.8,h,h*1.46,rand());
    if(i%3===0)bush(x,-.46+h*.35,z,.8+rand(),i%4===0);
  }
  // Weathered stone dais, inset brass bands and radial paving.
  for(const [y,d,c] of [[-.46,3.66,0x424442],[-.3,3.35,0x656456],[-.14,3.08,0x464943]]){
    add(disk,c,0,y,0,d,.19,d,Math.PI/16);
  }
  add(disk,0x989486,0,-.064,0,2.08,.13,2.08);
  for(let j=0;j<16;j++){
    const a=j*tau/16;
    const at=(r,y,color,w,h,d)=>add(cube,color,Math.sin(a)*r,y,Math.cos(a)*r,w,h,d,a);
    at(1.255,-.068,pick(stones),.479,.13,.55);
    at(.948,.005,0xbd9b58,.378,.012,.027);
    at(.9,.005,0x524c40,.36,.011,.014);
    at(1.265,.001,0xb08f58,.08,.012,.08);
    if(j%4===0)at(.8,.005,0xcdaf6b,.07,.012,.14);
    for(let i=0;i<8;i++){
      const r=.35+rand()*1.05;
      at(r,.008,pick([0x8c8979,0x716f65,0xb0ab92]),.025+rand()*.06,.009,.028);
    }
    if(j!==0 && j!==1 && j!==15){
      const radius=1.64;
      bush(Math.sin(a)*radius,-.24,Math.cos(a)*radius,.7+rand()*.35,j%3===1);
    }
  }
  for(let i=0;i<3;i++)add(cube,pick(stones),0,-.2-i*.14,1.57+i*.3,1.39+i*.16,.18,.38);
  for(const s of [-1,1])for(let i=0;i<14;i++){
    bush(s*(.85+rand()*2.6),-.37,1.45+rand()*.8,1.1+rand()*.85,true);
  }
  // A carpet of undergrowth and small flowers at different focal depths.
  for(let i=0;i<100;i++){
    const x=(rand()-.5)*8,z=-1.8-rand()*3;
    add(rock,pick(leaves.slice(0,4)),x,rand()*.77,z,.8,.8,.8);
  }
  for(const sign of [-1,1]){
    for(let j=0;j<12;j++){
      const x=sign*(.72+rand()*1.5),z=-.75-rand()*1.65;
      bush(x,.04,z,.86+rand()*.72,true);
      const h=.33+rand()*.55;
      add(cube,0x527421,x,h/2,z,.017,h,.017);
      for(let i=0;i<4;i++)add(rock,pick([0x7398ff,0xb4cdff,0x475ada,0xffd766]),x+rand()*.08,h+i*.056,z,.12-i*.018,.095,.1);
    }
  }
  const flame=new T.MeshBasicMaterial({color:0xffecae});
  function lantern(x,z,height){
    const metal=0x43322a;
    add(cube,0x535148,x,-.04,z,.47,.48,.47);
    add(cube,0x81755f,x,.21,z,.54,.13,.54);
    add(cube,metal,x,.22+height/2,z,.12,height,.12);
    const y=.46+height;
    for(const dy of [-.22,.22])add(cube,metal,x,y+dy,z,.42,.08,.42);
    add(cube,metal,x,y-.075,z+.155,.3,.026,.03);
    add(cube,metal,x,y+.09,z+.155,.3,.024,.03);
    add(cube,metal,x,y,z+.16,.023,.4,.03);
    for(const s of [-1,1])for(const v of [-1,1])add(cube,metal,x+s*.15,y,z+v*.15,.035,.4,.035);
    add(log,metal,x,y+.3,z,.43,.12,.43);
    add(rock,0xaa8042,x,y+.4,z,.11,.14,.11);
    const glass=new T.Mesh(cube,flame);
    glass.scale.set(.28,.38,.28);glass.position.set(x,y,z);scene.add(glass);
    const light=new T.PointLight(0xff852f,4.5,4.8,2);
    light.position.set(x,y,z+.22);
    scene.add(light);
    return light;
  }
  const lamp=lantern(-1.27,-.42,.82);
  const second=lantern(1.32,-1.36,.36);
  function patina(bark){
    const c=document.createElement('canvas');c.width=c.height=64;
    const g=c.getContext('2d');
    g.fillStyle='#dedbcf';g.fillRect(0,0,64,64);
    for(let i=0;i<1000;i++){
      g.fillStyle=pick(['#fcf8ee','#cac5bb','#ada99c','#e7e3dd','#fffbf3','#c5bfb1']);
      g.fillRect(Math.floor(rand()*64),Math.floor(rand()*64),bark?1:1+Math.floor(rand()*4),bark?8+rand()*22:1+Math.floor(rand()*2));
    }
    const map=new T.CanvasTexture(c);
    map.magFilter=map.minFilter=T.NearestFilter;map.colorSpace=T.SRGBColorSpace;
    return map;
  }
  const stoneMap=patina(false),barkMap=patina(true);
  for(const [geometry,items] of batches){
    const material=new T.MeshLambertMaterial({flatShading:true,map:geometry===log?barkMap:stoneMap});
    const group=new T.InstancedMesh(geometry,material,items.length);
    items.forEach(([m,c],i)=>{group.setMatrixAt(i,m);group.setColorAt(i,c);});
    group.receiveShadow=true;
    scene.add(group);
  }
  scene.add(new T.HemisphereLight(0xfff1dc,0x697c89,.96));
  const key=new T.DirectionalLight(0xffe9bf,2.35);
  key.position.set(-3.9,5,1.65);key.castShadow=true;
  key.shadow.mapSize.set(512,512);
  Object.assign(key.shadow.camera,{left:-3,right:3,bottom:-3,top:3,near:.2,far:14});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias=-.00035;key.shadow.normalBias=.008;
  scene.add(key);
  const motif=new T.BufferGeometry(),dots=new T.Float32BufferAttribute(new Float32Array(76*3),3);
  motif.setAttribute('position',dots);
  for(let i=0;i<dots.count;i++)dots.setXYZ(i,rand()*8-4,rand()*3,-rand()*3);
  const sparks=new T.Points(motif,new T.PointsMaterial({size:.034,color:0xffcc61,transparent:true,opacity:.85}));
  scene.add(sparks);
  const sprite=document.createElement('canvas');sprite.width=32;sprite.height=48;
  const ctx=sprite.getContext('2d'),texture=new T.CanvasTexture(sprite);
  texture.colorSpace=T.SRGBColorSpace;
  texture.magFilter=T.NearestFilter;texture.minFilter=T.NearestFilter;texture.generateMipmaps=false;
  // A cutout mesh supports depth passes and casts the silhouette of the current frame.
  const actor=new T.Mesh(new T.PlaneGeometry(1.4,2.1),
    new T.MeshBasicMaterial({map:texture,alphaTest:.5,side:T.DoubleSide,fog:false}));
  actor.castShadow=true;
  scene.add(actor);
  const contact=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0x251824,transparent:true,opacity:.36,depthWrite:false}));
  contact.rotation.x=-Math.PI/2;
  contact.position.set(0,.021,.37);
  contact.scale.set(.34,.15,1);
  scene.add(contact);
  let last=0,handle=0,zoom=false,dirty=true;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio,1.5,960/Math.max(w,h));
    const pw=Math.round(w*dpr),ph=Math.round(h*dpr);
    renderer.setSize(pw,ph,false);target.setSize(pw,ph);uniforms.texel.value.set(1/pw,1/ph);
    const half=zoom ? .86:1.79;
    camera.left=-half*w/h;camera.right=half*w/h;camera.top=half;camera.bottom=-half;
    const y=zoom?1.48:.99;
    camera.position.set(0,y+2.9,7);camera.lookAt(0,y,0);camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for(const [source,uniform] of [[lamp,uniforms.lightUV],[second,uniforms.lampUV]]){
      const pos=source.position.clone();pos.z-=.22;pos.project(camera);
      uniform.value.set(.5+.5*pos.x,.5+.5*pos.y);
    }
    actor.quaternion.copy(camera.quaternion);
    actor.position.set(0,.899,0);
    dirty=true;
  }
  new ResizeObserver(resize).observe(canvas);
  function loop(now){
    handle=requestAnimationFrame(loop);
    if(document.hidden || (now-last<66 && !dirty))return;
    last=now;
    const t=now*.001;
    lamp.intensity=4.5+.35*Math.sin(t*9)+.44*Math.cos(t*4);
    sparks.position.set(Math.sin(t*.34)*.28,.15*Math.cos(t*.66),0);
    if(dirty)renderer.shadowMap.needsUpdate=true;
    dirty=false;
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    renderer.setRenderTarget(null);renderer.render(post,quadCam);
  }
  return {
    update(tile,close){
      ctx.clearRect(0,0,32,48);ctx.drawImage(tile,0,0);
      texture.needsUpdate=true;dirty=true;
      if(close!==zoom || !handle){zoom=close;resize();}
      if(!handle)handle=requestAnimationFrame(loop);
    },
    stop(){cancelAnimationFrame(handle);handle=0;}
  };
}
