'use strict';
// Forge-generated transparent atlases and reusable vector sources share one effect player.
const SkillEffects=(()=>{
  const sources=Object.create(null),spriteBanks=new Map();
  let ready=Promise.resolve();
  function register(id,spec){
    if(sources[id])throw Error('Duplicate skill effect '+id);
    if(!/^[a-z][a-z0-9-]*$/.test(id)||(!spec.paths?.length&&!spec.atlas)||!Number.isFinite(spec.duration)||spec.duration<=0)throw Error('Invalid skill effect');
    for(const path of spec.paths||[]){
      if(!Array.isArray(path)||path.length<2||path.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))throw Error('Invalid effect vector path');
      for(let i=1;i<path.length;i++)if(path[i][0]===path[i-1][0]&&path[i][1]===path[i-1][1])throw Error('Empty effect segment');
    }
    const source=JSON.parse(JSON.stringify(spec));
    if(source.paths){source.paths.forEach(path=>{path.forEach(Object.freeze);Object.freeze(path)});Object.freeze(source.paths);}
    sources[id]=Object.freeze(source);
    if(source.atlas)ready=Promise.all([ready,loadAtlas(id,source)]);
    return sources[id];
  }
  register('lightning',{id:'sunlit.lightning.forge.v2',art_source:'host_image',skill:'generate2dsprite',
      license:'AI-generated; image provider terms apply',units:'world units',duration:.533,
      iconPath:'M19 2 6 18h9l-3 12L27 12H17Z',
      atlas:'assets/skills/lightning/atlas.png',metadata:'assets/skills/lightning/animation.json'});
  for(const id of ['fireball','wind-cut','aqua-arrow','earth-wall'])register(id,{
    id:`sunlit.${id}.forge.v1`,art_source:'host_image',skill:'generate2dsprite',
    license:'AI-generated; image provider terms apply',duration:id==='earth-wall'?4.017:.4,
    atlas:`assets/skills/${id}/atlas.png`,metadata:`assets/skills/${id}/animation.json`});
  async function loadAtlas(id,source){
    const [response,map]=await Promise.all([fetch(source.metadata),new THREE.TextureLoader().loadAsync(source.atlas)]);
    if(!response.ok)throw Error('Skill animation '+response.status);
    const data=await response.json();
    if(!data.frameMs?.length||!data.frameMs.every(ms=>Number.isFinite(ms)&&ms>0)||
      !Number.isInteger(data.cols)||!Number.isInteger(data.rows)||data.cols<1||data.rows<1||
      data.frameMs.length>data.cols*data.rows||!Number.isInteger(data.impactFrame)||
      data.impactFrame<0||data.impactFrame>=data.frameMs.length||!Number.isFinite(data.cell)||data.cell<=0||
      !Array.isArray(data.anchor)||data.anchor.length!==2||!data.anchor.every(v=>Number.isFinite(v)&&v>=0&&v<=data.cell)||
      !Number.isFinite(data.worldSize)||data.worldSize<=0||
      map.image.width!==data.cols*data.cell||map.image.height!==data.rows*data.cell)throw Error('Invalid effect timeline');
    map.colorSpace=THREE.SRGBColorSpace;map.magFilter=map.minFilter=THREE.NearestFilter;map.generateMipmaps=false;
    let total=0;
    const starts=data.frameMs.map(ms=>{const before=total;total+=ms/1000;return before});
    spriteBanks.set(id,{map,data,starts,duration:total,impact:starts[data.impactFrame]});
  }
  function ribbon(paths,width){
    const vertices=[];
    for(const path of paths)for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],[u,v]=path[i],length=Math.hypot(u-x,v-y);
      const dx=-(v-y)/length*width/2,dy=(u-x)/length*width/2;
      vertices.push(x+dx,y+dy,0,x-dx,y-dy,0,u+dx,v+dy,0,
        x-dx,y-dy,0,u-dx,v-dy,0,u+dx,v+dy,0);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    return geometry;
  }
  function create(scene){
    const T=THREE,root=new T.Object3D(),pools=new Map(),active=[];
    scene.add(root);
    function material(color,opacity=1){return new T.MeshBasicMaterial({color,opacity,transparent:true,
      side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})}
    function make(id,source){
      if(source.atlas){
        const bank=spriteBanks.get(id);
        if(!bank)throw Error('Await SkillEffects.ready before creating effects');
        const map=bank.map.clone();map.repeat.set(1/bank.data.cols,1/bank.data.rows);
        const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,alphaTest:.015,toneMapped:false}));
        sprite.center.set(bank.data.anchor[0]/bank.data.cell,1-bank.data.anchor[1]/bank.data.cell);
        sprite.scale.set(bank.data.worldSize,bank.data.worldSize,1);sprite.visible=false;root.add(sprite);
        return {id,group:sprite,source,bank,map,elapsed:0,frame:0};
      }
      const group=new T.Object3D();group.visible=false;
      for(const [width,color,opacity] of [[.19,0x387bff,.34],[.075,0x74daff,.9],[.025,0xf3ffff,1]]){
        group.add(new T.Mesh(ribbon(source.paths,width),material(color,opacity)));
      }
      root.add(group);return {id,group,source,elapsed:0,frame:0};
    }
    for(const [id,source] of Object.entries(sources))pools.set(id,[make(id,source)]);
    const light=new T.PointLight(0x8bddff,0,5,2);root.add(light);
    const projectionA=new T.Vector3(),projectionB=new T.Vector3();
    function frame(effect,index){
      effect.frame=index;
      if(effect.bank){const {cols,rows}=effect.bank.data;effect.map.offset.set(index%cols/cols,1-(Math.floor(index/cols)+1)/rows);}
    }
    function play(id,point,radius,onImpact=()=>{},options={}){
      const pool=pools.get(id);if(!pool)throw Error('Unknown skill effect '+id);
      let effect=pool.find(e=>!e.active);
      if(!effect){effect=make(id,sources[id]);pool.push(effect);}
      Object.assign(effect,{elapsed:0,frame:0,fired:false,onImpact,options,radius,active:true});
      effect.end=new T.Vector3(point.x,point.y+.035,point.z);
      const origin=options.origin||point;
      effect.start=new T.Vector3(origin.x,origin.y+(options.mode==='projectile'?.65:.035),origin.z);
      effect.previous=new T.Vector3();
      effect.flight=options.mode==='projectile'?Math.max(.06,Math.hypot(point.x-origin.x,point.z-origin.z)/(options.speed||7)):0;
      effect.duration=effect.flight?(effect.flight+(effect.bank.duration-effect.bank.impact)):(effect.bank?.duration??effect.source.duration);
      effect.group.visible=true;effect.group.material&&(effect.group.material.opacity=1);
      effect.group.position.copy(effect.flight?effect.start:effect.end);effect.group.material&&(effect.group.material.rotation=0);
      frame(effect,0);active.push(effect);
    }
    function reset(){for(const effect of active){effect.active=effect.group.visible=false;effect.onImpact=null;}active.length=0;light.intensity=0;}
    function update(dt,camera){
      light.intensity=0;
      for(let i=active.length-1;i>=0;i--){
        const effect=active[i],{group,source,bank,options}=effect,t=effect.elapsed+=dt;
        let contact=effect.flight||bank?.impact||0;
        if(effect.flight){
          const before=effect.previous.copy(group.position);
          group.position.lerpVectors(effect.start,effect.end,Math.min(1,t/effect.flight));
          // Sample the whole segment so a fast arrow cannot skip a narrow target.
          if(!effect.fired){
            const distance=before.distanceTo(group.position),steps=Math.max(1,Math.ceil(distance/.15));
            let last={x:before.x,y:before.y,z:before.z};
            for(let n=1;n<=steps;n++){
              const position={x:before.x+(group.position.x-before.x)*n/steps,y:group.position.y,z:before.z+(group.position.z-before.z)*n/steps};
              if(options.free&&!options.free(position)){
                group.position.set(last.x,last.y,last.z);effect.end.copy(group.position);
                effect.flight=t;contact=t;effect.duration=t+bank.duration-bank.impact;break;
              }
              options.onTravel?.(position);last=position;
            }
          }
          projectionA.copy(effect.start).project(camera);projectionB.copy(effect.end).project(camera);
          group.material.rotation=Math.atan2(projectionB.y-projectionA.y,(projectionB.x-projectionA.x)*camera.aspect);
        }
        if(!effect.fired&&t>=contact){effect.fired=true;effect.onImpact?.(effect.end);}
        if(t>=effect.duration){effect.active=group.visible=false;effect.onImpact=null;active.splice(i,1);continue;}
        if(bank){
          const timeline=effect.flight?Math.max(0,t-effect.flight)+bank.impact:t;
          frame(effect,effect.flight&&t<effect.flight?Math.floor(t/.05)%bank.data.impactFrame:
            Math.max(0,bank.starts.findLastIndex(start=>timeline>=start)));
          if(effect.flight&&effect.fired)group.material.rotation=0;
          group.material.opacity=1;
        }else{
          group.rotation.y=Math.atan2(camera.position.x-group.position.x,camera.position.z-group.position.z);
          group.children.forEach((mesh,n)=>mesh.material.opacity=(1-t/effect.duration)*[.34,.9,1][n]);
        }
        if(effect.id==='lightning'&&effect.fired){light.position.copy(effect.end);light.position.y+=.55;light.intensity=2.4*(1-t/effect.duration);}
      }
    }
    function blocks(x,z){return active.some(e=>e.options.mode==='wall'&&e.fired&&e.frame<=3&&Math.abs(x-e.end.x)<e.radius*.8&&Math.abs(z-e.end.z)<.32);}
    function dispose(){reset();for(const pool of pools.values())for(const effect of pool)effect.map?.dispose();root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});light.dispose();scene.remove(root)}
    return {play,update,reset,dispose,blocks,get active(){return active.length>0},get frame(){return active.at(-1)?.frame??null},
      get instances(){return active.map(e=>({id:e.id,frame:e.frame,x:e.group.position.x,z:e.group.position.z,fired:e.fired}))}};
  }
  return {register,get ready(){return ready},get sources(){return Object.freeze({...sources})},create};
})();
