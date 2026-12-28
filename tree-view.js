'use strict';
(async()=>{
 const T=THREE,canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:false});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,4,-4,.1,60);
 const sun=new T.DirectionalLight(0xfff4d9,2.32);
 sun.position.set(-6,10,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
 Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.5,far:35});sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.normalBias=.025;sun.shadow.bias=-.0003;
 scene.add(sun,new T.HemisphereLight(0xfffbea,0xcac6bd,2.12));
 const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshLambertMaterial({color:0xefeede}));
 floor.receiveShadow=true;floor.rotation.x=-Math.PI/2;scene.add(floor);
 const source=await Grove.models(),trees=Object.values(source).map(({geom,material})=>{
  const obj=new T.Mesh(geom,material);obj.receiveShadow=obj.castShadow=true;scene.add(obj);return obj;
 });
 const tabs=[...document.querySelectorAll('nav button')];
 let active=0,yaw=.3,pitch=.23,scale=1,running=false,dirty=true;
 function rotate(on){running=on;document.getElementById('spin').setAttribute('aria-pressed',on)}
 function layout(){
  const ratio=innerWidth/innerHeight,half=Math.max(4.5,(active?2.8:4.95)/ratio)/scale;
  Object.assign(camera,{left:-half*ratio,right:half*ratio,top:half,bottom:-half});
  camera.updateProjectionMatrix();
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',active===i));
  trees.forEach((tree,i)=>{tree.position.x=active?0:(i?2:-2);tree.visible=!active||i===active-1});
  dirty=true;
 }
 function resize(){
  const d=Math.min(devicePixelRatio,2,2000/Math.max(innerWidth,innerHeight));
  renderer.setSize(Math.round(innerWidth*d),Math.round(innerHeight*d),false);layout();
 }
 tabs.forEach((b,i)=>b.onclick=()=>{active=i;scale=1;layout()});
 document.getElementById('reset').onclick=()=>{pitch=.23;yaw=.3;scale=1;rotate(false);layout()};
 document.getElementById('spin').onclick=()=>rotate(!running);
 const fingers=new Map(),dist=()=>{const [a,b]=fingers.values();return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
 function zoom(f){scale=Math.min(2.65,Math.max(.64,scale*f));layout()}
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-.001*e.deltaY))};
 canvas.onpointerdown=e=>{rotate(false);canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)};
 canvas.onlostpointercapture=e=>fingers.delete(e.pointerId);
 canvas.onpointermove=e=>{
  const a=fingers.get(e.pointerId);if(!a)return;
  const d=fingers.size===2?dist():0;fingers.set(e.pointerId,e);
  if(d)zoom(dist()/d);
  else{yaw+=(e.clientX-a.clientX)*.011;pitch=Math.max(.09,Math.min(1.4,pitch+(e.clientY-a.clientY)*.008));dirty=true}
 };
 window.addEventListener('resize',resize);resize();
 let last=0;
 renderer.setAnimationLoop(now=>{
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!dirty&&!running)return;
  dirty=false;if(running)yaw+=dt*.52;
  const y=active===1?2.23:2.76;
  camera.position.set(0,y+Math.sin(pitch)*18,Math.cos(pitch)*18);camera.lookAt(0,y,0);
  trees.forEach(t=>t.rotation.y=yaw);
  renderer.render(scene,camera);
 });
})().catch(e=>{console.error(e);document.querySelector('p').textContent='모델을 열 수 없습니다. WebGL 2와 로컬 서버를 확인하세요.'});
