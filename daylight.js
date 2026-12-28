'use strict';
// One local solar clock for maps and the editor. A fixed 06:00–18:00 daylight arc
// keeps the world deterministic, without needing a location or a network request.
const Daylight=(()=>{
 const clamp=n=>Math.min(1,Math.max(0,n));
 const local=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
 const text=m=>[Math.floor(m/60),m%60].map(v=>String(v).padStart(2,'0')).join(':');
 const presets={day:720,evening:1050,night:1320,indoor:720};
 const minute=m=>m.light==='manual'?m.minute:m.light==='real'?local():presets[m.light]??720;
 // Minutes, haze, key light, key strength, sky, bounce, hemisphere strength,
 // color of painted elements, lamp strength, night mix, upper sky.
 const keys=[
  [0,0x1c2d51,0x8db6fa,.79,0x8298d0,0x5c6286,.86,0x758fca,5.9,1,0x08122c],
  [270,0x25395a,0x97bdfd,.92,0x92a8d8,0x6d7392,1,0x8098ce,5.5,.99,0x101f42],
  [325,0x9b7893,0xfd9a92,.78,0xb2a2d2,0x7e7498,1.14,0xc1a6c7,4.6,.71,0x394572],
  [360,0xffb680,0xffa46c,1.35,0xffd4c8,0x94809a,1.25,0xf5c2ab,3.65,.42,0x697dba],
  [425,0xffdf9d,0xffd9a0,2.04,0xffeae2,0x8a8097,1.34,0xffe4c9,1.7,.12,0x65b2df],
  [570,0xffedba,0xffefcb,2.38,0xdeeaff,0x8390a4,1.34,0xffffff,1,0,0x4c9bda],
  [765,0xffedba,0xfff0ce,2.43,0xdeeaff,0x8390a4,1.34,0xffffff,1,0,0x4a9ed9],
  [960,0xffdf9a,0xffd69b,2.16,0xfff2e1,0x93879e,1.36,0xffefdd,1.46,.08,0x689bc5],
  [1050,0xffbf84,0xffa45c,1.83,0xffd3c2,0x9286a0,1.34,0xffd1af,2.7,.32,0x986797],
  [1080,0xf48d71,0xff8650,1.43,0xffb6b6,0x867798,1.23,0xf6ac9a,3.94,.48,0x754779],
  [1125,0x805e81,0xc390c5,.84,0x9c95ce,0x737296,1.1,0xb598bf,4.78,.76,0x353363],
  [1185,0x334a72,0x98befe,1.09,0x8193ca,0x777f9a,1,0x8ca3d7,5.36,.94,0x14264d],
  [1440,0x1c2d51,0x8db6fa,.79,0x8298d0,0x5c6286,.86,0x758fca,5.9,1,0x08122c]
 ];
 const indoor=[720,0xe3b880,0xffd9a8,1.33,0xffeadb,0x928092,1.33,0xf4d5bc,2.85,.28,0x513531];
 function sample(t=local(),inside=false){
  const i=keys.findIndex(k=>k[0]>t);
  const a=keys[i-1],b=keys[i],p=(t-a[0])/(b[0]-a[0]),s=p*p*(3-2*p);
  const mix=n=>inside?indoor[n]:a[n]+(b[n]-a[n])*s;
  const color=n=>inside?indoor[n]:new THREE.Color(a[n]).lerp(new THREE.Color(b[n]),s).getHex();
  const day=t>=360&&t<1080;
  const arc=((t+360)%720)*Math.PI/720,alt=Math.sin(arc);
  // Cross the horizon smoothly during the handover from sun to moon.
  const crossover=Math.sin(Math.min(1,Math.min(arc,Math.PI-arc)*720/(45*Math.PI))*Math.PI/2);
  const dir=inside?[-.7,1,-.54]:[-Math.cos(arc)*1.27*crossover,.465+.695*alt,-.51+.07*alt];
  return {t,inside,day,alt,arc,dir,fog:color(1),sun:color(2),intensity:mix(3),sky:color(4),bounce:color(5),ambient:mix(6),
   tint:color(7),lamp:mix(8),dusk:mix(9),zenith:color(10),phase:inside?'실내':t<300?'밤':t<360?'새벽':t<445?'아침':t<990?'낮':t<1110?'노을':t<1170?'저녁':'밤'};
 }
 const read=m=>sample(minute(m),m.light==='indoor');
 function paint(canvas,q){
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const rgb=n=>'#'+n.toString(16).padStart(6,'0');
  const sky=g.createLinearGradient(0,0,0,h*.88);
  sky.addColorStop(0,rgb(q.zenith));sky.addColorStop(1,rgb(q.fog));
  g.fillStyle=sky;g.fillRect(0,0,w,h);
  if(q.dusk>.38){
   g.fillStyle='#fff7e8';g.globalAlpha=clamp(q.dusk*1.5-.54);
   for(let i=0;i<48;i++)g.fillRect(Math.floor(w*((i*1.7311)%1)),Math.floor(h*.67*((i*2.3983)%1)),1,i%11===0?2:1);
   g.globalAlpha=1;
  }
  const x=Math.round(w*(.09+.82*q.arc/Math.PI)),y=Math.round(h*(.77-q.alt*.51)),r=Math.round(h*.145);
  const glow=g.createRadialGradient(x,y,0,x,y,r*2.5);
  glow.addColorStop(0,q.day?'#ffeb8dde':'#d9f6ff98');glow.addColorStop(1,'#fff0c000');
  g.fillStyle=glow;g.fillRect(0,0,w,h);
  g.fillStyle=q.day?'#ffffda':'#e1f7ff';
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
   if(i*i+j*j<=r*r&& (q.day||(i-r*.6)**2+(j+r*.37)**2>r*r*.8))g.fillRect(x+i,y+j,1,1);
  }
  for(let k=0;k<2;k++){
   g.fillStyle=k?'#14282e':'#25334eb0';
   for(let i=0;i<w;i++){
    const f=i/w,e=Math.abs(f-.5)*2;
    const v=h*(.91+.1*k-e*.24+.055*Math.sin(f*21+k*3)+.04*Math.sin(f*41+2*k));
    g.fillRect(i,Math.round(v),1,h);
    if(i%7===0){
     const l=Math.floor(h*(.043+.12*(.5+.5*Math.sin(i*2.41))*e));
     for(let j=0;j<l;j++)g.fillRect(i-(j>>2),Math.round(v)-l+j,1+2*(j>>2),1);
    }
   }
  }
 }
 function hud(parent){
  const badge=document.createElement('div'),sky=document.createElement('canvas'),value=document.createElement('time');
  badge.className='world-clock';sky.width=140;sky.height=46;sky.setAttribute('aria-hidden','true');
  sky.style.cssText='width:65px;height:22px;image-rendering:pixelated;border-radius:4px;display:block';
  badge.style.cssText='position:fixed;z-index:1;top:calc(var(--top,16px) + 49px);left:var(--left,16px);pointer-events:none;display:flex;align-items:center;gap:7px;padding:4px 8px 4px 4px;border:1px solid #f2e6bd52;border-radius:7px;background:#091b23d9;color:#fff4d0;font:600 12px system-ui;font-variant-numeric:tabular-nums;letter-spacing:.4px';
  badge.append(sky,value);parent.append(badge);
  let last;
  return q=>{
   if(q.t===last&&q.inside===badge.hidden)return;
   badge.hidden=q.inside;badge.style.display=q.inside?'none':'flex';last=q.t;
   value.textContent=text(q.t);value.dateTime=value.textContent;badge.setAttribute('aria-label',q.phase+' '+value.textContent);
   paint(sky,q);
  };
 }
 // The ridge is drawn behind all scenery, so the canopy occludes the moving bodies.
 function horizon(material,{peak,span=2.42,center=0}){
  const phase={value:new Float32Array(4)},zenith={value:new THREE.Color()},haze={value:new THREE.Color()};
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{phase,zenith,haze});
   shader.fragmentShader='uniform vec4 phase;uniform vec3 zenith,haze;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 pixel=floor(vMapUv*vec2(1456.,234.));
    vec2 world=(pixel+.5)/26.-vec2(28.,4.5);
    float bg=smoothstep(.41,.49,vMapUv.y);
    float high=smoothstep(.51,.785,vMapUv.y);
    vec3 gradient=mix(haze,zenith,high);
    diffuseColor.rgb=mix(diffuseColor.rgb,gradient,bg*(.8+.16*phase.w));
    vec2 stars=pixel;
    float star=fract(43758.545* sin(dot(stars,vec2(4.136,9.731))));
    diffuseColor.rgb+=step(.9981,star)*bg*phase.w*phase.w*.88;
    vec2 delta=world-phase.xy;
    float r=length(delta),disc=1.-smoothstep(.39,.43,r);
    vec3 body=mix(vec3(.82,.95,1.),vec3(1.,.96,.49),phase.z);
    float bite=1.-smoothstep(.325,.365,length(delta-vec2(.17,.14)));
    disc*=mix(1.-bite*.85,1.,phase.z);
    float above=smoothstep(-.28,.21,world.y)*smoothstep(-.24,.15,phase.y);
    diffuseColor.rgb+=above*body*(.31+.25*phase.z)*exp(-1.85*r);
    diffuseColor.rgb=mix(diffuseColor.rgb,body,disc*above);
   `);
  };
  return q=>{
   const offset=center-span*Math.cos(q.arc);
   phase.value.set([offset,-.11+(peak+.11)*q.alt,+q.day,q.dusk]);
   zenith.value.set(q.zenith);haze.value.set(q.fog).multiplyScalar(1-.48*q.dusk);
  };
 }
 // Three.js scene driver for the public adventure maps.
 function world(scene,renderer,sun,hero,motes,ridge,orbit){
  const drawSky=ridge&&horizon(ridge.material,orbit);
  const T=THREE,sky=scene.children.find(o=>o.isHemisphereLight);
  const surfaces=new Map(),show=hud(document.getElementById('world'));
  scene.traverse(o=>{
   const mat=o.material;
   if((mat?.isMeshBasicMaterial||mat?.isSpriteMaterial)&&mat.map&&o!==hero&&!mat.transparent)surfaces.set(mat,mat.color.clone());
  });
  const light=sun.intensity,ambient=sky.intensity,base=scene.fog.color.clone();
  const uniforms={dusk:{value:0},tint:{value:new T.Color()},arc:{value:new T.Vector2()},orb:{value:new T.Color()}};
  let last=-1,current;
  function update(){
   const t=local();
   if(last===t)return current;
   last=t;const q=current=sample(t);show(q);drawSky?.(q);
   sun.position.set(...q.dir).normalize().multiplyScalar(17);
   sun.color.set(q.sun);sun.intensity=light*q.intensity/2.43;
   sky.color.set(q.sky);sky.groundColor.set(q.bounce);sky.intensity=ambient*q.ambient/1.34;
   scene.fog.color.copy(base).lerp(new T.Color(q.fog),.35+.65*q.dusk);
   scene.background.set(q.zenith);renderer.shadowMap.needsUpdate=true;
   uniforms.dusk.value=q.dusk;uniforms.tint.value.set(q.tint);
   uniforms.arc.value.set(.105+.79*q.arc/Math.PI,.818+.158*q.alt);
   uniforms.orb.value.set(q.day?0xffdda0:0x87b0ff);
   const tint=new T.Color(q.tint).multiplyScalar(1-.33*q.dusk);
   surfaces.forEach((initial,material)=>material.color.copy(initial).multiply(tint));
   hero.material.color.copy(tint).lerp(new T.Color(0xffffff),.32);
   motes.material.color.set(q.day?0xfff6a0:0xbaeaff);
   return current;
  }
  return {update,uniforms};
 }
 return {local,text,minute,read,sample,paint,hud,world};
})();
