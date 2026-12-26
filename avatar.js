'use strict';
// Native resolution is 64 by 64. All costumes, the unadorned base,
// option portraits and in-game frames use the same joints and contours.
const Avatar=(()=>{
  // Values are offsets from the chosen style. Legacy slider units stay intact.
  const controls={
    faceWidth:'얼굴 너비',faceHeight:'얼굴 길이',forehead:'이마 너비',cheek:'볼 너비',jaw:'턱 너비',chin:'턱 끝 둥글기',
    earSize:'귀 크기',earHeight:'귀 높이',earOut:'귀 돌출',mouthWidth:'입 너비',mouthY:'입 높이',smile:'입꼬리',
    detailY:'볼 장식 높이',detailSize:'볼 장식 크기',detailAlpha:'볼 장식 농도',
    volume:'머리 볼륨',fringe:'앞머리 길이',hairWidth:'헤어 너비',hairSheen:'머릿결 광택',tailLength:'뒷머리 길이',
    eyeSize:'눈 크기',spacing:'눈 간격',eyeY:'눈 높이',eyeWide:'눈 가로폭',opening:'눈 세로폭',tilt:'눈꼬리 각도',
    lash:'눈매 두께',irisSize:'홍채 크기',pupil:'동공 크기',gazeX:'시선 좌우',gazeY:'시선 높이',sparkle:'눈빛 반사',
    browY:'눈썹 높이',browGap:'눈썹 간격',browWidth:'눈썹 길이',browWeight:'눈썹 두께',browTilt:'눈썹 각도',browArch:'눈썹 곡률',
    height:'키',build:'체형',neck:'목 길이',torso:'상체 길이',shoulders:'어깨 너비',waist:'허리 너비',
    armLength:'팔 길이',armWidth:'팔 굵기',hand:'손 크기',legLength:'다리 길이',legWidth:'다리 굵기',legGap:'다리 간격',
    hem:'옷 길이',flare:'밑단 너비',sleeve:'소매 길이',belt:'허리띠 높이',boot:'부츠 높이'
  };
  const neutral=Object.fromEntries(Object.keys(controls).map(k=>[k,0]));
  // Original indexed LPC sheets and palette ramps. See lpc-credits.html.
  const size=64, area=size*size;
  const tile=document.createElement('canvas');
  tile.width=tile.height=size;
  const ctx=tile.getContext('2d'), image=ctx.createImageData(size,size);
  const output=new Uint32Array(image.data.buffer), pixels=new Uint32Array(area);
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x)), round=Math.round;
  let layers,palettes,colors,bytes;
  async function load(){
    const response=await fetch('assets/lpc.bin?v=505d947-2');
    if(!response.ok) throw Error('LPC '+response.status);
    const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
    const data=new Uint8Array(await new Response(stream).arrayBuffer());
    const end=data.indexOf(10);
    ({layers,palettes,colors}=JSON.parse(new TextDecoder().decode(data.subarray(0,end))));
    bytes=data.subarray(end+1);
    if(bytes.length!==Object.keys(layers).length*76*area) throw Error('Invalid LPC data');
  }
  const rgb=(r,g,b)=>(0xff000000|r|g<<8|b<<16)>>>0;
  const parse=hex=>rgb(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5),16));
  function mix(a,b,t){
    return rgb(...[0,8,16].map(i=>round((a>>i&255)*(1-t)+(b>>i&255)*t)));
  }
  const baseNames={body:'light',hair:'orange',eye:'blue',cloth:'white',metal:'steel'};
  function ramp(type,color){
    const all=palettes[type];
    if(all[color]) return all[color].map(parse);
    const found=Object.values(all).find(row=>row.at(-2).toLowerCase()===color);
    if(found)return found.map(parse);
    const c=parse(color),n=all[baseNames[type]].length;
    return Array.from({length:n},(_,i)=>i===n-1?mix(c,0xffe9f7ff,.59):mix(c,0xff211827,.88*(1-i/(n-2))));
  }
  function palette(type,color,extra,shine=0){
    const table=colors.slice(),src=palettes[type][baseNames[type]],dst=ramp(type,color);
    src.forEach((hex,i)=>{
      const c=dst[i];
      table[colors.indexOf(parse(hex))]=shine && i>=4?mix(c,shine>0?0xffffffff:dst[2],Math.abs(shine)*.6):c;
    });
    if(extra) palettes.eye.blue.forEach((hex,i)=>table[colors.indexOf(parse(hex))]=extra[i]);
    return table;
  }
  const defaults={body:0,earStyle:0,nose:0,glasses:0,scarf:1,legColor:'#4a5057',bootColor:'#744b30',
    scarfColor:'#466ac9',...neutral};
  const gray=rgb(195,198,200),edge=rgb(68,68,77);
  const expressions=['neutral','anger','sad','closing','shock','happy','anger','neutral'];
  function draw(values,dir=0,mode=0,f=0,plain=false,part=null){
    const p={...defaults,...values};
    const front=dir===0, side=dir%2, body=p.body?'female':'male';
    const faceType=p.face===1 || p.face===5?'female':'male';
    // LPC uses north, west, south, east. The first walk frame is a rest pose.
    const row=[2,3,0,1][dir];
    const offset=mode===3?44+row*8+f:mode===2?8+row*9+1+f:
      mode===1?row*2+Number(f>=3 && f<=5):8+row*9;
    const source=id=>bytes.subarray((layers[id]+offset)*area,(layers[id]+offset+1)*area);
    const eyes=ramp('eye',p.iris),skin=ramp('body',p.skin);
    const flesh=palette('body',p.skin,eyes),hair=palette('hair',p.hairColor,null,p.hairSheen);
    const cloth=palette('cloth',p.clothes);
    const visible=k=>!plain && (!part||part===k);
    const silhouette=plain||part;
    const grayMap=colors.map(()=>gray);
    const dot=(x,y,c)=>{if(x>=0 && x<64 && y>=0 && y<64) pixels[y*64+x]=c;};
    pixels.fill(0);
    function paint(id,colors,xOffset=0,yOffset=0,stretch=null){
      if(!(id in layers))return;
      const data=source(id);
      for(let y=0;y<64;y++){
        const spec=stretch?.(y);
        const sy=spec?spec[0]:y-yOffset;
        if(sy<0||sy>=64) continue;
        const scale=spec?spec[1]:1;
        for(let x=0;x<64;x++){
          const sx=scale===1?x-xOffset:round((x-31.5-xOffset)/scale+31.5);
          if(sx<0||sx>=64)continue;
          const v=data[sy*64+sx];
          if(v)pixels[y*64+x]=colors[v];
        }
      }
    }
    const eyeMask=source('expression'+faceType+'neutral');
    const eyeTop=dir===2?26:Math.floor(eyeMask.findIndex(i=>i!==0)/64);
    const faceY=eyeTop+4;
    const headOffset=(p.body?1:0)-round(p.neck);
    const hairWarp=y=>{
      const dy=y-faceY;
      let sy=y;
      if(dy<-6)sy=round(faceY-6+(dy+6)/(1+p.volume*.14));
      else if(dy<2)sy=y-round(p.fringe*1.5);
      else sy=round(faceY+2+(dy-2)/(1+p.tailLength*.32));
      return [sy,1+p.hairWidth*.09];
    };
    const tail='back'+p.hair;
    if(visible('hair'))paint(tail,hair,0,0,hairWarp);
    paint('body'+body,silhouette?grayMap:flesh);
    if(visible('outfit') && p.outfit===null){
      const linen=palette('cloth','slate');
      paint('briefs'+body,linen);
      if(p.body){
        // Trim the tank at the ribcage, following the hem as the torso moves.
        const top=source('undervest');
        const hem=(top.findLastIndex(v=>v!==0)>>6)-4;
        const seam=ramp('cloth','slate')[1];
        for(let i=0;i<(hem+1)*64;i++){
          if(top[i])pixels[i]=(i>>6)===hem?seam:linen[top[i]];
        }
      }
    }else if(visible('outfit')){
      paint('pants'+body, palette('cloth',p.legColor));
      paint('boots'+body,palette('cloth',p.bootColor),0,0,y=>[round(62+(y-62)/(1+p.boot*.19)),1]);
      const under=p.outfit===2||p.outfit===4?'mail':p.outfit===3?'short':'shirt';
      const shirtColors=under==='mail'?palette('metal',p.clothes):cloth;
      paint(under+body,shirtColors,0,0,y=>[y>40?round(40+(y-40)/(1+p.sleeve*.14)):y,1]);
      if(p.outfit===1 || p.outfit===2){
        paint((p.outfit===1?'vest':'plate')+body,p.outfit===1?palette('metal','bronze'):palette('metal','silver'));
      }
      if(p.outfit!==4)paint('obi'+body,palette('cloth',p.outfit===0?'walnut':'charcoal'),0,-round(p.belt*2));
      if(p.scarf)paint('scarf',palette('cloth',p.scarfColor));
    }
    // Head sprites include eyes. Clear the expression patch before placing the
    // independently adjustable eyes, eyebrows and cheek details.
    const head='head'+p.face;
    const h=source(head);
    for(let i=0;i<area;i++){
      if(!h[i])continue;
      const c=silhouette?gray:eyeMask[i]?skin[4]:flesh[h[i]];
      dot(i%64,(i>>6)+headOffset,c);
    }
    if(p.earStyle && (!part || part==='ears' || part==='earStyle')){
      const id=p.earStyle===1?'ears':'ears2';
      paint(id,part==='ears'||!silhouette?flesh:grayMap,0,headOffset-round(p.earHeight*2),y=>[
        round(faceY+(y-faceY-headOffset+round(p.earHeight*2))/(1+p.earSize*.28)),1+p.earOut*.12]);
    }
    if(silhouette){
      // Leave only the part being compared in color on a gray cutout.
      for(let i=64;i<area-64;i++) if(pixels[i]===gray && (!pixels[i-1]||!pixels[i+1]||!pixels[i-64]||!pixels[i+64])) pixels[i]=edge;
    }
    if(dir!==2 && visible('eyes')){
      const blink=mode===1&&f===7;
      const expr=source('expression'+faceType+(blink?'closed':expressions[p.eyes]));
      const cy=faceY+headOffset-round(p.eyeY);
      for(let y=-4;y<=2;y++)for(let x=side?26:23;x<=(side?37:40);x++){
        const s=x<32?-1:1;
        const center=side?(dir===1?32:31):31.5+s*4;
        const dx=x-center;
        const sx=side?x:round(center+(dx-s*p.spacing)/(clamp(1+p.eyeWide*.4+p.eyeSize*.36,.6,1.65)));
        if(!side && (sx<26||sx>37||(sx<32)!==(x<32)))continue;
        const sy=faceY+round(y/(clamp(1+p.opening*.36+p.eyeSize*.26,.62,1.6)));
        if(sy<eyeTop||sy>eyeTop+6)continue;
        const value=expr[sy*64+sx];
        if(!value)continue;
        const yy=cy+y-round((p.tilt+(p.eyes===6 ? .5:0))*s*dx*.42);
        let col=flesh[value];
        if(col===skin[4] || col===skin[5] || col===skin[3])continue;
        if(silhouette && col===skin[2])col=edge;
        dot(x,yy,col);
      }
      if(front&&!blink&&![3,5].includes(p.eyes))for(const s of [-1,1]){
        const x=round(31.5+s*(4+p.spacing))+round(p.gazeX);
        const y=cy-round(p.gazeY);
        if(p.gazeX || p.gazeY || p.pupil)dot(x,y,p.pupil<0?eyes[2]:eyes[0]);
        if(p.irisSize)dot(x-s,y+1,p.irisSize>0?eyes[1]:silhouette?gray:skin[4]);
        if(p.pupil>0)dot(x+s,y,eyes[0]);
        if(p.sparkle>0||p.eyes===7)dot(x,y-1,rgb(247,251,255));
        if(p.sparkle<0)dot(x,y,eyes[1]);
        if(p.lash>0||p.eyes===4)dot(x+2*s,cy-1,skin[0]);
        if(p.lash<0)dot(x,cy-1,eyes[1]);
      }
    }
    if(dir!==2&&visible('brows')&&p.brows<4){
      const map=source(p.brows===3||p.browWeight>0?'brow2':'brow1');
      for(let i=0;i<area;i++)if(map[i]){
        const x=i%64,y=i>>6,s=x<32?-1:1,dx=Math.abs(x-31.5)-4;
        const yy=y+headOffset-round(p.browY*2+dx*(p.browTilt+[0,.55,-.55,0][p.brows])+(Math.abs(dx)<1?p.browArch:0));
        const xx=x+s*round(p.browGap+dx*p.browWidth*.45);
        dot(xx,yy,p.browWeight<0?mix(hair[map[i]],skin[4],.45):hair[map[i]]);
        if(p.browWidth>0)dot(xx-s,yy,hair[map[i]]);
      }
    }
    if(front){
      if(visible('detail')&&p.detail){
        const y=faceY+headOffset+2-round(p.detailY);
        const color=mix(silhouette?gray:skin[4],p.detail===1?rgb(226,94,94):skin[1],.6+p.detailAlpha*.3);
        for(const s of [-1,1])for(let i=0;i<3+round(p.detailSize);i++) dot(round(31.5+s*(4+i)),y+(p.detail===2?i%2:0),color);
      }
      if(visible('mouth')&&(p.mouth||p.mouthWidth||p.mouthY||p.smile)){
        const y=faceY+headOffset+3-round(p.mouthY),w=1+round(p.mouthWidth);
        for(let i=-w;i<=w;i++)dot(32+i,y-(Math.abs(i)===w?round(p.smile||Number(p.mouth===1)):0),skin[1]);
        if(p.mouth===2)dot(32,y-1,skin[1]);
      }
    }
    if(visible('nose')&&p.nose)paint('nose',flesh,0,headOffset);
    if(visible('hair')&&p.hair!==6)paint('hair'+p.hair,hair,0,0,y=>hairWarp(y-headOffset));
    if(visible('glasses')&&p.glasses)paint('glasses',colors,0,headOffset);
    // Nearest-neighbour body proportions, anchored at the soles. Apply the
    // same inverse map to all layers to prevent cracks during locomotion.
    output.fill(0);
    const legs=p.legLength*2+p.height*.5,torso=p.torso*2+p.height*.5;
    const headLine=faceY+5+headOffset;
    for(let y=0;y<64;y++){
      let sy=y>47-legs?63-(63-y)*16/(16+legs):y>headLine-legs-torso?
        47-(47-legs-y)*(47-headLine)/(47-headLine+torso):headLine+(y+legs+torso-headLine)/(1+p.faceHeight*.09);
      sy=round(sy);
      if(sy<0||sy>63)continue;
      const d=sy-faceY-headOffset;
      for(let x=0;x<64;x++){
        const dx=x-31.5,outer=Math.abs(dx)>9;
        let sx=x,ry=sy;
        if(sy<=headLine){
          const extra=d<-3?p.forehead:d<2?p.cheek:d<4?p.jaw:p.chin;
          sx=round(31.5+dx/(1+p.faceWidth*.1+extra*.08));
        }else{
          const leg=sy>=49;
          const local=leg?p.legWidth:outer?(sy>46?p.hand:p.armWidth):sy<41?p.shoulders:p.waist;
          const width=1+p.build*.065+local*.1+(sy>=45&&sy<50?p.flare*.09:0);
          sx=round(31.5+(dx-(leg&&!side?Math.sign(dx)*p.legGap:0))/width);
          if(!side&&outer&&sy<54)ry-=round((sy-headLine)*p.armLength*.11);
          if(!outer&&sy>43&&sy<52)ry-=round(p.hem*(1-Math.abs(sy-48)/5));
        }
        if(sx>=0&&sx<64)output[y*64+x]=pixels[ry*64+sx];
      }
    }
    ctx.putImageData(image,0,0);
    return tile;
  }
  function sheet(p,plain=false){
    const c=document.createElement('canvas');c.width=512;c.height=1024;
    const out=c.getContext('2d');
    for(let row=0;row<16;row++){
      const mode=Math.floor(row/4);
      for(let f=0;f<8;f++){
        const key=mode===0?0:mode===1?[0,0,0,3,3,3,0,7][f]:f;
        if(key===f)out.drawImage(draw(p,row%4,mode,f,plain),64*f,64*row);
        else out.drawImage(c,key*64,row*64,64,64,f*64,row*64,64,64);
      }
    }
    return c;
  }
  return {draw,sheet,controls,neutral,defaults,ready:load()};
})();
