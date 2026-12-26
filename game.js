'use strict';
const el = id => document.getElementById(id);
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const panel = document.querySelector('dialog');
const stick = el('stick'), dash = el('dash');
const keys = new Set();
let joystick = null, sprint = null, dx = 0, dy = 0;
let x = 360, y = 245, face = 0, mode = 0, phase = 0, time = 0;

function steer(event) {
  const rect = stick.getBoundingClientRect(), radius = rect.width * .38;
  const u = event.clientX - rect.left - rect.width/2;
  const v = event.clientY - rect.top - rect.height/2;
  const scale = Math.max(radius, Math.hypot(u,v));
  dx = u/scale;
  dy = v/scale;
  el('knob').style.transform = `translate(${dx*radius}px,${dy*radius}px)`;
}
function releaseStick(){
  joystick = null;
  dx = dy = 0;
  el('knob').style.transform = '';
}
stick.onpointerdown = e => {
  if (joystick !== null) return;
  joystick = e.pointerId;
  stick.setPointerCapture(joystick);
  steer(e);
};
stick.onpointermove = e => { if(e.pointerId === joystick) steer(e); };
stick.onlostpointercapture = releaseStick;
dash.onpointerdown = e => {
  if(sprint !== null) return;
  sprint = e.pointerId;
  dash.setPointerCapture(sprint);
};
dash.onlostpointercapture = () => sprint = null;
function reset(){
  releaseStick();
  sprint = null;
  keys.clear();
  dash.classList.remove('active');
}
el('pause').onclick = () => {reset(); panel.showModal();};
el('resume').onclick = () => panel.close();
window.onblur = reset;
document.onvisibilitychange = reset;
window.onkeydown = e => {
  if(panel.open) return;
  if(e.code === 'Escape') {
    e.preventDefault();
    el('pause').click();
  } else keys.add(e.code);
};
window.onkeyup = e => keys.delete(e.code);
window.oncontextmenu = e => e.preventDefault();
const held = (...codes) => Number(codes.some(code => keys.has(code)));

function update(dt){
  time += dt;
  const u = joystick === null ? held('KeyD','ArrowRight')-held('KeyA','ArrowLeft') : dx;
  const v = joystick === null ? held('KeyS','ArrowDown')-held('KeyW','ArrowUp') : dy;
  const length = Math.hypot(u,v);
  const fast = sprint !== null || held('ShiftLeft','ShiftRight') || (joystick !== null && length>.86);
  dash.classList.toggle('active', Boolean(fast));
  let next = 0;
  if(length > .13){
    face = Math.abs(u)>Math.abs(v) ? (u>0?1:3) : (v>0?0:2);
    next = fast ? 3 : 2;
    const distance = dt*(fast ? 119 : 58)/length;
    x = Math.min(592,Math.max(128,x+u*distance));
    const edge = Math.max(0,Math.abs(x-360)-110);
    y = Math.max(181+.36*edge,Math.min(338-.21*edge,y+v*distance*.74));
  } else if(mode === 1 || (mode === 0 && phase>.42)) next = 1;
  if(next !== mode) phase = 0;
  mode = next;
  phase += dt;
}

const ridge = new Image();
ridge.src = 'assets/ridge.png';
const forest = new Image(), hero = new Image();
forest.src = 'assets/glade.png';
hero.src = 'assets/hero.png?v=gray1';
function draw(){
  const aspect = innerWidth/innerHeight;
  const h = Math.floor(Math.min(aspect < 1 ? 312 : 368,720/aspect));
  const w = Math.round(h*aspect);
  if(canvas.width!==w || canvas.height!==h){
    canvas.width=w;
    canvas.height=h;
    ctx.imageSmoothingEnabled=false;
  }
  const left = Math.round(Math.max(0,Math.min(720-w,x-w/2)));
  const top = Math.round(Math.max(0,Math.min(410-h,y-h*(aspect < 1 ? .54 : .62))));
  ctx.setTransform(1,0,0,1,-left,-top);
  // The distant ridge moves more slowly than the forest floor.
  const drift = Math.round((left-(720-w)/2)*.16);
  ctx.drawImage(ridge,drift,0);
  ctx.drawImage(forest,0,0);
  const size = Math.round(49+(y-181)*.12);
  ctx.fillStyle='#38202e65';
  ctx.beginPath();
  ctx.ellipse(x-2,y,size*.31,size*.085,-.08,0,Math.PI*2);
  ctx.fill();
  const frame = Math.floor(phase*[0,3.6,10,15][mode])%8;
  ctx.drawImage(hero,frame*48,(mode*4+face)*48,48,48,Math.round(x-size/2),Math.round(y-size*44/48),size,size);
  ctx.fillStyle='#fff6a1';
  for(let i=0;i<105;i++){
    const px=(i*137+time*4)%720, py=(i*83+Math.sin(i+time)*5-time*3%410+410)%410;
    ctx.globalAlpha=.45+.44*Math.sin(i+2*time);
    ctx.fillRect(Math.round(px),Math.round(py),1+i%2,1+i%2);
  }
  ctx.globalAlpha=1;
}
let last = performance.now();
function loop(now){
  if(!panel.open){
    update(Math.min(.05,(now-last)/1000));
    draw();
  }
  last=now;
  requestAnimationFrame(loop);
}
Promise.all([ridge.decode(),forest.decode(),hero.decode()]).then(()=>requestAnimationFrame(loop));


