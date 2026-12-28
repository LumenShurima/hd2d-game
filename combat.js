'use strict';
// Shared by the game and playtest. The displayed equipment is independent of
// the actual equipped slots, which decide the action and the damage event.
function createCombat(attack,guard){
  const pressed=new Set(),surface=document.createElement('canvas');
  const g=surface.getContext('2d'),map=new THREE.CanvasTexture(surface);
  map.colorSpace=THREE.SRGBColorSpace;
  map.magFilter=map.minFilter=THREE.NearestFilter;
  map.generateMipmaps=false;
  let actor,base,size,practice,spawn,look,weapon,hasShield,primary,book;
  let id=null,dir=0,elapsed=0,queued=null,contact=null,stagger=0,last='';
  let work='till',sceneProps=true,brace=0;
  let channeling=null,numbers;
  const guarding=()=>hasShield&&(pressed.has(guard)||pressed.has('KeyF'));
  const attacking=()=>pressed.has(attack)||pressed.has('Space');
  const working=()=>pressed.has('KeyE')||pressed.has('work');
  const choose=()=>guarding()?'bash':primary;
  const active=()=>id&&CombatArt.action(id).group==='combat';
  const kind=()=>id===weapon?Armory.byId[id]?.motion:id;
  function press(source){
    if(channeling)return;
    pressed.add(source);
    if(hasShield&&(source===guard||source==='KeyF'))brace=250;
    // Latch taps shorter than one render, including a simultaneous bash.
    if(source===attack||source==='Space'){
      if(!active()||id==='guard'||CombatArt.clip(id).duration-elapsed<150)queued=choose();
    }
  }
  for(const button of [attack,guard]){
    let pointer=null;
    button.onpointerdown=e=>{
      if(e.button!==0||pointer!==null||button.hidden)return;
      e.preventDefault();
      pointer=e.pointerId;
      button.setPointerCapture(pointer);
      press(button);
    };
    button.onlostpointercapture=()=>{pointer=null;pressed.delete(button)};
    button.onclick=e=>{
      if(e.detail||button.hidden)return;
      if(button===attack)queued=choose();
      else if(pressed.has(guard))pressed.delete(guard);
      else press(guard);
    };
    button.oncontextmenu=e=>e.preventDefault();
  }
  function key(e){
    if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return false;
    if(e.code==='KeyL'){
      e.preventDefault();
      if(!e.repeat)book.show(look,work,sceneProps);
      return true;
    }
    if(!['Space','KeyF','KeyE'].includes(e.code))return false;
    e.preventDefault();
    if(!e.repeat)press(e.code);
    if(e.code==='KeyE'&&!e.repeat&&!id)queued=work;
    return true;
  }
  function release(e){pressed.delete(e.code)}
  function restore(){
    if(!actor)return;
    actor.material.map=base;
    actor.center.y=1/64;
    actor.scale.set(size,size,1);
    actor.material.rotation=0;
  }
  function reset(){
    numbers?.clear();
    channeling=null;
    pressed.clear();
    id=queued=contact=null;
    last='';
    elapsed=stagger=brace=0;
    attack.classList.remove('active');
    guard.classList.remove('active');
    guard.setAttribute('aria-pressed','false');
    book?.highlight(false);
    book?.release();
    restore();
  }
  function bind(scene,player,free,start){
    numbers?.dispose();
    actor=player;
    size=actor.scale.y;
    numbers=createDamageNumbers(scene,size);
    base=actor.material.map;
    // An oversize sprite continues below the feet. Intersect those pixels'
    // camera rays with the actor's ground plane so the floor cannot cut off
    // a downward slash, planted crop or bobber. Keep normal depth above it.
    actor.material.onBeforeCompile=shader=>{
      const varying='varying float groundDepthDelta;\n';
      shader.vertexShader=varying+shader.vertexShader.replace('#include <fog_vertex>',`
        #include <fog_vertex>
        float below = -dot(viewMatrix[1].xy, rotatedPosition);
        float eyeHeight = max(.1, cameraPosition.y - modelMatrix[3].y);
        groundDepthDelta = .5 * projectionMatrix[3].z * below / (eyeHeight * gl_Position.w);
      `);
      shader.fragmentShader=varying+shader.fragmentShader.replace('#include <opaque_fragment>',`
        #include <opaque_fragment>
        gl_FragDepth = gl_FragCoord.z + min(0., groundDepthDelta);
      `);
    };
    actor.material.needsUpdate=true;
    surface.width=surface.height=CombatArt.bank.cell;
    practice=createPractice(scene,actor,free);
    spawn=start;
    practice.reset(start?.[0],start?.[1]);
    book=createActionBook((action,props)=>{
      work=action;
      sceneProps=props;
      queued=action;
    },()=>[look,work,sceneProps],on=>{
      if(on)pressed.add('work');
      else pressed.delete('work');
    });
  }
  function load(profile,equipped,shield){
    reset();
    look=profile;
    weapon=equipped;
    hasShield=!!shield;
    primary=Armory.byId[weapon]?.motion?weapon:hasShield?'bash':'punch';
    guard.hidden=!hasShield;
    // A released shot cannot earn damage with a different slot or weapon.
    practice?.reset(spawn?.[0],spawn?.[1]);
  }
  function step(dt,facing){
    if(channeling)return true;
    stagger=Math.max(0,stagger-dt);
    brace=Math.max(0,brace-dt*1000);
    if(id){
      const clip=CombatArt.clip(id),before=elapsed;
      elapsed+=dt*1000;
      if(active()&&id!=='guard'&&before<clip.impact&&elapsed>=clip.impact)contact=[kind(),dir];
      if(id!=='guard'&&(elapsed>=clip.duration||(!active()&&(attacking()||queued||guarding()))))id=null;
    }
    if(!id||id==='guard'){
      dir=facing;
      const next=stagger?null:queued||(attacking()?choose():guarding()||brace?'guard':working()?work:null);
      if(next!==id)elapsed=0;
      if(next)queued=null;
      id=next;
    }
    attack.classList.toggle('active',!!active()&&id!=='guard');
    guard.classList.toggle('active',id==='guard');
    guard.setAttribute('aria-pressed',String(id==='guard'));
    book.highlight(!!id&&!active());
    return !!id||stagger>0;
  }
  function options(action){
    const equippedShield=look.equipment.includes('crestShield');
    const tool=action==='bash'||action==='guard'?equippedShield:action!==weapon||look.equipment.includes(weapon);
    return {scene:sceneProps,shield:equippedShield,tool};
  }
  function render(dt){
    numbers?.update(dt);
    if(contact){
      practice.strike(...contact);
      contact=null;
    }
    const event=practice.update(dt,id==='guard'?dir:null);
    if((event?.type||event)==='hit'){
      const damage=PlayerMenu.hit(event?.power||1);
      numbers?.show(-damage,practice.target);
    }
    if(event==='block')PlayerMenu.tell('방어 성공');
    if(event==='bump')stagger=.14;
    // Reuse a cast weapon's authored grip, body and shield layers. Other weapons
    // retain their exact equipped rest sprite while the ground spell charges.
    const pose=channeling&&Armory.byId[weapon]?.motion==='cast'?weapon:id;
    if(pose){
      const ms=channeling?channeling.progress*CombatArt.clip(pose).impact:elapsed;
      const frame=CombatArt.frameAt(pose,ms),key=pose+'/'+dir+'/'+frame;
      if(key!==last){
        last=key;
        g.clearRect(0,0,surface.width,surface.height);
        CombatArt.draw(g,look,pose,dir,frame,options(pose));
        map.needsUpdate=true;
      }
      actor.material.map=map;
      const {cell,anchor}=CombatArt.bank;
      actor.center.y=1-anchor[1]/cell;
      actor.scale.set(size*cell/64,size*cell/64,1);
    }else restore();
    actor.material.rotation=stagger*(dir===3?-1:1);
  }
  function channel(progress,facing=dir){
    if(progress==null){channeling=null;last='';restore();return;}
    id=queued=contact=null;dir=facing;
    channeling={progress};
  }
  function preview(canvas){
    const ctx=canvas.getContext('2d'),start=performance.now(),ms=CombatArt.clip(primary).duration;
    function tick(now){
      if(!canvas.isConnected||!PlayerMenu.open)return;
      const progress=Math.max(0,now-start);
      ctx.clearRect(0,0,128,128);
      if(progress>=ms)ctx.drawImage(Avatar.draw(look,1),8,32);
      else{
        ctx.save();
        ctx.translate(-56,-32);
        CombatArt.draw(ctx,look,primary,1,CombatArt.frameAt(primary,progress),options(primary));
        ctx.restore();
        requestAnimationFrame(tick);
      }
    }
    tick(start);
  }
  return {key,release,bind,load,reset,step,render,preview,channel,
    healthChange:(amount,point=actor?.position)=>numbers?.show(amount,point)??false,
    areaStrike:(point,radius,options)=>practice?.areaStrike(point,radius,options),get target(){return practice?.target},dispose:()=>{numbers?.dispose();map.dispose();},
    get dir(){return dir},get action(){return channeling?'channel':id?kind():null},get browsing(){return !!book?.open}};
}
