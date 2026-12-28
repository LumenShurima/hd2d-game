'use strict';
(() => {
  const sizes={root:68,keystone:68,major:50,bridge:40,small:32};
  const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
  const controls=[
    ['확대','M4 12h16M12 4v16'],
    ['축소','M4 12h16'],
    ['전체 보기','M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5'],
    ['시작점으로 이동','M12 2v5m0 10v5M2 12h5m10 0h5M12 5a7 7 0 1 0 .01 0M12 11v2']
  ];

  // Etched rings and stars stay in the same coordinate space as the links.
  function astrolabe(radius){
    let markup='';
    for(let r=100;r<=radius;r+=100){
      markup+='<circle r="'+r+'" stroke-opacity=".19"/>';
      if(r%300===100){
        markup+='<circle r="'+(r+9)+'" stroke-opacity=".35" stroke-dasharray="1 5" stroke-width="5"/>';
        markup+='<circle r="'+(r+15)+'" stroke-opacity=".24"/>';
      }
    }
    for(let angle=0;angle<360;angle+=30){
      markup+='<g transform="rotate('+angle+')">'+
        '<path d="M0 -36L-5 -56 0 -89 5 -56Z" stroke-opacity=".4" fill="#a3c7c521"/>'+
        '<path d="M0 -118V-'+radius+'" stroke-opacity=".15" stroke-dasharray="8 5"/>'+
        '<path d="M0 -122l4 7-4 7-4-7Z" fill="#f8d698" stroke="none" opacity=".65"/></g>';
    }
    return '<g fill="none" stroke="#afc6b0">'+markup+'</g>';
  }

  window.createTrailMap=(host,graph,onSelect)=>{
    const extent=Math.max(...graph.map(n=>Math.hypot(n.x,n.y)))+65;
    const viewport=document.createElement('div');
    viewport.className='tm-view';
    viewport.role='group';
    viewport.setAttribute('aria-label','특화 스킬 지도 · 방향키로 선택, +와 −로 확대 및 축소');
    const plane=document.createElement('div');
    plane.className='tm-plane';
    const lines=document.createElementNS('http://www.w3.org/2000/svg','svg');
    lines.setAttribute('aria-hidden','true');
    lines.innerHTML=astrolabe(extent);
    plane.append(lines);
    const edges=[];
    for(const node of graph){
      for(const id of node.links){
        if(id<=node.id)continue;
        const end=graph[id];
        const line=document.createElementNS(lines.namespaceURI,'path');
        line.setAttribute('d','M'+node.x+' '+node.y+'L'+end.x+' '+end.y);
        line.setAttribute('class','tm-link');
        lines.append(line);
        edges.push({line,a:node.id,b:id});
      }
    }
    const buttons=graph.map(n=>{
      const b=document.createElement('button');
      b.type='button';
      b.className='tm-node';
      b.dataset.kind=n.kind;
      b.dataset.side=n.side;
      b.style.left=n.x+'px';
      b.style.top=n.y+'px';
      b.style.setProperty('--size',sizes[n.kind]+'px');
      const face=document.createElement('span');
      if(n.art)face.style.backgroundImage='url("assets/trail-skills/'+n.art+'.svg")';
      else face.innerHTML='<svg viewBox="0 0 48 48" stroke="#ffdf91" fill="none"><circle cx="24" cy="24" r="15"/><path fill="#fff3ba" d="M24 2l4 17 14 5-14 4-4 18-4-18-14-4 14-5Z"/><path fill="#467985" d="M24 18l5 6-5 6-5-6Z"/></svg>';
      b.append(face);
      if(n.label){
        const label=document.createElement('strong');
        label.textContent=n.label;
        b.append(label);
      }
      b.onclick=e=>{
        if(e.detail&&dragged)return;
        onSelect(n.id);
        if(zoom<.5)center(n,normalZoom());
      };
      plane.append(b);
      return b;
    });
    viewport.append(plane);
    const tools=document.createElement('div');
    tools.className='tm-tools';
    host.append(viewport,tools);
    let selected=null,cx=0,cy=0,frame=0,fitted=false;
    const fitZoom=()=>Math.max(1,Math.min(viewport.clientWidth,viewport.clientHeight))/(extent*2);
    const normalZoom=()=>clamp(fitZoom()*3.6,.73,1);
    let zoom=normalZoom();
    function draw(){
      cx=clamp(cx,-extent,extent);
      cy=clamp(cy,-extent,extent);
      plane.classList.toggle('tm-overview',zoom<.7);
      plane.style.transform='scale('+zoom+') translate('+-cx+'px,'+-cy+'px)';
    }
    function center(node,scale=zoom){
      cancelAnimationFrame(frame);
      fitted=false;
      const start=performance.now(),x=cx,y=cy,z=zoom;
      const instant=matchMedia('(prefers-reduced-motion: reduce)').matches;
      function animate(now){
        const t=instant?1:1-(1-Math.min(1,(now-start)/230))**3;
        cx=x+(node.x-x)*t;
        cy=y+(node.y-y)*t;
        zoom=z+(scale-z)*t;
        draw();
        if(t<1)frame=requestAnimationFrame(animate);
      }
      animate(start);
    }
    // Preserve the world point under the cursor or pinch midpoint.
    function rescale(factor,x=0,y=0){
      cancelAnimationFrame(frame);
      fitted=false;
      const next=clamp(zoom*factor,fitZoom(),2.2);
      cx+=x/zoom-x/next;
      cy+=y/zoom-y/next;
      zoom=next;
      draw();
    }
    function fit(){
      cancelAnimationFrame(frame);
      fitted=true;
      cx=cy=0;
      zoom=fitZoom();
      draw();
    }
    const actions=[()=>rescale(1.25),()=>rescale(.8),fit,()=>center(graph[0],normalZoom())];
    controls.forEach(([label,path],index)=>{
      const b=document.createElement('button');
      b.type='button';
      b.title=label;
      b.setAttribute('aria-label',label);
      b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
      b.onclick=actions[index];
      tools.append(b);
    });
    viewport.onwheel=e=>{
      e.preventDefault();
      const rect=viewport.getBoundingClientRect();
      const delta=e.deltaY*(e.deltaMode?20:1);
      rescale(Math.exp(clamp(-delta*.002,-.45,.45)),e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2);
    };
    const points=new Map();
    let dragged=false;
    viewport.onpointerdown=e=>{
      if(e.button!==0||points.size>=2)return;
      cancelAnimationFrame(frame);
      dragged=points.size>0;
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      e.target.setPointerCapture(e.pointerId);
    };
    viewport.onpointermove=e=>{
      const p=points.get(e.pointerId);
      if(!p)return;
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      if(!dragged&&Math.hypot(dx,dy)<5)return;
      dragged=true;
      fitted=false;
      viewport.classList.add('tm-drag');
      cx-=dx/zoom/points.size;
      cy-=dy/zoom/points.size;
      if(points.size===2){
        const other=[...points.values()].find(v=>v!==p);
        const before=Math.hypot(p.x-other.x,p.y-other.y);
        const after=Math.hypot(e.clientX-other.x,e.clientY-other.y);
        const r=viewport.getBoundingClientRect();
        rescale(Math.max(1,after)/Math.max(1,before),
          (e.clientX+other.x-r.width)/2-r.left,(e.clientY+other.y-r.height)/2-r.top);
      }else draw();
      p.x=e.clientX;
      p.y=e.clientY;
    };
    viewport.onlostpointercapture=e=>{
      points.delete(e.pointerId);
      if(!points.size)viewport.classList.remove('tm-drag');
    };
    // One tab stop for the graph. Prefer nearby nodes along the requested axis.
    const arrows={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
    viewport.onkeydown=e=>{
      const direction=arrows[e.key];
      if(!direction&&!['Home','+','=','-'].includes(e.key))return;
      e.preventDefault();
      if(['+','=','-'].includes(e.key))return rescale(e.key==='-' ? .8 : 1.25);
      let target=graph[0];
      if(direction){
        const from=graph[selected],[u,v]=direction;
        let best=Infinity;
        target=from;
        for(const n of graph){
          const dx=n.x-from.x,dy=n.y-from.y,along=dx*u+dy*v;
          const score=along+Math.abs(dx*v-dy*u)*2;
          if(along>.1&&score<best){best=score;target=n;}
        }
      }
      buttons[target.id].focus({preventScroll:true});
      onSelect(target.id);
      center(target,Math.max(zoom,normalZoom()));
    };
    const observer=new ResizeObserver(()=>{if(fitted)fit();});
    observer.observe(viewport);
    draw();
    return {
      update(id,learnedIds,focus=false){
        // Reopening a distant branch should bring its selected skill back into view.
        if(selected===null&&!focus&&id&&
          (Math.abs(graph[id].x)*zoom+45>viewport.clientWidth/2||
           Math.abs(graph[id].y)*zoom+45>viewport.clientHeight/2)){
          cx=graph[id].x;
          cy=graph[id].y;
          draw();
        }
        selected=id;
        const learned=new Set(learnedIds);
        graph.forEach(n=>{
          const b=buttons[n.id];
          const known=learned.has(n.id),near=n.links.some(i=>learned.has(i));
          b.dataset.state=known?'known':near?'near':'far';
          b.tabIndex=n.id===id?0:-1;
          b.setAttribute('aria-pressed',n.id===id);
          b.title=n.name+' · '+(known?'습득 완료':near?'연결됨':'미연결');
          b.setAttribute('aria-label',b.title);
        });
        for(const {line,a,b} of edges){
          const count=Number(learned.has(a))+Number(learned.has(b));
          line.dataset.state=['far','near','known'][count];
        }
        if(focus)center(graph[id]);
      },
      destroy(){
        observer.disconnect();
        cancelAnimationFrame(frame);
        viewport.remove();
        tools.remove();
      }
    };
  };
})();
