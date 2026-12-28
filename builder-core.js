/* Elevé builder: the engine. No page, no drawing: geometry, furniture rules, room layouts,
   design checks, plan generation, cost and file validation. The server loads this same file
   to validate saved projects, and server/builder-core.test.js tests it.
   Units: 50 px = 1 metre. An item's back is its top edge at angle 0; its front faces +y. */
(function(root,make){ if(typeof module==="object"&&module.exports) module.exports=make(); else root.EleveCore=make(); })(typeof self!=="undefined"?self:this,function(){
"use strict";
var M=50, WT=7, HALF=Math.PI/2, TAU=Math.PI*2;
var CAT={
  Sofa:{w:112,h:45},"Sofa 2-seat":{w:82,h:43},Armchair:{w:40,h:40},"Coffee table":{w:55,h:30},"TV unit":{w:80,h:22},
  Bed:{w:75,h:100},"Single bed":{w:45,h:95},"King bed":{w:90,h:100},Nightstand:{w:25,h:22},Wardrobe:{w:60,h:30},Desk:{w:70,h:32},Chair:{w:22,h:25},
  "Dining table":{w:60,h:38},"Dining table 6":{w:90,h:45},Counter:{w:120,h:30},Island:{w:100,h:50},Fridge:{w:35,h:35},Stove:{w:30,h:30},
  Sink:{w:40,h:27},Bathtub:{w:85,h:38},Shower:{w:45,h:45},Toilet:{w:20,h:35},Basin:{w:30,h:22},"Floor drain":{w:10,h:10},
  Plant:{w:25,h:25},Bookshelf:{w:50,h:17},Rug:{w:100,h:70},Stairs:{w:50,h:150},Table:{w:50,h:50},
  "Office desk":{w:80,h:32},"Office chair":{w:27,h:27},"Meeting table":{w:120,h:55},Cubicle:{w:70,h:70},"Filing cabinet":{w:25,h:30},Printer:{w:27,h:25},Reception:{w:100,h:38},Whiteboard:{w:75,h:7},
  "Base cabinet":{w:40,h:30},"Wall cabinet":{w:40,h:16},Shelving:{w:60,h:20},
  Socket:{w:9,h:9},"Data point":{w:9,h:9},Switch:{w:9,h:9},"Ceiling light":{w:15,h:15},Downlight:{w:9,h:9},"Wall light":{w:11,h:7},
  "AC vent":{w:26,h:12},"Return grille":{w:22,h:22},
  Workbench:{w:80,h:35},Machine:{w:55,h:45},Conveyor:{w:130,h:25},Pallet:{w:60,h:60},"Storage rack":{w:105,h:23},Forklift:{w:60,h:110},Crate:{w:60,h:60},"Control panel":{w:35,h:15}
};
var CATEGORIES={
  Living:["Sofa","Sofa 2-seat","Armchair","Coffee table","TV unit","Rug","Plant","Bookshelf","Table","Stairs"],
  Bedroom:["Bed","Single bed","King bed","Nightstand","Wardrobe","Desk","Chair","Plant"],
  Kitchen:["Counter","Island","Sink","Stove","Fridge","Base cabinet","Wall cabinet"],
  Dining:["Dining table","Dining table 6","Chair","Counter","Plant"],
  Bath:["Bathtub","Shower","Toilet","Basin","Sink","Floor drain"],
  Office:["Office desk","Office chair","Meeting table","Cubicle","Filing cabinet","Printer","Reception","Whiteboard","Bookshelf","Plant"],
  Joinery:["Wardrobe","Base cabinet","Wall cabinet","Shelving","Bookshelf","Counter","Island","TV unit","Reception"],
  Plumbing:["Sink","Toilet","Bathtub","Shower","Basin","Floor drain"],
  Electrical:["Socket","Data point","Switch"], Lighting:["Ceiling light","Downlight","Wall light"], HVAC:["AC vent","Return grille"],
  Factory:["Workbench","Machine","Conveyor","Pallet","Storage rack","Forklift","Crate","Control panel","Stairs"]
};
var LAYERS={};
[["E-POWR",["Socket","Switch","Data point"]],["E-LITE",["Ceiling light","Downlight","Wall light"]],["M-HVAC",["AC vent","Return grille"]],
 ["P-FIXT",["Sink","Toilet","Bathtub","Shower","Basin","Floor drain"]],
 ["A-JOIN",["Wardrobe","Counter","Island","Bookshelf","TV unit","Reception","Filing cabinet","Base cabinet","Wall cabinet","Shelving"]]
].forEach(function(p){ p[1].forEach(function(t){ LAYERS[t]=p[0]; }); });
function layerOf(t){ return LAYERS[t]||"A-FURN"; }
var ROOM_TYPES=[["auto","Automatic"],["living","Living room"],["bedroom","Bedroom"],["kitchen","Kitchen"],["bath","Bathroom"],["dining","Dining"],["office","Office"],["studio","Studio"],["hall","Hallway"],["storage","Storage"]];
var FINISHES=[["none","No finish",0],["oak","Oak boards",95],["walnut","Walnut boards",140],["stone","Stone",160],["tile","Tile",70],["carpet","Carpet",55],["concrete","Micro-cement",80]];

function set(a){ var o={}; a.forEach(function(k){o[k]=1;}); return o; }
var FLAT=set(["Rug","Ceiling light","Downlight","Wall light","Socket","Switch","Data point","AC vent","Return grille","Floor drain","Wall cabinet","Whiteboard"]);
var TALL=set(["Wardrobe","Bookshelf","Fridge","Shelving","Filing cabinet","Storage rack","Cubicle"]);
var WALLY=set(["Sofa","Sofa 2-seat","TV unit","Bed","Single bed","King bed","Nightstand","Wardrobe","Counter","Fridge","Stove","Sink","Bathtub","Shower","Toilet","Basin","Bookshelf","Desk","Office desk","Filing cabinet","Base cabinet","Wall cabinet","Shelving","Whiteboard","Wall light","Storage rack","Control panel","Workbench"]);
var OK_PAIRS={};
[["Counter","Sink"],["Counter","Stove"],["Counter","Basin"],["Counter","Fridge"],["Counter","Base cabinet"],["Counter","Counter"],["Base cabinet","Sink"],["Base cabinet","Stove"],["Base cabinet","Fridge"],["Base cabinet","Base cabinet"],["Island","Sink"],["Island","Stove"],
 ["Bed","Nightstand"],["King bed","Nightstand"],["Single bed","Nightstand"],["Office desk","Office chair"],["Desk","Chair"],["Desk","Office chair"],["Office desk","Chair"],
 ["Dining table","Chair"],["Dining table 6","Chair"],["Table","Chair"],["Meeting table","Office chair"],["Meeting table","Chair"],["Island","Chair"]
].forEach(function(p){ OK_PAIRS[p[0]+"|"+p[1]]=OK_PAIRS[p[1]+"|"+p[0]]=1; });
function allowedPair(a,b){ return !!(FLAT[a.type]||FLAT[b.type]||OK_PAIRS[a.type+"|"+b.type]); }

/* ---------- geometry ---------- */
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
function norm(a){ a=a%TAU; if(a<0)a+=TAU; return TAU-a<1e-6?0:a; }
function bboxPts(p){ var a=1e9,b=1e9,c=-1e9,d=-1e9; p.forEach(function(v){a=Math.min(a,v.x);b=Math.min(b,v.y);c=Math.max(c,v.x);d=Math.max(d,v.y);}); return {x:(a+c)/2,y:(b+d)/2,w:c-a,h:d-b,l:a,t:b,r:c,b:d}; }
function corners(it){ var a=it.ang||0,c=Math.cos(a),s=Math.sin(a),hw=it.w/2,hh=it.h/2; return [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(function(p){ return {x:it.x+p[0]*c-p[1]*s,y:it.y+p[0]*s+p[1]*c}; }); }
function roomPts(r){ if(r.poly) return r.poly; var x=r.x-r.w/2,y=r.y-r.h/2; return [{x:x,y:y},{x:x+r.w,y:y},{x:x+r.w,y:y+r.h},{x:x,y:y+r.h}]; }
function bbox(o){
  if(o.kind==="room") return bboxPts(roomPts(o));
  if(o.len!=null) return bboxPts(corners({x:o.x,y:o.y,w:o.len,h:16,ang:o.ang}));
  if(o.kind==="item") return bboxPts(corners(o));
  return bboxPts(roomPts(o));
}
function area2(p){ var a=0; for(var i=0;i<p.length;i++){ var q=p[(i+1)%p.length]; a+=p[i].x*q.y-q.x*p[i].y; } return a; }
function roomArea(r){ return Math.abs(area2(roomPts(r)))/2/(M*M); }
function inPoly(x,y,p){ var ins=false; for(var i=0,j=p.length-1;i<p.length;j=i++){ if(((p[i].y>y)!==(p[j].y>y))&&(x<(p[j].x-p[i].x)*(y-p[i].y)/(p[j].y-p[i].y)+p[i].x)) ins=!ins; } return ins; }
function inRoom(r,x,y){ return inPoly(x,y,roomPts(r)); }
function seg(px,py,a,b){ var dx=b.x-a.x,dy=b.y-a.y,L2=dx*dx+dy*dy||1,t=clamp(((px-a.x)*dx+(py-a.y)*dy)/L2,0,1),x=a.x+dx*t,y=a.y+dy*t; return {t:t,x:x,y:y,d:Math.hypot(px-x,py-y)}; }
function walls(r){ var p=roomPts(r),s=area2(p)>0?1:-1; return p.map(function(a,i){ var b=p[(i+1)%p.length],L=Math.hypot(b.x-a.x,b.y-a.y)||1,ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,nx=-uy*s,ny=ux*s; return {i:i,a:a,b:b,len:L,ux:ux,uy:uy,nx:nx,ny:ny,ang:norm(Math.atan2(-nx,ny))}; }); }
function facing(fx,fy){ return norm(Math.atan2(-fx,fy)); }          /* angle that turns an item's front towards (fx,fy) */
function front(it){ var a=it.ang||0; return {x:-Math.sin(a),y:Math.cos(a)}; }
function centroid(p){ var A=area2(p)/2,x=0,y=0; if(Math.abs(A)<1){ var b=bboxPts(p); return {x:b.x,y:b.y}; } for(var i=0;i<p.length;i++){ var q=p[(i+1)%p.length],k=p[i].x*q.y-q.x*p[i].y; x+=(p[i].x+q.x)*k; y+=(p[i].y+q.y)*k; } return {x:x/(6*A),y:y/(6*A)}; }
function labelPoint(r){ var p=roomPts(r),c=centroid(p); if(inPoly(c.x,c.y,p)) return c; var b=bboxPts(p),best=null; for(var i=1;i<12;i++)for(var j=1;j<12;j++){ var x=b.l+b.w*i/12,y=b.t+b.h*j/12; if(!inPoly(x,y,p))continue; var d=1e9; for(var k=0;k<p.length;k++)d=Math.min(d,seg(x,y,p[k],p[(k+1)%p.length]).d); if(!best||d>best.d)best={x:x,y:y,d:d}; } return best||c; }
/* do two rotated rectangles overlap, with at least m px between them? */
function overlap(a,b,m){ m=m||0; var ac=Math.cos(a.ang||0),as=Math.sin(a.ang||0),bc=Math.cos(b.ang||0),bs=Math.sin(b.ang||0),dx=b.x-a.x,dy=b.y-a.y,ax=[[ac,as],[-as,ac],[bc,bs],[-bs,bc]];
  for(var i=0;i<4;i++){ var ux=ax[i][0],uy=ax[i][1]; var ra=a.w/2*Math.abs(ux*ac+uy*as)+a.h/2*Math.abs(-ux*as+uy*ac),rb=b.w/2*Math.abs(ux*bc+uy*bs)+b.h/2*Math.abs(-ux*bs+uy*bc); if(Math.abs(ux*dx+uy*dy)>=ra+rb+m-0.01) return false; } return true; }
function distItem(x,y,it){ var a=-(it.ang||0),dx=x-it.x,dy=y-it.y,lx=dx*Math.cos(a)-dy*Math.sin(a),ly=dx*Math.sin(a)+dy*Math.cos(a); return Math.hypot(Math.max(Math.abs(lx)-it.w/2,0),Math.max(Math.abs(ly)-it.h/2,0)); }
function fits(r,it){ var p=roomPts(r),k={x:it.x,y:it.y,w:Math.max(1,it.w-1),h:Math.max(1,it.h-1),ang:it.ang},c=corners(k),i,j;
  for(i=0;i<4;i++){ var a=c[i],b=c[(i+1)%4],mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2}; if(!inPoly(a.x,a.y,p)||!inPoly(mid.x,mid.y,p)) return false; for(j=0;j<p.length;j++) if(seg(a.x,a.y,p[j],p[(j+1)%p.length]).d<2.2) return false; }
  for(j=0;j<p.length;j++) if(distItem(p[j].x,p[j].y,k)<=0) return false; return true; }
function rng(seed){ var s=(seed>>>0)||1; return function(){ s=(s+0x6D2B79F5)>>>0; var t=Math.imul(s^(s>>>15),1|s); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }

/* ---------- objects ---------- */
function makeItem(type,x,y,ang,w,h){ var d=CAT[type]||{w:50,h:50}; return {kind:"item",type:type,x:x,y:y,w:w||d.w,h:h||d.h,ang:norm(ang||0)}; }
function onWall(type,wl,t,gap,w,h){ var it=makeItem(type,0,0,wl.ang,w,h),d=WT/2+0.5+(gap||0)+it.h/2; it.x=wl.a.x+wl.ux*t+wl.nx*d; it.y=wl.a.y+wl.uy*t+wl.ny*d; return it; }
function newFloor(n){ return {name:n,rooms:[],items:[],doors:[],windows:[],openings:[],balconies:[],stairs:[]}; }
function roomAt(fl,x,y){ for(var i=fl.rooms.length-1;i>=0;i--) if(inRoom(fl.rooms[i],x,y)) return fl.rooms[i]; return null; }
function itemsIn(fl,r){ return fl.items.filter(function(it){ return inRoom(r,it.x,it.y); }); }
/* doors, windows and openings on this room's walls */
function openingsOf(fl,r){ var W=walls(r),out=[]; fl.doors.concat(fl.windows,fl.openings||[]).forEach(function(o){ var best=null; W.forEach(function(w){ var s=seg(o.x,o.y,w.a,w.b); if(s.d<9&&Math.abs(Math.cos(o.ang||0)*w.ux+Math.sin(o.ang||0)*w.uy)>0.8&&(!best||s.d<best.d)) best={d:s.d,o:o,wall:w,t:s.t*w.len}; }); if(best) out.push(best); }); return out; }
/* floor area that must stay free in front of each door, on this room's side */
function doorZones(fl,r){ return openingsOf(fl,r).filter(function(k){ return k.o.kind!=="window"; }).map(function(k){ var o=k.o,n=k.wall,dep=40; if(o.kind==="door"){ var s=-Math.sin(o.ang||0)*n.nx+Math.cos(o.ang||0)*n.ny,into=(s>0)===((o.dir||0)>=2); dep=into?o.len:32; } return {x:o.x+n.nx*(dep/2+WT/2),y:o.y+n.ny*(dep/2+WT/2),w:o.len,h:dep,ang:n.ang,door:o}; }); }
function windowZones(fl,r){ return openingsOf(fl,r).filter(function(k){ return k.o.kind==="window"; }).map(function(k){ return {x:k.o.x+k.wall.nx*14,y:k.o.y+k.wall.ny*14,w:k.o.len*0.8,h:20,ang:k.wall.ang,win:k.o}; }); }
function nearestWall(fl,x,y,max){ var best=null; fl.rooms.forEach(function(r){ walls(r).forEach(function(w){ var s=seg(x,y,w.a,w.b); if(s.d<=(max||1e9)&&(!best||s.d<best.d-0.01)) best={d:s.d,room:r,wall:w,t:s.t*w.len,x:s.x,y:s.y}; }); }); return best; }
function wallAngle(w){ var a=Math.atan2(w.uy,w.ux); if(a<0)a+=Math.PI; if(a>=Math.PI-1e-6)a-=Math.PI; return Math.abs(a)<1e-9?0:a; }
function archetype(r){ if(r.atype&&r.atype!=="auto") return r.atype; var n=(r.name||"").toLowerCase();
  if(/studio/.test(n))return "studio"; if(/liv|lounge|family|majlis|salon/.test(n))return "living"; if(/bed|suite|guest|kid|nursery/.test(n))return "bedroom"; if(/kit|pantry/.test(n))return "kitchen"; if(/bath|wc|toilet|powder|shower|ensuite/.test(n))return "bath"; if(/din/.test(n))return "dining"; if(/off|study|work|meet/.test(n))return "office"; if(/hall|corr|entry|foyer|lobby|landing/.test(n))return "hall"; if(/stor|laund|util|closet/.test(n))return "storage";
  var a=roomArea(r); return a<6?"bath":a<10?"office":a<17?"bedroom":"living"; }

/* ---------- can people get around? flood fill with room for a 56 cm wide person ---------- */
function reach(fl,r,items){
  var C=10,PAD=13,p=roomPts(r),b=bboxPts(p),nx=Math.max(1,Math.ceil(b.w/C)),ny=Math.max(1,Math.ceil(b.h/C)),free=new Uint8Array(nx*ny),n=0,i,j,k;
  if(nx*ny>40000) return {frac:1,cut:[]};
  var sol=items.filter(function(it){ return !FLAT[it.type]&&it.type!=="Chair"&&it.type!=="Office chair"; }),W=walls(r);
  for(j=0;j<ny;j++)for(i=0;i<nx;i++){ var x=b.l+(i+.5)*C,y=b.t+(j+.5)*C; if(!inPoly(x,y,p))continue; var ok=1; for(k=0;k<W.length&&ok;k++) if(seg(x,y,W[k].a,W[k].b).d<PAD)ok=0; for(k=0;k<sol.length&&ok;k++) if(distItem(x,y,sol[k])<PAD)ok=0; if(ok){free[j*nx+i]=1;n++;} }
  if(!n) return {frac:0,cut:[],free:0};
  var seen=new Int32Array(nx*ny);
  function flood(s,id){ var q=[s],c=0; seen[s]=id; while(q.length){ var u=q.pop(),ux=u%nx,uy=(u/nx)|0; c++; [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){ var vx=ux+d[0],vy=uy+d[1],v=vy*nx+vx; if(vx>=0&&vy>=0&&vx<nx&&vy<ny&&free[v]&&!seen[v]){seen[v]=id;q.push(v);} }); } return c; }
  var doors=openingsOf(fl,r).filter(function(o){return o.o.kind!=="window";}),starts=[];
  doors.forEach(function(d){ var px=d.o.x+d.wall.nx*22,py=d.o.y+d.wall.ny*22,bd=1e9,bs=-1; for(var c=0;c<free.length;c++) if(free[c]){ var dd=Math.hypot(b.l+(c%nx+.5)*C-px,b.t+(((c/nx)|0)+.5)*C-py); if(dd<bd){bd=dd;bs=c;} } starts.push({d:d.o,cell:bd<34?bs:-1}); });
  var id=0,best=0,cut=[];
  if(starts.length){ var s0=starts.find(function(s){return s.cell>=0;}); if(!s0) return {frac:0,cut:starts.map(function(s){return s.d;}),free:n}; best=flood(s0.cell,++id); starts.forEach(function(s){ if(s.cell<0||seen[s.cell]!==1) cut.push(s.d); }); }
  else for(i=0;i<free.length;i++) if(free[i]&&!seen[i]) best=Math.max(best,flood(i,++id));
  return {frac:best/n,cut:cut,free:n};
}

/* ---------- furnishing: try many arrangements, keep only valid ones, score them ---------- */
function Layout(fl,r,seed,density,keep){
  this.fl=fl; this.r=r; this.rnd=rng(seed); this.dens=density; this.W=walls(r).filter(function(w){return w.len>=40;}); this.area=roomArea(r); this.items=[]; this.keep=keep; this.clear=[]; this.zones=doorZones(fl,r); this.wins=windowZones(fl,r); this.miss=0; this.bonus=0; this.pts=roomPts(r);
}
Layout.prototype={
  R:function(a,b){ return a+this.rnd()*(b-a); },
  pick:function(a){ return a[Math.floor(this.rnd()*a.length)]; },
  shuffled:function(){ var a=this.W.slice(),s=this; for(var i=a.length-1;i>0;i--){ var j=Math.floor(s.rnd()*(i+1)),t=a[i];a[i]=a[j];a[j]=t; } return a; },
  ok:function(it,m){ var i,s=this; if(!fits(s.r,it)) return false; if(FLAT[it.type]) return true;
    for(i=0;i<s.zones.length;i++) if(overlap(it,s.zones[i],0)) return false;
    if(TALL[it.type]) for(i=0;i<s.wins.length;i++) if(overlap(it,s.wins[i],0)) return false;
    for(i=0;i<s.clear.length;i++) if(!allowedPair(it,s.clear[i].of)&&overlap(it,s.clear[i],0)) return false;
    var all=s.items.concat(s.keep); for(i=0;i<all.length;i++) if(!allowedPair(it,all[i])&&overlap(it,all[i],m==null?4:m)) return false; return true; },
  put:function(it,o){ o=o||{}; if(!it||!this.ok(it,o.m)) return null; if(o.front){ var f=front(it),z={x:it.x+f.x*(it.h/2+o.front/2),y:it.y+f.y*(it.h/2+o.front/2),w:it.w*.9,h:o.front,ang:it.ang,of:it},all=this.items.concat(this.keep); for(var i=0;i<all.length;i++) if(!allowedPair(it,all[i])&&overlap(z,all[i],0)) return null; if(!fits(this.r,{x:z.x,y:z.y,w:z.w*.8,h:z.h*.8,ang:z.ang})) return null; this.clear.push(z); } this.items.push(it); return it; },
  wall:function(type,o){ o=o||{}; var W=o.walls||this.shuffled(),s=this,w0=o.w||CAT[type].w; for(var i=0;i<W.length;i++){ var L=W[i].len,lo=w0/2+5,hi=L-w0/2-5; if(hi<lo) continue; var ts=o.corner?(s.rnd()<.5?[lo,hi]:[hi,lo]):[L/2,s.R(lo,hi),lo,hi,s.R(lo,hi)]; if(!o.corner&&!o.center&&s.rnd()<.5) ts.shift(); for(var k=0;k<ts.length;k++){ var it=s.put(onWall(type,W[i],clamp(ts[k],lo,hi),o.gap,o.w,o.h),o); if(it){ it._w=W[i]; it._t=clamp(ts[k],lo,hi); return it; } } } if(o.must) s.miss++; return null; },
  ring:function(tb,type,n){ var f=front(tb),u={x:f.y,y:-f.x},d=CAT[type],s=this,side=Math.max(1,Math.floor(n/2)),got=0; for(var q=-1;q<=1;q+=2)for(var i=0;i<side;i++){ var off=(i-(side-1)/2)*(tb.w/side),g=tb.h/2+d.h/2-4; s.put(makeItem(type,tb.x+u.x*off+f.x*q*g,tb.y+u.y*off+f.y*q*g,facing(-f.x*q,-f.y*q)),{m:1})&&got++; } return got; },
  table:function(type,n,m,tries){ for(var i=0;i<tries;i++){ var t=this.spot(type,12,m),k=this.items.length; if(!t||!this.put(t,{m:m})) continue; if(this.ring(t,"Chair",n)>=n-1) return t; this.items.length=k; } return null; },
  plant:function(n){ for(var i=0;i<n;i++) this.wall("Plant",{corner:true}); },
  spot:function(type,tries,m){ var b=bboxPts(this.pts); for(var i=0;i<tries;i++){ var it=makeItem(type,this.R(b.l,b.r),this.R(b.t,b.b),this.pick(this.W).ang); if(this.ok(it,m)) return it; } return null; },
  rug:function(it){ if(fits(this.r,it)) this.items.unshift(it); }
};
function ray(L,x,y,dx,dy){ var d=1e9; L.W.forEach(function(w){ var den=dx*w.uy-dy*w.ux; if(Math.abs(den)<1e-6)return; var t=((w.a.x-x)*w.uy-(w.a.y-y)*w.ux)/den,s=((w.a.x-x)*dy-(w.a.y-y)*dx)/den; if(t>1&&s>=0&&s<=w.len) d=Math.min(d,t); }); return d; }
var GEN={
  living:function(L){
    var tv=L.wall("TV unit",{must:true}); if(!tv) return;
    var n=front(tv),D=ray(L,tv.x,tv.y,n.x,n.y),type=L.area>=15?"Sofa":"Sofa 2-seat",sh=CAT[type].h,max=D-tv.h/2-sh-WT/2-1,view=clamp(max,0,L.area>24?175:155); if(max-view<48) view=max;
    var so=null; [view,max,view*.85].some(function(v){ if(v<70) return false; var k=tv.h/2+v+sh/2; return so=L.put(makeItem(type,tv.x+n.x*k,tv.y+n.y*k,tv.ang+Math.PI),{m:6}); });
    if(!so){ L.miss++; so=L.wall(type,{}); if(!so) return; } else L.bonus+=8;
    var f=front(so),u={x:f.y,y:-f.x},cx=so.x+f.x*(so.h/2+22+15),cy=so.y+f.y*(so.h/2+22+15),ct=L.put(makeItem("Coffee table",cx,cy,so.ang),{m:14}); if(!ct) L.miss+=.5;
    L.rug(makeItem("Rug",cx,cy,so.ang,so.w+26,84));
    var sides=L.rnd()<.5?[1,-1]:[-1,1]; if(L.area<20||L.dens<.35) sides.length=1;
    sides.forEach(function(q){ L.put(makeItem("Armchair",cx+u.x*q*(27+24+20),cy+u.y*q*(27+24+20),facing(-u.x*q,-u.y*q)),{m:8}); });
    if(L.area>=27&&(L.table("Dining table 6",6,38,14)||L.table("Dining table",4,36,10))) L.bonus+=6;
    if(L.dens>.2) L.wall("Bookshelf",{front:28}); if(L.dens>.75&&L.area>22) L.wall("Bookshelf",{front:28});
    L.plant(L.dens>.7?2:L.dens>.15?1:0);
  },
  bedroom:function(L){
    var type=L.area>=15?"King bed":L.area>=9.5?"Bed":"Single bed",bed=L.wall(type,{must:true,center:type!=="Single bed",m:6}); if(!bed&&type!=="Single bed"){ bed=L.wall("Single bed",{}); if(!bed) return; } if(!bed) return;
    if(Math.abs(bed._t-bed._w.len/2)<12) L.bonus+=6;
    var ns=0; [-1,1].forEach(function(q){ if(type==="Single bed"&&ns) return; if(L.put(onWall("Nightstand",bed._w,bed._t+q*(bed.w/2+CAT.Nightstand.w/2+2)),{m:0})) ns++; }); L.bonus+=ns*3;
    var f=front(bed); L.rug(makeItem("Rug",bed.x+f.x*24,bed.y+f.y*24,bed.ang,bed.w+58,84));
    L.wall("Wardrobe",{must:true,front:38,w:L.area>=18?100:L.area>=12?80:60});
    if(L.area>=12.5&&L.dens>.3){ var d=L.wall("Desk",{front:36}); if(d){ var g=front(d); L.put(makeItem("Chair",d.x+g.x*24,d.y+g.y*24,d.ang+Math.PI),{m:2}); } }
    if(L.area>=17&&L.dens>.45) L.wall("Armchair",{corner:true,gap:6}); if(L.area>=22&&L.dens>.7) L.wall("TV unit",{});
    if(L.dens>.2) L.plant(1);
  },
  kitchen:function(L){
    var W=L.shuffled().sort(function(a,b){ return (b.len-a.len)*(L.rnd()<.7?1:-1); }),run=null;
    for(var i=0;i<W.length&&!run;i++){ var w=W[i],flip=L.rnd()<.5,len=clamp(w.len-14-37,80,230); for(var c=len;c>=80&&!run;c-=25){ var span=c+37,s0=[(w.len-span)/2,6,w.len-span-6]; for(var k=0;k<3&&!run;k++){ var s=s0[k]; if(s<4||s+span>w.len-4) continue; var ft=flip?s+17.5:s+c+19.5,ct=flip?s+37+c/2:s+c/2,fr=onWall("Fridge",w,ft),co=onWall("Counter",w,ct,0,c); if(L.ok(fr)&&L.ok(co)){ L.put(fr); L.put(co,{front:42}); run={w:w,t:ct,c:c,co:co}; } } } }
    if(!run){ L.miss+=2; L.wall("Counter",{w:80}); return; }
    var win=openingsOf(L.fl,L.r).find(function(o){ return o.o.kind==="window"&&o.wall.i===run.w.i&&Math.abs(o.t-run.t)<run.c/2-20; }),st=win?win.t:run.t-run.c*.25,ho=win?(win.t>run.t?run.t-run.c*.28:run.t+run.c*.28):run.t+run.c*.25;
    if(win) L.bonus+=6; L.put(onWall("Sink",run.w,st),{m:0}); L.put(onWall("Stove",run.w,ho),{m:0}); for(var q=-1;q<=1;q+=2) if(!win) L.put(onWall("Wall cabinet",run.w,run.t+q*run.c*.25),{m:0});
    var n=front(run.co),D=ray(L,run.co.x,run.co.y,n.x,n.y);
    if(D>205&&L.area>=11){ var iw=clamp(run.c*.7,70,130),is=L.put(makeItem("Island",run.co.x+n.x*(15+56+22),run.co.y+n.y*(15+56+22),run.co.ang,iw,44),{m:42}); if(is){ L.bonus+=6; var u={x:n.y,y:-n.x},cn=iw>100?3:2; for(var j=0;j<cn;j++) L.put(makeItem("Chair",is.x+n.x*32+u.x*(j-(cn-1)/2)*34,is.y+n.y*32+u.y*(j-(cn-1)/2)*34,facing(-n.x,-n.y)),{m:1}); } }
    else if(L.area>=9) L.table("Dining table",4,30,14);
    if(L.dens>.5) L.wall("Base cabinet",{front:36}); if(L.dens>.4) L.plant(1);
  },
  bath:function(L){
    var big=L.area>=5.2; L.wall(big?"Bathtub":"Shower",{must:true,corner:true,front:big?24:26}); L.wall("Toilet",{must:true,front:28,m:8}); L.wall("Basin",{must:true,front:30,center:true,m:6,w:L.area>=7?56:30}); if(L.area>=7.5) L.wall("Shower",{corner:true,front:26}); if(L.dens>.6&&L.area>5) L.plant(1);
  },
  dining:function(L){
    var six=L.area>=11,c=labelPoint(L.r),wl=L.W.slice().sort(function(a,b){return b.len-a.len;})[0],tb=null; for(var i=0;i<10&&!tb;i++) tb=L.put(makeItem(six?"Dining table 6":"Dining table",c.x+L.R(-i*6,i*6),c.y+L.R(-i*6,i*6),wl.ang),{m:34}); if(!tb){L.miss++;} else { L.rug(makeItem("Rug",tb.x,tb.y,tb.ang,tb.w+70,tb.h+76)); L.ring(tb,"Chair",six?6:4); }
    L.wall("Shelving",{front:34,center:true,w:80}); L.plant(L.dens>.6?2:1);
  },
  office:function(L){
    var n=L.area>=30?Math.min(8,Math.floor(L.area/8)):1;
    if(n===1){ var d=null; if(L.area>=11&&L.rnd()<.6){ var W=L.shuffled(); for(var i=0;i<W.length&&!d;i++) if(W[i].len>110){ d=L.put(onWall("Office desk",W[i],W[i].len/2,52),{m:20}); if(d){ d.ang=norm(d.ang+Math.PI); L.put(makeItem("Office chair",d.x-W[i].nx*31,d.y-W[i].ny*31,W[i].ang),{m:2}); L.bonus+=4; } } }
      if(!d){ d=L.wall("Office desk",{must:true,front:42,center:true}); if(d){ var f=front(d); L.put(makeItem("Office chair",d.x+f.x*30,d.y+f.y*30,d.ang+Math.PI),{m:2}); } } }
    else for(var k=0;k<n;k++){ var e=L.wall("Office desk",{front:46,m:14}); if(e){ var g=front(e); L.put(makeItem("Office chair",e.x+g.x*30,e.y+g.y*30,e.ang+Math.PI),{m:2}); } else L.miss+=.2; }
    L.wall("Bookshelf",{front:28}); if(L.dens>.3) L.wall("Filing cabinet",{front:26});
    if(L.area>=20){ var t=L.spot("Meeting table",60,40); if(t&&L.put(t,{m:40})){ L.ring(t,"Office chair",6); L.bonus+=5; } } if(L.dens>.5) L.wall("Whiteboard",{}); L.plant(L.dens>.6?2:1);
  },
  studio:function(L){ var bed=L.wall(L.area>22?"Bed":"Single bed",{must:true,m:6}); if(bed) L.put(onWall("Nightstand",bed._w,bed._t+(bed.w/2+14)),{m:0})||L.put(onWall("Nightstand",bed._w,bed._t-(bed.w/2+14)),{m:0}); L.wall("Wardrobe",{must:true,front:36}); var k=L.items.length; GEN.living(L); if(L.items.length-k<3) L.miss++; },
  hall:function(L){ if(L.dens<.3) return; var b=bboxPts(L.pts); if(Math.min(b.w,b.h)>=72) L.wall("Shelving",{h:14,front:40}); if(Math.min(b.w,b.h)>=60) L.plant(1); },
  storage:function(L){ var n=clamp(Math.round(L.area/2.5*(.5+L.dens)),1,6); while(n--) L.wall("Shelving",{front:32,m:2}); }
};
function scoreLayout(L){ var s=60-L.miss*22+L.bonus,solid=L.items.filter(function(i){return !FLAT[i.type];}); if(!solid.length) return -99;
  var rc=reach(L.fl,L.r,L.items.concat(L.keep)); s+=rc.frac*30-rc.cut.length*30; var used=solid.reduce(function(a,i){return a+i.w*i.h;},0)/(L.area*M*M),want=.18+.16*L.dens; s-=Math.abs(used-want)*40;
  var c=labelPoint(L.r),mx=0,my=0; solid.forEach(function(i){mx+=i.x;my+=i.y;}); s-=Math.hypot(mx/solid.length-c.x,my/solid.length-c.y)/Math.sqrt(L.area*M*M)*14; return s; }
/* returns up to `count` different arrangements, best first */
function furnish(fl,r,o){ o=o||{}; var keep=(o.keep||itemsIn(fl,r).filter(function(i){return i.lock;})),type=archetype(r),gen=GEN[type]||GEN.living,res=[],n=o.tries||70,seed=o.seed||1;
  for(var i=0;i<n;i++){ var L=new Layout(fl,r,seed*7919+i*104729,o.density==null?.5:o.density,keep); if(!L.W.length) break; gen(L); if(!L.items.length) continue; res.push({score:scoreLayout(L),items:L.items}); }
  res.sort(function(a,b){return b.score-a.score;}); var out=[]; res.forEach(function(k){ if(out.length>=(o.count||6)) return; var a=k.items.filter(function(i){return !FLAT[i.type];})[0]; if(!a||out.some(function(p){ var b=p.items.filter(function(i){return !FLAT[i.type];})[0]; return b.type===a.type&&Math.hypot(a.x-b.x,a.y-b.y)<30&&Math.abs(norm(a.ang-b.ang))<.1; })) return; out.push(k); });
  out.forEach(function(k){ k.items.forEach(function(i){ delete i._w; delete i._t; i.x=Math.round(i.x*10)/10; i.y=Math.round(i.y*10)/10; }); }); return out; }

/* nearest valid position for one item; tries along its wall first, then outwards */
function settle(fl,it,room){ var r=room||roomAt(fl,it.x,it.y)||nearRoom(fl,it.x,it.y); if(!r) return null; var L=new Layout(fl,r,1,.5,fl.items.filter(function(o){return o!==it;})); function t(x,y,a){ var k={kind:"item",type:it.type,x:x,y:y,w:it.w,h:it.h,ang:a}; return L.ok(k,1)?k:null; }
  var best=null,k; function add(c){ if(!c) return; var d=Math.hypot(c.x-it.x,c.y-it.y)+(Math.abs(norm(c.ang-(it.ang||0)))>.01?25:0); if(!best||d<best.d) best={d:d,it:c}; }
  if(WALLY[it.type]) L.W.forEach(function(w){ for(var q=it.w/2+5;q<=w.len-it.w/2-5;q+=8){ k=onWall(it.type,w,q,0,it.w,it.h); add(t(k.x,k.y,k.ang)); } });
  if(!best||best.d>90) for(var d=4;d<420;d+=8){ var hit=false; for(var a=0;a<16;a++){ var c=t(it.x+Math.cos(a*TAU/16)*d,it.y+Math.sin(a*TAU/16)*d,it.ang||0); if(c){add(c);hit=true;} } if(hit) break; }
  if(!best&&!room){ /* no space here: try the other rooms, nearest first */ var near=fl.rooms.filter(function(q){return q!==r;}).map(function(q){ return {q:q,d:Math.min.apply(null,walls(q).map(function(w){return seg(it.x,it.y,w.a,w.b).d;}))}; }).sort(function(a,b){return a.d-b.d;}); for(var n=0;n<near.length&&n<4;n++){ k=settle(fl,it,near[n].q); if(k) return k; } }
  return best?{x:best.it.x,y:best.it.y,ang:best.it.ang}:null; }
function nearRoom(fl,x,y){ var w=nearestWall(fl,x,y); return w&&w.room; }

/* ---------- automatic doors and windows ---------- */
function blocked(fl,w,t,len){ return fl.doors.concat(fl.windows,fl.openings||[]).some(function(o){ var s=seg(o.x,o.y,w.a,w.b); return s.d<9&&Math.abs(s.t*w.len-t)<(o.len+len)/2+8; }); }
function outside(fl,r,w,t){ var x=w.a.x+w.ux*t-w.nx*14,y=w.a.y+w.uy*t-w.ny*14; return fl.rooms.find(function(q){ return q!==r&&inRoom(q,x,y); })||null; }
function makeDoor(w,t,len,into){ var a=wallAngle(w),s=(-Math.sin(a)*w.nx+Math.cos(a)*w.ny)>0,down=into?s:!s,same=Math.cos(a)*w.ux+Math.sin(a)*w.uy>0,hingeRight=(t>w.len/2)===same; return {kind:"door",x:w.a.x+w.ux*t,y:w.a.y+w.uy*t,ang:a,len:len,dir:(down?2:0)+(hingeRight?1:0)}; }
function autoDoor(fl,r,opt){ opt=opt||{}; var len=opt.len||(archetype(r)==="bath"?40:45),best=null,items=itemsIn(fl,r).filter(function(i){return !FLAT[i.type];}); walls(r).forEach(function(w){ if(w.len<len+16) return; [len/2+9,w.len-len/2-9,w.len/2].forEach(function(t){ if(blocked(fl,w,t,len)) return; var nb=outside(fl,r,w,t),nb2=outside(fl,r,w,t-len/2),nb3=outside(fl,r,w,t+len/2); if(nb&&(nb2!==nb||nb3!==nb)) return; var s=0; if(nb){ var k=archetype(nb); s=k==="hall"?60:k==="living"||k==="studio"?45:k==="bath"?-30:20; } if(opt.to&&nb!==opt.to) return; var z={x:w.a.x+w.ux*t+w.nx*(len/2+4),y:w.a.y+w.uy*t+w.ny*(len/2+4),w:len,h:len,ang:w.ang}; items.forEach(function(i){ if(overlap(i,z,0)) s-=25; }); if(t===w.len/2) s-=6; if(!best||s>best.s) best={s:s,w:w,t:t}; }); }); return best?makeDoor(best.w,best.t,len,true):null; }
function autoWindow(fl,r){ var ty=archetype(r),best=null; walls(r).forEach(function(w){ var len=clamp(w.len*.45,34,ty==="bath"?40:ty==="living"||ty==="studio"?150:100); if(w.len<len+20) return; [w.len/2,w.len*.33,w.len*.67].forEach(function(t,i){ if(blocked(fl,w,t,len)||outside(fl,r,w,t)||outside(fl,r,w,t-len/2)||outside(fl,r,w,t+len/2)) return; var s=w.len-i*20; if(!best||s>best.s) best={s:s,w:w,t:t,len:len}; }); }); return best?{kind:"window",x:best.w.a.x+best.w.ux*best.t,y:best.w.a.y+best.w.uy*best.t,ang:wallAngle(best.w),len:Math.round(best.len)}:null; }

/* ---------- design checks ---------- */
var MIN_AREA={living:12,bedroom:7,kitchen:4,bath:2.2,dining:7,office:5,studio:16}, NEEDS={bedroom:[["Bed","King bed","Single bed"]],bath:[["Toilet"],["Basin","Sink"]],kitchen:[["Sink"],["Stove"],["Fridge"]],living:[["Sofa","Sofa 2-seat","Armchair"]],dining:[["Dining table","Dining table 6","Table"]],office:[["Office desk","Desk"]]};
function check(fl,o){ o=o||{}; var out=[]; function add(sev,code,title,detail,objs,fix){ out.push({sev:sev,code:code,title:title,detail:detail,objs:objs,fix:fix||null}); }
  var solid=fl.items.filter(function(i){return !FLAT[i.type];}),i,j;
  for(i=0;i<solid.length;i++)for(j=i+1;j<solid.length;j++){ var a=solid[i],b=solid[j]; if(Math.abs(a.x-b.x)+Math.abs(a.y-b.y)>400) continue; if(!allowedPair(a,b)&&overlap(a,b,-3)){ var mv=a.w*a.h<b.w*b.h?a:b; add("error","overlap",a.type+" and "+b.type.toLowerCase()+" overlap","Two pieces are in the same place.",[mv,mv===a?b:a],"settle"); } }
  fl.rooms.forEach(function(r,k){ var its=itemsIn(fl,r),ty=archetype(r),ar=roomArea(r),ops=openingsOf(fl,r),doors=ops.filter(function(q){return q.o.kind!=="window";}),wins=ops.filter(function(q){return q.o.kind==="window";}),nm=r.name||"Room";
    doorZones(fl,r).forEach(function(z){ its.forEach(function(it){ if(!FLAT[it.type]&&overlap(it,z,-4)) add("error","door",it.type+" blocks a door in "+nm,"Keep the door swing and the step behind it free.",[it,z.door],"settle"); }); });
    windowZones(fl,r).forEach(function(z){ its.forEach(function(it){ if(TALL[it.type]&&overlap(it,z,-4)) add("warn","window",it.type+" covers a window in "+nm,"Tall pieces work better on a solid wall.",[it,z.win],"settle"); }); });
    if(!doors.length) add("warn","nodoor",nm+" has no door","Nobody can get in yet.",[r],"door");
    if(!wins.length&&/^(living|bedroom|studio|office|dining|kitchen)$/.test(ty)) add(ty==="bedroom"||ty==="living"||ty==="studio"?"warn":"tip","nowindow",nm+" has no window","Add daylight and fresh air.",[r],autoWindow(fl,r)?"window":null);
    if(MIN_AREA[ty]&&ar<MIN_AREA[ty]) add("warn","small",nm+" is small ("+ar.toFixed(1)+" m²)","A comfortable "+(ty==="bath"?"bathroom":ty+(ty==="living"||ty==="dining"?" room":""))+" is "+MIN_AREA[ty]+" m² or more.",[r]);
    if(its.length){ (NEEDS[ty]||[]).forEach(function(set){ if(!its.some(function(it){return set.indexOf(it.type)>=0;})) add("tip","missing",nm+" has no "+set[0].toLowerCase(),"Usually expected in this kind of room.",[r],"add:"+set[0]); }); var rc=reach(fl,r,its); if(rc.cut.length&&doors.length>1) add("error","route","You cannot walk through "+nm,"Furniture cuts one door off from another. Leave at least 60 cm.",[r],"furnish"); else if(rc.frac<.6&&rc.free>40) add("warn","tight",nm+" has areas you cannot reach","Open up a path of at least 60 cm.",[r],"furnish"); }
    else if(ty!=="hall"&&ty!=="storage") add("tip","empty",nm+" is empty","Let the builder suggest a layout.",[r],"furnish");
    for(j=k+1;j<fl.rooms.length;j++){ var q=fl.rooms[j],A=bbox(r),B=bbox(q); if(Math.min(A.r,B.r)-Math.max(A.l,B.l)>12&&Math.min(A.b,B.b)-Math.max(A.t,B.t)>12){ var c=labelPoint(q),d=labelPoint(r); if(inRoom(r,c.x,c.y)||inRoom(q,d.x,d.y)||roomPts(q).some(function(p){return deep(r,p);})||roomPts(r).some(function(p){return deep(q,p);})) add("error","rooms",nm+" and "+(q.name||"Room")+" overlap","Move or resize one of the rooms.",[r,q]); } }
  });
  if(fl.rooms.length) fl.items.forEach(function(it){ if(!roomAt(fl,it.x,it.y)&&!(fl.balconies||[]).some(function(b){return inRoom(b,it.x,it.y);})) add("warn","outside",it.type+" is outside every room","Move it into a room.",[it],"settle"); });
  if(o.floors>1&&o.index<o.floors-1&&!(fl.stairs||[]).length&&!fl.items.some(function(i){return i.type==="Stairs";})) add("warn","stairs","No stairs on "+fl.name,"There is a floor above with no way up.",[]);
  var rank={error:0,warn:1,tip:2}; out.sort(function(a,b){return rank[a.sev]-rank[b.sev];});
  var s=100; out.forEach(function(x){ s-=x.sev==="error"?14:x.sev==="warn"?6:2; }); return {issues:out,score:fl.rooms.length?Math.max(0,s):null}; }
function deep(r,p){ if(!inRoom(r,p.x,p.y)) return false; return walls(r).every(function(w){ return seg(p.x,p.y,w.a,w.b).d>8; }); }

/* ---------- whole-home plans ---------- */
function rect(name,atype,x,y,w,h){ return {kind:"room",x:x+w/2,y:y+h/2,w:w,h:h,name:name,atype:atype}; }
function g10(v){ return Math.round(v/10)*10; }
function plan(o){ o=o||{}; var beds=clamp(o.beds==null?2:o.beds|0,0,6),baths=clamp(o.baths==null?(beds>=2?2:1):o.baths|0,1,5),study=!!o.study,area=clamp(o.area||(beds===0?38:36+beds*24+(baths-1)*5+(study?9:0)),24,400),fl=newFloor(o.name||"Ground Floor"),A=area*M*M,W,D,x,i,defs;
  function split(list,X,Y,TW,H){ var mins=list.reduce(function(s,d){return s+d.min;},0),wt=list.reduce(function(s,d){return s+d.wt;},0),x=X; list.forEach(function(d,k){ var w=k===list.length-1?X+TW-x:g10(d.min+(TW-mins)*d.wt/wt); d.room=rect(d.n,d.t,x,Y,w,H); fl.rooms.push(d.room); x+=w; }); }
  if(beds===0){ W=g10(Math.sqrt(A*1.35)); D=g10(A/W); var hb=clamp(g10(D*.32),100,150); defs=[{n:"Bathroom",t:"bath",min:85,wt:.5},{n:"Kitchen",t:"kitchen",min:130,wt:1}]; split(defs,0,0,W,hb); var main=rect("Studio","studio",0,hb,W,D-hb); fl.rooms.push(main); door(defs[0].room,main,true); wide(defs[1].room,main); entry(main); }
  else { var hall=55,back=[],fr=[{n:"Living room",t:"living",min:190,wt:2.2},{n:"Kitchen",t:"kitchen",min:125,wt:.8}],inBack=Math.min(beds,3),b=baths;
    back.push({n:"Main bedroom",t:"bedroom",min:160,wt:2.1,m:1}); if(b>1){ back.push({n:"Ensuite",t:"bath",min:90,wt:.12,en:1}); b--; }
    for(i=1;i<inBack;i++){ back.push({n:"Bedroom "+(i+1),t:"bedroom",min:135,wt:1}); if(i===1){ back.push({n:"Bathroom",t:"bath",min:90,wt:.12}); b--; } } if(inBack===1){ back.push({n:"Bathroom",t:"bath",min:90,wt:.12}); b--; }
    for(i=3;i<beds;i++) fr.push({n:"Bedroom "+(i+1),t:"bedroom",min:135,wt:.9}); if(study) fr.push({n:"Study",t:"office",min:120,wt:.6}); while(b-->0) (b%2?back:fr).push({n:"Bathroom "+(b+2),t:"bath",min:90,wt:.12});
    var mn=Math.max.apply(null,[back,fr].map(function(l){return l.reduce(function(s,d){return s+d.min;},0);})); W=g10(Math.max(mn,Math.sqrt(A*1.4))); D=g10(Math.max(A/W,150+hall+170)); if(W*D>A*1.08) W=g10(Math.max(mn,A/D)); hall=g10(hall); var H=D-hall,hb2=g10(clamp(H*.46,150,H-160)); split(back,0,0,W,hb2); var hr=rect("Hallway","hall",0,hb2,W,hall); fl.rooms.push(hr); split(fr,0,hb2+hall,W,H-hb2);
    back.concat(fr).forEach(function(d){ if(d.en) door(d.room,back[0].room,true); else if(d.t==="living") wide(d.room,hr); else door(d.room,hr,true); }); wide(fr[1].room,fr[0].room); entry(hr); }
  function door(r,to,into){ var d=autoDoor(fl,r,{to:to}); if(d) fl.doors.push(d); }
  function wide(r,to){ var best=null; walls(r).forEach(function(w){ var t=w.len/2; if(outside(fl,r,w,t)===to&&!blocked(fl,w,t,80)&&(!best||w.len>best.len)) best=w; }); if(best){ var l=clamp(best.len*.55,50,110); fl.openings.push({kind:"open",x:best.a.x+best.ux*best.len/2,y:best.a.y+best.uy*best.len/2,ang:wallAngle(best),len:Math.round(l)}); } }
  function entry(r){ var best=null; walls(r).forEach(function(w){ [w.len/2,30,w.len-30].forEach(function(t){ if(w.len>=54&&!outside(fl,r,w,t)&&!blocked(fl,w,t,48)&&(!best||w.len<best.w.len)) best={w:w,t:t}; }); }); if(best) fl.doors.push(makeDoor(best.w,best.t,48,true)); }
  fl.rooms.forEach(function(r){ if(archetype(r)==="hall") return; var w=autoWindow(fl,r); if(w) fl.windows.push(w); if(r.atype==="living"||r.atype==="studio"){ w=autoWindow(fl,r); if(w&&roomArea(r)>24) fl.windows.push(w); } });
  var fin={bath:"tile",kitchen:"tile"}; fl.rooms.forEach(function(r){ r.finish=fin[r.atype]||"oak"; });
  if(o.furnish!==false) fl.rooms.forEach(function(r,k){ var f=furnish(fl,r,{seed:(o.seed||1)+k,density:o.density,tries:50,count:1})[0]; if(f) f.items.forEach(function(it){ it.g=k+1; fl.items.push(it); }); });
  var SW=Math.max(1080,g10(W+240)),SH=Math.max(720,g10(D+240)); shift(fl,g10((SW-W)/2),g10((SH-D)/2)); return {floor:fl,SW:SW,SH:SH,area:W*D/M/M,gid:fl.rooms.length}; }
function shift(fl,dx,dy){ each(fl,function(o){ move(o,dx,dy); }); }
function move(o,dx,dy){ if(o.poly) o.poly.forEach(function(p){p.x+=dx;p.y+=dy;}); else { o.x+=dx; o.y+=dy; } }
function each(fl,f){ ["rooms","doors","windows","openings","items","balconies","stairs"].forEach(function(k){ (fl[k]||[]).forEach(f); }); }

/* ---------- plain-language requests ---------- */
var NUM={a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12}, ALIAS={couch:"Sofa",settee:"Sofa",loveseat:"Sofa 2-seat",tv:"TV unit",television:"TV unit",closet:"Wardrobe",cupboard:"Wardrobe",bookcase:"Bookshelf",shelf:"Bookshelf",shelves:"Shelving",cooker:"Stove",oven:"Stove",hob:"Stove",refrigerator:"Fridge",tub:"Bathtub",bath:"Bathtub",wc:"Toilet",washbasin:"Basin","double bed":"Bed","queen bed":"Bed","bedside table":"Nightstand",carpet:"Rug",tree:"Plant",light:"Ceiling light",lamp:"Ceiling light",outlet:"Socket",plug:"Socket",ac:"AC vent"}, TYPEWORD=[["living","living|lounge|majlis|family room|salon"],["bedroom","bedroom|bed room|guest room|kids? room|nursery"],["kitchen","kitchen"],["bath","bathroom|bath room|wc|toilet room|ensuite|powder room"],["dining","dining(?: room| area)"],["office","office|study|workspace|meeting room"],["hall","hall|hallway|corridor|entry|foyer"],["storage","storage|laundry|utility|pantry"],["studio","studio room"]];
function num(s){ if(s==null) return null; s=String(s).toLowerCase(); return NUM[s]||parseFloat(s.replace(",","."))||null; }
function parse(text){ var t=" "+String(text||"").toLowerCase().slice(0,300).replace(/[×✕]/g,"x").replace(/\s+/g," ").trim()+" ",m,N="(\\d+(?:[.,]\\d+)?|one|two|three|four|five|six|an?)"; if(t.trim().length<2) return null;
  var ft=/\b(ft|feet|foot|sq ?ft|sqft)\b|'/.test(t),areaM=t.match(/(\d+(?:[.,]\d+)?)\s*(?:m2|m²|sqm|sq\.? ?m|square met\w+|sq\.? ?ft|sqft|square f\w+)/),area=areaM?num(areaM[1])*(/f/.test(areaM[0])?.0929:1):null,dim=t.match(/(\d+(?:[.,]\d+)?)\s*(?:m|ft|')?\s*(?:x|by)\s*(\d+(?:[.,]\d+)?)/),k=ft?.3048:1;
  var bed=t.match(new RegExp("\\b"+N+"[ -]?(?:bed(?:room)?s?|br|bhk)\\b")),bath=t.match(new RegExp("\\b"+N+"[ -]?(?:bath(?:room)?s?|ba)\\b")),home=/\b(apartment|flat|home|house|villa|condo|unit|penthouse|plan|bhk|studio(?! room))\b/.test(t);
  if(home||(bed&&bath)||(bed&&area)){ var bd=bed?num(bed[1]):(/studio/.test(t)?0:2); return {op:"plan",beds:bd,baths:bath?num(bath[1]):undefined,area:area||(dim?num(dim[1])*k*num(dim[2])*k:undefined),study:/\b(study|home office|office)\b/.test(t)}; }
  if(/^ ?(furnish|fill|auto ?fill|decorate|arrange)/.test(t)) return {op:"furnish",all:/\b(all|every|whole|everything|home|floor)\b/.test(t)};
  if(/\b(check|review|problems?|issues?)\b/.test(t)) return {op:"check"}; if(/^ ?fix\b/.test(t)) return {op:"fix"};
  var names=Object.keys(CAT).map(function(c){return [c.toLowerCase(),c];}).concat(Object.keys(ALIAS).map(function(a){return [a,ALIAS[a]];})).sort(function(a,b){return b[0].length-a[0].length;}),room=null;
  TYPEWORD.some(function(p){ var q=t.match(new RegExp("\\b("+p[1]+")\\b")); if(q){ room={type:p[0],word:q[1]}; return true; } return false; });
  var body=t,items=[]; if(!(room&&dim)) names.forEach(function(p){ var re=new RegExp("(?:\\b(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|an?) )?\\b"+p[0].replace(/[-]/g,"[- ]?")+"s?\\b(?! room)"),q; while((q=body.match(re))){ items.push({type:p[1],n:clamp(num(q[1])||1,1,20),at:q.index}); body=body.replace(re,function(z){return z.replace(/./g,"_");}); } });
  if(room&&!(items.length&&/\b(to|in|into)\b/.test(t))){ var w=dim?num(dim[1])*k:null,h=dim?num(dim[2])*k:null; if(!w&&area){ w=Math.sqrt(area*1.3); h=area/w; } var def={living:[5.6,4.4],bedroom:[4.2,3.8],kitchen:[4.2,3.2],bath:[2.8,2.2],dining:[4.2,3.6],office:[4,3.2],hall:[5,1.4],storage:[2.4,2],studio:[6,5]}[room.type]; return {op:"room",type:room.type,w:clamp(w||def[0],1,40),h:clamp(h||def[1],1,40),name:{living:"Living room",bedroom:"Bedroom",kitchen:"Kitchen",bath:"Bathroom",dining:"Dining room",office:"Office",hall:"Hallway",storage:"Storage",studio:"Studio"}[room.type],furnish:!/\b(empty|bare|unfurnished)\b/.test(t)}; }
  if(items.length){ items.sort(function(a,b){return a.at-b.at;}); return {op:"add",items:items.map(function(i){return {type:i.type,n:i.n};}),room:room&&room.type}; }
  if(dim&&/\broom\b/.test(t)) return {op:"room",type:"auto",w:clamp(num(dim[1])*k,1,40),h:clamp(num(dim[2])*k,1,40),name:"Room",furnish:false}; return null; }

/* ---------- cost ---------- */
var PRICES={Sofa:2200,Armchair:950,"Coffee table":600,"TV unit":750,Bed:1800,Nightstand:320,Wardrobe:1500,Desk:780,Chair:260,"Dining table":1600,Counter:1400,Island:2100,Fridge:1300,Stove:1100,Sink:480,Bathtub:1900,Toilet:420,Plant:90,Bookshelf:680,Rug:540,Stairs:3200,Table:700,"Office desk":620,"Office chair":340,"Meeting table":1900,Cubicle:1200,"Filing cabinet":380,Printer:450,Reception:2400,Whiteboard:180,Workbench:900,Machine:7800,Conveyor:5200,Pallet:60,"Storage rack":680,Forklift:21000,Crate:45,"Control panel":1600};
[["Single bed",900],["King bed",2000],["Sofa 2-seat",1700],["Dining table 6",2100],["Shower",1400],["Basin",520],["Base cabinet",620],["Wall cabinet",420],["Shelving",560],["Floor drain",90],["Socket",35],["Data point",45],["Switch",30],["Ceiling light",120],["Downlight",70],["Wall light",95],["AC vent",180],["Return grille",140]].forEach(function(p){PRICES[p[0]]=p[1];});
var SPEC={ mat:{label:"Material finish",opts:[["Oak — natural",1],["Walnut",1.25],["Marble & stone",1.6],["Brushed steel",1.3],["Linen & upholstery",0.95],["Concrete / micro-cement",1.1]],def:0}, tier:{label:"Cost range",opts:[["Economy",0.7],["Standard",1],["Premium",1.5],["Luxury",2.4]],def:1}, light:{label:"Lighting",opts:[["No lighting",0],["Standard lighting",0.08],["Designer lighting",0.18]],def:0}, install:{label:"Installation",opts:[["Supply only",0],["Standard install",0.15],["Full project management",0.28]],def:0}, style:{label:"Styling",opts:[["No styling",0],["Light styling",0.06],["Full styling & accessories",0.14]],def:0}, del:{label:"Delivery",opts:[["Standard — 6–8 weeks",0],["Express — 3–4 weeks",0.12],["Priority — 1–2 weeks",0.25]],def:0} };
function defSpec(){ var o={}; for(var k in SPEC) o[k]=SPEC[k].def; return o; }
function itemCost(it){ var c=CAT[it.type],ba=c?c.w*c.h:it.w*it.h; return (PRICES[it.type]||300)*clamp(ba>0?(it.w*it.h)/ba:1,0.3,4); }
function estimate(floors,spec){ var m={},base=0,n=0; spec=Object.assign(defSpec(),spec); function add(k,c,q){ var e=m[k]||(m[k]={qty:0,total:0}); e.qty+=q==null?1:q; e.total+=c; base+=c; n++; }
  floors.forEach(function(fl){ fl.items.forEach(function(i){add(i.type,itemCost(i));}); fl.doors.forEach(function(d){add("Door",700*d.len/M);}); fl.windows.forEach(function(w){add("Window",380*w.len/M);}); fl.rooms.forEach(function(r){ var f=FINISHES.find(function(q){return q[0]===r.finish;}); if(f&&f[2]){ var a=roomArea(r); add(f[1]+" floor (m²)",a*f[2],a); } }); });
  function v(k){ return SPEC[k].opts[spec[k]][1]; } var sub=base*v("mat")*v("tier"),adds={}; ["light","install","style","del"].forEach(function(k){adds[k]=sub*v(k);}); return {map:m,base:base,n:n,sub:sub,adds:adds,total:sub*(1+v("del")+v("light")+v("install")+v("style"))}; }

/* ---------- validation: anything from a file, a link or the network goes through here ---------- */
function sanitizeProject(o){ o=o&&typeof o==="object"?o:{}; var LIM=1e5; function n(v,d,a,b){ v=+v; return isFinite(v)?clamp(v,a==null?-LIM:a,b==null?LIM:b):d; } function s(v,d,l){ return typeof v==="string"&&v.trim()?v.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,l||80):d; }
  function base(q,k){ var r={kind:k,x:n(q.x,0),y:n(q.y,0)}; if(q.g!=null&&isFinite(q.g)) r.g=n(q.g,0,0,1e9)|0; if(q.lock===true) r.lock=true; return r; } function list(a,f,max){ return (Array.isArray(a)?a:[]).slice(0,max||2000).filter(function(q){return q&&typeof q==="object";}).map(f).filter(Boolean); }
  var T=ROOM_TYPES.map(function(q){return q[0];}),FN=FINISHES.map(function(q){return q[0];});
  function area(q,k){ var r=base(q,k); r.w=n(q.w,100,4,2e4); r.h=n(q.h,100,4,2e4); r.name=s(q.name,k==="room"?"Room":k==="stairs"?"Stairs":"Balcony"); return r; }
  function room(q){ var r=area(q,"room"); if(Array.isArray(q.poly)){ var p=list(q.poly,function(v){return {x:n(v.x,0),y:n(v.y,0)};},300); if(p.length<3) return null; r={kind:"room",poly:p,name:r.name}; if(q.lock===true) r.lock=true; if(q.g!=null&&isFinite(q.g)) r.g=q.g|0; } r.atype=T.indexOf(q.atype)>=0?q.atype:"auto"; if(FN.indexOf(q.finish)>0) r.finish=q.finish; return r; }
  function op(k,d){ return function(q){ var r=base(q,k); r.ang=n(q.ang,0,-100,100); r.len=n(q.len,d,10,2e3); if(k==="door") r.dir=n(q.dir,0,0,3)|0; return r; }; }
  function item(q){ if(!Object.prototype.hasOwnProperty.call(CAT,q.type)) return null; var r=base(q,"item"); r.type=q.type; r.w=n(q.w,CAT[q.type].w,2,5e3); r.h=n(q.h,CAT[q.type].h,2,5e3); r.ang=n(q.ang,0,-100,100); if(q.flipH) r.flipH=true; if(q.flipV) r.flipV=true; if(typeof q.tone==="string"&&/^#[0-9a-f]{6}$/i.test(q.tone)) r.tone=q.tone; return r; }
  var fls=list(o.floors,function(f,i){ var r=newFloor(s(f.name,"Floor "+(i+1))); r.rooms=list(f.rooms,room,400); r.items=list(f.items,item,3000); r.doors=list(f.doors,op("door",46)); r.windows=list(f.windows,op("window",70)); r.openings=list(f.openings,op("open",90)); r.balconies=list(f.balconies,function(q){return area(q,"balcony");},200); r.stairs=list(f.stairs,function(q){ var z=area(q,"stairs"); z.rot=q.rot?1:0; return z; },200);
    var t=f.trace; if(t&&typeof t.src==="string"&&t.src.length<9e5&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(t.src)) r.trace={src:t.src,x:n(t.x,0),y:n(t.y,0),w:n(t.w,800,10,2e4),h:n(t.h,600,10,2e4),op:n(t.op,.4,.05,1)}; return r; },12);
  if(!fls.length) fls=[newFloor("Ground Floor")]; var sp=defSpec(),k; for(k in SPEC) if(o.spec&&o.spec[k]!=null) sp[k]=n(o.spec[k],SPEC[k].def,0,SPEC[k].opts.length-1)|0;
  return {v:2,name:s(o.name,"Untitled plan",120),floors:fls,af:n(o.af,0,0,fls.length-1)|0,SW:n(o.SW,1080,200,8000),SH:n(o.SH,720,200,8000),gid:n(o.gid,0,0,1e9)|0,theme:["paper","blue","render"].indexOf(o.theme)>=0?o.theme:"render",spec:sp,budget:n(o.budget,0,0,1e9)}; }

return {M:M,WT:WT,HALF:HALF,CAT:CAT,CATEGORIES:CATEGORIES,ROOM_TYPES:ROOM_TYPES,FINISHES:FINISHES,SPEC:SPEC,FLAT:FLAT,WALLY:WALLY,clamp:clamp,norm:norm,bbox:bbox,bboxPts:bboxPts,corners:corners,roomPts:roomPts,roomArea:roomArea,inRoom:inRoom,inPoly:inPoly,seg:seg,walls:walls,front:front,facing:facing,labelPoint:labelPoint,overlap:overlap,distItem:distItem,fits:fits,makeItem:makeItem,onWall:onWall,newFloor:newFloor,roomAt:roomAt,itemsIn:itemsIn,openingsOf:openingsOf,doorZones:doorZones,nearestWall:nearestWall,wallAngle:wallAngle,archetype:archetype,reach:reach,furnish:furnish,settle:settle,autoDoor:autoDoor,autoWindow:autoWindow,makeDoor:makeDoor,check:check,plan:plan,move:move,each:each,shift:shift,parse:parse,estimate:estimate,itemCost:itemCost,defSpec:defSpec,sanitizeProject:sanitizeProject,layerOf:layerOf,allowedPair:allowedPair};
});
