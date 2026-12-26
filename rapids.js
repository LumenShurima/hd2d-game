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
  const camera=new THREE.OrthographicCamera(-10,10,6,-6,.01,150);
  scene.background=new THREE.Color(0x12272a);
  function crisp(t){
    t.colorSpace=THREE.SRGBColorSpace;
    t.magFilter=t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;
    return t;
  }
  // Leave headroom above the northernmost walkable row.
  floorMap.wrapT=THREE.MirroredRepeatWrapping;
  floorMap.repeat.y=(height+2)/height;
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(width,height+2),new THREE.MeshBasicMaterial({map:crisp(floorMap)}));
  floor.rotation.x=-Math.PI/2;floor.position.set(width/2,0,height/2-1);scene.add(floor);
  function card(material,w,h){
    const obj=new THREE.Sprite(material);
    obj.center.set(.5,0);obj.scale.set(w,h,1);scene.add(obj);return obj;
  }
  const materials={};
  for(const [name,[u,v,w,h]] of Object.entries(map.frames)){
    const t=crisp(atlas.clone());
    t.repeat.set(w/atlas.image.width,h/atlas.image.height);
    t.offset.set(u/atlas.image.width,1-(v+h)/atlas.image.height);
    materials[name]=new THREE.SpriteMaterial({map:t,alphaTest:.4,transparent:false});
  }
  for(const [name,u,v] of map.props){
    const [,,w,h]=map.frames[name];
    card(materials[name],w/32,h/32).position.set(u/32,.01,v/32-.01);
  }
  const hero=crisp(new THREE.Texture());hero.repeat.set(1/8,1/16);
  const actor=card(new THREE.SpriteMaterial({map:hero,alphaTest:.5,transparent:false}),2,2);
  actor.center.y=1/64;
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(1,24),new THREE.MeshBasicMaterial({
    color:0x111827,transparent:true,opacity:.4,depthWrite:false
  }));
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(.43,.22,1);scene.add(shadow);
  let prev,dirty=true;
  function resize(){
    const scale=Math.min(devicePixelRatio,1.5,1600/Math.max(innerWidth,innerHeight));
    renderer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false);
    const aspect=innerWidth/innerHeight;
    camera.top=Math.min(aspect<1?7:5.8,width/(2*aspect));
    camera.bottom=-camera.top;camera.right=camera.top*aspect;camera.left=-camera.right;
    camera.updateProjectionMatrix();dirty=true;
  }
  window.addEventListener('resize',resize);
  const clamp=(n,size,d)=>Math.max(d,Math.min(size-d,n));
  function render(now){
    const dt=Math.max(0,Math.min(.05,(now-prev)/1000));prev=now;
    if(panel.open&&!dirty)return;
    dirty=false;
    if(!panel.open)update(dt,level);
    const frame=Math.floor(phase*[0,3.6,10,15][mode])%8;
    hero.offset.set(frame/8,1-(mode*4+face+1)/16);
    actor.position.set(x,.03,y);shadow.position.set(x,.015,y);
    const cx=clamp(x,width,camera.right),cz=clamp(y+1.5,height+2,camera.top/.8)-2;
    camera.position.set(cx,40,cz+30);camera.lookAt(cx,0,cz);
    renderer.render(scene,camera);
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
