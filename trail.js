'use strict';
// All per-character progression lives in the optional "trail" field of the existing slot.
const Trail=(()=>{
  const items={
    cloak:['숲지기의 여행복','장비','탐험 경험치 +20%','숲지기들이 긴 여행을 떠날 때 입는 옷. 금빛 목도리에는 햇살의 온기가 남아 있다.'],
    boots:['바람깃 장화','장비','이동 속도 +10%','발뒤꿈치에 단 깃털이 발걸음을 가볍게 해 준다.'],
    ring:['새벽이슬 반지','장비','탐험 골드 +25%','아침 이슬을 담은 푸른 보석이 길가의 보물을 비춘다.'],
    charm:['해오름 부적','장비','공격력 +5','떠오르는 해를 본뜬 부적. 검을 쥔 손에 힘이 깃든다.'],
    potion:['붉은 힘의 물약','소모품','다음 5회 공격력 +10','숲길이나 일지에서 허수아비를 맞힐 때마다 한 번씩 소모된다.'],
    tonic:['푸른 지혜의 물약','소모품','50m 동안 탐험 경험치 +50%','맑은 숲의 기운이 새로운 발견을 돕는다.'],
    bread:['갓 구운 빵','소모품','50m 동안 이동 속도 +15%','겉은 바삭하고 속은 부드러운 여행자의 든든한 한 끼.'],
    apple:['햇살 사과','소모품','50m 동안 탐험 골드 +50%','달콤한 과즙과 함께 작은 행운이 찾아온다.'],
    crystal:['망각의 결정','소모품','특화 트리 전체 초기화','배운 특화 스킬을 모두 지우고 포인트를 돌려받는다. 행동 숙련도와 스탯은 유지된다.'],
    herb:['달빛 약초','재료','붉은 힘의 물약 조제','그늘에서 자란 부드러운 잎. 잎맥을 따라 붉은 기운이 돈다.','potion'],
    feather:['파랑새 깃털','재료','푸른 지혜의 물약 조제','고운 깃털을 달이면 하늘빛 물약을 얻는다.','tonic'],
    acorn:['참나무 열매','재료','갓 구운 빵 만들기','곱게 빻은 열매로 고소한 빵을 굽는다.','bread']
  };
  // Keep the original slot keys so old gear, cosmetics and visibility remain valid.
  const slots={cloak:'의복',boots:'신발',ring:'반지',charm:'목걸이',head:'머리',weapon:'무기',
    offhand:'보조',hands:'손',back:'등',companion:'동행',legs:'하의',neckwear:'목도리',waistwear:'허리띠',eyewear:'안경'};
  // Stable IDs reference the existing indexed LPC masters; no sprite copies.
  const clothes={};
  const dyes={brown:'갈색',leather:'가죽색',walnut:'호두색',yellow:'노랑',tan:'황갈색',orange:'주황',
    rose:'장미색',maroon:'적갈색',red:'빨강',pink:'분홍',lavender:'연보라',purple:'보라',blue:'파랑',
    navy:'남색',teal:'청록',bluegray:'청회색',forest:'숲색',green:'초록',white:'흰색',sky:'하늘색',
    slate:'암회색',gray:'회색',black:'검정',charcoal:'숯색'};
  for(const [layer,name,slot,palette='cloth',body] of [
    ['shirt','긴소매','cloak'],['short','반소매','cloak'],['vest','가죽 갑옷','cloak','metal'],
    ['plate','판금 갑옷','cloak','metal'],['mail','사슬 갑옷','cloak','metal'],
    ['pants','바지','legs'],['briefs','반바지','legs'],['boots','접힌 장화','boots'],
    ['scarf','목도리','neckwear'],['obi','허리띠','waistwear'],['undervest','민소매 속옷','cloak','cloth',1]
  ])for(const [color,label] of Object.entries(dyes)){
    const id='lpc_'+layer+'_'+color;
    clothes[id]={layer,color,palette,slot,body};
    items[id]=['LPC '+name+' · '+label,'장비','외형 전용',
      '기존 LPC 원본 의상. '+(body===1?'여성 체형 전용. ':'남녀 체형 공용. ')+'능력치 보너스는 없습니다.'];
  }
  clothes.lpc_glasses={layer:'glasses',slot:'eyewear'};
  items.lpc_glasses=['LPC 둥근 안경','장비','외형 전용','기존 LPC 원본 안경. 능력치 보너스는 없습니다.'];
  const bonus={attack:'공격력',speed:'이동 속도',xp:'탐험 경험치',gold:'탐험 골드'};
  const slotOf={},choices={},stock={};
  for(const [id,a] of Object.entries(Armory.byId)){
    const equip=a.slot!=='item',recipe=a.effect==='craft';
    stock[id]=recipe?2:1;
    const effect=equip?bonus[a.effect]+' +'+a.amount+(a.effect==='attack'?'':'%'):
      recipe?Armory.byId[a.amount].name+' 제작':
      a.effect==='buff'?items[a.amount][2]:(a.effect==='xp'?'경험치 +':'골드 +')+a.amount;
    items[id]=[a.name,equip?'장비':recipe?'재료':'소모품',effect,a.desc,recipe?a.amount:null];
  }
  for(const [id,info] of Object.entries(items)){
    if(info[1]!=='장비')continue;
    const part=Armory.byId[id]?.slot;
    const slot=slotOf[id]=clothes[id]?.slot||(part==='torso'?'cloak':part||id);
    (choices[slot]??=[]).push(id);
  }
  function equipped(s,slot,cosmetic=false){
    const layer=cosmetic?s?.costume:s?.gear;
    return choices[slot]?.find(id=>s?.bag[id]>0&&layer?.[id]);
  }
  function toggle(s,id,cosmetic=false){
    if(!s.bag[id]||!slotOf[id])return;
    const layer=cosmetic?s.costume:s.gear;
    const old=equipped(s,slotOf[id],cosmetic);
    if(old)layer[old]=false;
    if(old!==id){
      layer[id]=true;
      if(id==='cloak'&&!cosmetic)s.woreCloak=true;
    }
  }
  function grant(s,id,count=1){
    if(!Object.hasOwn(items,id)||!Number.isSafeInteger(count)||count<1||count>999)return false;
    s.bag[id]=Math.min(9999,(s.bag[id]||0)+count);
    return true;
  }
  function discard(s,id,count=1){
    if(!Object.hasOwn(items,id)||!Number.isSafeInteger(count)||count<1||count>(s.bag[id]||0))return false;
    s.bag[id]-=count;
    // Keep zero counts so restore never replenishes a discarded item.
    if(!s.bag[id]){delete s.gear[id];delete s.costume[id];}
    return true;
  }
  const mastery=[
    ['walk','걷기','기초','wind',20,'m','걷기 속도',2],
    ['run','달리기','기초','sun',30,'m','달리기 속도',2],
    ['gather','채집','생활','bloom',3,'회','탐험 경험치',5],
    ['make','제작','생활','star',2,'회','제작 비용 감소',5]
  ];
  const stats=[
    ['power','힘','공격력 +2','sword'],
    ['agility','민첩','이동 속도 +2%','wind'],
    ['wisdom','지혜','탐험 경험치 +5%','star'],
    ['luck','행운','탐험 골드 +5%','sun']
  ];
  const quests=[
    ['첫 발자국','숲길을 따라 걸어 보자. 10m를 이동할 때마다 재료와 경험치, 골드를 얻는다.','숲길 이동',s=>Math.floor(s.walk+s.run),20,'m',40,80,'wind'],
    ['여행 채비','인벤토리에서 숲지기의 여행복을 착용하자. 옷을 입고 탐험하면 더 많은 경험치를 얻는다.','여행복 장착',s=>Number(s.woreCloak),1,'회',30,50,'cloak'],
    ['약초와 불씨','인벤토리의 재료를 골라 물약이나 빵을 만들어 보자. 제작할 때마다 생활 숙련도가 쌓인다.','아이템 제작',s=>s.make,2,'회',50,100,'flask'],
    ['검술 수련','시작 지점 오른쪽의 허수아비를 공격하자. 어떤 무기로든 수련할 수 있다.','누적 피해',s=>s.damage,150,'',60,120,'sword']
  ];
  // The two halves share their starting point and have cross-links at two depths.
  const paths=[
    ['attack','검술','sword','공격력',2],
    ['combo','연격','wind','3번째 타격마다 추가 피해',6],
    ['focus','집중','shield','5번째 타격마다 추가 피해',12],
    ['harvest','채집','bloom','채집 수확량',10],
    ['craft','연금','flask','제작 생산량',10],
    ['gold','세공','hammer','탐험 골드',10]
  ];
  // Each spoke offers a secondary route and two distinct outer skills.
  const variants=[
    ['might','강격','hammer','공격력',5,'%'],
    ['speed','신속','wind','이동 속도',2,'%'],
    ['elixir','증폭','flask','힘의 물약 공격력',3,''],
    ['xp','관찰','star','탐험 경험치',6,'%'],
    ['duration','보존','sun','탐험 소모품 지속 거리',5,'m'],
    ['discount','절약','hammer','제작 비용 감소',1,' G']
  ];
  const keystones=[
    [['검의 정점','attack',15,'공격력 +15'],['파쇄의 일격','might',35,'공격력 +35%']],
    [['쌍검 난무','double',1,'연격 발동 주기 3회 → 2회'],['바람 가르기','stride',1,'이동 속도 보너스 5%당 공격력 +2']],
    [['한 점 돌파','focus',100,'5번째 타격마다 추가 피해 +100'],['붉은 맹세','reserve',1,'힘의 물약 사용 시 공격 횟수 +5회']],
    [['풍요의 뿌리','harvest',100,'채집할 때마다 수확량 +1'],['숲의 기억','memory',1,'채집 5회마다 망각의 결정 +1']],
    [['황금 비율','craft',100,'제작할 때마다 생산량 +1'],['재활용','recycle',1,'제작에 필요한 재료 2개 → 1개']],
    [['금맥 발견','gold',100,'탐험 골드 +100%'],['장인의 가르침','artisan',1,'제작할 때마다 경험치 +20']]
  ];
  const graph=[{id:0,name:'여정의 시작',x:0,y:0,links:[],kind:'root',side:'root',art:'sun'}];
  function link(a,b){
    graph[a].links.push(b);
    graph[b].links.push(a);
  }
  const layers=[
    [0],[-13,13],[-18,18],[-22,0,22],[-17,0,17],[-25,-9,9,25],[-18,0,18],[-12,12]
  ];
  const titles=['입문','단련','통달','전환','숙달','각성','완성','경지'];
  const branches=paths.map(([key,title,art,label,base],i)=>{
    const rings=[[0]];
    layers.forEach((angles,r)=>{
      const prev=rings[r];
      const ring=angles.map((offset,j)=>{
        const theta=((i-2)*60+offset)*Math.PI/180;
        const kind=r===7?'keystone':(r===2||r===5)&&j===0?'bridge':
          (r===0||r===3||r===6)?'major':'small';
        const points={small:1,bridge:2,major:2,keystone:5}[kind];
        const id=graph.length;
        const alt=offset>0 && kind!=='keystone';
        const [stat,branch,icon,bonus,amount,unit]=alt?variants[i]:[key,title,art,label,base,i>=3?'%':''];
        const value=points*amount;
        const [name,attribute,delta,effect]=kind==='keystone'?keystones[i][j]:[
          branch+'의 '+titles[r]+(angles.length>1?' '+['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][j]:''),
          stat,value,bonus+' +'+value+unit
        ];
        graph.push({id,x:Math.round(Math.cos(theta)*100*(r+1)),y:Math.round(Math.sin(theta)*100*(r+1)),
          side:i<3?'combat':'craft',kind,art:icon,links:[],key:attribute,value:delta,name,effect,
          label:r===0?title:null});
        // Connect each lane to the closest inward lane, splitting or merging at forks.
        const lane=angles.length===1?0:j*(prev.length-1)/(angles.length-1);
        link(id,prev[Math.floor(lane)]);
        if(r===7)link(id,prev[1]);
        if(!Number.isInteger(lane))link(id,prev[Math.ceil(lane)]);
        return id;
      });
      rings.push(ring);
    });
    return rings;
  });
  branches.forEach((rings,i)=>{
    for(const r of [3,6])link(rings[r][0],branches[(i+5)%6][r].at(-1));
  });
  function initial(){
    return {xp:0,gold:120,bag:{...stock,cloak:1,boots:1,ring:1,charm:1,potion:3,tonic:3,bread:2,apple:5,herb:6,feather:4,acorn:4,crystal:1},
      gear:{cloak:false,boots:false,ring:false,charm:false},costume:{},showGear:{},buff:{potion:0,tonic:0,bread:0,apple:0},
      walk:0,run:0,gather:0,make:0,hits:0,damage:0,claimed:[],learned:[0],woreCloak:false,
      craftProgress:0,harvestProgress:0,
      power:0,agility:0,wisdom:0,luck:0};
  }
  function restore(trail){
    if(!trail)return initial();
    const s=structuredClone(trail);
    // Only supply missing entries. A count of zero means the item was consumed.
    s.bag={...stock,...s.bag};
    s.costume??={};
    s.showGear??={};
    return s;
  }
  function appearance(p,s){
    const result={...p,equipment:[],lpcWear:{}};
    const layer={};
    for(const slot of Object.keys(slots)){
      const compatible=id=>clothes[id]?.body===undefined||clothes[id].body===Number(!!p.body);
      const selected=equipped(s,slot);
      const gear=s?.showGear?.[slot]!==false&&compatible(selected)&&selected;
      const costume=equipped(s,slot,true);
      const id=gear||(compatible(costume)&&costume);
      if(!id)continue;
      if(clothes[id])result.lpcWear[slot]=clothes[id];
      else if(Armory.byId[id])result.equipment.push(id);
      else layer[slot]=gear?'gear':'costume';
    }
    if(layer.cloak==='gear')Object.assign(result,{outfit:0,clothes:'#23796c',scarf:1,scarfColor:'#f3c03f'});
    if(layer.cloak==='costume')Object.assign(result,{outfit:0,clothes:'#a42f46',scarf:1,scarfColor:'#e5e6c7'});
    if(layer.boots){
      result.separateBoots=true;
      result.bootColor=layer.boots==='gear'?'#b66929':'#5268ac';
    }
    result.bareFeet=p.outfit===null&&!layer.boots;
    result.ringLayer=layer.ring;
    result.charmLayer=layer.charm;
    return result;
  }
  const level=s=>1+Math.floor(s.xp/100);
  const sp=s=>Math.min(120,level(s)+2)-(s.learned.length-1);
  const ap=s=>Math.min(40,level(s)+2)-stats.reduce((total,[k])=>total+s[k],0);
  const rank=(s,m)=>Math.min(10,Math.floor(s[m[0]]/m[4]));
  function effects(s){
    const result={attack:10+s.power*2+5*Number(s.gear.charm)+(s.buff.potion?10:0),combo:0,focus:0,
      harvest:0,craft:0,gold:s.luck*5+25*Number(s.gear.ring)+(s.buff.apple?50:0),
      xp:s.wisdom*5+20*Number(s.gear.cloak)+5*rank(s,mastery[2])+(s.buff.tonic?50:0),
      speed:s.agility*2+10*Number(s.gear.boots)+(s.buff.bread?15:0),
      might:0,elixir:0,duration:50,discount:0};
    for(const slot of Object.keys(slots)){
      const a=Armory.byId[equipped(s,slot)];
      if(a)result[a.effect]+=a.amount;
    }
    for(const id of s.learned){
      const node=graph[id];
      if(id)result[node.key]=(result[node.key]||0)+node.value;
    }
    if(s.buff.potion)result.attack+=result.elixir;
    if(result.stride)result.attack+=2*Math.floor(result.speed/5);
    result.attack=Math.round(result.attack*(100+result.might)/100);
    result.cost=Math.max(0,20-rank(s,mastery[3])-result.discount);
    result.materials=result.recycle?1:2;
    return result;
  }
  const yieldCount=(progress,bonus)=>1+Math.floor((progress+bonus)/100);
  function use(s,id,e){
    if(!s.bag[id]||items[id]?.[1]!=='소모품'||id==='crystal')return;
    const a=Armory.byId[id];
    if(a?.effect==='gold'||a?.effect==='xp')s[a.effect]+=a.amount;
    else{
      const key=a?.amount||id;
      if(!(key in s.buff))return;
      s.buff[key]+=key==='potion'?(e.reserve?10:5):e.duration;
    }
    s.bag[id]--;
    return items[id][0]+' 사용 완료';
  }
  function gather(s,e,collect){
    const id=['herb','feather','acorn','apple'][s.gather%4];
    const amount=yieldCount(s.harvestProgress,e.harvest);
    s.harvestProgress=(s.harvestProgress+e.harvest)%100;
    const xp=Math.round(20*(100+e.xp)/100), gold=Math.round(12*(100+e.gold)/100);
    s.gather++;
    s.bag[id]+=amount;
    s.xp+=xp;
    s.gold+=gold;
    const crystals=Number(s.gather%10===0)+(e.memory&&s.gather%5===0?1:0);
    s.bag.crystal+=crystals;
    let extra='';
    if(s.gather%2===0){
      const drop=Armory.drops[(s.gather/2-1)%Armory.drops.length];
      s.bag[drop]++;
      collect?.(drop);
      extra='　'+items[drop][0]+' +1';
    }
    return items[id][0]+' ×'+amount+'　+'+xp+' EXP　+'+gold+' G'+extra+(crystals?'　망각의 결정 +'+crystals:'');
  }
  function craft(s,id,e){
    const output=items[id][4];
    if(!output||s.bag[id]<e.materials||s.gold<e.cost)return;
    const amount=yieldCount(s.craftProgress,e.craft);
    s.craftProgress=(s.craftProgress+e.craft)%100;
    s.bag[id]-=e.materials;
    s.gold-=e.cost;
    if(e.artisan)s.xp+=20;
    s.bag[output]+=amount;
    s.make++;
    return items[output][0]+' ×'+amount+' 제작 완료';
  }
  function strike(s,e,power=1){
    s.hits++;
    const damage=Math.round((e.attack+(s.hits%(e.double?2:3)?0:e.combo)+(s.hits%5?0:e.focus))*
      (Number.isFinite(power)&&power>0?Math.min(10,power):1));
    s.damage+=damage;
    if(s.buff.potion)s.buff.potion--;
    return s.hits+'번째 공격　'+damage+' 피해';
  }
  return {items,clothes,slots,slotOf,choices,equipped,toggle,grant,discard,restore,use,mastery,stats,quests,graph,
    initial,appearance,level,sp,ap,rank,effects,gather,craft,strike,yieldCount};
})();
