'use strict';
// Fixed-camera scenery: each mesh bends toward the lens and anchors at its roots.
async function buildWoodland(scene,renderer,camera,sun,floor){
  const T=THREE;
  const names=['oak','fir','fern','rock','log','flowers'];
  const sources=await Promise.all(names.map(id=>Grove.load('woodland-'+id)));
  const models=Object.fromEntries(names.map((id,i)=>[id,sources[i]]));
  const layout=[
    ['oak',-2.95,-4.7,1.02,.12],['fir',2.83,-4.82,.99,-.13],
    ['fir',-5.65,-3.85,1.24,.2],['oak',5.34,-3.35,1.12,-.14],
    ['oak',-7.45,-.32,1.55,.22],['fir',7.14,-.83,1.4,-.25],
    ['fir',-8.85,3.55,1.44,.3],['oak',9.88,3.84,1.55,-.28],
    ['fir',-1.62,-7.8,.72,.22],['oak',1.54,-8.19,.66,-.17],
    ['fir',4.32,-7.57,.86,-.24],['oak',-5.45,-7.95,.82,.13],
    ['flowers',-3.64,-3.73,.88,.12],['fern',-2.22,-4.01,.83,.16],
    ['log',-1.51,-5.41,.78,.23],['rock',-4.83,-3.2,.96,.04],
    ['rock',2.33,-4.03,.92,-.22],['flowers',3.65,-3.59,1.05,.11],
    ['fern',1.32,-4.45,.84,-.14],['fern',4.92,-2.81,1.1,.22],
    ['flowers',-.26,-7.64,.71,.08],['fern',.83,-7.14,.64,.23],
    ['fern',-1.36,-8.45,.94,-.12],['rock',2.48,-8.41,.93,.1],
    ['flowers',-2.97,-6.65,1.35,.19],['log',4.38,-6.12,1.2,.04],
    ['log',5.91,-2.55,.83,-.23],['flowers',-5.53,-2.64,.83,-.26],
    ['fern',-7.02,-.75,1.05,.17],['rock',7.1,-.61,.93,.22],
    ['flowers',6.98,.94,.93,.26],['rock',-7.18,1.79,1.23,.19],
    ['log',-5.73,3.46,1.14,-.29],['flowers',5.33,3.8,1.07,.01],
    ['fern',-4.15,4.1,1.22,.13],['rock',3.82,4.25,1.23,.3],
    ['flowers',-2.3,5.22,1.18,.21],['fern',2.29,5.1,1.39,-.12],
  ];
  for(const side of [-1,1])for(let i=0;i<6;i++){
    layout.push([i%2?'fir':'oak',side*(7.2+i*2.15),-7.1+i%3*.46,.92+(i%3)*.17,-side*.27]);
    layout.push([i%2?'flowers':'fern',side*(7.8+i*2),-3.12,.96,-side*.23]);
  }
  // Keep the painted highlights. Only the ground uses direct Lambert lighting.
  for(const asset of sources){
    const {map,alphaTest}=asset.material;
    asset.material.dispose();
    asset.material=new T.MeshBasicMaterial({map,alphaTest,side:T.DoubleSide});
  }
  Grove.plant(scene,models,layout);
  scene.fog=new T.Fog(0xffefbd,13.65,27);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  sun.position.set(-9,14,-7);sun.castShadow=true;sun.intensity=1.88;
  Object.assign(sun.shadow.camera,{left:-13,right:13,top:12,bottom:-12,near:1,far:40});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00035;
  const ground=floor.material.map;floor.material.dispose();
  floor.material=new T.MeshLambertMaterial({map:ground,color:0xe9e4cf});
  floor.receiveShadow=true;
  // Feathered occlusion at the foot of the cutouts.
  const contact=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
      void main(){gl_FragColor=vec4(.012,.027,.019,.72*(1.-smoothstep(.04,.5,length(st-.5))));}`
  }),layout.length);
  const pose=new T.Object3D();
  layout.forEach(([id,x,z,s,yaw],i)=>{
    pose.rotation.set(-Math.PI/2,yaw,0,'YXZ');pose.position.set(x,.008,z);
    pose.scale.set((id==='fir'?2.05:2.7)*s,(id==='fir'||id==='oak'?1.07:.85)*s,1);
    pose.updateMatrix();contact.setMatrixAt(i,pose.matrix);
  });
  scene.add(contact);

  // Moving silhouette uses the active animation cell without refreshing the forest shadow map.
  let cast;
  function avatarShadow(player){
    if(!cast){
      cast=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
        map:player.material.map,side:T.DoubleSide,transparent:true,
        color:0x231d33,opacity:.36,depthWrite:false,alphaTest:.09
      }));
      cast.matrixAutoUpdate=false;scene.add(cast);
    }
    cast.material.map=player.material.map;
    const stretch=player.scale.y/Math.max(8,sun.position.y);
    const u=-sun.position.x*stretch,v=-sun.position.z*stretch,foot=.5-player.center.y;
    cast.material.opacity=.36-.23*fx.uniforms.dusk.value;
    cast.matrix.set(player.scale.x,u,0,player.position.x+foot*u,
      0,0,1,.009,0,v,0,player.position.z+foot*v,0,0,0,1);
    cast.matrixWorldNeedsUpdate=true;
  }

  // Camera depth keeps the character sharp as the player walks toward the lens.
  const rt=new T.WebGLRenderTarget(1,1);rt.depthTexture=new T.DepthTexture(1,1);
  const post=new T.Scene(),quad=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const texel=new T.Vector2(),focus={value:10};
  const fx=new T.ShaderMaterial({
    uniforms:{frame:{value:rt.texture},depth:{value:rt.depthTexture},texel:{value:texel},focus},
    vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform vec2 texel,arc;
      uniform float dusk;
      uniform vec3 orb;
      uniform sampler2D frame,depth;
      uniform float focus;
      varying vec2 st;
      void main(){
        float d=6./(60.-59.9*texture2D(depth,st).r);
        vec3 c=texture2D(frame,st).rgb;
        float blur=d<focus?smoothstep(1.95,5.2,focus-d):smoothstep(4.4,11.,d-focus);
        float radius=blur*min(5.,.006/texel.y);
        if(radius>.35){
          vec3 sum=c*2.;
          for(int i=0;i<9;i++){
            float a=float(i)*2.39996;
            vec2 delta=vec2(cos(a),sin(a))*sqrt((float(i)+1.)/9.);
            sum+=texture2D(frame,st+texel*delta*radius).rgb;
          }
          c=sum/11.;
        }
        vec2 p=st-.5;
        float light=exp(-3.8*length(st-arc));
        c=c*vec3(1.06,1.,.96)+vec3(.002,.004,.009);
        c+=orb*mix(.33,.09,dusk)*light*smoothstep(focus-.5,focus+5.,d);
        c*=1.-.48*smoothstep(.08,.5,dot(p,p));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),fx));
  return {
    bindSky(uniforms){Object.assign(fx.uniforms,uniforms)},
    resize(w,h){rt.setSize(w,h);texel.set(1/w,1/h)},
    render(player){
      avatarShadow(player);
      focus.value=player.position.distanceTo(camera.position);
      renderer.setRenderTarget(rt);renderer.render(scene,camera);
      renderer.setRenderTarget(null);renderer.render(post,quad);
    }
  };
}
