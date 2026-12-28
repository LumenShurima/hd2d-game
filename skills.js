'use strict';
// Engine-independent skill boilerplate. All times are seconds, distances world units.
const SkillLibrary=(()=>{
  const catalog=new Map();
  function defineSkill(spec){
    const skill={castTime:1,cooldown:4,range:6,radius:.8,target:'ground',...spec};
    if(!/^[a-z][a-z0-9-]*$/.test(skill.id)||!skill.name||!skill.effect)throw Error('Invalid skill identity');
    for(const key of ['castTime','cooldown','range','radius']){
      const minimum=key==='range'||key==='radius' ? .01 : 0;
      if(!Number.isFinite(skill[key])||skill[key]<minimum)throw Error('Invalid skill '+key);
    }
    if(skill.target!=='ground')throw Error('Unsupported skill target');
    return Object.freeze(skill);
  }
  function register(spec){
    const skill=defineSkill(spec);
    if(catalog.has(skill.id))throw Error('Duplicate skill '+skill.id);
    catalog.set(skill.id,skill);
    return skill;
  }
  function createCaster({origin,valid=()=>true,start=()=>{},progress=()=>{},impact=()=>{},finish=()=>{},notice=()=>{}}){
    const cooldowns=new Map();
    let phase='idle',selected=null,target=null,elapsed=0;
    const snapshot=()=>({phase,skill:selected?.id??null,target:target&&{...target},elapsed,
      duration:selected?.castTime??0,progress:selected?(selected.castTime?Math.min(1,elapsed/selected.castTime):1):0});
    function cancel(){
      const wasCasting=phase==='casting';
      phase='idle';selected=target=null;elapsed=0;
      if(wasCasting)finish(false);
    }
    function check(point){
      if(!selected||!point||!Number.isFinite(point.x)||!Number.isFinite(point.z)||!Number.isFinite(point.y))return '위치를 선택해 주세요';
      const p=origin();
      if(Math.hypot(point.x-p.x,point.z-p.z)>selected.range+.0001)return '사거리 밖입니다';
      return valid(point,selected)?null:'시전할 수 없는 지면입니다';
    }
    function select(id){
      if(phase==='casting'){notice('스킬 시전 중입니다');return false;}
      const skill=catalog.get(id);
      if(!skill)return false;
      if((cooldowns.get(id)||0)>0){notice('아직 재사용 대기 중입니다');return false;}
      if(phase==='targeting'&&selected===skill){cancel();return true;}
      phase='targeting';selected=skill;target=null;elapsed=0;
      return true;
    }
    function aim(point){if(phase==='targeting')target=point&&{x:point.x,y:point.y,z:point.z};return !check(target);}
    function confirm(point=target){
      if(phase!=='targeting')return false;
      const error=check(point);
      if(error){notice(error);return false;}
      target={x:point.x,y:point.y,z:point.z};phase='casting';elapsed=0;
      start(selected,{...target});
      return true;
    }
    function update(dt){
      if(!Number.isFinite(dt)||dt<0)throw Error('Invalid skill delta time');
      for(const [id,left] of cooldowns)cooldowns.set(id,Math.max(0,left-dt));
      if(phase!=='casting')return snapshot();
      elapsed+=dt;
      progress(selected.castTime?Math.min(1,elapsed/selected.castTime):1);
      if(elapsed>=selected.castTime){
        const skill=selected,point={...target};
        // Commit state before callbacks: a reentrant update cannot apply damage twice.
        cooldowns.set(skill.id,Math.max(0,skill.cooldown-(elapsed-skill.castTime)));
        phase='idle';selected=target=null;elapsed=0;
        try{impact(skill,point);}finally{finish(true);}
      }
      return snapshot();
    }
    return {select,aim,confirm,check,update,cancel,reset(){cancel();cooldowns.clear();},
      cooldown:id=>cooldowns.get(id)||0,get state(){return snapshot()},get selected(){return selected},
      get casting(){return phase==='casting'},get targeting(){return phase==='targeting'}};
  }
  register({id:'lightning',name:'낙뢰',castTime:1.2,cooldown:4,range:6,radius:.85,effect:'lightning',
    element:'번개',mode:'ground',power:1,icon:{atlas:'assets/skills/lightning/atlas.png',cols:4,rows:2,frame:3},
    description:'지정한 위치에 번개를 떨어뜨려 범위 안의 적을 타격합니다.'});
  register({id:'fireball',name:'파이어볼',element:'불',castTime:.65,cooldown:2.8,range:7,radius:1.05,effect:'fireball',mode:'projectile',speed:7,power:1.8,
    icon:{atlas:'assets/skills/fireball/atlas.png',cols:3,rows:2,frame:0},description:'불덩이를 날려 지정한 위치에서 폭발시킵니다. 범위 피해를 줍니다.'});
  register({id:'wind-cut',name:'윈드 커트',element:'바람',castTime:.35,cooldown:2.2,range:7,radius:.55,effect:'wind-cut',mode:'projectile',speed:10,pierce:true,power:1.25,
    icon:{atlas:'assets/skills/wind-cut/atlas.png',cols:3,rows:2,frame:0},description:'빠른 바람 칼날을 날립니다. 날아가는 경로의 적을 베고 지나갑니다.'});
  register({id:'aqua-arrow',name:'아쿠아 에로우',element:'물',castTime:.5,cooldown:2.5,range:8,radius:.4,effect:'aqua-arrow',mode:'projectile',speed:9,pierce:true,power:1.5,
    icon:{atlas:'assets/skills/aqua-arrow/atlas.png',cols:3,rows:2,frame:0},description:'응축한 물의 화살을 발사합니다. 좁은 경로를 관통하는 물 속성 마법입니다.'});
  register({id:'earth-wall',name:'암벽 세우기',element:'땅',castTime:.9,cooldown:6,range:5,radius:1.1,effect:'earth-wall',mode:'wall',power:1.6,push:1.6,
    icon:{atlas:'assets/skills/earth-wall/atlas.png',cols:3,rows:2,frame:2},description:'지면에서 암벽이 솟아올라 주변 적에게 피해를 주고 밀어냅니다. 약 4초 뒤 부서져 사라집니다.'});
  return {defineSkill,register,createCaster,get:id=>catalog.get(id),list:()=>[...catalog.values()]};
})();
