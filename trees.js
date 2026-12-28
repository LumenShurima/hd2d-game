'use strict';
// Reader for our single-primitive GLBs with packed float attributes and one PNG.
const Grove=(()=>{
  const T=THREE;
  async function load(name){
    const response=await fetch('assets/'+name+'.glb');
    if(!response.ok)throw Error('Missing model '+name);
    const data=await response.arrayBuffer(),size=new DataView(data).getUint32(12,true);
    const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,size)));
    function view(i,type){
      const v=gltf.bufferViews[i];
      return new type(data,28+size+v.byteOffset,v.byteLength/type.BYTES_PER_ELEMENT);
    }
    const geom=new T.BufferGeometry();
    for(const [i,attr] of ['position','normal','uv'].entries()){
      geom.setAttribute(attr,new T.Float32BufferAttribute(view(i,Float32Array),i===2?2:3));
    }
    geom.setIndex(Array.from(view(3,Uint16Array)));
    const src=URL.createObjectURL(new Blob([view(4,Uint8Array)],{type:'image/png'}));
    try{
      const map=await new T.TextureLoader().loadAsync(src);
      map.flipY=false;map.colorSpace=T.SRGBColorSpace;
      map.magFilter=map.minFilter=T.NearestFilter;map.generateMipmaps=false;
      const material=new T.MeshLambertMaterial({map,side:T.DoubleSide});
      if(gltf.materials[0].alphaMode==='MASK')material.alphaTest=gltf.materials[0].alphaCutoff;
      return {geom,material};
    }finally{URL.revokeObjectURL(src)}
  }
  async function models(){
    const [oak,pine]=await Promise.all([load('oak'),load('pine')]);
    return {oak,pine};
  }
  function plant(scene,models,layout){
    const pose=new T.Object3D();
    for(const [name,{geom,material}] of Object.entries(models)){
      const group=layout.filter(a=>a[0]===name);
      if(!group.length)continue;
      const batch=new T.InstancedMesh(geom,material,group.length);
      batch.castShadow=batch.receiveShadow=true;
      group.forEach(([,x,z,s,yaw],i)=>{
        pose.position.set(x,0,z);pose.rotation.y=yaw;pose.scale.setScalar(s);
        pose.updateMatrix();batch.setMatrixAt(i,pose.matrix);
      });
      scene.add(batch);
    }
  }
  async function forest(scene,renderer,sun,floor){
    const assets=await models();
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    sun.position.set(8,13,6);sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-14,right:14,bottom:-13,top:13,near:.5,far:44});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.normalBias=.026;sun.shadow.bias=-.0003;
    const map=floor.material.map;
    floor.material.dispose();
    floor.material=new T.MeshLambertMaterial({map});
    floor.receiveShadow=true;
    plant(scene,assets,[
      ['oak',-1.71,-4.15,.8,.21],['pine',1.81,-4.25,.76,1.8],
      ['pine',-5.4,-4.25,1.05,.86],['oak',5.75,-3.98,1.15,2.4],
      ['pine',-7.2,-.68,1.12,2.2],['oak',7.75,-.45,1.42,.44],
      ['oak',-8.4,2.95,1.6,3.7],['pine',8.45,3.15,1.36,4.1],
      ['pine',-3.53,-7.65,.98,4.6],['oak',3.74,-7.5,.88,2.5]
    ]);
  }
  return {models,plant,forest,load};
})();
