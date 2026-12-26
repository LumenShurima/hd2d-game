'use strict';
// Exported LPC scenery. Attribution and changes are listed in lpc-credits.html.
async function startRapids(){
  const loader=new THREE.TextureLoader();
  const [map,floorMap,atlas]=await Promise.all([
    fetch('assets/rapids.json').then(r=>r.json()),
    loader.loadAsync('assets/rapids-floor.png'),
    loader.loadAsync('assets/rapids-atlas.png')
  ]);
  const height=map.walls.length,width=map.walls[0].length;
  function walkable(u,v){return map.walls[Math.floor(v)]?.[Math.floor(u)]==='0'}
  const level={
    free(u,v){
      return walkable(u-.17,v-.11)&&walkable(u+.17,v-.11)&&
             walkable(u-.17,v+.11)&&walkable(u+.17,v+.11);
    }
  };
  const scene=new THREE.Scene(),renderer=new THREE.WebGLRenderer({canvas,antialias:false});
  const T=THREE;
  const camera=new T.PerspectiveCamera(34,1,.5,65);
  const clock={value:0},focus={value:14};
  scene.background=new T.Color(0xffe5b5);
  scene.fog=new T.Fog(0xffdeb0,16,31);
  function crisp(t){
    t.colorSpace=T.SRGBColorSpace;
    t.magFilter=t.minFilter=T.NearestFilter;t.generateMipmaps=false;
    return t;
  }

  // Project the actual canopy silhouettes onto a single shadow mask.
  const mask=document.createElement('canvas'),density=24;
  mask.width=width*density;mask.height=height*density;
  const brush=mask.getContext('2d');
  brush.filter='blur(3px)';
  for(const [name,x,z] of map.props){
    const [u,v,w,h]=map.frames[name];
    brush.setTransform(density/32,0,-density/32*.75,-density/32*.57,x*density/32,z*density/32);
    brush.drawImage(atlas.image,u,v,w,h,-w/2,-h,w,h);
  }
  const lamps=[[12.77,13.33],[16.07,13.33],[18.84,9.23],[25.28,12.38],[15.16,5.23],[3.27,17.27],[26.84,13.15]];
  floorMap.wrapS=floorMap.wrapT=T.MirroredRepeatWrapping;
  const terrain=new T.ShaderMaterial({
    uniforms:{land:{value:crisp(floorMap)},shade:{value:new T.CanvasTexture(mask)},clock,focus,
      size:{value:new T.Vector2(width,height)},lamps:{value:lamps.map(a=>new T.Vector2(...a))}},
    vertexShader:`
      varying vec2 world;
      varying float depth;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xz;
        vec4 eye=viewMatrix*p;
        depth=-eye.z;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform sampler2D land,shade;
      uniform float clock,focus;
      uniform vec2 size,lamps[7];
      varying vec2 world;
      varying float depth;
      float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
      void main(){
        vec2 uv=vec2(world.x/size.x,1.-world.y/size.y);
        vec3 c=texture2D(land,uv).rgb;
        float t=clock;
        float sh=texture2D(shade,uv+vec2(.002*sin(t*1.7+world.y*3.),0.)).a;
        float leaf=sin(world.x*1.83-world.y*1.18+t*.17)+sin(world.x*3.4+world.y*1.6-t*.23);
        float ray=smoothstep(-.25,1.7,leaf);
        vec3 sun=mix(vec3(.87,.72,.52),vec3(1.64,1.32,.84),ray);
        vec3 light=mix(sun,vec3(.36,.46,.65),sh*.88);
        float water=step(c.r*3.+.035,c.b)*step(c.g*1.12,c.b);
        if(water>.5){
          vec2 q=floor(world*32.)/32.;
          float w=sin(7.*q.x+24.*q.y-t*2.)+.58*sin(33.*q.y+cos(11.*q.x)-t*3.3);
          float ripple=smoothstep(1.15,1.55,w);
          float gleam=pow(max(0.,cos((q.x+q.y*.18)*2.+sin(q.y*7.+t)*.48)),5.);
          c=mix(vec3(.012,.13,.18),vec3(.025,.43,.47),.38+.2*w+.17*sin(q.x*4.));
          c+=vec3(.32,.8,.85)*ripple*(.25+gleam);
          c+=vec3(1.,.92,.63)*smoothstep(.92,1.,hash(vec2(floor(q.x*6.),q.y)*9.))*gleam*(.55+.45*sin(t*2.3+q.y*16.));
          light=mix(light,vec3(.9,1.,1.),.65);
        }
        for(int i=0;i<7;i++){
          vec2 d=world-lamps[i];
          light+=vec3(2.65,1.07,.18)*max(0.,1.-dot(d,d)*.135)/(1.+dot(d,d))*(1.+.045*sin(t*6.+float(i)));
        }
        c*=light;
        float outside=length(max(abs(world-size*.5)-size*.5,vec2(0.)));
        c=mix(c,vec3(.022,.073,.065),smoothstep(0.,3.,outside));
        c=mix(c,vec3(.98,.70,.39),smoothstep(2.,15.,depth-focus)*.59);
        gl_FragColor=vec4(c,1.);
      }`
  });
  const floor=new T.Mesh(new T.PlaneGeometry(width+80,height+80),terrain);
  floor.rotation.x=-Math.PI/2;floor.position.set(width/2,0,height/2);scene.add(floor);
  function card(material,w,h){
    const obj=new T.Sprite(material);
    obj.center.set(.5,0);obj.scale.set(w,h,1);scene.add(obj);return obj;
  }
  const materials={};
  for(const [name,[u,v,w,h]] of Object.entries(map.frames)){
    const t=crisp(atlas.clone());
    t.repeat.set(w/atlas.image.width,h/atlas.image.height);
    t.offset.set(u/atlas.image.width,1-(v+h)/atlas.image.height);
    materials[name]=new T.SpriteMaterial({map:t,alphaTest:.4,transparent:false});
  }
  const trees=[];
  function place(name,x,z,s=1){
    const [,,w,h]=map.frames[name],tree=name==='oak'||name==='pine';
    const mat=tree?materials[name].clone():materials[name];
    const obj=card(mat,w*s/32,h*s/32);
    obj.position.set(x,.01,z-.01);
    if(tree){
      mat.alphaTest=.72;
      trees.push(obj);
    }
  }
  for(const [name,u,v] of map.props)place(name,u/32,v/32);
  let seed=983;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Enclose the playable area with staggered tree lines.
  for(let row=0;row<3;row++){
    for(let i=-8;i<width+9;i+=2.45){
      place(rand()<.5?'pine':'oak',i+rand(),-row*3-rand(),1.2+rand()*.68);
      if(!row)place('pine',i+rand(),height+4.2,1.15);
    }
    for(let i=1;i<height+4;i+=2.3){
      for(const sign of [-1,1])place(rand()<.5?'pine':'oak',width/2+sign*(width/2+1.3+row*2.65),i+rand(),1+rand()*.6);
    }
  }
  const pieces=[],pose=new T.Object3D();
  function piece(x,y,z,w,h,d,color,angle=0){
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,angle,0);
    pose.updateMatrix();pieces.push([pose.matrix.clone(),new T.Color(color)]);
  }
  const bulbs=[];
  for(const [x,z] of lamps){
    piece(x,.1,z,.54,.2,.54,0x494143);
    piece(x,.3,z,.38,.29,.38,0x807063);
    piece(x,.78,z,.16,.82,.16,0x4f3426);
    piece(x,1.18,z,.46,.12,.46,0x48322b);
    for(const i of [-1,1])for(const j of [-1,1])piece(x+i*.17,1.44,z+j*.17,.036,.45,.036,0x40231b);
    piece(x,1.7,z,.52,.1,.52,0x503935);
    piece(x,1.8,z,.34,.12,.34,0x795335);
    piece(x,1.93,z,.11,.18,.11,0xa97b4a);
    const bulb=new T.Mesh(new T.BoxGeometry(.31,.43,.31),new T.MeshBasicMaterial({color:0xffed9d,fog:false}));
    bulb.position.set(x,1.44,z);bulbs.push(bulb);scene.add(bulb);
  }
  const sun=new T.DirectionalLight(0xffdfab,2.5);
  sun.position.set(-5,8,-3);
  scene.add(sun,new T.HemisphereLight(0xfff1ce,0x7786a1,1.65));
  const flame=new T.PointLight(0xff9e38,3,4);
  scene.add(flame);
  for(const [name,u,v] of map.props){
    if(!['pine','oak','rock'].includes(name))continue;
    const color=[0xffdf67,0xff7d55,0xffefd3,0x94beff][Math.floor(rand()*4)];
    const start=u/32+(rand()<.5?-.85:.85);
    for(let j=0;j<16;j++){
      const a=start+(rand()-.5)*.83,b=v/32+rand()*.42-.1,h=.10+rand()*.24;
      if(!walkable(a,b))continue;
      piece(a,h*.5,b,.14,h,.16,rand()>.5?0x83a734:0x426f28,rand()*3);
      if(j%3)piece(a,h,b,.105,.075,.105,color,rand());
    }
  }
  const props=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),pieces.length);
  pieces.forEach(([matrix,color],i)=>{props.setMatrixAt(i,matrix);props.setColorAt(i,color)});
  scene.add(props);
  const dust=new T.BufferGeometry();
  const pos=new T.Float32BufferAttribute(new Float32Array(100*3),3);
  dust.setAttribute('position',pos);
  const motes=new T.Points(dust,new T.PointsMaterial({size:.037,color:0xffed96,transparent:true,opacity:.75,depthWrite:false}));
  motes.frustumCulled=false;scene.add(motes);

  const hero=crisp(new T.Texture());hero.repeat.set(1/8,1/16);
  const actor=card(new T.SpriteMaterial({map:hero,alphaTest:.5,transparent:false}),2,2);
  actor.center.y=1/64;
  const shadow=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({
    color:0x111827,transparent:true,opacity:.47,depthWrite:false
  }));
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(.43,.22,1);scene.add(shadow);
  const cast=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({
    map:hero,color:0x142336,transparent:true,opacity:.45,depthWrite:false,side:T.DoubleSide
  }));
  cast.matrixAutoUpdate=false;scene.add(cast);

  // Focus follows the actor's depth rather than a fixed strip of the screen.
  const target=new T.WebGLRenderTarget(1,1);
  target.depthTexture=new T.DepthTexture(1,1);
  const post=new T.Scene(),quad=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const pixel=new T.Vector2(),lights=bulbs.map(()=>new T.Vector3());
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{frame:{value:target.texture},depthMap:{value:target.depthTexture},pixel:{value:pixel},focus,clock,lights:{value:lights}},
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D frame,depthMap;
      uniform vec2 pixel;
      uniform float focus,clock;
      uniform vec3 lights[7];
      varying vec2 st;
      void main(){
        float depth=32.5/(65.-texture2D(depthMap,st).r*64.5);
        float blur=smoothstep(1.6,6.6,abs(depth-focus));
        float radius=blur*min(5.5,.007/pixel.y);
        vec3 c=texture2D(frame,st).rgb;
        if(radius>.35){
          vec3 sum=c*2.;
          for(int i=0;i<12;i++){
            float a=float(i)*2.399963;
            sum+=texture2D(frame,st+vec2(cos(a),sin(a))*sqrt((float(i)+1.)/12.)*radius*pixel).rgb;
          }
          c=sum/14.;
        }
        vec2 ratio=vec2(pixel.y/pixel.x,1.);
        float halo=0.;
        for(int i=0;i<7;i++){
          vec3 p=lights[i];
          float d=length((st-p.xy)*ratio)*p.z/13.;
          float visible=smoothstep(-1.4,-.12,depth-p.z);
          halo+=visible*(.92*exp(-d*40.)+.145*exp(-d*10.))*(1.+.06*sin(clock*6.+float(i)));
        }
        c+=vec3(1.,.38,.04)*halo;
        vec2 q=st-.5;
        float beam=st.x-st.y*.42;
        float shafts=pow(.5+.5*cos(beam*35.+clock*.16),7.)*.035+pow(.5+.5*cos(beam*14.-clock*.12),4.)*.07;
        c+=vec3(1.,.78,.44)*(shafts+.075)*(st.y*st.y)*smoothstep(.19,.8,1.-st.x)*smoothstep(-.2,3.,depth-focus);
        c=mix(c,vec3(dot(c,vec3(.21,.72,.07))),.055);
        c=pow(c,vec3(1.085))*vec3(1.15,1.04,.97)+vec3(.002,.005,.013)*max(0.,1.-c.g*3.);
        c*=1.-.60*smoothstep(.09,.51,dot(q,q));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })));
  let prev,dirty=true;
  function resize(){
    const scale=Math.min(devicePixelRatio,1.5,1440/Math.max(innerWidth,innerHeight));
    const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale);
    renderer.setSize(w,h,false);target.setSize(w,h);pixel.set(1/w,1/h);
    camera.aspect=w/h;camera.fov=camera.aspect<1?38:32;
    camera.updateProjectionMatrix();dirty=true;
  }
  window.addEventListener('resize',resize);
  function render(now){
    const dt=Math.max(0,Math.min(.05,(now-prev)/1000));prev=now;
    if(panel.open&&!dirty)return;
    dirty=false;
    if(!panel.open)update(dt,level);
    clock.value=time;
    const frame=Math.floor(phase*[0,3.6,10,15][mode])%8;
    hero.offset.set(frame/8,1-(mode*4+face+1)/16);
    actor.position.set(x,.03,y);shadow.position.set(x,.015,y);
    cast.matrix.set(1,.67,0,x+.64, 0,0,1,.012, 0,.53,0,y+.51, 0,0,0,1);
    cast.matrixWorldNeedsUpdate=true;
    camera.position.set(x,8.8,y+10.4);camera.lookAt(x,.74,y);
    camera.updateMatrixWorld();
    focus.value=actor.position.distanceTo(camera.position);
    let nearest=Infinity;
    bulbs.forEach((b,i)=>{
      const d=b.position.distanceTo(actor.position);
      if(d<nearest){nearest=d;flame.position.copy(b.position)}
      const p=lights[i].copy(b.position).project(camera);
      const depth=32.5/(65.-(p.z*.5+.5)*64.5);
      lights[i].set(p.x*.5+.5,p.y*.5+.5,depth<1?10000:depth);
    });
    flame.intensity=3+Math.sin(time*6)*.26;
    for(const tree of trees){
      const dz=tree.position.z-y,dx=Math.abs(tree.position.x-x);
      const fade=dz>0&&dz<tree.scale.y*1.65&&dx<tree.scale.x*.52;
      const mat=tree.material;
      mat.opacity+=((fade?.21:1)-mat.opacity)*Math.min(1,dt*13);
      mat.alphaTest=.72*mat.opacity;mat.transparent=mat.opacity<.99;mat.depthWrite=!mat.transparent;
    }
    for(let i=0;i<pos.count;i++){
      pos.setXYZ(i,(i*7.313+time*.23)%width,1.45+Math.sin(time*.6+i*3.7)*1.17,(i*3.762+time*.065)%height);
    }
    pos.needsUpdate=true;
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    renderer.setRenderTarget(null);renderer.render(post,quad);
  }
  return {
    play(sheet){
      reset();x=map.spawn[0]+.5;y=map.spawn[1]+.5;face=mode=phase=0;
      document.querySelector('#world header').lastChild.textContent=map.name;
      hero.image=sheet;hero.needsUpdate=true;
      resize();prev=performance.now();renderer.setAnimationLoop(render);
    },
    stop(){reset();renderer.setAnimationLoop(null)}
  };
}
