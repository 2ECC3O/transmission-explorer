// Gearboxes for the car page. Ratios and final drives are the explorer models' own (tests/smoke.mjs checks they match).
// fd: final drive. eff: mechanical efficiency. type: step | cvt | ev.
export const GBOX={
  honda5:{name:'Honda 5-speed automatic',type:'step',fd:4.4375,eff:.9,r:[2.652,1.517,1.037,.738,.566]},
  aisin8:{name:'Aisin 8-speed (Volvo)',type:'step',fd:3.3333,eff:.92,r:[5.241,3.027,1.949,1.456,1.221,1,.808,.672]},
  zf8:{name:'ZF 8HP',type:'step',fd:2.81,eff:.93,r:[4.714,3.143,2.106,1.667,1.285,1,.839,.667]},
  zf9:{name:'ZF 9HP',type:'step',fd:4.3333,eff:.92,r:[4.7,2.842,1.909,1.382,1,.808,.699,.58,.479]},
  f10:{name:'Ford 10R80',type:'step',fd:3.55,eff:.92,r:[4.69,2.984,2.145,1.768,1.519,1.275,1,.854,.69,.636]},
  pdk7:{name:'Porsche 7-speed PDK',type:'step',fd:3.44,eff:.95,r:[3.913,2.29,1.579,1.182,.94,.792,.621]},
  cvt:{name:'Belt CVT (2.53 to 0.41)',type:'cvt',fd:5,eff:.88,r:[2.53,.41]},
  ev:{name:'Single-speed reduction (EV, with battery)',type:'ev',fd:9,eff:.97,r:[1]},
  ehev:{name:'Hybrid: Honda e:HEV style',type:'hyb',sys:'ehev',fd:1,eff:.95,r:[1]},
  ths:{name:'Hybrid: Toyota e-CVT style',type:'hyb',sys:'ths',fd:1,eff:.96,r:[1]},
  etech:{name:'Hybrid: Renault E-Tech style',type:'hyb',sys:'etech',fd:1,eff:.95,r:[1]}
};
