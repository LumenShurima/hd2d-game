'use strict';
const PlayerMenu=(()=>{
  const {items,quests,mastery,graph,stats}=Trail;
  const tabs=[
    ['인벤토리','I','M4 19V10a8 8 0 0 1 16 0v9q0 2-2 2H6q-2 0-2-2ZM9 3V1h6v2M4 11l8 3 8-3M11 13v3h2v-3M8 18h8'],
    ['일지','J','M12 6C9 3 5 3 2 3v16q6-1 10 2 4-3 10-2V3q-6 0-10 3v15M5 8l4 1M5 12l4 1M15 9l4-1M15 13l4-1'],
    ['스킬','K','M12 1l2.7 8.3L23 12l-8.3 2.7L12 23l-2.7-8.3L1 12l8.3-2.7ZM4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2'],
    ['스탯','C','M12 2l10 7-4 12H6L2 9ZM12 2v10M2 9l10 3 10-3M6 21l6-9 6 9M12 7l6 3-3 7H8l-2-7Z'],
    ['치트','F2','M4 4h16v16H4ZM8 8h8M8 12h8M8 16h4']
  ];
  function add(parent,tag,cls='',label){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(label!==undefined)n.textContent=label;
    parent.append(n);
    return n;
  }
  function button(parent,cls,label,click,pressed){
    const b=add(parent,'button',cls,label);
    b.type='button';
    b.onclick=click;
    if(pressed!==undefined)b.setAttribute('aria-pressed',pressed);
    return b;
  }
  function icon(parent,path){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const p=document.createElementNS(svg.namespaceURI,'path');
    p.setAttribute('d',path);
    svg.append(p);
    parent.append(svg);
  }
  function art(parent,id){
    if(items[id]||id==='coin'){
      parent.append(Trail.clothes[id]?Avatar.clothingIcon(Trail.clothes[id],Trail.clothes[id].body??profile.body):Armory.byId[id]?Armory.icon(id):trailItemIcon(id));
    }else{
      const img=add(parent,'img');
      img.src='assets/trail-skills/'+id+'.svg';
      img.alt='';
    }
  }
  function portrait(parent,full=false,dir=0){
    const tile=Avatar.draw(Trail.appearance(profile,s),dir);
    const canvas=add(parent,'canvas');
    canvas.width=canvas.height=full?64:34;
    canvas.getContext('2d').drawImage(tile,full?0:-15,full?0:-8);
  }
  function bar(parent,current,max){
    const track=add(parent,'div','trail-bar');
    add(track,'i').style.width=Math.min(100,current/max*100)+'%';
  }
  const hud=add(document.body,'nav');
  hud.id='trailHud';
  hud.setAttribute('aria-label','플레이어 메뉴');
  const toast=add(document.body,'div','trail-toast');
  toast.setAttribute('role','status');
  const dialog=add(document.body,'dialog');
  dialog.id='playerMenu';
  dialog.setAttribute('aria-label','플레이어 메뉴');
  const nav=add(dialog,'nav','trail-tabs');
  tabs.forEach(([label,key,path],i)=>{
    for(const target of [hud,nav]){
      const b=button(target,'','',()=>show(i));
      b.title=label+' ('+key+')';
      b.setAttribute('aria-label',label);
      b.setAttribute('aria-keyshortcuts',key);
      icon(b,path);
      if(target===nav)add(b,'span','',label);
      add(b,'kbd','',key);
    }
  });
  // Keep the existing life-action button and its hold/tap handlers in the top-right HUD.
  hud.append(document.getElementById('work'));
  const close=button(nav,'trail-close','',()=>dialog.close());
  close.setAttribute('aria-label','닫기');
  close.title='닫기 (Esc)';
  icon(close,'M5 5l14 14M19 5 5 19');
  const content=add(dialog,'div','trail-content');
  const foot=add(dialog,'footer');
  const feedback=add(dialog,'div','trail-toast');
  feedback.setAttribute('role','status');
  const warning=add(dialog,'div','trail-warning');
  warning.setAttribute('role','alert');
  const confirm=add(document.body,'dialog');
  confirm.id='trailReset';
  add(confirm,'h2','','특화 스킬을 초기화할까요?');
  const resetText=add(confirm,'p');
  button(confirm,'','취소',()=>confirm.close());
  button(confirm,'trail-action','결정 1개 사용',()=>{
    confirm.close();
    if(!s.bag.crystal||s.learned.length===1)return;
    s.bag.crystal--;
    s.learned=[0];
    nodeId=0;
    changed('특화 포인트를 모두 돌려받았습니다.');
    map?.update(0,s.learned,true);
  });
  let profile,s,e,save,setSheet,dirty,timer,pickup,direction;
  let tab,filter,item,quest,special,mIndex,nodeId,map,detail,cosmetic;
  let magicId='lightning',bindingEntry=null;
  let cheatQuery='',cheatCategory='LPC 의상',cheatCount=1;
  const discardDialog=add(document.body,'dialog');
  discardDialog.id='trailDiscard';
  discardDialog.setAttribute('aria-label','아이템 버리기');
  add(discardDialog,'h2','','아이템 버리기');
  const discardText=add(discardDialog,'p');
  const discardLabel=add(discardDialog,'label','','버릴 수량 ');
  const discardCount=add(discardLabel,'input');
  discardCount.type='number';discardCount.min=1;discardCount.step=1;discardCount.required=true;
  button(discardDialog,'','취소',()=>discardDialog.close());
  button(discardDialog,'trail-action','버리기 확정',()=>{
    if(!discardCount.reportValidity())return;
    if(!Trail.discard(s,discardDialog.dataset.item,Number(discardCount.value)))return;
    discardDialog.close();
    refreshLook();
    tell('아이템을 버렸습니다.');
  });
  function askDiscard(){
    discardDialog.dataset.item=item;
    discardText.textContent=items[item][0]+' · '+s.bag[item]+'개 보유. 버린 아이템은 사라집니다. 마지막 한 개를 버리면 착용도 해제됩니다.';
    discardCount.max=s.bag[item];discardCount.value=1;
    discardDialog.showModal();
  }
  function tell(message){
    clearTimeout(timer);
    const target=dialog.open?feedback:toast;
    target.textContent=message;
    timer=setTimeout(()=>target.textContent='',2200);
  }
  function flush(){
    if(!dirty)return;
    try{
      if(!save(s)){
        warning.textContent='다른 탭에서 슬롯이 변경되어 저장이 중단됐습니다. 캐릭터를 다시 선택해 주세요.';
      }else{
        dirty=false;
        warning.textContent='';
      }
    }catch{
      warning.textContent='저장할 수 없습니다. 브라우저 저장 공간을 확인해 주세요.';
    }
    if(warning.textContent&&!dialog.open)tell(warning.textContent);
  }
  window.addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
  function changed(message){
    dirty=true;
    e=Trail.effects(s);
    flush();
    render();
    if(message)tell(message);
  }
  function enter(p,persist,refresh,collect){
    profile=p;
    save=persist;
    setSheet=refresh;
    s=Trail.restore(p.trail);
    s.quickslots=QuickSlots.restore(s.quickslots);
    bindingEntry=null;magicId='lightning';
    pickup=collect;
    direction=0;
    cosmetic=false;
    e=Trail.effects(s);
    filter='전체';item='cloak';quest=mIndex=nodeId=0;special=false;
    warning.textContent='';
    dirty=false;
    return fieldSheet();
  }
  function fieldSheet(){
    const look=Trail.appearance(profile,s);
    combat.load(look,Trail.equipped(s,'weapon'),Trail.equipped(s,'offhand'));
    return Avatar.sheet(look);
  }
  function hit(power=1){
    const before=s.damage;
    tell(Trail.strike(s,e,power));
    const damage=s.damage-before;
    e=Trail.effects(s);
    dirty=true;
    flush();
    return damage;
  }
  function leave(){
    flush();
    dirty=false;
    profile=null;
    toast.textContent='';
  }
  function speed(fast){
    return 1+(e.speed+2*Trail.rank(s,mastery[fast?1:0]))/100;
  }
  function travel(m,fast){
    if(!m)return;
    dirty=true;
    s[fast?'run':'walk']+=m;
    const gathered=s.walk+s.run>=(s.gather+1)*10;
    if(gathered){
      const level=Trail.level(s);
      const message=Trail.gather(s,e,pickup);
      e=Trail.effects(s);
      tell((level<Trail.level(s)?'레벨 상승!　':'')+message);
    }
    for(const k of ['tonic','apple','bread']){
      if(s.buff[k]){
        s.buff[k]=Math.max(0,s.buff[k]-m);
        if(!s.buff[k])e=Trail.effects(s);
      }
    }
    if(gathered)flush();
  }
  function handleKey(event){
    if(confirm.open||discardDialog.open)return true;
    if(event.code!=='F2'&&event.target.closest?.('input,select,textarea,[contenteditable=true]'))return dialog.open;
    const i=tabs.findIndex(([,key])=>(key==='F2'?key:'Key'+key)===event.code);
    if(i>=0&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.isComposing){
      event.preventDefault();
      if(!event.repeat){
        if(dialog.open&&tab===i)dialog.close();
        else show(i);
      }
      return true;
    }
    return dialog.open;
  }
  function clearMap(){
    map?.destroy();
    map=null;
  }
  // show() already clears movement. A delayed close event must not cancel a
  // fresh attack entered just after Esc or tear down a reopened map.
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    clearMap();
    feedback.textContent='';
  });
  dialog.onclick=event=>{
    if(event.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
  };
  function show(i){
    reset();
    flush();
    tab=i;
    toast.textContent=feedback.textContent='';
    if(!dialog.open)dialog.showModal();
    render();
    nav.children[i].focus({preventScroll:true});
  }
  function footer(){
    foot.replaceChildren();
    portrait(foot);
    add(foot,'strong','',profile.name);
    add(foot,'b','','Lv. '+Trail.level(s));
    const xp=add(foot,'div','trail-xp');
    add(xp,'span','','EXP　'+s.xp%100+' / 100');
    bar(xp,s.xp%100,100);
    const money=add(foot,'div','trail-gold');
    art(money,'coin');
    add(money,'b','',s.gold.toLocaleString('ko-KR')+' G');
  }
  function render(){
    const tree=tab===2&&special===1;
    const focused=document.activeElement;
    const grid=content.querySelector('.trail-grid');
    const scroll=grid?.dataset.filter===filter?grid.scrollTop:0;
    const pos=Array.from(content.querySelectorAll('button')).indexOf(focused);
    dialog.classList.toggle('is-tree',tree);
    tabs.forEach((_,i)=>nav.children[i].setAttribute('aria-pressed',i===tab));
    footer();
    if(!tree||!map){
      clearMap();
      content.replaceChildren();
      const left=add(content,'section','trail-left');
      detail=add(content,'section','trail-detail');
      [inventory,journal,skills,attributes,cheats][tab](left);
      if(tree&&nodeId)map.update(nodeId,s.learned,true);
      const nextGrid=left.querySelector('.trail-grid');
      if(nextGrid)nextGrid.scrollTop=scroll;
    }
    if(tree)nodeDetail();
    if(pos>=0&&!focused.isConnected){
      const next=content.querySelectorAll('button')[pos];
      (next&&!next.disabled?next:nav.children[tab]).focus({preventScroll:true});
    }
  }
  function heading(parent,title,info){
    const h=add(parent,'div','trail-heading');
    add(h,'h3','',title);
    add(h,'b','',info);
    return h;
  }
  function describe(id,type,name,bonus,desc){
    const hero=add(detail,'div','trail-art');
    art(hero,id);
    const copy=add(detail,'div','trail-copy');
    add(copy,'small','',type);
    add(copy,'h2','',name);
    add(copy,'b','',bonus);
    add(copy,'p','',desc);
    return copy;
  }
  function action(label,click,disabled=false){
    const b=button(detail,'trail-action',label,click);
    b.disabled=disabled;
    return b;
  }
  function askReset(){
    resetText.textContent='망각의 결정 1개를 소모하고 '+(s.learned.length-1)+' SP를 돌려받습니다. 행동 숙련도와 스탯은 유지됩니다.';
    confirm.showModal();
  }
  const listItems=()=>Object.keys(items).filter(k=>s.bag[k]&&(filter==='전체'||items[k][1]===filter));
  const costumeNames={cloak:'단풍빛 여행복',boots:'밤하늘 장화',ring:'초록빛 반지',charm:'달빛 펜던트'};
  const titleOf=(id,asCostume)=>asCostume&&costumeNames[id]||items[id][0];
  function refreshLook(){
    setSheet(fieldSheet());
    changed();
  }
  function wardrobe(left){
    const stage=add(left,'div','wardrobe');
    for(const costume of [true,false]){
      const side=add(stage,'div',costume?'closet costume':'closet');
      add(side,'strong','',costume?'의상':'장비');
      for(const [k,part] of Object.entries(Trail.slots)){
        const worn=Trail.equipped(s,k,costume);
        const id=worn||Trail.choices[k][0];
        const slot=add(side,'div','wear-slot');
        const b=button(slot,'','',()=>{cosmetic=costume;item=id;render();},Trail.slotOf[item]===k&&cosmetic===costume);
        b.title=titleOf(id,costume);
        b.setAttribute('aria-label',part+' '+(costume?'의상':'장비')+' · '+(worn?b.title+' 장착 중':'미장착'));
        art(b,id);
        if(!worn)add(b,'span','',part);
        else add(b,'i','','E');
        if(!costume){
          const check=add(slot,'input');
          check.type='checkbox';
          check.checked=s.showGear[k]!==false;
          check.title=part+' 장비 표시';
          check.setAttribute('aria-label',check.title);
          check.onchange=()=>{
            s.showGear[k]=check.checked;
            item=id;cosmetic=false;
            refreshLook();
            content.querySelectorAll('.wear-slot input')[Object.keys(Trail.slots).indexOf(k)].focus({preventScroll:true});
          };
        }
      }
      if(costume){
        const view=add(stage,'div','wear-preview');
        portrait(view,true,direction);
        const controls=add(view,'div','wear-turn');
        for(const step of [-1,1]){
          const b=button(controls,'',step<0?'‹':'›',()=>{
            direction=(direction+step+4)%4;
            view.querySelector('canvas').remove();
            portrait(view,true,direction);
          });
          b.setAttribute('aria-label',step<0?'왼쪽으로 돌리기':'오른쪽으로 돌리기');
          if(step<0)add(controls,'strong','',profile.name);
        }
      }
    }
    add(left,'small','wear-note','장비 표시를 끄면 능력치는 유지되고 의상이 보입니다.');
  }
  function options(slot){
    const ids=Trail.choices[slot].filter(id=>s.bag[id]&&compatible(id));
    if(ids.length<2)return;
    const strip=add(detail,'div','wear-options');
    strip.setAttribute('role','group');
    strip.setAttribute('aria-label',Trail.slots[slot]+' 선택');
    for(const id of ids){
      const b=button(strip,'','',()=>{item=id;render();},id===item);
      b.title=titleOf(id,cosmetic);
      b.setAttribute('aria-label',b.title);
      art(b,id);
      if((cosmetic?s.costume:s.gear)[id])add(b,'i','','E');
    }
  }
  function inventory(left){
    const row=add(left,'div','trail-filters');
    for(const key of ['전체','장비','소모품','재료']){
      button(row,'',key,()=>{
        filter=key;
        cosmetic=false;
        item=filter==='장비'?Trail.equipped(s,'cloak')||'cloak':listItems()[0];
        render();
      },key===filter);
    }
    add(row,'span','',Object.keys(items).filter(id=>s.bag[id]).length+' / '+Object.keys(items).length);
    if(filter==='장비')wardrobe(left);
    else bagGrid(left);
    if(!item){
      describe('star',filter,'비어 있음','소지한 아이템이 없습니다.','숲길을 탐험하면 재료를 얻을 수 있습니다.');
      return;
    }
    itemDetail();
    const drop=button(detail,'trail-discard','버리기 · '+(s.bag[item]||0)+'개 보유',askDiscard);
    drop.disabled=!s.bag[item];
  }
  function compatible(id){return Trail.clothes[id]?.body===undefined||Trail.clothes[id].body===Number(!!profile.body);}
  function cheats(left){
    heading(left,'아이템 소환','치트 메뉴');
    const tools=add(left,'div','cheat-tools');
    const search=add(tools,'input');
    search.type='search';search.placeholder='이름 또는 아이템 ID 검색';search.value=cheatQuery;
    search.setAttribute('aria-label','아이템 검색');
    search.oninput=()=>{
      cheatQuery=search.value;
      render();
      const next=content.querySelector('input[type=search]');next.focus();
    };
    const category=add(tools,'select');category.setAttribute('aria-label','소환 아이템 분류');
    for(const name of ['LPC 의상','전체','장비','소모품','재료']){
      const o=add(category,'option','',name);o.value=name;
    }
    category.value=cheatCategory;
    category.onchange=()=>{cheatCategory=category.value;render();};
    const ids=Object.keys(items).filter(id=>(cheatCategory==='LPC 의상'?!!Trail.clothes[id]:
      cheatCategory==='전체'||items[id][1]===cheatCategory)&&
      (items[id][0]+' '+id).toLowerCase().includes(cheatQuery.trim().toLowerCase()));
    const grid=add(left,'div','trail-grid cheat-grid');grid.dataset.filter='치트';
    if(!ids.includes(item))item=ids[0];
    for(const id of ids){
      const b=button(grid,'','',()=>{item=id;render();},item===id);
      b.title=items[id][0];b.setAttribute('aria-label',b.title);
      art(b,id);add(b,'b','',s.bag[id]||0);
    }
    if(!item){add(left,'p','','검색 결과가 없습니다.');return;}
    describe(item,'치트 · '+ids.length+'종',items[item][0],items[item][2],items[item][3]);
    add(detail,'small','cheat-id',item);
    const label=add(detail,'label','cheat-quantity','소환 수량 ');
    const count=add(label,'input');count.type='number';count.min=1;count.max=999;count.step=1;count.required=true;count.value=cheatCount;
    count.oninput=()=>{cheatCount=Number(count.value);};
    action('아이템 소환',()=>{
      if(count.reportValidity()&&Trail.grant(s,item,cheatCount))changed(items[item][0]+' 소환 완료');
    });
    action('LPC 의상 전체 1개씩 소환',()=>{
      for(const id of Object.keys(Trail.clothes))Trail.grant(s,id);
      changed('LPC 의상 '+Object.keys(Trail.clothes).length+'종을 소환했습니다.');
    });
    button(detail,'wear-link','인벤토리에서 보기　›',()=>{filter='전체';cosmetic=false;show(0);});
  }
  function bagGrid(left){
    const grid=add(left,'div','trail-grid');
    grid.dataset.filter=filter;
    const ids=listItems();
    if(!ids.includes(item))item=ids[0];
    for(const k of ids){
      const b=button(grid,'','',()=>{item=k;render();},item===k);
      b.title=items[k][0];
      b.setAttribute('aria-label',b.title+(s.gear[k]?' 장착 중':'')+' '+s.bag[k]+'개');
      art(b,k);
      if(s.gear[k])add(b,'i','','E');
      if(!Trail.slotOf[k]||s.bag[k]>1)add(b,'b','',s.bag[k]);
      if(s.buff[buffOf(k)])b.classList.add('buffed');
    }
    for(let i=ids.length;i<20;i++)add(grid,'span');
  }
  function buffOf(id){
    const a=Armory.byId[id];
    return a?.effect==='buff'?a.amount:id;
  }
  function itemDetail(){
    const [name,type,effect,desc,output]=items[item];
    const slot=Trail.slotOf[item];
    if(slot){
      const worn=(cosmetic?s.costume:s.gear)[item];
      const part=Trail.slots[slot];
      const hidden=s.showGear[slot]===false;
      if(cosmetic)detail.classList.add('costume');
      const label=(cosmetic?'의상':'장비')+'　·　'+part+(worn?'　·　장착 중':'');
      const info=cosmetic?Trail.equipped(s,slot)&&!hidden?'오른쪽 장비 칸의 체크를 해제하면 이 의상이 보입니다.':
        '이 부위의 외형만 바꿉니다. 장비 효과에는 영향을 주지 않습니다.':desc;
      const copy=describe(item,label,titleOf(item,cosmetic),cosmetic?'외형 전용':effect,info);
      if(hidden&&!cosmetic)add(copy,'em','','표시 꺼짐 · 장비 효과는 유지됩니다.');
      if(filter==='장비')options(slot);
      else button(detail,'wear-link','의상·장비 보기　›',()=>{filter='장비';render();});
      action(!s.bag[item]?'미보유':!compatible(item)?'여성 체형 전용':cosmetic?(worn?'의상 해제':'의상 장착'):(worn?'장착 해제':'장착하기'),()=>{
        Trail.toggle(s,item,cosmetic);
        refreshLook();
      },!s.bag[item]||!compatible(item));
      return;
    }
    const buff=buffOf(item);
    const bonus=buff==='potion'?'다음 '+(e.reserve?10:5)+'회 공격력 +'+(10+e.elixir):
      effect.replace('50m',e.duration+'m');
    const copy=describe(item,type,name,bonus,desc);
    if(!output&&item!=='crystal')button(detail,'wear-link','퀵슬롯에 배치　›',()=>{
      bindingEntry={type:'item',id:item};special=2;show(2);
    });
    if(output){
      const count=Trail.yieldCount(s.craftProgress,e.craft);
      add(copy,'em','','필요 재료 '+e.materials+'개　·　'+e.cost+' G');
      action(count+'개 제작하기',()=>changed(Trail.craft(s,item,e)),s.bag[item]<e.materials||s.gold<e.cost);
    }else if(item==='crystal'){
      add(copy,'em','','100m 탐험마다 1개 획득');
      action(s.learned.length>1?'특화 초기화':'배운 특화 스킬 없음',askReset,s.learned.length===1);
    }else{
      if(s.buff[buff])add(copy,'em','','남은 효과　'+Math.ceil(s.buff[buff])+(buff==='potion'?'회':'m'));
      action('사용하기',()=>changed(Trail.use(s,item,e)));
    }
  }
  function journal(left){
    heading(left,'모험 일지','완료　'+s.claimed.length+' / '+quests.length);
    const list=add(left,'div','trail-list');
    quests.forEach(([name,,goal,get,max,unit,,,id],i)=>{
      const row=button(list,'','',()=>{quest=i;render();},quest===i);
      art(row,id);
      const group=add(row,'div');
      add(group,'strong','',name);
      add(group,'small','',goal+'　'+Math.min(max,get(s))+' / '+max+unit);
      add(row,'b','',s.claimed.includes(i)?'완료':get(s)>=max?'보상 받기':'진행 중');
    });
    const [name,desc,goal,get,max,unit,xp,gold]=quests[quest];
    const claimed=s.claimed.includes(quest);
    const hero=add(detail,'div','trail-scene');
    if(quest===3){
      const preview=add(hero,'canvas','practice-preview');
      preview.width=preview.height=128;
      preview.getContext('2d').drawImage(Avatar.draw(Trail.appearance(profile,s),1),8,32);
    }
    const copy=add(detail,'div','trail-copy');
    add(copy,'small','',goal+'　'+Math.min(max,get(s))+' / '+max+unit);
    add(copy,'h2','',name);
    add(copy,'b','','보상　'+xp+' EXP　·　'+gold+' G');
    add(copy,'p','',desc);
    if(quest===3&&(get(s)<max||claimed)){
      action('허수아비 공격　·　공격력 '+e.attack,()=>{
        changed(Trail.strike(s,e));
        combat.preview(detail.querySelector('.practice-preview'));
      });
    }else{
      action(claimed?'보상 수령 완료':get(s)>=max?'보상 받기':'목표 진행 중',()=>{
        s.xp+=xp;s.gold+=gold;s.claimed.push(quest);
        changed('보상 획득　+'+xp+' EXP　+'+gold+' G');
      },claimed||get(s)<max);
    }
  }
  function skills(left){
    const row=add(left,'div','trail-filters');
    ['행동 숙련도','특화 트리','사용 스킬'].forEach((name,i)=>button(row,'',name,()=>{
      special=i;
      if(i!==2)bindingEntry=null;
      render();
    },Number(special)===i));
    if(special===2){magicBook(left);return;}
    if(special===1){
      const host=add(left,'div','trail-map');
      map=createTrailMap(host,graph,id=>{nodeId=id;nodeDetail();});
      return;
    }
    const list=add(left,'div','trail-list');
    mastery.forEach(([k,name,type,id,step,unit],i)=>{
      const row=button(list,'','',()=>{mIndex=i;render();},mIndex===i);
      const level=Trail.rank(s,mastery[i]);
      art(row,id);
      const group=add(row,'div');
      add(group,'strong','',type+'　·　'+name);
      bar(group,level===10?step:s[k]%step,step);
      add(row,'b','','Lv. '+level);
    });
    const m=mastery[mIndex];
    const [k,name,type,id,step,unit,bonus,value]=m;
    const rank=Trail.rank(s,m);
    const desc=['달리지 않고 숲길을 걸으면 숙련도가 오릅니다.','Shift 또는 달리기 버튼을 누른 채 이동하세요.','숲길을 10m 이동할 때마다 자동으로 채집합니다.','인벤토리에서 재료를 골라 물약이나 빵을 만드세요.'][mIndex];
    const copy=describe(id,type+' 숙련도　·　Lv. '+rank,name,bonus+'　'+rank*value+'%',desc);
    add(copy,'em','','누적 '+Math.floor(s[k])+unit+'　·　'+(rank===10?'최고 단계':'다음 단계까지 '+Math.ceil(step-s[k]%step)+unit));
    bar(copy,rank===10?step:s[k]%step,step);
  }
  function magicBook(left){
    heading(left,'기초 속성 마법',SkillLibrary.list().length+'종');
    const list=add(left,'div','magic-list');
    for(const skill of SkillLibrary.list()){
      const row=button(list,'magic-card','',()=>{magicId=skill.id;bindingEntry=null;render();},!bindingEntry&&magicId===skill.id);
      row.dataset.magic=skill.id;row.append(QuickSlots.icon(skill));
      const copy=add(row,'span');add(copy,'strong','',skill.name);add(copy,'small','',`${skill.element} · 시전 ${skill.castTime}초 · 대기 ${skill.cooldown}초`);
    }
    const entry=bindingEntry||{type:'skill',id:magicId},info=quickInfo(entry);
    const header=add(detail,'div','magic-detail');header.append(quickIcon(entry));
    const skill=entry.type==='skill'?SkillLibrary.get(entry.id):null;
    add(header,'small','',entry.type==='skill'?'사용 스킬 · '+skill.element:'인벤토리 공용 슬롯');
    add(header,'h2','',info.name);
    add(header,'p','',skill?skill.description:'퀵슬롯에서 같은 물품을 바로 사용합니다. 수량과 버프는 인벤토리와 공유합니다.');
    if(skill)add(header,'b','',`시전 ${skill.castTime}초 · 대기 ${skill.cooldown}초 · 사거리 ${skill.range}`);
    add(detail,'p','binding-help','배치할 그룹과 칸을 누르세요. 5번은 항상 다음 그룹 전환입니다.');
    const groups=add(detail,'div','binding-groups');
    for(let g=0;g<3;g++){
      const group=add(groups,'section','binding-group');add(group,'h3','',`그룹 ${g+1}`);
      const slots=add(group,'div','binding-slots');
      for(let slot=0;slot<4;slot++){
        const current=s.quickslots.groups[g][slot],name=current?quickInfo(current).name:'비어 있음';
        const b=button(slots,'binding-slot','',()=>{
          if(QuickSlots.bind(s.quickslots,g,slot,entry))changed(`${info.name} · 그룹 ${g+1} ${slot+1}번에 배치`);
        },current?.type===entry.type&&current?.id===entry.id);
        b.dataset.bindGroup=g;b.dataset.bindSlot=slot;b.setAttribute('aria-label',`그룹 ${g+1} ${slot+1}번에 ${info.name} 배치`);
        if(current)b.append(quickIcon(current));else add(b,'span','binding-empty','＋');
        add(b,'small','',`${slot+1} · ${name}`);
      }
      const fixed=button(slots,'binding-slot binding-next','↻',()=>{},undefined);fixed.disabled=true;
      fixed.setAttribute('aria-label','5번 · 다음 그룹 (고정)');add(fixed,'small','','5 · 다음 그룹');
      button(group,'binding-clear','그룹 비우기',()=>{for(let i=0;i<4;i++)QuickSlots.bind(s.quickslots,g,i,null);changed(`그룹 ${g+1} 배치를 비웠습니다.`);});
    }
    button(detail,'wear-link','인벤토리 물품 배치하기　›',()=>{bindingEntry=null;filter='전체';show(0);});
  }
  function quickInfo(entry){
    if(!entry)return {name:'비어 있음',available:false};
    if(entry.type==='skill')return {name:SkillLibrary.get(entry.id)?.name||'없는 스킬',available:!!SkillLibrary.get(entry.id)};
    return {name:items[entry.id]?.[0]||'없는 물품',available:(s?.bag[entry.id]||0)>0,quantity:s?.bag[entry.id]||0};
  }
  function quickIcon(entry){
    if(entry?.type==='skill'&&SkillLibrary.get(entry.id))return QuickSlots.icon(SkillLibrary.get(entry.id));
    const host=document.createElement('span');host.className='magic-icon item-icon';
    if(entry?.type==='item'&&items[entry.id])art(host,entry.id);
    return host;
  }
  function quickUse(entry){
    if(entry?.type!=='item'||!items[entry.id]||!s?.bag[entry.id]){tell('물품이 부족합니다.');return false;}
    const message=Trail.use(s,entry.id,e);
    if(!message){tell('이 물품은 퀵슬롯에서 사용할 수 없습니다.');return false;}
    dirty=true;e=Trail.effects(s);flush();tell(message);return true;
  }
  function setQuickGroup(group){
    if(!s||!Number.isInteger(group)||group<0||group>=3)return;
    s.quickslots.group=group;dirty=true;flush();
  }
  function nodeDetail(){
    detail.replaceChildren();
    const n=graph[nodeId],learned=s.learned.includes(nodeId);
    const linked=n.links.some(id=>s.learned.includes(id));
    const points=Trail.sp(s);
    map.update(nodeId,s.learned);
    const type=['중심','전투','생산'][['root','combat','craft'].indexOf(n.side)];
    const desc=!nodeId?'배운 스킬과 선으로 이어진 곳에 1 SP를 투자하세요. 전투와 생산을 자유롭게 조합할 수 있습니다.':
      learned?'배운 스킬입니다. 연결된 다른 스킬로 뻗어 나갈 수 있습니다.':
      !linked?'먼저 이곳과 선으로 연결된 스킬을 하나 배우세요.':
      !points?'레벨이 오르면 특화 포인트를 얻습니다.':
      n.kind==='keystone'?'가지 끝에 도달해 배울 수 있는 핵심 특화입니다.':
      n.key==='speed'?'걷기와 달리기 속도가 모두 증가합니다.':
      n.side==='combat'?'일지의 검술 수련에서 효과를 확인할 수 있습니다.':
      ['craft','harvest'].includes(n.key)?'보너스가 100% 쌓일 때마다 1개를 더 얻습니다.':
      ['duration','discount'].includes(n.key)?'인벤토리에서 다음 아이템을 사용하거나 제작할 때 적용됩니다.':
      '숲길에서 채집할 때 얻는 보상이 늘어납니다.';
    const bonus=n.key==='combo'&&e.double?'2번째 타격마다 추가 피해 +'+n.value:n.effect;
    describe(n.art,type+' 특화　·　보유 '+points+' SP',n.name,bonus||'배운 스킬　'+(s.learned.length-1)+' / '+(graph.length-1),desc);
    action(learned?'습득 완료':!linked?'연결 필요':!points?'포인트 부족':'배우기　·　1 SP',()=>{
      s.learned.push(nodeId);
      changed(n.name+' 습득');
      map.update(nodeId,s.learned,true);
    },learned||!linked||!points);
    const b=button(detail,'trail-refund','특화 초기화　·　망각의 결정 '+s.bag.crystal+'개 보유',askReset);
    b.disabled=!s.bag.crystal||s.learned.length===1;
  }
  function attributes(left){
    left.classList.add('trail-profile');
    const scene=add(left,'div','trail-scene');
    portrait(scene,true);
    add(left,'h2','',profile.name);
    const values=add(left,'div','trail-values');
    for(const [title,value] of [['공격력',e.attack],['이동 속도','+'+e.speed+'%'],['탐험 경험치','+'+e.xp+'%'],['탐험 골드','+'+e.gold+'%']]){
      const row=add(values,'div');
      add(row,'span','',title);
      add(row,'b','',value);
    }
    heading(detail,'스탯 분배','남은 포인트　'+Trail.ap(s));
    for(const [k,name,bonus,id] of stats){
      const row=add(detail,'div','trail-stat');
      art(row,id);
      const group=add(row,'div');
      add(group,'strong','',name);
      add(group,'small','',bonus);
      for(const d of [-1,1]){
        if(d===1)add(row,'b','',s[k]);
        const b=button(row,'',d>0?'+':'−',()=>{s[k]+=d;changed();});
        b.setAttribute('aria-label',name+(d>0?' 증가':' 감소'));
        b.disabled=d>0?(!Trail.ap(s)||s[k]>=10):!s[k];
      }
    }
    add(detail,'small','','레벨이 오르면 스탯 포인트를 얻습니다.');
  }
  function equipment(id){
    filter='장비';
    cosmetic=false;
    item=id==='guard'||id==='bash'?'crestShield':
      id==='punch'?Trail.equipped(s,'weapon')||Trail.equipped(s,'offhand')||'dawnSword':id;
    show(0);
  }
  return {enter,leave,speed,travel,hit,tell,handleKey,equipment,quickInfo,quickIcon,quickUse,setQuickGroup,
    showSkills(){bindingEntry=null;special=2;show(2)},get quickSlots(){return s?.quickslots},get open(){return dialog.open;}};
})();
