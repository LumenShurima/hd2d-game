'use strict';
// Both menus control the same document, including its modal dialogs.
function initFullscreenControls(){
  const root=document.documentElement,buttons=[...document.querySelectorAll('[data-fullscreen]')];
  const request=root.requestFullscreen||root.webkitRequestFullscreen;
  const exit=document.exitFullscreen||document.webkitExitFullscreen;
  const supported=!!(request&&exit)&&document.fullscreenEnabled!==false;
  const active=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
  let pending=false;
  function sync(){
    buttons.forEach(button=>{
      button.textContent=active()?'전체화면 해제':'전체화면';
      button.setAttribute('aria-pressed',String(active()));
      button.disabled=pending||!supported;
      if(!supported)button.nextElementSibling.textContent='이 브라우저에서는 전체화면을 지원하지 않습니다.';
    });
  }
  async function toggle(event){
    if(pending||!supported)return;
    const feedback=event.currentTarget.nextElementSibling;
    feedback.textContent='';pending=true;sync();
    try{
      if(active())await exit.call(document);
      else await request.call(root);
    }catch{
      feedback.textContent='전체화면을 전환하지 못했습니다. 다시 시도해 주세요.';
    }finally{pending=false;sync();}
  }
  buttons.forEach(button=>button.addEventListener('click',toggle));
  document.addEventListener('fullscreenchange',sync);
  document.addEventListener('webkitfullscreenchange',sync);
  sync();
}
initFullscreenControls();
