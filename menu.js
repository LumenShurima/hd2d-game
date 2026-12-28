'use strict';
(()=>{
  const fabric=['#3c49ad','#466ac9','#557e85','#c6eefd','#0098b2','#134507','#2f8136','#ab1e1e','#832121','#c36072','#621e78','#4a5057','#797580','#e5e6c7','#f3c03f','#744b30','#75502d','#996b4a'];
  const palettes={
    skin:['#f9d5ba','#fdd082','#d38b59','#ba8454','#ae6b3f','#9c663e','#603429','#c9d0ee','#a9c9ca'],
    hairColor:['#31313e','#7c7c7c','#5f1f04','#ae682a','#b6550e','#faa301','#fccf56','#eddf95','#d8dcdc','#aaaaaa','#e976c4','#c7341b','#5662f3','#a966dd','#fabbc6','#0074cb','#0d384d','#007c00'],
    iris:['#5686ae','#53b351','#b90da0','#cb4a39','#be734b','#d9bf46','#544c2e','#8b8979'],
    clothes:fabric,scarfColor:fabric,legColor:fabric,bootColor:fabric
  };
  const fields={
    skin:['피부색'],face:['얼굴형','기본 A','기본 B','둥근형','긴 얼굴','작은 A','작은 B'],
    earStyle:['귀 모양','기본','요정 귀','넓은 귀'],nose:['코','기본','둥근 코'],glasses:['안경','없음','둥근 안경'],
    body:['성별','남성','여성'],scarf:['목도리','없음','착용'],
    detail:['볼 장식','없음','홍조','주근깨'],mouth:['입 모양','기본','미소','놀람'],
    hair:['헤어스타일','샤기컷','단발','긴 머리','포니테일','양 갈래','가르마','민머리','헝클어진','뾰족머리','곱슬','땋은 머리','웨이브','긴 샤기','픽시컷','아이돌','앞머리'],hairColor:['머리색'],
    eyes:['눈매','기본','화난 눈','슬픈 눈','나른한','놀란 눈','웃는 눈','날카로운','빛나는 눈'],
    iris:['눈동자 색'],brows:['눈썹','일자','갈매기','팔자','두꺼운','없음'],
    outfit:['의상','긴소매','가죽 갑옷','판금 갑옷','반소매','사슬 갑옷'],clothes:['상의 색상'],scarfColor:['목도리 색상'],legColor:['바지 색상'],bootColor:['장화 색상']
  };
  const sections={
    '얼굴':{
      '스타일':['skin','face','earStyle','nose','detail','mouth'],
      '윤곽':['faceWidth','faceHeight','forehead','cheek','jaw','chin'],
      '귀':['earSize','earHeight','earOut'],
      '입':['mouthWidth','mouthY','smile'],
      '볼':['detailY','detailSize','detailAlpha']
    },
    '헤어':{'스타일':['hair','hairColor'],'세부 조절':['volume','fringe','hairWidth','hairSheen','tailLength']},
    '눈매':{
      '스타일':['eyes','iris','brows'],
      '눈':['eyeSize','spacing','eyeY','eyeWide','opening','tilt','lash'],
      '눈동자':['irisSize','pupil','gazeX','gazeY','sparkle'],
      '눈썹':['browY','browGap','browWidth','browWeight','browTilt','browArch']
    },
    '체형':{
      '비율':['height','build','neck','torso'],
      '상체':['shoulders','waist','armLength','armWidth','hand'],
      '하체':['legLength','legWidth','legGap']
    },
    '의상':{'스타일':['outfit','clothes'],'장비':['scarf','scarfColor','glasses'],'배색':['legColor','bootColor'],'세부 조절':['hem','flare','sleeve','belt','boot']}
  };
  const maximum={height:3,build:2};
  const base={name:'',skin:'#f9d5ba',face:0,detail:0,mouth:0,hair:0,hairColor:'#31313e',
    eyes:0,iris:'#5686ae',brows:4,outfit:null,clothes:'#e5e6c7',...Avatar.defaults,scarf:0};
  const equipment=new Set(Object.values(sections['의상']).flat());
  let currentGroup;
  const activeFields=()=>sections[section][currentGroup];
  const menu=el('menu'), editor=el('editor'), name=el('nickname'), popup=el('confirm');
  const key=i=>'sunlit-trail.character.v1.'+i;
  let draft,original,index,section,direction,motion,game,busy=false,timeout,previewTimer;
  function notify(message){
    clearTimeout(timeout);
    el('notice').textContent=message;
    el('notice').hidden=false;
    timeout=setTimeout(()=>el('notice').hidden=true,3200);
  }
  function read(i){
    const raw=localStorage.getItem(key(i));
    if(!raw) return null;
    const p=JSON.parse(raw);
    if(!p || typeof p.name!=='string' || !p.name.trim()) throw Error('Invalid name');
    for(const [k,options] of Object.entries(fields)){
      if(!(k in p) && k in Avatar.defaults) p[k]=Avatar.defaults[k];
      const value=p[k];
      // New characters start unequipped. Numeric IDs belong to existing outfits.
      if(k==='outfit' && value===null) continue;
      if(palettes[k]){
        if(!/^#[0-9a-f]{6}$/i.test(value)) throw Error('Invalid color');
      }else{
        if(!Number.isInteger(value) || value<0 || value>options.length-2) throw Error('Invalid option');
      }
    }
    // Old slots have only height, build, spacing and eyeSize.
    for(const k of Object.keys(Avatar.controls)){
      if(!(k in p)) p[k]=0;
      if(!Number.isFinite(p[k]) || Math.abs(p[k])>(maximum[k]||1)) throw Error('Invalid offset');
    }
    return p;
  }
  function button(parent,label,action){
    const b=document.createElement('button');
    b.textContent=label;
    b.onclick=action;
    parent.append(b);
    return b;
  }
  function portrait(ctx,p,part=null){
    const tile=Avatar.draw(p,0,0,0,false,part);
    const [x,y,w,h]={
      face:[15,8,34,32],hair:[11,6,42,40],earStyle:[13,16,38,22],nose:[20,24,24,13],
      ears:[13,16,38,22],upper:[12,29,40,27],lower:[14,43,36,21],
      eyes:[20,23,24,13],brows:[20,21,24,13],glasses:[14,20,36,20],
      detail:[20,25,24,13],mouth:[22,27,20,11],scarf:[12,27,40,25],
      outfit:[11,28,42,36],proportions:[10,22,44,42],body:[5,6,54,58]
    }[part] || [2,4,60,60];
    const c=ctx.canvas;c.width=w;c.height=h;
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(tile,-x,-y);
  }
  function image(p,part){
    const c=document.createElement('canvas');
    portrait(c.getContext('2d'),p,part);
    return c;
  }
  function home(){
    clearInterval(previewTimer);
    stage?.stop();
    menu.hidden=el('home').hidden=false;
    editor.hidden=el('motion').hidden=el('model').hidden=el('world').hidden=true;
    const list=el('slots');
    list.replaceChildren();
    for(let i=0;i<3;i++){
      let p,failed=false;
      try{p=read(i);}catch{failed=true;}
      const row=document.createElement('div');
      row.className=p?'slot filled':'slot';
      const open=button(row,'',()=>p ? play(p,i) : edit(i,p));
      open.className='openSlot';
      if(p){
        open.append(image(Trail.appearance(p,p.trail)));
        open.setAttribute('aria-label',p.name+' 입장');
        const editButton=button(row,'',()=>edit(i,p));
        editButton.className='editSlot';
        editButton.setAttribute('aria-label',p.name+' 편집');
        editButton.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 15 17 2 22 7 9 20 3 21Z M14 5 19 10 M4 15 9 20"/></svg>';
      }else{
        const plus=document.createElement('i');
        plus.textContent='+';
        open.append(plus);
      }
      const info=document.createElement('span');
      info.innerHTML='<small>SLOT 0'+(i+1)+'</small><b></b>';
      info.lastChild.textContent=failed?'슬롯을 읽을 수 없습니다':p?p.name:'새 캐릭터 만들기';
      open.disabled=failed;
      open.append(info);
      list.append(row);
    }
  }
  let zoomed=false,plain=false;
  function skeleton(on){
    plain=on;
    el("base").setAttribute("aria-pressed",on);
    preview();
  }
  el("base").onclick=()=>skeleton(!plain);
  function zoom(on){
    zoomed=on;
    el("zoom").setAttribute("aria-pressed",on);
    el("zoom").setAttribute("aria-label",on?"전신 보기":"얼굴 확대");
  }
  el("zoom").onclick=()=>{zoom(!zoomed);preview();};
  let stage,previousFrame;
  function preview(tick=false){
    const phase=Math.floor(performance.now()/1000*[0,3.6,10,15][motion])%8;
    const frame=motion===1?[0,0,0,3,3,3,0,7][phase]:phase;
    if(tick && frame===previousFrame) return;
    previousFrame=frame;
    stage.update(Avatar.draw(draft,direction,motion,frame,plain),zoomed);
  }
  function edit(i,p){
    try{stage??=makeStage(el('diorama'));}
    catch(error){console.error(error);notify('편집 화면을 열려면 WebGL 2가 필요합니다.');return;}
    original=p;
    draft={...(p||base)};
    index=i;
    name.value=draft.name;
    syncGender();
    outfitTab.hidden=draft.outfit===null;
    el('erase').hidden=!p;
    el('home').hidden=true;
    editor.hidden=el('model').hidden=el('motion').hidden=false;
    el('editTitle').textContent=p?'캐릭터 편집':'캐릭터 만들기';
    direction=0;
    zoom(false);
    setMotion(1);
    skeleton(false);
    show('얼굴');
    previewTimer=setInterval(()=>preview(true),65);
  }
  function setMotion(value){
    motion=value;
    [...el('motion').children].forEach((b,i)=>b.setAttribute('aria-pressed',i+1===motion));
    preview();
  }
  [...el('motion').children].forEach((b,i)=>b.onclick=()=>setMotion(i+1));
  el('turnLeft').onclick=()=>{direction=(direction+3)%4;preview();};
  el('turnRight').onclick=()=>{direction=(direction+1)%4;preview();};
  name.oninput=()=>draft.name=name.value;
  function syncGender(){
    [...el('gender').children].forEach((b,i)=>b.setAttribute('aria-pressed',draft.body===i));
  }
  [...el('gender').children].forEach((b,i)=>b.onclick=()=>{
    if(draft.body===i) return;
    if(draft.face===draft.body || draft.face===draft.body+4) draft.face+=i-draft.body;
    draft.body=i;
    syncGender();
    refresh();
  });
  const tabs=Object.keys(sections).map(title=>button(el('tabs'),title,()=>show(title)));
  const outfitTab=tabs.find(tab=>tab.textContent==='의상');
  function show(title,groupName=Object.keys(sections[title])[0]){
    currentGroup=groupName;
    section=title;
    if(title==="체형" || title==="의상") zoom(false);
    if(title==="눈매" || title==="얼굴") direction=0;
    for(const tab of el('tabs').children) tab.setAttribute('aria-pressed',tab.textContent===title);
    const nav=el('subtabs');
    nav.replaceChildren();
    for(const group of Object.keys(sections[title])){
      const b=button(nav,group,()=>show(title,group));
      b.setAttribute('aria-pressed',group===currentGroup);
    }
    const pane=el('options');
    pane.replaceChildren();
    if(activeFields()[0] in Avatar.controls){
      renderControls(pane);
      pane.scrollTop=0;
      preview();
      return;
    }
    for(const k of activeFields()){
      const [label,...values]=fields[k];
      const heading=document.createElement('h3');
      heading.textContent=label;
      const group=document.createElement('div');
      group.id='option-'+k;
      group.setAttribute('role','group');
      group.setAttribute('aria-label',label);
      pane.append(heading,group);
      group.className='choices';
      if(palettes[k]){
        group.classList.add('colors');
        palettes[k].forEach((color,i)=>{
          const b=button(group,'',()=>choose(k,color));
          b.style.background=color;
          b.setAttribute('aria-label',label+' '+(i+1));
          b.title=color;
        });
        const custom=document.createElement('label');
        custom.className='custom';
        const input=document.createElement('input');
        input.type='color';
        input.setAttribute('aria-label',label+' 직접 선택');
        input.oninput=()=>choose(k,input.value);
        custom.append(input);
        group.append(custom);
      }else{
        group.style.setProperty('--cols',values.length===5?3:Math.min(values.length,4));
        values.forEach((v,i)=>button(group,v,()=>choose(k,i)));
      }
    }
    pane.scrollTop=0;
    refresh();
  }
  function refresh(){
    if(activeFields()[0] in Avatar.controls){
      renderControls(el('options'));
      preview();
      return;
    }
    for(const k of activeFields()){
      const group=el('option-'+k);
      [...group.querySelectorAll('button')].forEach((b,i)=>{
        b.setAttribute('aria-pressed',draft[k]===(palettes[k]?palettes[k][i]:i));
        if(!palettes[k]){
          b.querySelector('canvas')?.remove();
          // Uniform gray anatomy keeps other edits out of the comparison.
          const sample={...base,body:draft.body,face:draft.body,outfit:draft.outfit,[k]:i,hairColor:draft.hairColor,iris:draft.iris,clothes:draft.clothes,
            legColor:draft.legColor,bootColor:draft.bootColor,scarfColor:draft.scarfColor};
          b.prepend(image(sample,k));
        }
      });
      if(palettes[k]){
        group.querySelector('.custom').classList.toggle('picked',!palettes[k].includes(draft[k]));
        group.querySelector('input').value=draft[k];
      }
    }
    preview();
  }
  function blocked(k){
    if(section==='헤어' && draft.hair===6) return '헤어스타일을 먼저 선택해 주세요.';
    if(k==='tailLength' && ![2,3,4,10,11,12].includes(draft.hair)) return '긴 헤어스타일에서 조절할 수 있어요.';
    if(currentGroup==='귀' && !draft.earStyle) return '스타일에서 요정 귀 또는 넓은 귀를 선택해 주세요.';
    if(currentGroup==='볼' && draft.detail===0) return '볼 장식을 먼저 선택해 주세요.';
    if(currentGroup==='눈썹' && draft.brows===4) return '눈썹을 먼저 선택해 주세요.';
    if(currentGroup==='눈동자' && draft.eyes===5) return '웃는 눈은 눈동자가 보이지 않아요.';
    if(draft.eyes===5 && ['eyeWide','opening','tilt','lash','eyeSize'].includes(k)) return '웃는 눈에서는 눈 모양이 고정됩니다.';
    if(k==='belt' && draft.outfit===4) return '사슬 갑옷에는 허리띠가 없습니다.';
    if(k==='smile' && draft.mouth===2) return '기본 입과 미소에서 조절할 수 있어요.';
    return '';
  }
  function renderControls(pane){
    pane.replaceChildren();
    const keys=activeFields();
    const tools=document.createElement('div');
    tools.className='adjustTools';
    const caption=document.createElement('span');
    caption.textContent=currentGroup+' 조절';
    if(currentGroup==='세부 조절') caption.textContent=section+' 세부 조절';
    const focus={'윤곽':'face','귀':'ears','입':'mouth','볼':'detail','눈':'eyes','눈동자':'eyes','눈썹':'brows',
      '비율':'proportions','상체':'upper','하체':'lower','세부 조절':section==='헤어'?'hair':'outfit'}[currentGroup];
    const mini=document.createElement('canvas');
    mini.setAttribute('aria-hidden','true');
    function isolate(){
      portrait(mini.getContext('2d'),draft,focus);
    }
    isolate();
    tools.append(mini,caption);
    button(tools,'↺  그룹 초기화',()=>{
      for(const k of keys) draft[k]=0;
      renderControls(pane);preview();
    });
    pane.append(tools);
    for(const k of keys){
      const label=Avatar.controls[k],limit=maximum[k]||1;
      const levels={height:3,build:2,faceHeight:2,earHeight:2,fringe:2,tailLength:6,
        armLength:2,legLength:2,torso:2,hem:2,boot:2,sleeve:2}[k]||1;
      const row=document.createElement('div');
      row.id='option-'+k;
      row.className='adjust';
      const heading=document.createElement('label');
      heading.htmlFor='range-'+k;
      heading.textContent=label;
      row.append(heading);
      pane.append(row);
      if(blocked(k)){
        const hint=document.createElement('small');
        hint.textContent=blocked(k);
        row.append(hint);
        if(keys.every(blocked)) break;
        continue;
      }
      const reset=button(row,'',()=>set(0));
      reset.className='value';
      reset.setAttribute('aria-label',label+' 초기화');
      reset.title='기본값으로 되돌리기';
      const track=document.createElement('div');
      track.className='range';
      const input=document.createElement('input');
      input.id=heading.htmlFor;
      input.type='range';input.min=-levels;input.max=levels;input.step=1;
      input.oninput=()=>set(input.valueAsNumber);
      function sync(){
        const value=Math.round(draft[k]*levels/limit);
        input.value=value;
        reset.textContent=(value>0?'+':'')+value+'  ↺';
        reset.disabled=!value;
      }
      function set(v){
        draft[k]=Math.max(-levels,Math.min(levels,v))*limit/levels;
        if(plain && section!=='체형' && !['윤곽','귀'].includes(currentGroup)) skeleton(false);
        if(k==='tailLength' && direction===0 && [3,10].includes(draft.hair)) direction=1;
        sync();
        isolate();
        preview();
      }
      button(track,'−',()=>set(input.valueAsNumber-1)).setAttribute('aria-label',label+' 감소');
      track.append(input);
      button(track,'+',()=>set(input.valueAsNumber+1)).setAttribute('aria-label',label+' 증가');
      row.append(track);
      sync();
    }
  }
  function choose(k,v){
    draft[k]=v;
    if(!['face','body','earStyle'].includes(k) && plain) skeleton(false);
    if(['얼굴','눈매'].includes(section)) direction=0;
    refresh();
  }
  el('shuffle').onclick=()=>{
    skeleton(false);
    const random=n=>Math.floor(Math.random()*n);
    for(const [k,vals] of Object.entries(fields)){
      if(k==='body' || (draft.outfit===null && equipment.has(k))) continue;
      draft[k]=palettes[k] ? palettes[k][random(palettes[k].length)] :
        random(vals.length-1);
    }
    direction=0;
    refresh();
  };
  function ask(question,warning,action){
    el('question').textContent=question;
    el('warning').textContent=warning;
    el('yes').onclick=()=>{popup.close();action();};
    popup.showModal();
  }
  el('no').onclick=()=>popup.close();
  el('back').onclick=()=>{
    if(JSON.stringify(draft)===JSON.stringify(original||base)) home();
    else ask('편집을 그만둘까요?','저장하지 않은 변경 사항이 사라집니다.',home);
  };
  function persist(p){
    try{
      if(JSON.stringify(read(index))!==JSON.stringify(original)){
        notify('다른 탭에서 변경된 슬롯입니다. 목록으로 돌아가 주세요.');
        return false;
      }
      if(p) localStorage.setItem(key(index),JSON.stringify(p));
      else localStorage.removeItem(key(index));
      return true;
    }catch{notify('저장할 수 없습니다. 브라우저 저장 공간을 확인해 주세요.');return false;}
  }
  el('erase').onclick=()=>ask(original.name+' 삭제','삭제한 캐릭터는 복구할 수 없습니다.',()=>{
    if(persist(null)) home();
  });
  function save(enter){
    const p={...draft,name:name.value.trim()};
    if(!p.name){
      if(!name.offsetWidth) show('얼굴');
      notify('캐릭터 이름을 입력해 주세요.');
      name.focus();
      return;
    }
    if(!persist(p)) return;
    home();
    if(enter) play(p,index);
  }
  el('save').onclick=()=>save(false);
  el('enter').onclick=()=>save(true);
  async function play(p,slot){
    if(busy) return;
    busy=true;
    el('home').inert=true;
    notify('숲길로 들어가는 중…');
    try{
      game??=await start();
      // Store progress with the character so edits retain it and deletion clears it.
      let snapshot=JSON.stringify(p);
      const saveTrail=trail=>{
        if(JSON.stringify(read(slot))!==snapshot) return false;
        const next=JSON.stringify({...p,trail});
        localStorage.setItem(key(slot),next);
        snapshot=next;
        return true;
      };
      const sheet=PlayerMenu.enter(p,saveTrail,sheet=>game.setSheet(sheet),game.collect);
      el('world').hidden=false;
      game.play(sheet);
      menu.hidden=true;
      el('notice').hidden=true;
    }catch(error){
      console.error(error);
      home();
      notify('게임을 열 수 없습니다. WebGL 2와 연결을 확인해 주세요.');
    }finally{
      busy=false;
      el('home').inert=false;
    }
  }
  el('leave').onclick=()=>{panel.close();game.stop();PlayerMenu.leave();home();};
  window.addEventListener('keydown',e=>{
    if(!editor.hidden && !popup.open && !e.isComposing && e.key==='Escape') el('back').click();
  });
  window.addEventListener('storage',async()=>{await Avatar.ready;if(!el('home').hidden && !busy) home();});
  el('slots').textContent='캐릭터 불러오는 중…';
  Avatar.ready.then(home).catch(error=>{
    console.error(error);
    el('slots').textContent='캐릭터를 불러오지 못했습니다.';
    button(el('slots'),'다시 시도',()=>location.reload());
  });
})();
