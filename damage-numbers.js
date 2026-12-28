'use strict';
// Shared world-space text UI. Positive health changes heal; negative ones hurt.
function createDamageNumbers(scene,size){
  const entries=[];
  function release(entry){
    scene.remove(entry.sprite);
    entry.sprite.material.map.dispose();
    entry.sprite.material.dispose();
  }
  function show(amount,point){
    if(!Number.isFinite(amount)||amount===0||!point||![point.x,point.y,point.z].every(Number.isFinite))return false;
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    const text=(amount>0?'+':'-')+Math.abs(amount);
    ctx.font='bold 32px sans-serif';
    canvas.width=Math.ceil(ctx.measureText(text).width)+16;
    canvas.height=48;
    ctx.font='bold 32px sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineWidth=5;ctx.strokeStyle='#192229';ctx.lineJoin='round';
    ctx.strokeText(text,canvas.width/2,24);
    ctx.fillStyle=amount>0?'#68ef87':'#ff6262';
    ctx.fillText(text,canvas.width/2,24);
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.generateMipmaps=false;
    map.minFilter=THREE.LinearFilter;
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthTest:false,depthWrite:false}));
    sprite.renderOrder=100;
    sprite.scale.set(size*canvas.width/160,size*.3,1);
    sprite.position.set(point.x,point.y+size*.78,point.z);
    // Separate rapid hits without replacing any earlier values.
    const nearby=entries.filter(e=>Math.hypot(e.sprite.position.x-point.x,e.sprite.position.z-point.z)<size*.3).length;
    sprite.position.x+=((nearby%3)-1)*size*.12;
    sprite.position.y+=Math.min(nearby,4)*size*.12;
    scene.add(sprite);
    entries.push({sprite,age:0,y:sprite.position.y});
    return true;
  }
  function update(dt){
    if(!Number.isFinite(dt)||dt<0)return;
    for(let i=entries.length-1;i>=0;i--){
      const entry=entries[i];
      entry.age+=dt;
      if(entry.age>=3){release(entry);entries.splice(i,1);continue;}
      const progress=entry.age/3;
      entry.sprite.position.y=entry.y+size*.65*(1-Math.pow(1-progress,2));
      entry.sprite.material.opacity=1-progress;
    }
  }
  function clear(){entries.forEach(release);entries.length=0;}
  return {show,update,clear,dispose:clear};
}
