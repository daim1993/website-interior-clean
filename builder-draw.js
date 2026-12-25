/* Elevé builder: draws a floor onto any 2D canvas (screen, thumbnails, PDF, PNG, the 3D floor). */
window.EleveDraw=(function(){
"use strict";
var C=window.EleveCore,M=C.M,WT=C.WT;
var TH={
  render:{desk:"#dfe1e6",sheet:"#fbfbfc",grid:"rgba(23,24,27,.055)",grid2:"rgba(23,24,27,.11)",ink:"#1b1c20",line:"#4b4e56",thin:"#6b6f78",dim:"#6b6f78",name:"#17181b",ghost:"rgba(23,24,27,.16)",sel:"#1f5fd0",guide:"#d13d6d",room:"#f1f2f4",fill:1},
  paper:{desk:"#e4e6ea",sheet:"#fff",grid:"rgba(23,24,27,.05)",grid2:"rgba(23,24,27,.11)",ink:"#17181b",line:"#2f3238",thin:"#6b6f78",dim:"#4a4d55",name:"#17181b",ghost:"rgba(23,24,27,.16)",sel:"#1f5fd0",guide:"#d13d6d",room:"#fff"},
  blue:{desk:"#0d1846",sheet:"#14246b",grid:"rgba(255,255,255,.06)",grid2:"rgba(255,255,255,.14)",ink:"#eef2ff",line:"#c7d3fb",thin:"#a9b9ef",dim:"#bcd3f7",name:"#fff",ghost:"rgba(255,255,255,.2)",sel:"#ffd166",guide:"#ff9ec4",room:"rgba(255,255,255,.04)"}
};
var WOOD=["#d9c2a0","#94694a","#d8d5cf","#c3c7cd","#e0d7c8","#c4c2be"], FLOOR={oak:["#e9dcc6","#d9c8ac"],walnut:["#b8967a","#a27f63"],stone:["#e3e1dc","#cfccc5"],tile:["#e8ecee","#cdd4d8"],carpet:["#dcd9d6","#d0ccc8"],concrete:["#d8d9da","#cccdcf"]};
function wood(spec){ return WOOD[(spec&&spec.mat)||0]; }
function kind(t){ if(/Sofa|Armchair/.test(t))return "fab"; if(/bed|Bed/.test(t))return "bed"; if(/Plant/.test(t))return "plant"; if(/Rug/.test(t))return "rug"; if(/Sink|Bath|Shower|Toilet|Basin|Fridge|Stove|Printer|Whiteboard|vent|grille|light|Socket|Switch|point|drain/.test(t))return "white"; if(/Machine|Conveyor|Forklift|Control|Office chair|Filing/.test(t))return "metal"; return "wood"; }
var BASE={fab:"#c9ccd1",bed:"#f7f6f3",plant:"#8fa98c",rug:"#dfdcd6",white:"#fcfdfd",metal:"#c2c6cc"};
function tint(it,spec){ return it.tone||(kind(it.type)==="wood"?wood(spec):BASE[kind(it.type)]); }
function rr(c,x,y,w,h,r){ r=Math.min(r,w/2,h/2); c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
/* one piece of furniture, back at the top */
function symbol(c,it,t,spec){
  var w=it.w,h=it.h,x=-w/2,y=-h/2,ty=it.type,F=t.fill,col=tint(it,spec),lt="rgba(255,255,255,.55)",i;
  c.lineWidth=.9; c.strokeStyle=t.line;
  function B(a,b,p,q,r,f){ rr(c,a,b,p,q,r==null?2:r); if(F){ c.fillStyle=f||col; c.fill(); } c.stroke(); }
  function L(a,b,p,q){ c.beginPath(); c.moveTo(a,b); c.lineTo(p,q); c.stroke(); }
  function O(a,b,r,f){ c.beginPath(); c.arc(a,b,r,0,6.2832); if(F&&f!==0){ c.fillStyle=f||col; c.fill(); } c.stroke(); }
  if(F&&!C.FLAT[ty]){ c.save(); c.shadowColor="rgba(23,24,27,.26)"; c.shadowBlur=7; c.shadowOffsetX=1.5; c.shadowOffsetY=2.5; c.fillStyle=col; if(ty==="Plant"||ty==="Basin"){ c.beginPath(); c.arc(0,0,Math.min(w,h)*.44,0,7); c.fill(); } else { rr(c,x,y,w,h,2); c.fill(); } c.restore(); }
  if(/^Sofa|^Armchair/.test(ty)){ var a=ty==="Armchair"?6:8,n=ty==="Sofa"?3:ty==="Sofa 2-seat"?2:1,cw=(w-a*2)/n; B(x,y,w,h,4); B(x,y+h*.24,a,h*.76,3); B(x+w-a,y+h*.24,a,h*.76,3); B(x,y,w,h*.27,4); for(i=0;i<n;i++) B(x+a+cw*i+.6,y+h*.27,cw-1.2,h*.7,3,lt); }
  else if(/bed$/i.test(ty)){ var two=ty!=="Single bed",pw=two?w/2-8:w-12; B(x,y,w,h,3); B(x,y,w,5,1,wood(spec)); B(x+4,y+9,pw+(two?0:4),17,4,"#fff"); if(two) B(x+w-4-pw,y+9,pw,17,4,"#fff"); B(x,y+h*.34,w,h*.66,3,it.tone||"#e4e2de"); L(x,y+h*.42,x+w,y+h*.42); }
  else if(/^Dining|^Table$|^Coffee|^Meeting/.test(ty)){ B(x,y,w,h,ty==="Meeting table"?h*.3:3); if(F){ c.save(); c.globalAlpha=.25; L(x+5,y+h*.35,x+w-8,y+h*.35); L(x+9,y+h*.65,x+w-5,y+h*.65); c.restore(); } }
  else if(ty==="Chair"||ty==="Office chair"){ if(ty==="Office chair"){ O(0,1,Math.min(w,h)*.42); B(x+3,y,w-6,5,2); } else { B(x+1,y+3,w-2,h-4,3); B(x+1,y,w-2,4.5,2); } }
  else if(ty==="TV unit"){ B(x,y,w,h); B(x+w*.14,y+3,w*.72,3.5,1,"#26282d"); }
  else if(ty==="Rug"){ B(x,y,w,h,1); c.globalAlpha=.45; rr(c,x+5,y+5,w-10,h-10,1); c.stroke(); c.globalAlpha=1; }
  else if(ty==="Plant"){ for(i=0;i<7;i++){ c.save(); c.rotate(i*.8976); c.beginPath(); c.ellipse(0,-Math.min(w,h)*.25,w*.13,h*.25,0,0,7); if(F){ c.fillStyle=i%2?"#9db59a":"#7f9c7d"; c.fill(); } c.stroke(); c.restore(); } O(0,0,w*.1); }
  else if(ty==="Wardrobe"){ B(x,y,w,h); L(x+3,y+h*.5,x+w-3,y+h*.5); for(i=0;i<w/7-1;i++) L(x+6+i*7,y+h*.24,x+7.5+i*7,y+h*.76); }
  else if(ty==="Bookshelf"||ty==="Shelving"){ B(x,y,w,h); for(i=1;i<Math.round(w/14);i++) L(x+w*i/Math.round(w/14),y,x+w*i/Math.round(w/14),y+h); }
  else if(ty==="Nightstand"){ B(x,y,w,h); O(0,0,Math.min(w,h)*.24,"#fff"); }
  else if(ty==="Desk"||ty==="Office desk"){ B(x,y,w,h); B(-13,y+4,26,4,1,"#26282d"); B(-10,y+13,20,7,1,"#fff"); }
  else if(ty==="Counter"||ty==="Base cabinet"||ty==="Reception"){ B(x,y,w,h,1); c.globalAlpha=.5; L(x,y+h-4,x+w,y+h-4); c.globalAlpha=1; }
  else if(ty==="Wall cabinet"){ c.setLineDash([4,3]); rr(c,x,y,w,h,1); c.stroke(); L(x,y,x+w,y+h); c.setLineDash([]); }
  else if(ty==="Island"){ B(x,y,w,h,2); B(x+3,y+3,w-6,h-6,1,lt); }
  else if(ty==="Fridge"){ B(x,y,w,h); L(x,y+h-5,x+w,y+h-5); L(x+w*.2,y+h-2.5,x+w*.45,y+h-2.5); }
  else if(ty==="Stove"){ B(x,y,w,h,2,"#33363c"); if(F) c.strokeStyle="#aeb2ba"; [[-.24,-.22],[.24,-.22],[-.24,.24],[.24,.24]].forEach(function(p,k){ O(p[0]*w,p[1]*h,Math.min(w,h)*(k%3?.14:.18),0); }); c.strokeStyle=t.line; }
  else if(ty==="Sink"||ty==="Basin"){ if(ty==="Sink"){ B(x,y,w,h,3); B(x+4,y+6,w-8,h-10,5,"#e6eaed"); } else { B(x,y,w,h,3); c.beginPath(); c.ellipse(0,2,w*.36,h*.32,0,0,7); if(F){c.fillStyle="#e6eaed";c.fill();} c.stroke(); } L(0,y+2,0,y+8); }
  else if(ty==="Bathtub"){ B(x,y,w,h,4); B(x+4,y+4,w-8,h-8,h*.34,"#e9eef1"); O(x+w*.86,0,1.8,0); }
  else if(ty==="Shower"){ B(x,y,w,h,1); B(x+3,y+3,w-6,h-6,1,"#e9eef1"); L(x+3,y+3,x+w-3,y+h-3); L(x+w-3,y+3,x+3,y+h-3); O(0,0,3,"#fff"); }
  else if(ty==="Toilet"){ B(x+1,y,w-2,h*.28,2); c.beginPath(); c.ellipse(0,y+h*.63,w*.44,h*.36,0,0,7); if(F){c.fillStyle="#fff";c.fill();} c.stroke(); c.beginPath(); c.ellipse(0,y+h*.65,w*.28,h*.24,0,0,7); c.stroke(); }
  else if(ty==="Stairs"){ B(x,y,w,h,0); for(i=1;i<9;i++) L(x,y+h*i/9,x+w,y+h*i/9); L(0,y+h-8,0,y+8); L(0,y+8,-5,y+16); L(0,y+8,5,y+16); }
  else if(ty==="Ceiling light"||ty==="Downlight"){ O(0,0,w*.44,"#fff6d8"); L(-w*.3,0,w*.3,0); L(0,-h*.3,0,h*.3); }
  else if(ty==="Wall light"){ c.beginPath(); c.arc(0,y,w*.46,0,Math.PI); c.closePath(); if(F){c.fillStyle="#fff6d8";c.fill();} c.stroke(); }
  else if(/vent|grille/.test(ty)){ B(x,y,w,h,1); for(i=1;i<5;i++) L(x+w*i/5,y+2,x+w*i/5,y+h-2); }
  else if(ty==="Socket"||ty==="Data point"||ty==="Floor drain"){ O(0,0,w*.42); L(-w*.2,0,w*.2,0); if(ty!=="Socket") L(0,-h*.2,0,h*.2); }
  else if(ty==="Switch"){ B(x+1,y+1,w-2,h-2,1); L(-1.5,2,1.5,-2); }
  else if(ty==="Conveyor"){ B(x,y,w,h,1); for(i=1;i<10;i++) L(x+w*i/10,y+3,x+w*i/10,y+h-3); }
  else if(ty==="Storage rack"||ty==="Pallet"){ B(x,y,w,h,1); for(i=1;i<5;i++) L(x+w*i/5,y,x+w*i/5,y+h); L(x,0,x+w,0); }
  else if(ty==="Cubicle"){ B(x,y,w,h,1,lt); B(x+3,y+3,w-6,h*.36); B(x+3,y+3,w*.32,h-6); }
  else if(ty==="Machine"){ B(x,y,w,h); O(0,0,Math.min(w,h)*.3,"#e6e8eb"); }
  else if(ty==="Forklift"){ B(x+4,y+h*.42,w-8,h*.56,4); L(x+w*.28,y,x+w*.28,y+h*.42); L(x+w*.72,y,x+w*.72,y+h*.42); B(x+12,y+h*.55,w-24,h*.22); }
  else { B(x,y,w,h); rr(c,x+4,y+4,Math.max(2,w-8),Math.max(2,h-8),1); c.stroke(); }
}
function path(c,p){ c.beginPath(); p.forEach(function(v,i){ i?c.lineTo(v.x,v.y):c.moveTo(v.x,v.y); }); c.closePath(); }
function item(c,it,t,spec){ c.save(); c.translate(it.x,it.y); c.rotate(it.ang||0); if(it.flipH||it.flipV) c.scale(it.flipH?-1:1,it.flipV?-1:1); symbol(c,it,t,spec); c.restore(); }
function finish(c,r,t){ var p=C.roomPts(r),b=C.bboxPts(p),f=t.fill&&FLOOR[r.finish],i,j; path(c,p); c.fillStyle=f?f[0]:t.room; c.fill(); if(!f) return; if(b.w*b.h>6e6) return; c.save(); path(c,p); c.clip(); c.strokeStyle=f[1]; c.lineWidth=.6; c.beginPath();
  if(r.finish==="oak"||r.finish==="walnut"){ for(j=0,i=b.t;i<b.b;i+=9,j++){ c.moveTo(b.l,i); c.lineTo(b.r,i); for(var x=b.l+(j%3)*31;x<b.r;x+=93){ c.moveTo(x,i); c.lineTo(x,i+9); } } }
  else if(r.finish==="tile"||r.finish==="stone"){ var s=r.finish==="tile"?20:40; for(i=b.l;i<b.r;i+=s){ c.moveTo(i,b.t); c.lineTo(i,b.b); } for(i=b.t;i<b.b;i+=s){ c.moveTo(b.l,i); c.lineTo(b.r,i); } } c.stroke(); c.restore(); }
function opening(c,o,t,sheet){ var L=o.len; c.save(); c.translate(o.x,o.y); c.rotate(o.ang||0); c.fillStyle=sheet; c.fillRect(-L/2,-WT/2-.8,L,WT+1.6); c.strokeStyle=t.ink; c.lineWidth=1.1;
  if(o.kind==="window"){ c.strokeRect(-L/2,-WT/2,L,WT); c.beginPath(); c.moveTo(-L/2,0); c.lineTo(L/2,0); c.stroke(); }
  else if(o.kind==="door"){ var d=o.dir||0,right=d===1||d===3,down=d>=2,hx=right?L/2:-L/2,leaf=down?C.HALF:-C.HALF,wall=right?Math.PI:0; c.lineWidth=2.2; c.beginPath(); c.moveTo(hx,0); c.lineTo(hx,down?L:-L); c.stroke(); c.lineWidth=.7; c.strokeStyle=t.thin; c.beginPath(); c.arc(hx,0,L,leaf,right&&!down?-Math.PI:wall,(right!==down)?true:false); c.stroke(); }
  c.strokeStyle=t.ink; c.lineWidth=1.1; c.beginPath(); c.moveTo(-L/2,-WT/2); c.lineTo(-L/2,WT/2); c.moveTo(L/2,-WT/2); c.lineTo(L/2,WT/2); c.stroke(); c.restore(); }
function balcony(c,b,t){ var x=b.x-b.w/2,y=b.y-b.h/2; c.fillStyle=t.fill?"#e6e8eb":t.room; c.fillRect(x,y,b.w,b.h); c.strokeStyle=t.ink; c.lineWidth=1.4; c.strokeRect(x,y,b.w,b.h); c.lineWidth=.7; c.strokeRect(x+5,y+5,b.w-10,b.h-10); }
function stairs(c,s,t){ var x=s.x-s.w/2,y=s.y-s.h/2,hz=s.w>=s.h,run=hz?s.w:s.h,n=Math.max(3,Math.round(run/14)),i; c.fillStyle=t.fill?"#e9eaed":t.room; c.fillRect(x,y,s.w,s.h); c.strokeStyle=t.ink; c.lineWidth=1.4; c.strokeRect(x,y,s.w,s.h); c.lineWidth=.8; c.beginPath(); for(i=1;i<n;i++){ var d=run*i/n; if(hz){c.moveTo(x+d,y);c.lineTo(x+d,y+s.h);} else {c.moveTo(x,y+d);c.lineTo(x+s.w,y+d);} } var u=s.rot?-1:1,h=run/2-9; function P(a,b){ return hz?[s.x+a,s.y+b]:[s.x+b,s.y+a]; } [[-h*u,0,h*u,0],[h*u,0,h*u-8*u,-5],[h*u,0,h*u-8*u,5]].forEach(function(q){ var a=P(q[0],q[1]),b=P(q[2],q[3]); c.moveTo(a[0],a[1]); c.lineTo(b[0],b[1]); }); c.stroke(); }
/* whole floor. o: theme, spec, scale (screen px per world px), labels, dims, ghost (floor below), plain (no items) */
function floor(c,fl,o){ var t=TH[o.theme]||TH.render,s=o.scale||1,R=fl.rooms;
  if(o.ghost){ c.strokeStyle=t.ghost; c.lineWidth=2; c.setLineDash([4,5]); o.ghost.rooms.forEach(function(r){ path(c,C.roomPts(r)); c.stroke(); }); c.setLineDash([]); }
  (fl.balconies||[]).forEach(function(b){ balcony(c,b,t); }); R.forEach(function(r){ finish(c,r,t); }); (fl.stairs||[]).forEach(function(q){ stairs(c,q,t); });
  if(!o.plain){ fl.items.forEach(function(i){ if(i.type==="Rug") item(c,i,t,o.spec); }); fl.items.forEach(function(i){ if(i.type!=="Rug"&&!(C.FLAT[i.type])) item(c,i,t,o.spec); }); fl.items.forEach(function(i){ if(i.type!=="Rug"&&C.FLAT[i.type]) item(c,i,t,o.spec); }); }
  c.save(); c.strokeStyle=t.ink; c.lineWidth=WT; c.lineJoin="miter"; if(t.fill&&!o.fast){ c.shadowColor="rgba(23,24,27,.22)"; c.shadowBlur=9*s; c.shadowOffsetY=3*s; } R.forEach(function(r){ path(c,C.roomPts(r)); c.stroke(); }); c.restore();
  (fl.openings||[]).concat(fl.windows,fl.doors).forEach(function(q){ opening(c,q,t,t.fill?"#f1f2f4":t.sheet); });
  if(o.labels) R.forEach(function(r){ label(c,r,fl,t,s); });
  if(o.dims) dims(c,fl,t,s);
}
function label(c,r,fl,t,s){ var b=C.bbox(r),p=C.labelPoint(r),fs=Math.max(10,Math.min(15,b.w*s/9))/s; if(b.w*s<46||b.h*s<30) return; var its=C.itemsIn(fl,r).filter(function(i){return i.type!=="Rug";}); /* a quiet spot, away from furniture */
  c.font="600 "+fs+'px "Playfair Display",Georgia,serif'; var nm=r.name||"Room",tw=Math.max(c.measureText(nm).width,fs*3.2),best=null; [0,-.12,.12,-.24,.24,-.34,.34].forEach(function(dy){ [0,-.15,.15,-.28,.28].forEach(function(dx){ var x=p.x+dx*b.w,y=p.y+dy*b.h,k={x:x,y:y,w:tw+6,h:fs*2.6,ang:0}; if(!C.fits(r,k)) return; var q=its.filter(function(i){return C.overlap(i,k,0);}).length*10+Math.abs(dx)*3+Math.abs(dy)*3; if(!best||q<best.q) best={q:q,x:x,y:y}; }); }); var L=best||{x:p.x,y:p.y,q:1};
  if(L.q>=10){ c.fillStyle=t.fill?"rgba(251,251,252,.82)":t.sheet; c.fillRect(L.x-tw/2-4/s,L.y-fs*1.1,tw+8/s,fs*2.3); }
  c.textAlign="center"; c.textBaseline="middle"; c.fillStyle=t.name; c.fillText(nm,L.x,L.y-fs*.42); c.font="500 "+fs*.72+'px "JetBrains Mono",monospace'; c.fillStyle=t.thin; c.fillText(C.roomArea(r).toFixed(1)+" m²",L.x,L.y+fs*.62); }
function dimline(c,a,b,nx,ny,t,s,off){ var L=Math.hypot(b.x-a.x,b.y-a.y); if(L*s<34) return; var D=(off||13)/s,k=3.5/s,p={x:a.x+nx*D,y:a.y+ny*D},q={x:b.x+nx*D,y:b.y+ny*D}; c.strokeStyle=t.dim; c.lineWidth=.8/s; c.beginPath(); c.moveTo(p.x,p.y); c.lineTo(q.x,q.y); [p,q].forEach(function(v){ c.moveTo(v.x-nx*k,v.y-ny*k); c.lineTo(v.x+nx*k,v.y+ny*k); }); c.stroke(); var g=Math.atan2(b.y-a.y,b.x-a.x); if(g>C.HALF+.01||g<=-C.HALF+.01) g+=Math.PI; c.save(); c.translate((p.x+q.x)/2,(p.y+q.y)/2); c.rotate(g); var tx=(L/M).toFixed(2); c.font="500 "+10.5/s+'px "JetBrains Mono",monospace'; var w=c.measureText(tx).width; c.fillStyle=t.sheet; c.fillRect(-w/2-3/s,-6/s,w+6/s,12/s); c.fillStyle=t.dim; c.textAlign="center"; c.textBaseline="middle"; c.fillText(tx,0,.5/s); c.restore(); }
/* outside walls only, each length once */
function dims(c,fl,t,s){ fl.rooms.forEach(function(r){ C.walls(r).forEach(function(w){ var x=(w.a.x+w.b.x)/2-w.nx*12,y=(w.a.y+w.b.y)/2-w.ny*12; if(fl.rooms.some(function(q){return q!==r&&C.inRoom(q,x,y);})) return; dimline(c,w.a,w.b,-w.nx,-w.ny,t,s,17); }); }); }
function extent(fl){ var a=[]; C.each(fl,function(o){ var b=C.bbox(o); a.push({x:b.l,y:b.t},{x:b.r,y:b.b}); }); return a.length?C.bboxPts(a):null; }
/* a finished picture of one floor */
function image(fl,o){ var e=extent(fl)||{l:0,t:0,w:400,h:300},m=o.margin==null?46:o.margin,W=e.w+m*2,H=e.h+m*2,s=Math.min((o.max||2200)/Math.max(W,H),4),cv=document.createElement("canvas"); cv.width=Math.round(W*s); cv.height=Math.round(H*s); var c=cv.getContext("2d"),t=TH[o.theme]||TH.render; c.fillStyle=t.sheet; c.fillRect(0,0,cv.width,cv.height); c.setTransform(s,0,0,s,(m-e.l)*s,(m-e.t)*s); floor(c,fl,{theme:o.theme,spec:o.spec,scale:o.lineScale||Math.max(.8,1000/Math.max(W,H)),labels:o.labels!==false,dims:o.dims!==false}); return cv; }
function thumb(cv,type,spec){ var d=Math.min(2,window.devicePixelRatio||1),W=cv.clientWidth||110,H=cv.clientHeight||66,k=C.CAT[type],s=Math.min((W-14)/k.w,(H-12)/k.h,1.5); cv.width=W*d; cv.height=H*d; var c=cv.getContext("2d"); c.setTransform(d*s,0,0,d*s,W*d/2,H*d/2); symbol(c,{type:type,w:k.w,h:k.h},TH.render,spec); }
function layoutThumb(cv,fl,r,items,spec){ var d=2,W=cv.clientWidth||80,H=cv.clientHeight||68,b=C.bbox(r),s=Math.min((W-8)/b.w,(H-8)/b.h); cv.width=W*d; cv.height=H*d; var c=cv.getContext("2d"); c.setTransform(d*s,0,0,d*s,W*d/2-b.x*d*s,H*d/2-b.y*d*s); floor(c,{rooms:[r],items:items,doors:C.openingsOf(fl,r).filter(function(o){return o.o.kind==="door";}).map(function(o){return o.o;}),windows:C.openingsOf(fl,r).filter(function(o){return o.o.kind==="window";}).map(function(o){return o.o;}),openings:[]},{theme:"render",spec:spec,scale:s,fast:1}); }
return {TH:TH,WOOD:WOOD,FLOOR:FLOOR,floor:floor,item:item,path:path,dimline:dimline,extent:extent,image:image,thumb:thumb,layoutThumb:layoutThumb,tint:tint,kind:kind,wood:wood};
})();
