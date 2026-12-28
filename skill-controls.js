'use strict';
// Adapts the shared caster to a Three.js world and a reusable, touch-friendly HUD.
function createWorldSkills({scene,camera,actor,combat,canvas,free=null,height=()=>0,available=()=>true}){
  const T=THREE,root=document.getElementById('skillHud'),slots=root.querySelector('.quick-slots');
  const status=root.querySelector('.skill-status'),label=root.querySelector('.skill-label');
  const meter=root.querySelector('progress'),cancelButton=root.querySelector('.skill-cancel');
  const description=root.querySelector('.skill-description'),hint=root.querySelector('.skill-hint');
  const effects=SkillEffects.create(scene),ray=new T.Raycaster(),mouse=new T.Vector2();
  const ground=new T.Plane(new T.Vector3(0,1,0),0),point=new T.Vector3();
  const aimGroup=new T.Object3D();scene.add(aimGroup);
  const circle=(inner,outer,color,opacity)=>{
    const mesh=new T.Mesh(new T.RingGeometry(inner,outer,64),new T.MeshBasicMaterial({color,opacity,transparent:true,
      depthWrite:false,side:T.DoubleSide}));mesh.rotation.x=-Math.PI/2;aimGroup.add(mesh);return mesh;
  };
  const range=circle(.988,1,0x87dce9,.35),target=circle(.9,1,0x9ff5ff,.95);
  const fill=circle(0,.88,0x59bfe9,.16);aimGroup.visible=false;
  let aim=null,castDirection=0,disposed=false,painted='',drag=null;
  const fallback=QuickSlots.restore(null),bindings=()=>PlayerMenu.quickSlots||fallback;
  const workButton=document.getElementById('work');
  const controls=[...document.querySelectorAll('#actionsPad button'),workButton];
  function lock(on){controls.forEach(button=>button.disabled=on)}
  const caster=SkillLibrary.createCaster({origin:()=>actor.position,
    valid:(p,skill)=>(!free||free(p.x,p.z))&&!effects.blocks(p.x,p.z)&&
      (skill.mode!=='wall'||Math.hypot(p.x-actor.position.x,p.z-actor.position.z)>1.2),notice:message=>PlayerMenu.tell(message),
    start(skill,p){
      combat.reset();
      const dx=p.x-actor.position.x,dz=p.z-actor.position.z;
      castDirection=Math.abs(dx)>Math.abs(dz)?(dx>0?1:3):(dz>0?0:2);
      combat.channel(0,castDirection);lock(true);
    },
    progress:p=>combat.channel(p,castDirection),
    impact(skill,p){
      let struck=false;
      const strike=point=>{
        if(struck)return;
        struck=!!combat.areaStrike(point,skill.radius,{power:skill.power||1,push:skill.push||0});
      };
      effects.play(skill.effect,p,skill.radius,strike,{mode:skill.mode,origin:actor.position.clone(),speed:skill.speed,
        free:p=>(!free||free(p.x,p.z))&&!effects.blocks(p.x,p.z),onTravel:skill.pierce?strike:null});
    },
    finish(){combat.channel(null);lock(false);}
  });
  const buttons=Array.from({length:5},(_,i)=>{
    const button=document.createElement('button');button.type='button';button.className='quick-slot';button.dataset.slot=i+1;
    const content=document.createElement('span');content.className='wheel-entry';
    const icon=document.createElement('span');icon.className='wheel-icon';
    const name=document.createElement('span');name.className='quick-name';
    const cooldown=document.createElement('span');cooldown.className='quick-cooldown';cooldown.setAttribute('aria-hidden','true');
    const key=document.createElement('kbd');key.textContent=i===4?'Q':i+1;
    content.append(icon,name,cooldown,key);button.append(content);slots.append(button);
    const activate=(pointer=false)=>{
      if(drag)return;
      if(!available())return;
      if(i===4){nextGroup();return;}
      const entry=bindings().groups[bindings().group][i];
      if(!entry){PlayerMenu.showSkills();return;}
      if(caster.casting)return;
      if(entry.type==='skill'){
        if(!pointer||!caster.targeting||caster.state.skill!==entry.id)select(entry.id);
        return caster.targeting&&caster.state.skill===entry.id;
      }
      else{caster.cancel();PlayerMenu.quickUse(entry);sync();}
    };
    button.onpointerdown=event=>{
      if(event.button!==0)return;
      event.preventDefault();
      if(activate(true))beginDrag(event,button);
    };
    button.onclick=event=>{if(!event.detail)activate()};
    return button;
  });
  function nextGroup(){if(caster.casting)return;clearDrag();caster.cancel();PlayerMenu.setQuickGroup((bindings().group+1)%3);painted='';sync();}
  function paint(){
    const config=bindings(),key=JSON.stringify(config);
    if(key===painted)return;painted=key;
    buttons.forEach((button,i)=>{
      const icon=button.querySelector('.wheel-icon'),name=button.querySelector('.quick-name');icon.replaceChildren();
      if(i===4){icon.textContent='↻';name.textContent=`${config.group+1} / 3`;button.setAttribute('aria-label',`다음 그룹 · 현재 ${config.group+1} / 3`);button.classList.add('group-next');return;}
      const entry=config.groups[config.group][i],info=PlayerMenu.quickInfo(entry);
      if(entry)icon.append(PlayerMenu.quickIcon(entry));else icon.textContent='＋';
      name.textContent=entry?info.name:'빈 슬롯';button.classList.toggle('empty',!entry);
      button.dataset.skill=entry?.type==='skill'?entry.id:'';button.dataset.item=entry?.type==='item'?entry.id:'';
      button.setAttribute('aria-label',`${i+1}번 · ${entry?info.name:'빈 슬롯 · 배치 열기'}`);
      button.setAttribute('aria-keyshortcuts',String(i+1));
    });
  }
  function select(id){
    if(!available())return;
    if(!caster.select(id))return;
    if(caster.targeting){
      const p=actor.position,dir=combat.dir;
      aim={x:p.x+[0,1,0,-1][dir]*2,y:height(p.x,p.z),z:p.z+[1,0,-1,0][dir]*2};
      aim.y=height(aim.x,aim.z);caster.aim(aim);
    }
    sync();
  }
  function pick(event){
    const rect=canvas.getBoundingClientRect();
    mouse.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    camera.updateMatrixWorld();ground.constant=-actor.position.y;
    ray.setFromCamera(mouse,camera);
    if(!ray.ray.intersectPlane(ground,point))return null;
    // Raised ground, such as the ruins steps, is intersected again at its actual height.
    ground.constant=-height(point.x,point.z);
    if(!ray.ray.intersectPlane(ground,point))return null;
    return {x:point.x,y:height(point.x,point.z),z:point.z};
  }
  function clearDrag(){
    const previous=drag;drag=null;
    if(previous?.owner.hasPointerCapture(previous.id))previous.owner.releasePointerCapture(previous.id);
  }
  function groundPoint(event){return document.elementFromPoint(event.clientX,event.clientY)===canvas?pick(event):null;}
  function beginDrag(event,owner){
    if(drag||!caster.targeting||!available())return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false,owner};
    owner.setPointerCapture(event.pointerId);
    if(owner===canvas){aim=pick(event);caster.aim(aim);}
    sync();
  }
  function move(event){
    if(!caster.targeting||!available())return;
    if(drag){
      if(event.pointerId!==drag.id)return;
      drag.moved||=Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>=8;
      aim=groundPoint(event);caster.aim(aim);sync();
    }else if(event.target===canvas&&event.pointerType!=='touch'){
      aim=pick(event);caster.aim(aim);sync();
    }
  }
  function choose(event){
    if(event.button!==0||drag||!caster.targeting||!available())return;
    event.preventDefault();beginDrag(event,canvas);
  }
  function release(event){
    if(!drag||event.pointerId!==drag.id)return;
    const moved=drag.moved||Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>=8;
    clearDrag();
    if(caster.targeting&&available()){
      aim=groundPoint(event);caster.aim(aim);
      if(moved&&aim)caster.confirm(aim);
    }
    sync();
  }
  function abort(event){
    if(!drag||event.pointerId!==drag.id)return;
    clearDrag();caster.cancel();sync();
  }
  canvas.addEventListener('pointerdown',choose);
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',abort);window.addEventListener('lostpointercapture',abort);
  const actionsPad=document.getElementById('actionsPad');
  function basicAction(event){
    if(!event.target.closest('button'))return;
    if(caster.casting){event.preventDefault();event.stopImmediatePropagation();return;}
    if(caster.targeting){clearDrag();caster.cancel();sync();}
  }
  actionsPad.addEventListener('pointerdown',basicAction,true);actionsPad.addEventListener('click',basicAction,true);
  workButton.addEventListener('pointerdown',basicAction,true);workButton.addEventListener('click',basicAction,true);
  cancelButton.onpointerdown=event=>{
    if(event.button!==0)return;
    event.preventDefault();clearDrag();caster.cancel();sync();
  };
  cancelButton.onclick=event=>{if(!event.detail){clearDrag();caster.cancel();sync()}};
  function sync(){
    paint();
    const state=caster.state,skill=caster.selected;
    aimGroup.visible=state.phase!=='idle';status.hidden=state.phase==='idle';
    canvas.classList.toggle('skill-aiming',caster.targeting);
    if(skill){
      const p=state.target;
      range.position.set(actor.position.x,height(actor.position.x,actor.position.z)+.025,actor.position.z);
      range.scale.setScalar(skill.range);
      target.visible=fill.visible=!!p;
      if(p){
        target.position.set(p.x,p.y+.04,p.z);fill.position.copy(target.position);
        target.scale.setScalar(skill.radius);fill.scale.setScalar(skill.radius);
        const invalid=caster.targeting&&caster.check(p);
        target.material.color.set(invalid?0xff8c79:0xaaf3ff);fill.material.color.copy(target.material.color);
      }
      const text=caster.casting?`${skill.name} 시전 중 · ${Math.max(0,skill.castTime-state.elapsed).toFixed(1)}초`:
        `${skill.name} · ${(p&&caster.check(p))||'시전 위치 선택'}`;
      if(label.textContent!==text)label.textContent=text;
      description.textContent=skill.description;
      hint.textContent=caster.casting?'시전 완료 후 발동합니다 · 취소 또는 Esc로 중단':
        drag?'원하는 지면으로 드래그한 뒤 놓으면 시전합니다':
        '스킬 버튼 또는 지면을 드래그한 뒤 놓으세요 · Enter로 확정 · Esc로 취소';
      meter.hidden=!caster.casting;meter.value=state.progress;root.classList.toggle('casting',caster.casting);
    }else root.classList.remove('casting');
    buttons.forEach((button,i)=>{
      const id=button.dataset.skill;if(!id)return;
      const left=caster.cooldown(id),def=SkillLibrary.get(id);
      button.setAttribute('aria-pressed',String(state.skill===id));
      button.setAttribute('aria-disabled',String(caster.casting||left>0));
      button.classList.toggle('cooling',left>0);
      button.style.setProperty('--cooldown',`${left/def.cooldown*100||0}%`);
      button.querySelector('.quick-cooldown').textContent=left>0?left.toFixed(1):'';
    });
    buttons.filter(button=>!button.dataset.skill).forEach(button=>{
      button.classList.remove('cooling');button.setAttribute('aria-pressed','false');button.setAttribute('aria-disabled','false');
      const id=button.dataset.item;button.querySelector('.quick-cooldown').textContent=id?String(PlayerMenu.quickInfo({type:'item',id}).quantity):'';
    });
  }
  function key(event){
    if(event.isComposing||event.altKey||event.ctrlKey||event.metaKey||!available())return false;
    const index=['Digit1','Digit2','Digit3','Digit4'].indexOf(event.code);
    if(index>=0){event.preventDefault();if(!event.repeat)buttons[index].click();return true;}
    if(event.code==='KeyQ'||event.code==='Digit5'){event.preventDefault();if(!event.repeat&&!caster.casting)nextGroup();return true;}
    if(event.code==='Escape'&&(caster.targeting||caster.casting)){event.preventDefault();clearDrag();caster.cancel();sync();return true;}
    if(event.code==='Enter'&&caster.targeting){event.preventDefault();if(!event.repeat){clearDrag();caster.confirm();}sync();return true;}
    if(caster.casting&&['Space','KeyF','KeyE','KeyL'].includes(event.code)){event.preventDefault();return true;}
    if(caster.targeting&&['Space','KeyF','KeyE','KeyL'].includes(event.code)){clearDrag();caster.cancel();sync();}
    return false;
  }
  function reset(clearCooldowns=false){clearDrag();if(clearCooldowns)caster.reset();else caster.cancel();effects.reset();sync();}
  function dispose(){
    if(disposed)return;disposed=true;reset();
    canvas.removeEventListener('pointerdown',choose);
    window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',release);
    window.removeEventListener('pointercancel',abort);window.removeEventListener('lostpointercapture',abort);
    actionsPad.removeEventListener('pointerdown',basicAction,true);actionsPad.removeEventListener('click',basicAction,true);
    workButton.removeEventListener('pointerdown',basicAction,true);workButton.removeEventListener('click',basicAction,true);
    cancelButton.onclick=cancelButton.onpointerdown=null;slots.replaceChildren();effects.dispose();
    aimGroup.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});scene.remove(aimGroup);
  }
  sync();
  return {key,reset,dispose,blocks:effects.blocks,step(dt){caster.update(dt);sync();},render(dt){effects.update(dt,camera)},
    get effects(){return effects.instances},
    get casting(){return caster.casting},get state(){return caster.state},get effectActive(){return effects.active},get effectFrame(){return effects.frame}};
}
