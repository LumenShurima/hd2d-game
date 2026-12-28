'use strict';
// One spring-loaded target per clearing. All distances scale with the 64 px actor.
function createPractice(scene,actor,free){
  const T=THREE,size=actor.scale.y,px=size/64;
  const dx=[0,1,0,-1],dz=[1,0,-1,0];
  function texture(id){
    const map=new T.CanvasTexture(CombatArt.effect(id));
    map.colorSpace=T.SRGBColorSpace;
    map.magFilter=map.minFilter=T.NearestFilter;
    map.generateMipmaps=false;
    return map;
  }
  const dummy=texture('dummy');
  const target=new T.Sprite(new T.SpriteMaterial({map:dummy,alphaTest:.5,transparent:false}));
  target.center.y=0;
  target.scale.set(dummy.image.width*px,dummy.image.height*px,1);
  const shadow=new T.Mesh(new T.CircleGeometry(1,20),new T.MeshBasicMaterial({
    color:0x182232,transparent:true,opacity:.45,depthWrite:false
  }));
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(15*px,8*px,1);
  scene.add(target,shadow);

  // Sprites point east in texture space and turn with the shot.
  const missiles={bow:texture('bow'),crossbow:texture('crossbow'),cast:texture('cast')};
  const flash=texture('flash');
  const shots=[],events=[];
  const spark=new T.Sprite(new T.SpriteMaterial({map:flash,depthWrite:false}));
  const ring=texture('ring');
  const warning=new T.Sprite(new T.SpriteMaterial({map:ring,depthWrite:false}));
  scene.add(spark,warning);
  let recoil,shake,glint,lean,push=null;
  function reset(x,z){
    // Editor previews have no fixed clearing. Keep shots available there.
    target.visible=shadow.visible=x!=null;
    if(target.visible){
      const tx=x+size*1.1;
      target.position.set(tx,.026,z);shadow.position.set(tx,.012,z);
    }
    Object.assign(target.material,{rotation:0,opacity:1,alphaTest:.5,transparent:false,depthWrite:true});
    for(const shot of shots)shot.visible=false;
    events.length=0;recoil=shake=glint=lean=0;
    warning.visible=spark.visible=false;
    push=null;
  }
  function burst(pos,color){
    spark.position.copy(pos);
    spark.position.y+=22*px;
    spark.position.z+=.12*size;
    spark.material.color.set(color);
    glint=.22;
  }
  function hit(dir,melee,options={}){
    events.push(options.power?{type:'hit',power:options.power}:'hit');
    burst(target.position,0xffef89);
    shake=.36;lean=dx[dir]||.45;
    if(melee&&!recoil)recoil=.8;
  }
  function strike(kind,dir){
    const p=actor.position,q=target.position;
    const x=q.x-p.x,z=q.z-p.z;
    const along=x*dx[dir]+z*dz[dir],across=Math.abs(z*dx[dir]-x*dz[dir]);
    const map=missiles[kind];
    if(!map){
      const reach=kind==='thrust'?1.44:1.14;
      if(target.visible&&along>=0&&along<=reach*size&&across<(.28+Math.min(.22,along/size*.4))*size)hit(dir,true);
      return;
    }
    let shot=shots.find(s=>!s.visible);
    if(!shot){
      shot=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}));
      shots.push(shot);scene.add(shot);
    }
    shot.visible=true;
    shot.material.map=map;
    shot.material.rotation=(dir-1)*Math.PI/2;
    shot.scale.set(map.image.width*px,map.image.height*px,1);
    shot.position.copy(p);
    const release={bow:[30,5.5],crossbow:[21,7],cast:[33,5]}[kind];
    shot.position.y+=release[0]*px;
    shot.userData={dir,along,across,distance:0,speed:release[1]};
  }
  function areaStrike(point,radius,options={}){
    if(!point||![point.x,point.z,radius].every(Number.isFinite)||radius<=0)return false;
    if(!target.visible||Math.hypot(target.position.x-point.x,target.position.z-point.z)>radius+size*.18)return false;
    hit(target.position.x>=actor.position.x?1:3,false,options);
    if(Number.isFinite(options.push)&&options.push>0){
      let x=target.position.x-point.x,z=target.position.z-point.z;
      if(Math.hypot(x,z)<.1){x=target.position.x-actor.position.x;z=target.position.z-actor.position.z;}
      const length=Math.hypot(x,z)||1;
      push={x:x/length,z:z/length,left:options.push};
    }
    return true;
  }
  function update(dt,guardDir){
    const p=actor.position,q=target.position;
    if(push){
      const amount=Math.min(push.left,dt*7),nx=q.x+push.x*amount,nz=q.z+push.z*amount;
      if(!free||free(nx,nz)){q.x=nx;q.z=nz;shadow.position.x=nx;shadow.position.z=nz;}
      else push.left=0;
      push.left-=amount;if(push.left<=0)push=null;
    }
    // Leave the player and their weapon readable when aiming from behind the post.
    if(target.visible){
      const cover=Math.abs(q.x-p.x)<.4*size&&q.z>=p.z&&q.z-p.z<1.7*size;
      const mat=target.material;
      mat.opacity+=((cover ? .34 : 1)-mat.opacity)*Math.min(1,dt*15);
      mat.transparent=mat.opacity<.99;mat.depthWrite=!mat.transparent;
      mat.alphaTest=.5*mat.opacity;
    }
    for(const shot of shots)if(shot.visible){
      const flight=shot.userData;
      const {dir,along,across,distance,speed}=flight;
      const amount=(distance===0 ? .24 : 0)+dt*speed;
      const step=Math.min(amount,5-distance)*size;
      const pos=shot.position;
      // Sample the entire flight segment, including the weapon-to-tip gap.
      const count=free?Math.ceil(step/.2):1;
      for(let i=0;i<count;i++){
        pos.x+=dx[dir]*step/count;pos.z+=dz[dir]*step/count;
        flight.distance+=step/count/size;
        if(free&&!free(pos.x,pos.z)){shot.visible=false;break;}
        if(target.visible&&along>=0&&across<.29*size&&flight.distance*size>=along){
          shot.visible=false;hit(dir,false);break;
        }
      }
      if(distance+amount>=5)shot.visible=false;
      shot.material.opacity=Math.min(1,Math.max(0,5-flight.distance));
    }
    if(recoil>0){
      recoil=Math.max(0,recoil-dt);
      const distance=Math.hypot(q.x-p.x,q.z-p.z);
      if(recoil>0&&recoil<.14&&distance<size*1.27){
        burst(q,0xff943f);
        spark.position.x+=(p.x-q.x)*(1-recoil/.14);
        spark.position.z+=(p.z-q.z)*(1-recoil/.14);
      }
      if(!recoil&&distance<size*1.27){
        const facing=guardDir==null?0:(q.x-p.x)*dx[guardDir]+(q.z-p.z)*dz[guardDir];
        const block=facing>=distance*.7&&facing>0;
        events.push(block?'block':'bump');
        burst(p,block?0x70e8ff:0xff843f);
        shake=.24;lean=Math.sign(q.x-p.x)||.45;
      }
    }
    warning.visible=recoil>0&&recoil<.52;
    if(warning.visible){
      warning.position.set(q.x,q.y+22*px,q.z+size*.09);
      warning.scale.setScalar(px*(18+44*recoil));
      warning.material.opacity=1-recoil;
    }
    shake=Math.max(0,shake-dt);
    target.material.rotation=-lean*shake*.7*Math.sin(25*shake);
    glint=Math.max(0,glint-dt);
    spark.visible=glint>0;
    if(spark.visible){
      spark.scale.setScalar(size*(.62-glint*1.8));
      spark.material.opacity=Math.min(1,glint*10);
    }
    return events.shift();
  }
  return {reset,strike,areaStrike,update,get target(){return target.visible?{x:target.position.x,y:target.position.y,z:target.position.z}:null}};
}
