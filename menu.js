'use strict';
(()=>{
  const palettes={
    skin:['#ffe1cd','#ffcd9c','#e2a06d','#bc7954','#975a40','#704031','#4d302c'],
    hairColor:['#30263a','#683e32','#b7502d','#ecaf52','#ddd5bf','#3d6481','#74548b','#d16a7f'],
    iris:['#514136','#ba783a','#339478','#3797d7','#7054b5','#dc6189','#be3639','#698292'],
    clothes:['#278581','#3276a9','#a7463d','#6856a7','#d58543','#537442','#505061','#df899d']
  };
  const fields={
    skin:['피부색'],face:['얼굴형','둥근형','달걀형','볼통통','각진형'],
    detail:['볼 장식','없음','홍조','주근깨'],mouth:['입 모양','기본','미소','놀람'],
    hair:['헤어스타일','샤기컷','단발','긴 머리','포니테일','양 갈래','가르마','민머리'],hairColor:['머리색'],
    eyes:['눈매','동그란','올라간','처진','나른한','고양이','반달','날카로운','초롱초롱'],
    iris:['눈동자 색'],brows:['눈썹','일자','갈매기','팔자','두꺼운','없음'],
    eyeSize:['눈 크기',-1,1,'작게','크게'],spacing:['눈 간격',-1,1,'좁게','넓게'],
    height:['키',-3,3,'작게','크게'],build:['체형',-2,2,'가늘게','넓게'],
    outfit:['의상','튜닉','여행자','로브'],clothes:['옷 색상']
  };
  const sections={'얼굴':['skin','face','detail','mouth'],'헤어':['hair','hairColor'],
    '눈매':['eyes','iris','brows','eyeSize','spacing'],'체형':['height','build'],'의상':['outfit','clothes']};
  const base={name:'',skin:'#ffcd9c',face:0,detail:1,mouth:1,hair:0,hairColor:'#b7502d',
    eyes:7,iris:'#339478',brows:0,eyeSize:0,spacing:0,height:0,build:0,outfit:1,clothes:'#278581'};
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
      const value=p[k];
      if(palettes[k]){
        if(!/^#[0-9a-f]{6}$/i.test(value)) throw Error('Invalid color');
      }else{
        const slider=typeof options[1]==='number';
        if(!Number.isInteger(value) || value<(slider?options[1]:0) || value>(slider?options[2]:options.length-2)) throw Error('Invalid option');
      }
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
  function image(p,k){
    const c=document.createElement('canvas');
    const crop=k==='eyes'||k==='brows' ? [18,21-p.height,28,14] :
               k==='hair'||k==='face' ? [10,4-p.height,44,37] : [3,3,58,58];
    c.width=crop[2]*2; c.height=crop[3]*2;
    c.getContext('2d').drawImage(Avatar.draw(p),...crop.map(n=>n*2),0,0,c.width,c.height);
    return c;
  }
  function home(){
    clearInterval(previewTimer);
    menu.hidden=el('home').hidden=false;
    editor.hidden=el('motion').hidden=el('model').hidden=el('world').hidden=true;
    const list=el('slots');
    list.replaceChildren();
    for(let i=0;i<3;i++){
      let p,failed=false;
      try{p=read(i);}catch{failed=true;}
      const row=document.createElement('div');
      row.className=p?'slot filled':'slot';
      const open=button(row,'',()=>p ? play(p) : edit(i,p));
      open.className='openSlot';
      if(p){
        open.append(image(p));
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
  function preview(){
    const frame=Math.floor(performance.now()/1000*[0,3.6,10,15][motion])%8;
    const ctx=el('portrait').getContext('2d');
    ctx.clearRect(0,0,128,128);
    const tile=Avatar.draw(draft,direction,motion,frame,plain);
    ctx.imageSmoothingEnabled=false;
    if(zoomed) ctx.drawImage(tile,24,8-draft.height*2,80,80,0,0,128,128);
    else ctx.drawImage(tile,0,0);
  }
  function edit(i,p){
    original=p;
    draft={...(p||base)};
    index=i;
    name.value=draft.name;
    el('erase').hidden=!p;
    el('home').hidden=true;
    editor.hidden=el('model').hidden=el('motion').hidden=false;
    el('editTitle').textContent=p?'캐릭터 편집':'캐릭터 만들기';
    direction=0;
    zoom(false);
    setMotion(1);
    skeleton(false);
    show('얼굴');
    previewTimer=setInterval(preview,65);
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
  for(const title of Object.keys(sections)) button(el('tabs'),title,()=>show(title));
  function show(title){
    section=title;
    if(title==="체형" || title==="의상") zoom(false);
    if(title==="눈매" || title==="얼굴") direction=0;
    for(const tab of el('tabs').children) tab.setAttribute('aria-pressed',tab.textContent===title);
    const pane=el('options');
    pane.replaceChildren();
    for(const k of sections[title]){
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
      }else if(typeof values[0]==='number'){
        group.className='range';
        const input=document.createElement('input');
        input.type='range';
        [input.min,input.max]=values;
        input.setAttribute('aria-label',label);
        input.oninput=()=>choose(k,Number(input.value));
        group.append(values[2],input,values[3]);
        heading.append(document.createElement('span'));
      }else{
        group.style.setProperty('--cols',values.length===5?3:Math.min(values.length,4));
        values.forEach((v,i)=>button(group,v,()=>choose(k,i)));
      }
    }
    pane.scrollTop=0;
    refresh();
  }
  function refresh(){
    for(const k of sections[section]){
      const group=el('option-'+k);
      if(group.className==='range'){
        group.querySelector('input').value=draft[k];
        group.previousSibling.lastChild.textContent=draft[k]>0?'+'+draft[k]:draft[k];
        continue;
      }
      [...group.querySelectorAll('button')].forEach((b,i)=>{
        b.setAttribute('aria-pressed',draft[k]===(palettes[k]?palettes[k][i]:i));
        if(['eyes','hair','face','brows','outfit'].includes(k)){
          b.querySelector('canvas')?.remove();
          b.prepend(image({...draft,[k]:i},k));
        }
      });
      if(palettes[k]){
        group.querySelector('.custom').classList.toggle('picked',!palettes[k].includes(draft[k]));
        group.querySelector('input').value=draft[k];
      }
    }
    preview();
  }
  function choose(k,v){
    draft[k]=v;
    if(!["face","height","build"].includes(k) && plain) skeleton(false);
    if(['얼굴','눈매'].includes(section)) direction=0;
    refresh();
  }
  el('shuffle').onclick=()=>{
    skeleton(false);
    const random=n=>Math.floor(Math.random()*n);
    for(const [k,vals] of Object.entries(fields)){
      draft[k]=palettes[k] ? palettes[k][random(palettes[k].length)] :
        typeof vals[1]==='number'?vals[1]+random(vals[2]-vals[1]+1):random(vals.length-1);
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
    if(!p.name){notify('캐릭터 이름을 입력해 주세요.');name.focus();return;}
    if(!persist(p)) return;
    home();
    if(enter) play(p);
  }
  el('save').onclick=()=>save(false);
  el('enter').onclick=()=>save(true);
  async function play(p){
    if(busy) return;
    busy=true;
    el('home').inert=true;
    notify('숲길로 들어가는 중…');
    try{
      game??=await start();
      const sheet=Avatar.sheet(p);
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
  el('leave').onclick=()=>{panel.close();game.stop();home();};
  window.addEventListener('keydown',e=>{
    if(!editor.hidden && !popup.open && !e.isComposing && e.key==='Escape') el('back').click();
  });
  window.addEventListener('storage',()=>{if(!el('home').hidden && !busy) home();});
  home();
})();
