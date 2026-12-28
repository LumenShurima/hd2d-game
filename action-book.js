'use strict';
// A shared picker, four-way preview and native PNG export. Browsing a weapon
// never changes the inventory, selected attack or save.
function createActionBook(perform,current,hold){
  const {groups,actions,cell}=CombatArt.bank;
  const openButton=el('work');
  function add(parent,tag,cls,text){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!==undefined)n.textContent=text;
    parent.append(n);
    return n;
  }
  function button(parent,cls,text,click){
    const n=add(parent,'button',cls,text);
    n.type='button';n.onclick=click;
    return n;
  }
  const dialog=add(document.body,'dialog');
  dialog.id='actionBook';
  const top=add(dialog,'div','book-head');
  const heading=add(top,'h2','','동작 수첩');
  heading.id='bookHeading';
  dialog.setAttribute('aria-labelledby',heading.id);
  const total=add(top,'span','book-total');
  const close=button(top,'book-close','×',()=>dialog.close());
  close.setAttribute('aria-label','닫기');
  const tabs=add(dialog,'nav','book-tabs');
  tabs.setAttribute('aria-label','동작 종류');
  const layout=add(dialog,'div','book-grid');
  const list=add(layout,'div','book-list');
  list.setAttribute('role','group');
  list.setAttribute('aria-label','동작 선택');
  const view=add(layout,'div','book-view');
  const stage=add(view,'div','book-stage');
  const canvas=add(stage,'canvas');
  // Include the full vertical reach of the lance in either direction.
  canvas.width=cell;canvas.height=160;
  const g=canvas.getContext('2d');
  const left=button(stage,'prev','‹',()=>turn(-1));
  const right=button(stage,'next','›',()=>turn(1));
  left.setAttribute('aria-label','이전 방향');
  right.setAttribute('aria-label','다음 방향');
  const direction=add(stage,'span','book-direction');
  const play=button(stage,'book-play','Ⅱ',toggle);
  const info=add(view,'div','book-info');
  const title=add(info,'h3');
  const count=add(info,'small');
  const timeline=add(view,'div','book-timeline');
  const note=add(view,'div','book-note');
  const controls=add(layout,'div','book-controls');
  const scene=add(controls,'label','book-scene');
  const props=add(scene,'input');
  props.type='checkbox';props.onchange=()=>paint(frame);
  add(scene,'span','','소품 표시');
  const save=button(controls,'book-save','PNG 저장',download);
  save.title='위 · 왼쪽 · 아래 · 오른쪽 순서로 투명 시트를 저장합니다';
  const use=button(controls,'book-use','',apply);
  let id,look,dir=1,frame=0,start=0,running=false,request=0;
  const combat=()=>actions[id].group==='combat';
  const options=()=>({scene:props.checked,shield:look.equipment.includes('crestShield')});
  for(const [key,name] of Object.entries(groups)){
    const tab=button(tabs,'',name,()=>chooseGroup(key));
    tab.dataset.group=key;
  }
  function chooseGroup(group,selected){
    for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.group===group));
    list.replaceChildren();
    const keys=Object.keys(actions).filter(k=>actions[k].group===group);
    total.textContent=groups[group]+' · '+keys.length+'개';
    for(const key of keys){
      const b=button(list,'','',()=>select(key));
      b.dataset.action=key;
      b.append(CombatArt.icon(key));
      add(b,'span','',actions[key].label);
    }
    select(selected||keys[0]);
    list.scrollTop=0;
  }
  function select(key){
    id=key;
    const clip=CombatArt.clip(id);
    title.textContent=actions[id].label;
    canvas.setAttribute('aria-label',actions[id].label+' 미리보기');
    for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.action===id));
    timeline.replaceChildren();
    for(const [i,ms] of clip.ms.entries()){
      const b=button(timeline,'','',()=>{pause();paint(i)});
      b.style.flexGrow=ms;
      b.title=(i+1)+'번째 프레임 · '+ms+'ms';
      b.setAttribute('aria-label',b.title);
      if(clip.contact===i||clip.marks?.strike?.includes(i))b.classList.add('contact');
    }
    use.textContent=combat()?'장비 보기':'사용하기';
    add(use,'kbd','',combat()?'I':'E');
    scene.hidden=combat();
    note.textContent=combat()?(id==='guard'||id==='bash'?'방패 장착 후 F로 방어하고, 방어 중 Space로 방패를 휘두릅니다.':
      id==='punch'?'무기와 방패를 해제하고 Space를 누르세요.':'무기를 장착하고 Space를 누르세요.'):
      'E나 생활 버튼을 길게 누르면 같은 동작을 반복합니다.';
    restart();
  }
  function turn(by){dir=(dir+by+4)%4;paint(frame)}
  function paint(i){
    frame=i;
    const clip=CombatArt.clip(id);
    g.setTransform(1,0,0,1,0,-19);
    g.clearRect(0,19,cell,canvas.height);
    CombatArt.draw(g,look,id,dir,frame,options());
    direction.textContent=['아래','오른쪽','위','왼쪽'][dir];
    count.textContent=(i+1)+' / '+clip.ms.length+' 프레임　'+(clip.duration/1000).toFixed(2)+'초';
    for(const [j,b] of Array.from(timeline.children).entries())b.setAttribute('aria-pressed',String(j===i));
  }
  function tick(now){
    if(!dialog.open||!running)return;
    const clip=CombatArt.clip(id);
    const time=Math.max(0,now-start)%(clip.duration+280);
    const i=CombatArt.frameAt(id,Math.min(time,clip.duration-1));
    if(i!==frame)paint(i);
    request=requestAnimationFrame(tick);
  }
  function pause(){
    cancelAnimationFrame(request);
    running=false;
    play.textContent='▶';play.setAttribute('aria-label','재생');
  }
  function restart(at=0){
    cancelAnimationFrame(request);
    running=true;
    start=performance.now()-CombatArt.clip(id).starts[at];
    play.textContent='Ⅱ';play.setAttribute('aria-label','멈춤');
    paint(at);
    request=requestAnimationFrame(tick);
  }
  function toggle(){if(running)pause();else restart(frame)}
  function apply(){
    dialog.close();
    if(combat())PlayerMenu.equipment(id);
    else{
      perform(id,props.checked);
      openButton.title='동작 수첩 (L) · 길게 누르면 '+actions[id].label+' 반복 (E)';
    }
  }
  function download(){
    const name='LPC-'+id+'.png';
    CombatArt.sheet(look,id,options()).toBlob(blob=>{
      if(!blob){note.textContent='시트를 저장하지 못했습니다.';return}
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);a.download=name;a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    });
  }
  function show(profile,work,sceneProps){
    reset();
    look=profile;
    props.checked=sceneProps;
    dir=1;
    chooseGroup(actions[work].group,work);
    dialog.showModal();
    const selected=list.querySelector('[aria-pressed=true]');
    selected.focus({preventScroll:true});
    selected.scrollIntoView({block:'nearest'});
  }
  let timer,pointer=null,repeating=false;
  function release(){
    clearTimeout(timer);
    pointer=null;
    hold(false);
  }
  openButton.onpointerdown=e=>{
    if(e.button!==0||pointer!==null)return;
    repeating=false;
    pointer=e.pointerId;
    openButton.setPointerCapture(pointer);
    timer=setTimeout(()=>{
      repeating=true;
      hold(true);
    },330);
  };
  openButton.onlostpointercapture=release;
  openButton.oncontextmenu=e=>e.preventDefault();
  openButton.onclick=e=>{if(!e.detail||!repeating)show(...current())};
  dialog.addEventListener('close',()=>{if(!dialog.open)pause()});
  dialog.addEventListener('keydown',e=>{
    if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
    e.stopPropagation();
    if(!['KeyL','KeyI','KeyE','ArrowLeft','ArrowRight'].includes(e.code))return;
    e.preventDefault();
    if(e.repeat)return;
    if(e.code==='KeyL')dialog.close();
    if(e.code==='KeyE'&&!combat()||e.code==='KeyI'&&combat())apply();
    if(e.code==='ArrowLeft'||e.code==='ArrowRight')turn(e.code==='ArrowLeft'?-1:1);
  });
  return {show,release,highlight:on=>openButton.classList.toggle('active',on),get open(){return dialog.open}};
}
