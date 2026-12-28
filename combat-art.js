'use strict';
// LPC actions use a 192 px oversize cell. The native 64 px character stays
// centered, while tools and props can extend outside the locomotion frame.
const CombatArt=(()=>{
  const image=new Image(),row=[2,3,0,1];
  let bank;
  const ready=load();
  async function load(){
    image.src='assets/actions/layers.png?v=2';
    const [response]=await Promise.all([fetch('assets/actions/motions.json?v=2'),image.decode(),Avatar.loadPoses()]);
    if(!response.ok)throw Error('LPC actions '+response.status);
    bank=await response.json();
    for(const clip of Object.values(bank.clips)){
      let total=0;
      clip.starts=clip.ms.map(ms=>{const before=total;total+=ms;return before});
      clip.duration=total;
      clip.impact=clip.starts[clip.contact];
    }
  }
  function canvas(w,h){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c;
  }
  function effect(id){
    const [x,y,w,h]=bank.rectangles[bank.effects[id]];
    const c=canvas(w,h);
    c.getContext('2d').drawImage(image,x,y,w,h,0,0,w,h);
    return c;
  }
  function action(id){return bank.actions[id]}
  function icon(id){
    const [x,y,w,h,dx,dy]=bank.rectangles[action(id).icon];
    const c=canvas(32,32);
    c.setAttribute('aria-hidden','true');
    c.getContext('2d').drawImage(image,x,y,w,h,dx,dy,w,h);
    return c;
  }
  function clip(id){return bank.clips[action(id).clip]}
  function frameAt(id,ms){
    const a=clip(id);
    if(id==='guard'&&ms>=a.duration){
      const start=a.starts[a.loop[0]];
      ms=start+(ms-start)%(a.duration-start);
    }
    return Math.max(0,a.starts.findLastIndex(t=>ms>=t));
  }
  // Directions in game are S/E/N/W. PNG masters are always N/W/S/E.
  function draw(g,look,id,dir,frame,{scene=true,shield=false,tool=true}={}){
    const {layers,grips,restGrips}=action(id),motion=clip(id);
    const poses=dir%2&&motion.sidePoses||motion.poses,n=row[dir]*poses.length+frame;
    const {bodyOffset,rectangles}=bank;
    const mount=grips?.[n];
    // Enter and exit on the exact standing sprite, including customized proportions.
    if(mount&&poses[frame]==='r0'){
      const equipment=(look.equipment||[]).filter(key=>Armory.byId[key]?.slot!=='weapon'&&key!=='crestShield');
      if(tool)equipment.push(id);
      if(shield)equipment.push('crestShield');
      g.drawImage(Avatar.draw({...look,equipment},dir),bodyOffset,bodyOffset);
      return;
    }
    const rest=restGrips?.[n];
    const carried=rest&&look.equipment?.find(key=>['slash','heavy','cast'].includes(Armory.byId[key]?.motion));
    const wrist=mount?{x:mount[0]+(look.body?mount[3]:0),y:mount[1]+(look.body?mount[4]:0)}:
      carried?{x:rest[0],y:rest[1]}:null;
    const body=Avatar.draw(look,dir,0,0,false,null,poses[frame],wrist);
    // Match the vertical hand offset from Avatar's soles-anchored proportions.
    const drop=-Math.round(2*(look.legLength||0)+(look.torso||0)+.75*(look.height||0));
    const shift=Math.round((dir===1?1:dir===3?-1:0)*(look.build||0));
    function paint(k,mode){
      const carry=mode==='carried',hand=carry||mode==='grip';
      const move=mode==='body'||(mode==='grip'&&k!=='fx');
      const spec=carry?action(carried):null;
      const index=carry?row[dir]*clip(carried).poses.length:n;
      const r=rectangles[(carry?spec.layers:layers)[k]?.[index]];
      if(!r)return;
      const [x,y,w,h,u,v]=r;
      const grip=carry?spec.grips[index]:mount;
      const dx=hand&&grip&&wrist?.u!=null?wrist.u-grip[0]:move?shift:0;
      const dy=hand&&grip&&wrist?.v!=null?wrist.v-grip[1]:move?drop:0;
      g.drawImage(image,x,y,w,h,u+dx,v+dy,w,h);
    }
    if(scene)paint('ground');
    if(shield)paint('shieldRear','body');
    if(carried)paint('back','carried');
    if(tool)paint('back','grip');
    g.drawImage(body,bodyOffset,bodyOffset);
    if(scene)paint('object');
    if(carried)paint('front','carried');
    if(tool)paint('front','grip');
    if(shield)paint('shield','body');
    paint('fx','grip');
  }
  function sheet(look,id,options){
    const {cell}=bank,n=clip(id).poses.length;
    const c=canvas(cell*n,cell*4),g=c.getContext('2d');
    for(let r=0;r<4;r++)for(let i=0;i<n;i++){
      g.setTransform(1,0,0,1,i*cell,r*cell);
      draw(g,look,id,row[r],i,options);
    }
    return c;
  }
  return {ready,action,clip,draw,frameAt,effect,icon,sheet,get bank(){return bank}};
})();
