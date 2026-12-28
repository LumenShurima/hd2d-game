'use strict';
// The woodland uses 1.45 world units per 64 px sprite. Map tiles use two.
function woodlandCamera(aspect, spriteHeight=1.45){
  const scale=spriteHeight/1.45;
  const eye=3.55*scale,target=1.33*scale,back=9.4*scale;
  const distance=Math.hypot(eye-target,back);
  return {eye,target,back,distance,foot:.025*scale,sin:(eye-target)/distance,cos:back/distance,
    fov:aspect<1?43:37,followX:aspect<1?1:.81,followZ:.79};
}
