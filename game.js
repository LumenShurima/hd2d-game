'use strict';
const el = id => document.getElementById(id);
const canvas = el('worldView');
const panel = el('pauseMenu');
const stick = el('stick'), dash = el('dash');
const keys = new Set();
let joystick = null, sprint = null, dx = 0, dy = 0;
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
}
stick.onpointerdown = e => {
  if (joystick !== null) return;
  joystick = e.pointerId;
  stick.setPointerCapture(joystick);
  steer(e);
};
stick.onpointermove = e => { if(e.pointerId === joystick) steer(e); };
stick.onlostpointercapture = releaseStick;
dash.onpointerdown = e => {
  if(sprint !== null) return;
  sprint = e.pointerId;
  dash.setPointerCapture(sprint);
};
dash.onlostpointercapture = () => sprint = null;
function reset(){
  releaseStick();
  sprint = null;
  keys.clear();
  dash.classList.remove('active');
}
el('pause').onclick = () => {reset(); panel.showModal();};
el('resume').onclick = () => panel.close();
window.onblur = reset;
document.onvisibilitychange = reset;
window.onkeydown = e => {
  if(panel.open || el('world').hidden) return;
  if(e.code === 'Escape') {
    e.preventDefault();
    el('pause').click();
  } else keys.add(e.code);
};
window.onkeyup = e => keys.delete(e.code);
canvas.oncontextmenu = e => e.preventDefault();
const held = (...codes) => Number(codes.some(code => keys.has(code)));

function update(dt,level){
  time += dt;
  const u = joystick === null ? held('KeyD','ArrowRight')-held('KeyA','ArrowLeft') : dx;
  const v = joystick === null ? held('KeyS','ArrowDown')-held('KeyW','ArrowUp') : dy;
  const length = Math.hypot(u,v);
  const fast = sprint !== null || held('ShiftLeft','ShiftRight') || (joystick !== null && length>.86);
  dash.classList.toggle('active', Boolean(fast));
  let next = 0;
  if(length > .13){
    face = Math.abs(u)>Math.abs(v) ? (u>0?1:3) : (v>0?0:2);
    next = fast ? 3 : 2;
    if(level){
      const distance=dt*(fast?5.3:2.85)/length;
      if(level.free(x+u*distance,y))x+=u*distance;
      if(level.free(x,y+v*distance))y+=v*distance;
    }else{
      const distance = dt*(fast ? 119 : 58)/length;
      x = Math.min(592,Math.max(128,x+u*distance));
      const edge = Math.max(0,Math.abs(x-360)-110);
      y = Math.max(181+.36*edge,Math.min(338-.21*edge,y+v*distance*.74));
    }
  } else if(mode === 1 || (mode === 0 && phase>.42)) next = 1;
  if(next !== mode) phase = 0;
  mode = next;
  phase += dt;
}

// The world uses X/Z for movement and Y for height. Sprites face the perspective camera.
async function start(){
  if(new URLSearchParams(location.search).get('map')!=='forest')return startRapids();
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
  card(ridge,56,9,0,2.55,-15,{fog:false});
  card(hedge,40,5,0,2.32,-8.8);
  const sun = new THREE.DirectionalLight(0xfff1cb,2.1);
  sun.position.set(5,8,3);
  scene.add(sun,new THREE.HemisphereLight(0xfff8e1,0x74909a,2));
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
  for(const [x,z,n] of [[-4.3,-4.4,6],[-3,-5,3],[3,-5.2,4],[4.15,-4.6,7],[5.1,-4,2],[-7,-2,4],[7,-2,5]]){
    for(let i=0;i<=n;i++){
      const width = i===n || i===0 ? 1.02 : .79;
      block.scale.set(width,i===n ? .22 : .38,width);
      block.position.set(x,.38*i+block.scale.y/2,z);
      block.rotation.y=.08*Math.sin(i+x);
      block.updateMatrix();
      blocks.setMatrixAt(count++,block.matrix);
    }
    shadow(x-.3,z+.1,1,.61);
    card(flowers,1.85,.82,x,.35,z+.58);
  }
  blocks.count=count;
  scene.add(blocks);
  for(const sign of [-1,1]){
    for(const [x,z,s] of [[8,-6,9],[5.9,-3.4,7.3],[8.6,-.6,8],[9.2,3,9],[9.5,4.3,6.4]]){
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
  const contact = shadow(0,0,.4,.24);
  const dust = new THREE.BufferGeometry();
  const positions = new THREE.Float32BufferAttribute(new Float32Array(150*3),3);
  dust.setAttribute('position',positions);
  const motes = new THREE.Points(dust,new THREE.PointsMaterial({color:0xfff6a0,size:.036,transparent:true,opacity:.84,depthWrite:false}));
  motes.frustumCulled=false;
  scene.add(motes);
  let needsRender=true;
  function resize(){
    needsRender=true;
    const scale=Math.min(devicePixelRatio,1.5,1350/Math.max(innerWidth,innerHeight));
    renderer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false);
    camera.aspect=innerWidth/innerHeight;
    camera.fov=camera.aspect<1 ? 32 : 36;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize',resize);
  let last=performance.now();
  function render(now){
    const dt=Math.max(0,Math.min(.05,(now-last)/1000));
    last=now;
    if(panel.open && !needsRender) return;
    needsRender=false;
    if(!panel.open) update(dt);
    const px=(x-360)/40, pz=(y-245)/30;
    const frame=Math.floor(phase*[0,3.6,10,15][mode])%8;
    hero.offset.set(frame/8,1-(mode*4+face+1)/16);
    player.position.set(px,.025,pz);
    contact.position.set(px-.04,.012,pz);
    const cx=px*(camera.aspect<1 ? 1 : .81);
    camera.position.set(cx,3.08,pz*.79+8);
    camera.lookAt(cx,.72,pz*.79);
    for(let i=0;i<positions.count;i++){
      positions.setXYZ(i,(i*7.31+time*.11)%18-9,(i*.437+time*.12)%4,(i*3.76)%11-7);
    }
    positions.needsUpdate=true;
    renderer.render(scene,camera);
  }
  return {
    play(sheet){
      reset();
      x=360; y=245; face=mode=phase=0;
      hero.image=sheet;
      hero.needsUpdate=true;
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
