'use strict';
// Native LPC equipment. Atlas cells are zero-based. z follows Avatar's S/E/N/W order.
const Armory=(()=>{
  const byId={
    wingHelm:{name:'은날개 투구',slot:'head',icon:0,z:[131,131,131,131],effect:'attack',amount:3,desc:'새벽빛을 반사하는 은빛 날개가 양옆을 감싼다.'},
    plumeCap:{name:'깃털 사냥모',slot:'head',icon:1,z:[131,131,131,131],effect:'speed',amount:4,desc:'긴 깃털로 숲의 바람을 읽는 사냥꾼의 모자.'},
    moonHat:{name:'초승달 모자',slot:'head',icon:2,z:[131,131,131,131],effect:'xp',amount:8,desc:'별을 따라 걷는 여행자를 위한 초승달 모자.'},
    hornHelm:{name:'뿔 장식 투구',slot:'head',icon:3,z:[131,131,131,131],effect:'gold',amount:10,desc:'고대 보물 사냥꾼들이 남긴 한 쌍의 뿔이 달렸다.'},
    dawnPlate:{name:'날개 판금갑',slot:'torso',icon:4,z:[60,60,60,60],effect:'attack',amount:5,desc:'어깨를 덮는 은빛 판금에 푸른 안감을 덧댔다.'},
    trailVest:{name:'털깃 가죽 조끼',slot:'torso',icon:5,z:[60,60,60,60],effect:'speed',amount:6,desc:'나무 사이를 재빨리 누비기 좋은 가벼운 가죽 조끼.'},
    duskRobe:{name:'금실 예복',slot:'torso',icon:6,z:[60,60,60,60],effect:'xp',amount:20,desc:'황혼의 별자리를 금실로 수놓은 보랏빛 예복.'},
    cinderMail:{name:'붉은 찰갑',slot:'torso',icon:7,z:[60,60,60,60],effect:'gold',amount:20,desc:'불씨처럼 붉은 쇳조각을 빈틈없이 엮었다.'},
    crestShield:{name:'별문장 방패',slot:'offhand',icon:8,z:[148,5,5,5],effect:'xp',amount:5,desc:'방패 한가운데 새긴 별이 여행길을 비춘다.'},
    briarQuiver:{name:'잎새 화살통',slot:'back',icon:9,z:[5,5,125,5],effect:'speed',amount:3,desc:'숲의 잎사귀를 닮은 화살깃이 살짝 드러난다.'},
    wispOrb:{name:'날개 수정구',slot:'companion',icon:10,z:[155,155,155,155],effect:'gold',amount:10,desc:'작은 날개를 펼치고 주인을 따라다니는 수정구.'},
    ironGlove:{name:'강철 건틀릿',slot:'hands',icon:11,z:[82,82,82,82],effect:'attack',amount:2,desc:'손등을 덮은 철판이 타격에 힘을 싣는다.'},
    dawnSword:{name:'푸른 보석 장검',slot:'weapon',motion:'slash',icon:12,z:[145,145,5,145],effect:'attack',amount:8,desc:'손잡이의 푸른 보석이 검날을 따라 빛난다.'},
    leafDagger:{name:'비취 곡도',slot:'weapon',motion:'slash',icon:13,z:[145,145,5,145],effect:'speed',amount:8,desc:'나뭇잎처럼 얇고 가벼운 초록빛 곡도.'},
    starMace:{name:'은빛 철퇴',slot:'weapon',motion:'heavy',icon:14,z:[145,145,5,145],effect:'attack',amount:9,desc:'은빛 가시가 별처럼 돋아난 철퇴.'},
    emberAxe:{name:'쌍날 도끼',slot:'weapon',motion:'heavy',icon:15,z:[145,145,5,145],effect:'attack',amount:10,desc:'잿불 속에서 단련한 두 개의 날이 맞물려 있다.'},
    fireLance:{name:'붉은 술 장창',slot:'weapon',motion:'thrust',icon:16,z:[145,145,5,145],effect:'attack',amount:8,desc:'창끝에 매단 붉은 술이 움직일 때마다 흩날린다.'},
    yewBow:{name:'주목 활',slot:'weapon',motion:'bow',icon:17,z:[145,145,5,145],effect:'speed',amount:6,desc:'단단하고 탄력 있는 주목으로 깎아 만든 활.'},
    oakCrossbow:{name:'참나무 석궁',slot:'weapon',motion:'crossbow',icon:32,z:[145,145,5,145],effect:'attack',amount:7,desc:'참나무 몸통에 강철 활대를 걸어 짧은 화살을 쏜다.'},
    moonStaff:{name:'달고리 지팡이',slot:'weapon',motion:'cast',icon:18,z:[145,145,5,145],effect:'xp',amount:15,desc:'달빛이 스민 금빛 고리에 별을 매달았다.'},
    starTome:{name:'별빛 마도서',slot:'weapon',motion:'cast',icon:19,z:[145,145,5,145],effect:'gold',amount:15,desc:'숨겨진 보물의 위치를 별자리로 기록한 마도서.'},
    blessing:{name:'축복의 성수',slot:'item',icon:20,field:0,effect:'buff',amount:'tonic',desc:'숲의 샘물을 정제해 담았다.'},
    elixir:{name:'자수정 영약',slot:'item',icon:21,field:1,effect:'buff',amount:'potion',desc:'수련에 힘을 더해 주는 짙은 보랏빛 영약.'},
    berryPie:{name:'산딸기 파이',slot:'item',icon:22,field:2,effect:'buff',amount:'apple',desc:'산딸기를 듬뿍 넣은 행운의 파이.'},
    roast:{name:'구운 닭다리',slot:'item',icon:23,field:3,effect:'buff',amount:'bread',desc:'불에 노릇하게 구워 든든한 한 끼.'},
    mushroom:{name:'붉은 갓 버섯',slot:'item',icon:24,field:4,effect:'craft',amount:'roast',desc:'훈연 향이 강해 고기를 구울 때 쓴다.'},
    moonBloom:{name:'달맞이꽃',slot:'item',icon:25,field:5,effect:'craft',amount:'blessing',desc:'달빛을 받으며 모인 꽃이슬을 증류할 수 있다.'},
    silverOre:{name:'은광석',slot:'item',icon:26,field:6,effect:'craft',amount:'keepKey',desc:'푸른 광맥이 빛나는 은광석. 녹여서 열쇠를 만든다.'},
    ember:{name:'불씨 조각',slot:'item',icon:27,field:7,effect:'craft',amount:'elixir',desc:'잿불의 기운을 모아 영약을 달인다.'},
    keepKey:{name:'사파이어 열쇠',slot:'item',icon:28,field:8,effect:'gold',amount:40,desc:'잠긴 보물함을 열어 골드를 얻는다.'},
    warpScroll:{name:'봉인 두루마리',slot:'item',icon:29,field:9,effect:'xp',amount:35,desc:'봉인을 풀면 옛 여행자의 기억을 읽을 수 있다.'},
    wayfinder:{name:'황동 나침반',slot:'item',icon:30,field:10,effect:'xp',amount:25,desc:'지나온 길을 되짚으며 경험을 쌓는다.'},
    spoils:{name:'금화 주머니',slot:'item',icon:31,field:11,effect:'gold',amount:25,desc:'허리춤에 찰 수 있는 작은 가죽 주머니.'}
  };
  const drops=Object.keys(byId).filter(k=>byId[k].slot==='item');
  const icons=new Image();
  icons.src='assets/equipment-icons.png?v=2';
  function icon(id){
    const tile=document.createElement('canvas'),n=byId[id].icon;
    tile.width=tile.height=32;
    tile.setAttribute('aria-hidden','true');
    tile.className='lpc-icon';
    const draw=()=>tile.getContext('2d').drawImage(icons,n%8*32,(n>>3)*32,32,32,0,0,32,32);
    if(icons.naturalWidth)draw();
    else icons.addEventListener('load',draw,{once:true});
    return tile;
  }

  // Reuse one sprite per scene. The pickup follows the actor even on sloped ground.
  function fieldSprite(scene,actor){
    const size=actor.scale.y;
    const map=new THREE.TextureLoader().load('assets/equipment-field.png');
    map.colorSpace=THREE.SRGBColorSpace;
    map.magFilter=map.minFilter=THREE.NearestFilter;
    map.generateMipmaps=false;
    map.repeat.set(1/4,1/3);
    const sign=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false}));
    sign.visible=false;
    scene.add(sign);
    let elapsed=0;
    function collect(id){
      sign.visible=!!id;
      if(!id)return;
      const n=byId[id].field;
      map.offset.set(n%4/4,1-((n>>2)+1)/3);
      elapsed=0;
    }
    function update(dt){
      if(!sign.visible)return;
      elapsed+=dt;
      sign.position.copy(actor.position);
      sign.position.y+=size*(1.04+.26*Math.min(1,elapsed*2));
      sign.scale.set(size,size,1);
      sign.material.opacity=Math.min(1,Math.max(0,(1.15-elapsed)*4));
      sign.visible=elapsed<1.15;
    }
    return {collect,update};
  }
  return {byId,drops,icon,fieldSprite};
})();
