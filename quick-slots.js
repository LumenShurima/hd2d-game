'use strict';
// Shared saved bindings: 3 groups, 4 usable entries; the fifth wheel segment is navigation.
const QuickSlots=(()=>{
  const groupCount=3,slotCount=4;
  const entry=value=>value&&['skill','item'].includes(value.type)&&typeof value.id==='string'&&value.id.length>0&&value.id.length<96?
    {type:value.type,id:value.id}:null;
  function restore(raw){
    const defaults=[['lightning','fireball','wind-cut','aqua-arrow'],['earth-wall',null,null,null],[null,null,null,null]];
    const exists=raw&&Array.isArray(raw.groups);
    return {version:1,group:Number.isInteger(raw?.group)&&raw.group>=0&&raw.group<groupCount?raw.group:0,
      groups:Array.from({length:groupCount},(_,g)=>Array.from({length:slotCount},(_,s)=>exists?entry(raw.groups[g]?.[s]):
        defaults[g][s]?{type:'skill',id:defaults[g][s]}:null))};
  }
  function bind(state,group,slot,value){
    if(!Number.isInteger(group)||group<0||group>=groupCount||!Number.isInteger(slot)||slot<0||slot>=slotCount)return false;
    const normalized=entry(value);
    if(value!==null&&!normalized)return false;
    state.groups[group][slot]=normalized;return true;
  }
  function next(state){state.group=(state.group+1)%groupCount;return state.group;}
  function icon(skill){
    const node=document.createElement('span');node.className='magic-icon';node.setAttribute('aria-hidden','true');
    if(!skill.icon){node.textContent='✦';return node;}
    const {atlas,cols,rows,frame}=skill.icon;
    node.style.backgroundImage=`url("${atlas}")`;node.style.backgroundSize=`${cols*100}% ${rows*100}%`;
    node.style.backgroundPosition=`${cols===1?0:frame%cols/(cols-1)*100}% ${rows===1?0:Math.floor(frame/cols)/(rows-1)*100}%`;
    return node;
  }
  return {groupCount,slotCount,restore,bind,next,icon};
})();
