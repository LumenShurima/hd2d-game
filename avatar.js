'use strict';
// Native resolution is 32 by 48. All costumes, the unadorned base,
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
  const W=32,H=48, tile=document.createElement('canvas');
  tile.width=W;tile.height=H;
  const ctx=tile.getContext('2d'), frame=ctx.createImageData(W,H);
  const pixels=new Uint32Array(frame.data.buffer);
  const round=Math.round, clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  // Opaque RGBA entries only. All shapes are integer spans or single dots.
  function rgb(r,g,b){return (255<<24 | b<<16 | g<<8 | r)>>>0;}
  function mix(a,b,t){
    return rgb(...[0,8,16].map(i=>round((a>>i&255)*(1-t)+(b>>i&255)*t)));
  }
  function ramp(hex,shade){
    const n=parseInt(hex.slice(1),16),a=[n>>16,n>>8&255,n&255];
    const l=(a[0]*3+a[1]*5+a[2]*2)/10;
    const muted=a.map((v,i)=>round(v*.83+l*.14+[6,5,6][i]));
    return [shade,.53,0,-.37,-.72].map((t,j)=>j===0?shade:rgb(...muted.map((v,i)=>
      round(v+(t>0?[39,32,49][i]-v:[255,247,237][i]-v)*Math.abs(t)))));
  }
  const umber=rgb(54,31,31), navy=rgb(31,26,40), gold=rgb(244,190,86), cream=rgb(255,240,204);
  const leather=[rgb(51,27,27),rgb(92,45,29),rgb(146,75,35),rgb(195,116,54),gold], gray=ramp('#bfc1c0',rgb(64,66,72));
  function span(x,y,w,c){
    if(y<0 || y>=H || w<=0) return;
    const start=clamp(x,0,W),end=clamp(x+w,0,W);
    if(end>start) pixels.fill(c,y*W+start,y*W+end);
  }
  function dot(x,y,c){span(x,y,1,c);}
  function band(cx,y,r,pal){
    span(cx-r,y,r*2+1,pal[0]);
    span(cx-r+1,y,r*2-1,pal[2]);
    if(r>1) dot(cx+r-1,y,pal[1]);
  }
  function pose(p){
    const legs=clamp(10+round(p.legLength*2+p.height*.48),7,13);
    const chest=clamp(12+round(p.torso*2+p.height*.52),9,15);
    const chin=Math.max(20,45-legs-chest-round(p.neck));
    return {legs,hip:45-legs,chin};
  }
  function draw(values,dir=0,mode=0,f=0,plain=false,part=null){
    const p={...neutral,...values};
    pixels.fill(0);
    const side=dir%2,back=dir===2,run=mode===3;
    const t=f*Math.PI/4,step=mode>=2?Math.sin(t):0;
    const bob=mode===1 && f>=3 && f<=5?1:-round(Math.abs(step)*(run?2:1));
    const poseData=pose(p);
    const hip=poseData.hip+bob,chin=poseData.chin+bob;
    const x=15+side*(run?2:1), neck=chin+1;
    const skin=plain||part?gray:ramp(p.skin,umber), cloth=ramp(p.clothes,navy);
    const linen=[navy,rgb(112,101,105),rgb(186,178,170),rgb(228,219,204),rgb(255,249,233)];
    const wool=[navy,rgb(48,43,56),rgb(73,69,82),rgb(116,110,122),rgb(153,146,147)];
    if(!part && !plain){
      // A warm bounce light under the bangs. Keep the cheek plane bright.
      skin[1]=mix(skin[2],umber,.22);
      skin[2]=mix(skin[2],cream,.16);
      skin[3]=mix(skin[2],linen[4],.34);
    }
    const hair=ramp(p.hairColor,umber),iris=ramp(p.iris,navy);
    const dressed=!plain && (!part||part==='outfit');
    const style=plain || (part && part!=='hair') ? 6:p.hair;
    const show=k=>!plain && (!part || part===k);
    const build=round(p.build*.65);
    const shoulders=clamp(5+build+round(p.shoulders)-side,3,7);
    const waist=clamp(4+build+round(p.waist)-side,2,6);
    const wide=clamp(6+round(p.faceWidth)+(p.face===2?1:0)-side,5,8);
    const headH=18+round(p.faceHeight*2)+(p.face===1?1:0);
    const top=Math.max(1,chin-headH+1);
    function tail(){
      if(style!==2 && style!==3) return;
      const pony=style===3;
      if(pony && !side && !back) return;
      const n=clamp(13+round(6*p.tailLength),7,19),r=pony?3:side?5:wide+2;
      for(let i=0;i<=n;i++){
        const cx=x-(side?(pony?6:3):0)-round((side?2:0)*i/n+step*i*.09);
        const y=chin-(pony?9:6)+i;
        const w=r-(i>=n-2?i-n+3:i===0?1:0);
        band(cx,y,Math.max(1,w),hair);
        if(w>2) {
          dot(cx-2,y,hair[1]);
          dot(cx+w-2,y,hair[1]);
          if(i%7<4)dot(cx-w+1,y,hair[3]);
        }
      }
    }
    function leg(s){
      const stride=s*step,dist=clamp(3+round(p.legGap)+Math.max(build,0),2,5);
      const base=45-(mode>=2?round(Math.max(0,s*Math.cos(t))*(run?4:2)):0)-(side?0:round(Math.max(0,stride)*2));
      const end=15+(side?round(stride*(run?7:4)):s*dist);
      const start=15+(side?0:s*dist),boot=base-5-round(p.boot*2);
      const r=clamp(2+round(p.legWidth+.22*p.build),1,3);
      for(let j=hip-1;j<=base;j++){
        const cx=round(start+(end-start)*(j-hip)/(base-hip));
        const shoe=j>=boot, tip=j>=base-1;
        const offset=side?1:s;
        if(!dressed){
          band(cx,j,r,gray);
          if(j===base) span(cx-r,j,2*r+1,gray[0]);
          continue;
        }
        const toe=tip?offset:0;
        const slim=(j===base-3 || j===base-2 || j===base-4) && r>1;
        const l=cx-r+Math.min(0,toe)+(slim&&offset===1?1:0);
        const right=cx+r+Math.max(0,toe)-(slim&&offset===-1?1:0);
        span(l,j,right-l+1,shoe?umber:navy);
        if(j===base) continue;
        span(l+1,j,right-l-1,shoe?leather[1]:wool[2]);
        if(shoe){
          if(j===boot) span(l+1,j,right-l-1,leather[3]);
          if(j===boot+1) span(l+1,j,right-l-1,leather[0]);
          if(j>boot+1) dot(cx+offset,j,leather[2]);
          if(j===base-2) dot(cx+offset,j,leather[3]);
          if(tip) span(cx+(side||s>0?0:-r),j,r+1,leather[2]);
          if(tip) dot(cx+offset*r,j,leather[4]);
        }else dot(cx-1,j,wool[3]);
      }
    }
    function arm(s){
      const u=15+(side?0:s*shoulders);
      const v=side?15-round(step*s*(run?8:5)):u+s*(2+round(Math.abs(step)*1.5));
      const last=Math.max(neck+6,hip+2+round(p.armLength*2)-(side?round(Math.abs(step)*(run?4:2)):round(s*step*3)));
      const sleeve=last-5+round(2*p.sleeve);
      for(let j=neck+1;j<=last;j++){
        const cx=round(u+(v-u)*(j-neck-1)/Math.max(1,last-neck-1));
        const hand=j>last-4;
        const r=clamp(2+round(hand?p.hand:p.armWidth),1,3);
        const pal=!dressed?gray:hand?(p.outfit===1?leather:skin):j<=sleeve?(p.outfit===1?linen:cloth):leather;
        if(j===last || j===neck+1){span(cx-r+1,j,2*r-1,pal[0]);continue;}
        band(cx,j,r,pal);
        if(!dressed) continue;
        const outside=side?-1:s;
        if(r>1)dot(cx+outside,j,pal[3]);
        if(!hand && j<sleeve)dot(cx,j,pal[4]);
        if(j===sleeve)span(cx-r+1,j,2*r-1,leather[1]);
        if(j===sleeve+1)span(cx-r+1,j,2*r-1,linen[2]);
        if(j===last-2)dot(cx+outside,j,p.outfit===1?gold:skin[3]);
        if(j===last-1){
          dot(cx,j,pal[1]);
          dot(cx+outside*r,j,pal[0]);
        }
      }
    }
    function torso(){
      const traveler=p.outfit===1;
      const hem=dressed ? hip+(p.outfit===2?5:traveler?3:1)+round(p.hem*2) : hip;
      const belt=hip-3-round(p.belt);
      for(let j=neck-1;j<=hem;j++){
        const d=j-neck;
        let r=d<1?2:d<4?shoulders:waist;
        if(j>belt)r+=round((j-belt)/Math.max(1,hem-belt)*(dressed?1.15+p.flare:1));
        band(15,j,r,!dressed?gray:traveler?wool:cloth);
        if(!dressed) continue;
        const mid=15+(side?r-1:0);
        if(j===hem){span(15-r,j,2*r+1,navy);continue;}
        if(d===0){
          span(15-r,j,2*r+1,traveler?cloth[1]:umber);
          span(14,j,3,traveler?cloth[2]:skin[1]);
          continue;
        }
        if(j===belt || j===belt+1){
          span(15-r,j,r*2+1,j===belt?leather[1]:umber);
          if(!back){
            span(mid-1,j,2,j===belt?gold:leather[3]);
            dot(mid+1,j,rgb(157,50,43));
          }
        }else if(j>belt){
          if(j===hem-1)span(16-r,j,r*2-1,gold);
          else{
            dot(16-r,j,traveler?linen[3]:cloth[4]);
            dot(14+r,j,traveler?linen[2]:cloth[1]);
            dot(15,j,navy);
            if(!side)for(const k of [-2,2]){
              dot(15+k,j,cloth[k===2?2:3]);
              dot(15+k-Math.sign(k),j,cloth[k===2?1:2]);
            }
          }
        }else{
          if(!back)span(mid-1,j,2,linen[3]);
          dot(16-r,j,cloth[3]);
          if(r>2)dot(14+r,j,cloth[1]);
          if(!side && !back){
            const buckle=15+clamp(4-d,-3,3);
            dot(buckle,j,leather[2]);
            if(traveler){
              span(15,j,2,wool[2]);
              dot(buckle,j,d===6?gold:wool[3]);
              dot(17,j,cloth[3]);
              dot(18,j,cloth[2]);
            }
          }
        }
        if(traveler && d>=0 && d<=3){
          const w=shoulders-(d===3?2:0);
          span(15-w,j,w*2+1,cloth[0]);
          for(let i=-w+1;i<w;i++){
            const row=d+Math.floor(Math.abs(i)/3);
            dot(15+i,j,cloth[[1,2,4,2,1][row]]);
          }
          if(d===1 && !back){dot(mid-1,j,cream);dot(mid,j,gold);}
          if(d===2 && !back){dot(mid+1,j,cloth[4]);dot(mid,j,cream);}
          if(d===3 && !back && !side){span(16,j,2,cloth[3]);dot(18,j,cloth[2]);}
          if(d===3 && !back)dot(mid,j,cloth[4]);
          if(!side && d===1){dot(12,j,cloth[3]);dot(18,j,cloth[3]);}
          if(!side && d===2){dot(11,j,cloth[4]);dot(19,j,cloth[4]);}
        }
      }
    }
    if(!back || style===2) tail();
    if(side) arm(-1);else{arm(-1);arm(1);}
    leg(-1);leg(1);torso();
    if(side) arm(1);
    const eyeY=chin-5-round(p.eyeY);
    function face(){
      const earY=chin-6-round(2*p.earHeight);
      for(const s of [-1,1]){
        const earX=x+s*(wide+round(p.earOut));
        const r=1+round(Math.max(0,p.earSize));
        for(let j=-1;j<3+round(p.earSize);j++){
          const y=earY+j;
          band(earX,y,r,skin);
          if(part==='ears') dot(earX,y,gold);
        }
      }
      for(let y=top+1;y<=chin;y++){
        const fromTop=y-top,fromJaw=chin-y;
        let r=wide;
        if(fromTop<5) r+=round(p.forehead)-[0,4,2,1,1][fromTop];
        if(fromJaw<=4) r+=round(p.cheek)-(p.face===1?1:0);
        if(fromJaw<=2) r+=round(p.jaw)-(p.face===3?0:1);
        if(fromJaw<=1) r-=fromJaw===0?2-round(p.chin):1;
        r=Math.max(2,r);
        band(x,y,r,skin);
        if(y===chin || y===top+1) span(x-r,y,r*2+1,skin[0]);
        else if(!part&&!plain){
          if(fromJaw===1 || fromTop<=5) span(x-r+1,y,2*r-1,skin[2]);
          else if(fromJaw>=2 && fromJaw<8) span(x-r+1,y,2*r-2,skin[3]);
          if(fromJaw>2) dot(x-r+1,y,skin[3]);
        }
        if(part==='face'){dot(x-r,y,rgb(31,98,96));dot(x+r,y,rgb(31,98,96));}
      }
      if(plain || back) return;
      if(!part) span(x-2,chin,5,skin[1]);
      for(const s of side?[1]:[-1,1]){
        const cx=x+s*(side?wide-2:3+round(p.spacing));
        if(show('brows') && p.brows!==4){
          const w=3+round(p.browWidth),by=eyeY-3-round(p.browY);
          for(let i=0;i<w;i++){
            const angle=round((i/(w-1)-.5)*(p.browTilt*2+[0,1,-1,0][p.brows]));
            const yy=by-angle-(i===1?round(p.browArch):0);
            const xx=cx+s*(i-1+round(p.browGap));
            dot(xx,yy,part?umber:hair[0]);
            if(p.brows===3 || p.browWeight>.45) dot(xx,yy-1,hair[1]);
            if(p.browWeight<-.45) dot(xx,yy,hair[2]);
          }
        }
        if(show('eyes')) eye(cx,eyeY,s);
        if(show('detail') && p.detail){
          const cy=chin-2-round(p.detailY);
          const c=p.detail===1?mix(skin[2],rgb(239,116,93),.45+p.detailAlpha*.38):leather[2-round(p.detailAlpha)];
          const n=2+round(p.detailSize);
          for(let i=0;i<n;i++)dot(cx+i*s,cy-(p.detail===2?i%2:0),c);
        }
      }
      if(show('mouth')){
        const cy=chin-2-round(p.mouthY),cx=x+(side?wide-2:0);
        const w=1+round(p.mouthWidth);
        const subtle=part?umber:mix(skin[2],umber,.32);
        if(p.mouth===2){
          span(cx-w,cy,w+1,subtle);
          dot(cx,cy-1,subtle);
        }
        else if(p.mouth===1 || part || p.mouthY || p.mouthWidth || p.smile){
          span(cx-w,cy,2*w+1,subtle);
          if(p.smile || p.mouth===1)dot(cx+w,cy-(p.smile<0?-1:1),subtle);
        }
      }
    }
    function eye(cx,cy,s){
      const type=p.eyes;
      if(type===5 || (mode===1&&f===7)){
        span(cx-1,cy+1,3,navy);
        if(type===5) dot(cx,cy,navy);
        return;
      }
      const h=clamp((type===3||type===6?2:3)+round(p.opening+p.eyeSize*.6),2,3);
      const w=clamp(2+round(p.eyeWide+p.eyeSize*.5),1,3);
      const angle=clamp([0,-1,1,0,-1,0,-1,0][type]-round(p.tilt),-1,1);
      const u=cx+round(p.gazeX)-(side?0:s);
      for(let i=0;i<w;i++){
        const xx=u+s*(i-(w===3?1:0));
        dot(xx,cy,navy);
        for(let j=1;j<h;j++) dot(xx,cy+j,iris[j===h-1?3:1]);
      }
      dot(u,cy+1,iris[clamp(1+round(p.gazeY-p.pupil),0,3)]);
      if(p.irisSize>.45) dot(u-s,cy+1,iris[2]);
      if(p.irisSize<-.45) dot(u+s,cy+1,iris[0]);
      if(type===0 && h===3)dot(u+s,cy+2,iris[2]);
      if(type===7 || p.sparkle>.45)dot(u,cy+1,iris[clamp(4+round(p.sparkle-p.pupil),1,4)]);
      if(p.pupil>.45)dot(u+s,cy+1,navy);
      if(p.pupil<-.45)dot(u+s,cy+1,iris[2]);
      if(p.gazeY>.45)dot(u,cy,iris[2]);
      if(p.gazeY<-.45)dot(u,cy+h-1,navy);
      if(type===4 || type===6 || p.lash>.45) dot(u-s,cy,navy);
      if(angle || p.lash>.45) dot(u+2*s,cy+angle,navy);
      if(type===4) dot(u+2*s,cy,navy);
      if(p.lash<-.45) dot(u+s,cy,iris[1]);
    }
    function hairLayer(){
      if(style===6)return;
      // Hand-placed value clusters. Each row is a 17-dot cross-section.
      // Dots leave the skin or the prior layer visible.
      const cap=[
        '......00000......',
        '....001333100....',
        '...01334443310...',
        '..0134443343210..',
        '..1344323433320..',
        '.013432234312310.',
        '.123321234212320.',
        '0123212123211210.',
        '01221121032101110',
        '0121013201210.010',
        '0110.0120.010.010',
        '010...010..0..010',
        '010....0......010',
        '01.............10',
        '.0.............0.'
      ];
      const r=clamp(wide+2+round(p.hairWidth),6,11);
      const y0=Math.max(0,top-round(p.volume));
      const fringe=clamp(eyeY-2+round(2*p.fringe),y0+7,eyeY);
      const long=style===1||style===2;
      const palette=hair.slice();
      palette[4]=mix(hair[3],linen[4],.55+p.hairSheen*.45);
      if(style===0){
        span(x-4,y0-1,3,hair[0]);span(x-4,y0,3,hair[2]);dot(x-3,y0,hair[4]);
      }
      if(style===4 || (style===3&&!side)){
        for(const s of style===4?[-1,1]:[-1]){
          for(let i=0;i<7;i++)band(x+s*(r-1),y0+1+i,[1,3,3,4,3,2,1][i],hair);
          span(x+s*(r-1)-1,y0+3,2,hair[4]);
          span(x+s*(r-1)-1,y0+6,3,gold);
        }
      }
      for(let dx=-r;dx<=r;dx++){
        const xx=x+dx,off=round(8*dx/r),i=8+off;
        const sideLock=Math.abs(off)>=7;
        const backLock=back || (side && dx<1);
        const partLine=style===5 && Math.abs(off)<4;
        let end=fringe;
        if(style===1)end+=1;
        if(partLine)end-=3-Math.floor(Math.abs(off)/2);
        if(style===2 || style===3)end-=Math.floor(Math.abs(off+1)*.45);
        if(backLock || sideLock) end=chin+(long?2:-2)-Math.abs(dx)%2;
        if(back && !long)end=chin-1-Math.abs(dx)%2;
        if(back && !long && i>4 && i<12)end=chin-1;
        if(side && dx>r-3)end=fringe-2;
        if(!backLock && !sideLock) end=Math.min(eyeY-1,end);
        for(let y=y0;y<=end;y++){
          const row=clamp(round(10*(y-y0)/(fringe-y0)),0,14);
          let shade=cap[row][i];
          if(backLock && row>=7) shade=y===end?'0':Math.abs(off)===8?'0':y>end-3?'1':(i+y%3)%5===0?'3':'2';
          if(sideLock && row>=9) shade=y===end||i===0||i===16?'0':'1';
          if(!backLock && !sideLock && style!==0 && row>6){
            shade=y===end?'0':y===end-1?'1':(i%4===2?'3':'2');
          }
          if(shade!=='.')dot(xx,y,palette[Number(shade)]);
        }
        if(!backLock && !sideLock && style===0 && off===-1 && end<eyeY-1)dot(xx,end+1,hair[0]);
      }
      if(style===0 && !back && !side && fringe<eyeY-1){
        dot(x-3,fringe,hair[1]);
        dot(x-4,fringe+1,hair[0]);
        dot(x+3,fringe-1,hair[1]);
        dot(x+4,fringe,hair[0]);
        dot(x-r,fringe-2,hair[1]);
        dot(x+r,fringe-2,hair[1]);
        span(x-r+1,eyeY,1,hair[2]);
        span(x+r-1,eyeY,1,hair[2]);
      }
      if(style===1||style===4)span(x-r+1,eyeY-5,3,gold);
      if(side){
        band(x,eyeY+1,1,skin);
        dot(x,eyeY,skin[2]);
        dot(x,eyeY+2,skin[1]);
      }
    }
    face();hairLayer();
    if(back && style===3) tail();
    if(dir===3) for(let y=0;y<H;y++) pixels.subarray(y*W,(y+1)*W).reverse();
    ctx.putImageData(frame,0,0);
    return tile;
  }
  function sheet(p,plain=false){
    const c=document.createElement('canvas');c.width=W*8;c.height=H*16;
    const out=c.getContext('2d');
    for(let row=0;row<16;row++)for(let i=0;i<8;i++){
      out.drawImage(draw(p,row%4,Math.floor(row/4),i,plain),W*i,H*row);
    }
    return c;
  }
  return {draw,sheet,controls,neutral,pose};
})();
