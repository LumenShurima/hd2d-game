'use strict';
const el = id => document.getElementById(id);
const canvas = el('worldView');
const panel = el('pauseMenu');
const isPaused = () => panel.open || PlayerMenu.open || combat.browsing;
const stick = el('stick');
const combat = createCombat(el('attack'),el('guard'));
let skills=null;
const keys = new Set();
let joystick = null, dx = 0, dy = 0;
let x = 360, y = 245, face = 0, mode = 0, phase = 0, time = 0;

function steer(event) {
  const rect = stick.getBoundingClientRect(), radius = rect.width * .38;
  const u = event.clientX - rect.left - rect.width/2;
  const v = event.clientY - rect.top - rect.height/2;
  const scale = Math.max(radius, Math.hypot(u,v));
  dx = u/scale;
  dy = v/scale;
  el('knob').style.transform = `translate(${dx*radius}px,${dy*radius}px)`;
}
function releaseStick(){
  joystick = null;
  dx = dy = 0;
  el('knob').style.transform = '';
  stick.classList.remove('running');
}
stick.onpointerdown = e => {
  if (joystick !== null) return;
  joystick = e.pointerId;
  stick.setPointerCapture(joystick);
  steer(e);
};
stick.onpointermove = e => { if(e.pointerId === joystick) steer(e); };
stick.onlostpointercapture = releaseStick;
function reset(){
  skills?.reset();
  combat.reset();
  releaseStick();
  keys.clear();
}
el('pause').onclick = () => {reset(); panel.showModal();};
el('resume').onclick = () => panel.close();
window.onblur = reset;
document.onvisibilitychange = reset;
window.onkeydown = e => {
  if(panel.open || el('world').hidden || combat.browsing || PlayerMenu.handleKey(e) || skills?.key(e) || combat.key(e)) return;
  if(e.code === 'Escape') {
    e.preventDefault();
    el('pause').click();
  } else keys.add(e.code);
};
window.onkeyup = e => {combat.release(e);keys.delete(e.code);};
canvas.oncontextmenu = e => e.preventDefault();
const held = (...codes) => Number(codes.some(code => keys.has(code)));

function update(dt,level,ruins=false){
  time += dt;
  skills?.step(dt);
  const u = joystick === null ? held('KeyD','ArrowRight')-held('KeyA','ArrowLeft') : dx;
  const v = joystick === null ? held('KeyS','ArrowDown')-held('KeyW','ArrowUp') : dy;
  const length = Math.hypot(u,v);
  const facing = Math.abs(u)>Math.abs(v) ? (u>0?1:3) : (v>0?0:2);
  if(combat.step(dt,length>.13?facing:face)){
    face=combat.dir;
    stick.classList.remove('running');
    mode=phase=0;
    return;
  }
  const fast = held('ShiftLeft','ShiftRight') || (joystick !== null && length>.86);
  stick.classList.toggle('running',Boolean(fast&&length>.13));
  let next = 0;
  if(length > .13){
    face = facing;
    next = fast ? 3 : 2;
    const fromX=x, fromY=y;
    const speed=PlayerMenu.speed(fast);
    if(level){
      const distance=speed*dt*(fast?5.3:2.85)/length;
      if(level.free(x+u*distance,y)&&!skills?.blocks(x+u*distance,y))x+=u*distance;
      if(level.free(x,y+v*distance)&&!skills?.blocks(x,y+v*distance))y+=v*distance;
    }else{
      const distance = speed*dt*(fast ? 119 : 58)/length;
      const bounds=ruins && y<181 ? (y<89 ? 35 : 54) : 232;
      const nextX=Math.min(360+bounds,Math.max(360-bounds,x+u*distance));
      if(!skills?.blocks((nextX-360)/40,(y-245)/30))x=nextX;
      const edge = Math.max(0,Math.abs(x-360)-110);
      const north=ruins && Math.abs(x-360)<=54 ? (Math.abs(x-360)<=35?46:89) : 181+.36*edge;
      const nextY=Math.max(north,Math.min(338-.21*edge,y+v*distance*.74));
      if(!skills?.blocks((x-360)/40,(nextY-245)/30))y=nextY;
    }
    PlayerMenu.travel(Math.hypot((x-fromX)/(level?1:40),(y-fromY)/(level?1:30)),fast);
  } else if(mode === 1 || (mode === 0 && phase>.42)) next = 1;
  if(next !== mode) phase = 0;
  mode = next;
  phase += dt;
}

// The world uses X/Z for movement and Y for height. Sprites face the perspective camera.
async function start(){
  await Promise.all([CombatArt.ready,SkillEffects.ready]);
  const mapName=new URLSearchParams(location.search).get('map');
  if(mapName==='rapids')return startRapids();
  const ruins=mapName==='ruins';
  const grove=mapName==='grove';
  const woodland=!mapName||mapName==='woodland';
  const renderer = new THREE.WebGLRenderer({canvas, antialias:false, alpha:false});
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x94ceda);
  scene.fog = new THREE.Fog(0xffefbf, 11, 35);
  const camera = new THREE.PerspectiveCamera(36,1,.1,60);
  const loader = new THREE.TextureLoader();
  const [ground,ridge,hedge,tree,flowers,stone] = await Promise.all(
    ['ground','ridge','hedge','tree','flowers','stone'].map(async name=>{
      const map = await loader.loadAsync('assets/'+name+'.png');
      map.colorSpace = THREE.SRGBColorSpace;
      map.magFilter = THREE.NearestFilter;
      map.minFilter = THREE.NearestFilter;
      return map;
    })
  );
  const plane = new THREE.PlaneGeometry(1,1);
  function card(map,w,h,x,y,z,options={}){
    const mesh = new THREE.Mesh(plane,new THREE.MeshBasicMaterial({map,alphaTest:.45,...options}));
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,1);
    scene.add(mesh);
    return mesh;
  }
  ground.wrapS=THREE.MirroredRepeatWrapping; ground.repeat.x=2; ground.offset.x=-.5;
  const floor = card(ground,52,18,0,0,0);
  floor.rotation.x=-Math.PI/2;
  const horizonCard=card(ridge,56,9,0,2.55,-15,{fog:false});
  if(!woodland)card(hedge,40,5,0,2.32,-8.8);
  const sun = new THREE.DirectionalLight(0xfff1cb,2.1);
  sun.position.set(5,8,3);
  scene.add(sun,new THREE.HemisphereLight(0xfff8e1,0x74909a,2));
  if(grove)await Grove.forest(scene,renderer,sun,floor);
  const field=woodland?await buildWoodland(scene,renderer,camera,sun,floor):null;
  const disk = new THREE.CircleGeometry(1,24);
  const shade = new THREE.MeshBasicMaterial({color:0x112235,transparent:true,opacity:.37,depthWrite:false});
  function shadow(x,z,w,h){
    const mesh=new THREE.Mesh(disk,shade);
    mesh.rotation.x=-Math.PI/2;
    mesh.scale.set(w,h,1);
    mesh.position.set(x,.012,z);
    scene.add(mesh);
    return mesh;
  }
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial({map:stone}),64);
  const block = new THREE.Object3D();
  let count=0;
  if(!woodland)for(const [x,z,n] of [[-4.3,-4.4,6],[-3,-5,3],[3,-5.2,4],[4.15,-4.6,7],[5.1,-4,2],[-7,-2,4],[7,-2,5]]){
    for(let i=0;i<=n;i++){
      const width = i===n || i===0 ? 1.02 : .79;
      block.scale.set(width,i===n ? .22 : .38,width);
      block.position.set(x,.38*i+block.scale.y/2,z);
      block.rotation.y=.08*Math.sin(i+x);
      block.updateMatrix();
      blocks.setMatrixAt(count++,block.matrix);
    }
    if(!grove)shadow(x-.3,z+.1,1,.61);
    card(flowers,1.85,.82,x,.35,z+.58);
  }
  blocks.count=grove?0:count;
  scene.add(blocks);
  if(ruins) addForestGate(scene,stone,card,flowers,shadow);
  if(!woodland)for(const sign of [-1,1]){
    if(!grove)for(const [x,z,s] of [[8,-6,9],[5.9,-3.4,7.3],[8.6,-.6,8],[9.2,3,9],[9.5,4.3,6.4]]){
      card(tree,-sign*s,s*.933,sign*x,s*.45,z);
      shadow(sign*x,z,1.8,.7);
    }
    for(const [x,z] of [[2.4,-6],[5,-2.5],[6,-1.9],[7.6,1.5],[4,4.65],[2.6,4.85],[6.8,4.2]]){
      card(flowers,2.2,.98,sign*x,.44,z);
    }
  }
  // Keep the generated atlas local to this player and reuse the texture on slot changes.
  const hero=new THREE.Texture();
  hero.colorSpace=THREE.SRGBColorSpace;
  hero.magFilter=THREE.NearestFilter;
  hero.minFilter=THREE.NearestFilter;
  hero.generateMipmaps=false;
  hero.repeat.set(1/8,1/16);
  const player = new THREE.Sprite(new THREE.SpriteMaterial({map:hero,transparent:false,alphaTest:.5}));
  player.center.set(.5,1/64);
  player.scale.set(1.45,1.45,1);
  scene.add(player);
  const loot=Armory.fieldSprite(scene,player);
  combat.bind(scene,player,null,[0,0]);
  skills=createWorldSkills({scene,camera,actor:player,combat,canvas,available:()=>!isPaused()&&!el('world').hidden,
    height:(_,z)=>ruins?Math.max(0,Math.min(1,(-z-3.04)/1.94))*.624:0});
  const contact = shadow(0,0,.4,.24);
  const dust = new THREE.BufferGeometry();
  const positions = new THREE.Float32BufferAttribute(new Float32Array(150*3),3);
  dust.setAttribute('position',positions);
  const motes = new THREE.Points(dust,new THREE.PointsMaterial({color:0xfff6a0,size:.036,transparent:true,opacity:.84,depthWrite:false}));
  motes.frustumCulled=false;
  scene.add(motes);
  // Fit the visible arc to the clearing between trees or above the gate.
  const orbit=woodland?{peak:2.05,span:1.17,center:-.08}:{peak:grove?2.47:1.19};
  const clock=Daylight.world(scene,renderer,sun,player,motes,horizonCard,orbit);
  if(field)field.bindSky(clock.uniforms);
  let needsRender=true,view;
  function resize(){
    needsRender=true;
    const scale=Math.min(devicePixelRatio,1.5,1350/Math.max(innerWidth,innerHeight));
    renderer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false);
    camera.aspect=innerWidth/innerHeight;
    field?.resize(canvas.width,canvas.height);
    view=woodlandCamera(camera.aspect);
    camera.fov=woodland?view.fov:grove?42:camera.aspect<1 ? (ruins?37:32) : 36;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize',resize);
  let last=performance.now();
  function render(now){
    const dt=Math.max(0,Math.min(.05,(now-last)/1000));
    last=now;
    if(isPaused() && !needsRender) return;
    needsRender=false;
    clock.update();
    if(!isPaused()) update(dt,null,ruins);
    const px=(x-360)/40, pz=(y-245)/30;
    const rise=ruins?Math.max(0,Math.min(1,(-pz-3.04)/1.94))*.624:0;
    const frame=Math.floor(phase*[0,3.6,10,15][mode])%8;
    hero.offset.set(frame/8,1-(mode*4+face+1)/16);
    player.position.set(px,view.foot+rise,pz);
    if(!isPaused())combat.render(dt);
    loot.update(isPaused()?0:dt);
    contact.position.set(px-.04,.012+rise,pz);
    const cx=px*view.followX;
    const follow=ruins?Math.min(pz*view.followZ,pz+.54):pz*view.followZ;
    camera.position.set(cx,(woodland?view.eye:grove?3.7:ruins?3.26:3.08)+rise,follow+(woodland?view.back:grove?9.45:ruins?8.8:8));
    camera.lookAt(cx,(woodland?view.target:grove?1.5:ruins ? .98 : .72)+rise,follow);
    for(let i=0;i<positions.count;i++){
      positions.setXYZ(i,(i*7.31+time*.11)%18-9,(i*.437+time*.12)%4,(i*3.76)%11-7);
    }
    positions.needsUpdate=true;
    skills.render(isPaused()?0:dt);
    if(field)field.render(player,time);
    else renderer.render(scene,camera);
  }
  return {
    collect:loot.collect,
    setSheet(sheet){
      hero.image=sheet;
      hero.needsUpdate=true;
    },
    play(sheet){
      reset();
      skills.reset(true);
      loot.collect(null);
      x=360; y=245; face=mode=phase=0;
      this.setSheet(sheet);
      resize();
      last=performance.now();
      renderer.setAnimationLoop(render);
    },
    stop(){
      reset();
      renderer.setAnimationLoop(null);
    }
  };
}

// Optional scenery behind the walkable clearing. All units use the forest scale.
function addForestGate(scene,stone,card,flowers,shadow){
  const T=THREE, pose=new T.Object3D();
  const textured=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial({map:stone}),64);
  const trim=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),96);
  textured.count=trim.count=0;
  function brick(batch,x,y,z,w,h,d,color=0xffffff,angle=0){
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,0,angle);
    pose.updateMatrix();batch.setMatrixAt(batch.count,pose.matrix);
    batch.setColorAt(batch.count++,new T.Color(color));
  }
  const planeZ=-5.98, spring=1.87, radius=1.38, thickness=.42;
  for(let i=0;i<5;i++){
    const z=-3.4-i*.404,h=.117*(i+1);
    brick(textured,0,h/2,z,3.26,h,.41,0xe9dabc);
    for(let k=-2;k<=2;k++){
      brick(trim,k*.65,h,z,.644,.062,.425,[0xc7b484,0xbaa97d,0xd4bd8c][(k+2+i)%3]);
    }
    for(const side of [-1,1]){
      brick(textured,side*1.83,h*.5+.1,z,.42,h+.2,.403);
    }
  }
  brick(textured,0,.271,-6.43,3.6,.556,2.46);
  for(let row=0;row<5;row++)for(let col=-2;col<=2;col++){
    brick(trim,col*.72,.589,-5.45-row*.49,.712,.07,.483,[0xb7a77d,0xc8b689,0xab9c74][(row+col+2)%3]);
  }
  for(const s of [-1,1]){
    const x=s*radius;
    brick(textured,x,.78,planeZ,.7,.34,.75);
    brick(trim,x,.985,planeZ,.61,.09,.67,0x948056);
    for(let i=0;i<3;i++)brick(textured,x,1.13+i*.205,planeZ,.46,.202,.55,0xfff3d9);
    brick(trim,x,1.69,planeZ,.58,.085,.63,0x99865d);
    brick(textured,x,1.801,planeZ,.68,.143,.75);
    shadow(1.86*s,-4.32,.46,1.22);
    card(flowers,1.42,.64,2.1*s,.29,-3.52);
    card(flowers,1.09,.48,1.94*s,.22,-3.02);
  }
  // Each voussoir is tapered so adjacent blocks meet along radial joints.
  const positions=[],uvs=[],tones=[];
  function quad(a,b,c,d,shade){
    for(const i of [a,b,c,a,c,d]){
      positions.push(...i);
      uvs.push(i===a||i===d?0:1,i===a||i===b?0:1);
      tones.push(shade,shade*.97,shade*.87);
    }
  }
  for(let i=0;i<15;i++){
    const a=i*Math.PI/15+.004,b=(i+1)*Math.PI/15-.004;
    const key=i===7;
    const outer=radius+thickness*.5+(key?.115:0),inner=radius-thickness*.5-(key?.09:0);
    const point=(r,t,d)=>[Math.cos(t)*r,spring+Math.sin(t)*r,planeZ+d];
    const depth=key?.39:.305;
    const ring=d=>[point(inner,a,d),point(outer,a,d),point(outer,b,d),point(inner,b,d)];
    const front=ring(depth),back=ring(-depth);
    quad(...front,key?1.6:1.06+.14*(i%3));quad(...back.slice().reverse(),1);
    for(let j=0;j<4;j++){const k=(j+1)%4;quad(front[j],back[j],back[k],front[k],1)}
  }
  const arch=new T.BufferGeometry();
  arch.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  arch.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  arch.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  arch.computeVertexNormals();
  scene.add(new T.Mesh(arch,new T.MeshLambertMaterial({map:stone,vertexColors:true,side:T.DoubleSide})));
  brick(trim,0,spring+radius,planeZ+.405,.29,.29,.04,0x684728,Math.PI/4);
  brick(trim,0,spring+radius,planeZ+.44,.205,.205,.045,0xffc057,Math.PI/4);
  scene.add(textured,trim);
}
