import * as THREE from 'three';

export const Mt=(c,o={})=>new THREE.MeshStandardMaterial({color:c,metalness:.85,roughness:.32,...o});
export const MAT={gear:()=>Mt(0xc9d0d6),shaft:()=>Mt(0xaab3bb,{roughness:.22}),drum:()=>Mt(0x8d969f,{transparent:true,opacity:.36,side:THREE.DoubleSide,depthWrite:false}),
  bdrum:()=>Mt(0x5f6f80,{transparent:true,opacity:.42,side:THREE.DoubleSide,depthWrite:false}),
  steel:()=>Mt(0xd6dbe0,{roughness:.25}),fric:()=>Mt(0x6b4a2f,{metalness:.1,roughness:.85}),piston:()=>Mt(0x7f8a95),dark:()=>Mt(0x4a525a,{roughness:.5}),
  imp:()=>Mt(0xb85a3c,{side:THREE.DoubleSide}),tur:()=>Mt(0x4f7bb0,{side:THREE.DoubleSide}),sta:()=>Mt(0x5d9a6a),cover:()=>Mt(0x9aa2aa,{side:THREE.DoubleSide}),
  sun:()=>Mt(0xd9c27a),carrier:()=>Mt(0x9aa7b4,{transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide}),ring:()=>Mt(0xb9c3cc)};
