'use strict';
// Coordinates are in 64 logical units. All costumes, the unadorned base,
// option portraits and in-game frames use the same joints and contours.
const Avatar=(()=>{
  const tile=document.createElement('canvas');
  tile.width=tile.height=128;
  const g=tile.getContext('2d');
  const ink='#342439',gold='#ffcf6b',linen='#fff0c5',gray='#dadada';
  function tint(hex,amount){
    const n=parseInt(hex.slice(1),16);
    return '#'+[16,8,0].map(shift=>{
      const v=(n>>shift)&255;
      return Math.round(v+(amount>0?(255-v)*amount:v*amount)).toString(16).padStart(2,'0');
    }).join('');
  }
  function paint(shape,color,edge,width){
    if(color){g.fillStyle=color;g.fill(shape);}
    if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke(shape);}
  }
  function path(d,color,edge=null,width=.5){
    paint(new Path2D(d),color,edge,width);
  }
  function stroke(d,color,width=.5){path(d,null,color,width);}
  function oval(x,y,w,h,color,edge=null,width=.45){
    const shape=new Path2D();
    shape.ellipse(x,y,w,h,0,0,Math.PI*2);
    paint(shape,color,edge,width);
  }
  function eye(p,blink){
    // Each eye is drawn from the inner corner outwards and mirrored.
    const type=p.eyes, iris=p.iris, lash='#22182b';
    const brows=['M-3 -5.4 Q0 -6.6 3 -5.5','M-3 -4.7 Q1 -6.9 3.5 -6',
      'M-3 -6 Q0 -6.4 3.2 -4.7','M-3 -5 Q0 -6.4 3.3 -5.7'];
    if(p.brows<4) stroke(brows[p.brows],tint(p.hairColor,-.57),p.brows===3?1.05:.45);
    g.scale(1+p.eyeSize*.105,1+p.eyeSize*.13);
    if(blink || type===5){
      stroke(type===5?'M-3 1 Q0 -3 3.4 1':'M-3 0 Q0 1.7 3.4 0',lash,.82);
      return;
    }
    const outer=[-.4,-1.85,1,-.3,-1.6,0,-1.7,-.55][type];
    const inner=[.1,.6,-.45,.05,.3,0,1,0][type];
    const arch=[-3.1,-2.5,-3.2,-.5,-3.6,0,-.85,-3.5][type];
    const base=[2.5,2.2,2.35,1.85,2.2,0,1.85,2.8][type];
    const top=`M-3.6 ${inner} Q-.9 ${arch} 3.6 ${outer}`;
    const shape=new Path2D(top+` Q3.3 ${base} 1 ${base} L-1 ${base} Q-3 ${base} -3.6 ${inner}Z`);
    g.save();
    g.clip(shape);
    g.fillStyle='#fffafd';g.fillRect(-5,-5,10,10);
    const r=type===7?2.55:2.1;
    oval(-.1,-.2,r,3,tint(iris,-.59));
    oval(-.1,.6,r-.24,2.05,iris);
    oval(-.1,1.85,r-.58,.82,tint(iris,.47));
    oval(-.1,.15,type===4 ? .46:.87,1.62,lash);
    oval(-1,-.75,.72,.74,'white');
    if(type===7) oval(1.15,1,.48,.48,'white');
    g.restore();
    stroke(top,lash,type===3 ? .74:1);
    stroke(`M-1.5 ${base}h2.8`,tint(p.skin,-.49),.32);
    path(`M1.6 ${outer-.4} L4.85 ${outer-1.15} L3.15 ${outer+1.1}Z`,lash);
    if(type===4 || type===1) stroke(`M2.4 ${outer} l1.2 -1.7`,lash,.55);
  }
  function head(p,side,back,plain,blink){
    const skin=plain?gray:p.skin,edge=plain?'#444':ink;
    const hair=p.hairColor,mid=tint(hair,-.2),dark=tint(hair,-.45),light=tint(hair,.32);
    const style=plain?6:p.hair;
    const w=[13.6,12.8,14.4,13.6][p.face];
    const jaw=[11,9,13,12.5][p.face];
    const smile=tint(skin,-.52);
    const profile='M-13 -1 C-13 -18 12 -19 13 -3 L13 5 Q15 8 13 8.6 Q13 13 8 13.2 Q-13 14 -13 -1Z';
    const contour=`M0 -13.5 C${w*.7} -13.5 ${w} -8.9 ${w} 0 Q${w} 7 ${jaw} 10.1 C${jaw-1} 14.4 ${-jaw+1} 14.4 ${-jaw} 10.1 Q${-w} 7 ${-w} 0 C${-w} -8.9 ${-w*.7} -13.5 0 -13.5Z`;
    if(!side) for(const s of [-1,1]){
      g.save();g.scale(s,1);
      path(`M${w-1} 5 C${w+3} 1 ${w+2} 10 ${w-1.8} 9Z`,skin,edge,.42);
      if(!plain) oval(w+.15,6.6,.55,1,'#b9625780');
      g.restore();
    }
    path(side?profile:contour,skin,edge,plain ? .45:.68);
    if(plain) return;
    if(!back){
      for(const s of side?[1]:[-1,1]){
        g.save();
        g.translate(side?8.4:(6.15+p.spacing*.8)*s,5);
        g.scale(side ? .78:s,1);
        eye(p,blink);
        if(p.detail===1) oval(.85,4,2.6,1.05,'#e767704f');
        if(p.detail===2) for(const [u,v] of [[-1,3.7],[.6,4.4],[2,3.6]]) oval(u,v,.35,.35,smile);
        g.restore();
      }
      g.save();g.translate(side?11.6:0,10.5);g.scale(side ? .55:1,1);
      if(p.mouth===2) oval(0,0,.85,1,'#a54755',ink,.32);
      else stroke(p.mouth===1?'M-1.3 -.4 Q0 .75 1.3 -.4':'M-.85 0h1.7',smile,.45);
      g.restore();
    }
    if(style===6) return;
    const long=style===1 || style===2;
    g.scale(w/13.6,1);
    if(style===4){
      for(const s of [-1,1]){
        oval(12*s,-9,5.4,5,mid,ink,.75);
        oval(12*s,-10,3.6,2.6,hair);
      }
    }
    const crown='M-14 4 C-18 -22 17 -22 14.3 4';
    if(back){
      path(crown+(long?' Q16 10 15 14 Q0 18 -15 14 Z':' L13 11 L10 10 Q6 15 0 13 L-8 14 L-7 11 L-13 12Z'),mid,ink,.7);
      path('M-13 0 Q-14 -13 0 -14 Q13 -13 14 0 Q10 11 2 9 L-3 11 L-10 8Z',hair);
    }else{
      const fringe=[
        'L13 8 L10 1 L8 -4 L5 -2 L6 -5 L-1 1 L0 -3 L-6 -1 L-4 -4 L-10 0 L-11 7 L-14 5Z',
        'L14 13 L10 12 L10 -2 L5 -2 L4 -4 L3 -2 L-3 -2 L-4 -4 L-4 -2 L-10 -2 L-10 12 L-14 13Z',
        'Q16 12 12 15 L10 0 L5 -4 L2 -2 L3 -5 L-1 1 L-2 -3 L-8 -1 L-7 -4 L-11 0 L-12 15 Q-16 10 -14 4Z',
        'L12 6 L10 0 Q5 -2 4 -6 Q1 -2 -5 0 L-4 -3 L-10 0 L-11 6 L-14 4Z',
        'L12 9 L10 0 L6 -3 L5 -1 L1 -3 L-4 -1 L-3 -4 L-10 0 L-12 9Z',
        'L12 8 Q12 1 7 -1 Q0 -4 0 -8 Q-2 -3 -8 -1 Q-12 2 -12 8Z'
      ][style];
      path(crown+fringe,hair,ink,.65);
      if(style===0) path('M-11 -10 L-13 -15 L-6 -13 Q-3 -16 2 -16 L1 -13',hair,ink,.65);
      if(style===3 && !side){
        oval(-11,-11,5.6,4.6,mid,ink,.6);
        stroke('M-13 -7 Q-9 -9 -8 -13',gold,1.3);
      }
      path('M-14 3 Q-15 -4 -11 -8 Q-13 -2 -10 -2 L-12 6Z',mid);
      if(style===1 || style===4) stroke('M-12 -4 l4 -1',gold,1);
      if(side){
        path('M-14 5 Q-12 14 -1 12 L0 7 L2 8 Q4 -3 0 -9 L-12 -6Z',hair);
        path('M-14 3 Q-13 10 0 9 L-1 12 Q-11 14 -14 3Z',mid);
        oval(1,6,1.75,2.35,skin,dark,.45);
      }
    }
    path('M-11 -6 Q-7 -12 -1 -11 L-4 -9 L-2 -9 L-8 -7 L-7 -8Z',light);
    stroke('M3 -11 Q6 -11 8 -9',light,.85);
    if(style===3 && back) oval(0,-5,4,2,gold,ink);
  }

  // Local origin at the neck. Shoulder, hip and limb lengths are driven by
  // the base body; clothing follows these transforms instead of replacing them.
  function body(p,side,back,plain,a,bob,run,lift){
    const width=1+p.build*.097;
    const edge=plain?'#454545':ink, skin=plain?gray:p.skin;
    const coat=p.clothes, fold=tint(coat,-.32), light=tint(coat,.28);
    const robe=p.outfit===2;
    const armShape='M-1.34 0 C-1.42 -1.5 1.24 -1.5 1.32 0 L1.13 7.9 C2.7 11.5 -2.8 11.7 -1.18 8Z';
    const legShape='M-2 0 Q0 -2 2 0 Q2.2 2 1.45 5 Q1.52 7.4 1 9.4 Q1.3 11.3 0 11.3 Q-1.5 11.4 -1.1 9.5 Q-1.8 7 -1.45 5 Q-2.3 2 -2 0Z';
    function arm(s){
      g.save();
      const swing=s*a;
      g.translate(side?0:s*3.7*width,1.8);
      g.rotate(side ? -.14+swing*(run?1.1:.64) : -s*(.285+(run ? .3:.11)*Math.abs(a)));
      g.scale(width**.5,1+p.height*.035-(side?0:swing*.16));
      path(armShape,skin,edge,.43);
      if(!plain){
        path('M-1.73 1 Q0 -3.4 1.73 1 L1.42 7.8 Q0 8.6 -1.42 7.8Z',coat,ink,.53);
        path('M-1.48 1 Q-.5 4 -.5 8 L-1.35 7.6Z',fold);
        stroke('M-1.35 7 Q0 7.6 1.35 7',linen,.82);
      }
      g.restore();
    }
    function leg(s){
      const stride=s*a;
      const rise=Math.max(0,s*lift)*(run?3:1.8);
      g.save();
      g.translate(side?0:s*2.34*width,10.7);
      const length=11.3+p.height*.6-bob-rise-(side?0:Math.max(0,stride)*1.3);
      const step=side?stride*(run?8:5):0;
      g.rotate(-Math.atan2(step,length));
      g.scale(width**.65,Math.hypot(step,length)/11.3);
      path(legShape,plain?gray:'#3c3048',edge,.44);
      if(!plain){
        path('M-1.81 5 Q0 5.7 1.81 5 L1.45 8.6 Q3.4 11.5 .5 11.5 L-.9 11.5 Q-2 11.2 -1.45 9Z','#78422f',ink,.5);
        stroke('M-1.65 5.4 Q0 6 1.65 5.4','#da9452',1);
        stroke('M-1.3 10.7 Q.1 11 1.9 10.65',ink,.64);
        stroke('M.55 6.7 L.6 8.7','#ab6340',.6);
      }
      g.restore();
    }
    if(side) arm(-1);
    else {arm(-1);arm(1);}
    leg(-1);leg(1);
    g.save();
    g.scale(width*(side ? .76:1),1+p.height*.037);
    path('M-1.25 -1 L-1.45 .3 Q-5 .5 -4.35 2.8 Q-3.6 5.7 -4.55 9 Q-4.85 11.35 -3.7 11.55 L3.7 11.55 Q4.85 11.35 4.55 9 Q3.6 5.7 4.35 2.8 Q5 .5 1.45 .3 L1.25 -1Z',skin,edge,.4);
    if(plain){
      // Continue each thigh into the hips, leaving only the inner contour.
      stroke('M-3.86 11.45 H3.86',gray,.94);
      if(!side) stroke('M-.44 11.48 H.44',edge,.37);
    }
    if(!plain){
      const hem=robe?16:12;
      path(`M-1.8 0 Q-5 .5 -4.6 2 Q-4 7 -5.9 ${hem} Q0 ${hem+2.4} 5.9 ${hem} Q4 7 4.6 2 Q5 .5 1.8 0Z`,coat,ink,.56);
      path(`M-4 2 Q-2 7 -1 ${hem+1} L-5.5 ${hem}Z`,fold);
      stroke(`M-5.4 ${hem-.6} Q0 ${hem+1.5} 5.4 ${hem-.6}`,linen,.66);
      if(!back && !side) path('M-2 1 L0 7 L2 1Z',linen);
      stroke('M-4.65 8.3 Q0 9.4 4.65 8.3','#562e32',1.64);
      if(!back) oval(side?4:0,8.75,1.1,.95,gold,ink,.3);
      if(p.outfit===1){
        if(back || side) path('M-4 1 Q-6 10 -8 12 Q-3 14 5 12 L4 1Z','#913b33',ink,.55);
        path('M-5 .5 Q0 2 5 .5 L5 2.8 Q0 5.8 -5 2.8Z','#bb5038',ink,.5);
        stroke('M-4 2 Q0 3.5 3 2','#f18747',.66);
        if(!back) oval(side?4:0,3.6,1,1.2,gold,ink,.36);
      }else stroke('M-3 1 Q0 3 3 1',light,1.2);
    }
    g.restore();
    if(side) arm(1);
  }
  function draw(p,dir=0,mode=0,f=0,plain=false){
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,128,128);
    g.setTransform(dir===3?-2:2,0,0,2,64,0);
    g.lineJoin='round';g.lineCap='round';
    const side=dir%2,back=dir===2,run=mode===3;
    const t=f*Math.PI/4, a=mode>=2?Math.sin(t):0, lift=mode>=2?Math.cos(t):0;
    const bob=mode===1 ? .36*(1-Math.cos(t)):-Math.abs(a)*(run?1.8:.8);
    const neck=37-p.height+bob;
    const lean=side?(run?2.2:.45):0;
    const hy=neck-13.4;
    function tail(){
      if(plain || (p.hair!==2 && p.hair!==3)) return;
      const pony=p.hair===3;
      if(pony && !side && !back) return;
      g.save();g.translate(side?-11:0,hy+(pony?-4:1));
      g.rotate((side ? .24:0)+a*.08);
      if(side) g.rotate(run ? .44:.1);
      g.scale(pony ? .44:side ? .52:1,pony?1.17:1);
      path('M-11 4 Q-11 -6 0 -6 Q12 -6 12 4 Q16 14 15 20 L11 18 L12 22 Q4 24 -3 23 L-8 21 L-7 24 Q-16 21 -14 10Z',tint(p.hairColor,-.25),ink,.62);
      path('M-10 3 Q-7 -5 2 -4 Q11 -4 11 7 L12 17 L8 14 L7 20 L3 18 L-3 21 L-9 16 L-10 19Z',p.hairColor);
      stroke('M-7 5 Q-9 9 -7 13',tint(p.hairColor,.19),1.2);
      g.restore();
    }
    if(!back || p.hair===2) tail();
    g.save();g.translate(0,neck);
    body(p,side,back,plain,a,bob,run,lift);
    g.restore();
    g.save();g.translate(lean,hy);
    head(p,side,back,plain,mode===1 && f===7);
    g.restore();
    if(back && p.hair!==2) tail();
    return tile;
  }
  function sheet(p,plain=false){
    const result=document.createElement('canvas');
    result.width=1024;result.height=2048;
    const ctx=result.getContext('2d');
    for(let row=0;row<16;row++){
      for(let f=0;f<8;f++) ctx.drawImage(draw(p,row%4,Math.floor(row/4),f,plain),128*f,128*row);
    }
    return result;
  }
  return {draw,sheet};
})();
