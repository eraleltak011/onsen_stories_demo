import {canTraverse,projector,walkable} from './space.js';
// ?debug=collision draws the live collision over the composed room plate
// (backdrop plus furniture scale plates), so maps can be checked against what
// the player really sees, on any device:
//  green tile = walkable, red tile = blocked, thick red line = a step between
//  two walkable tiles that a footprint cuts, cyan = footprint outline (dashed
//  = its padding), yellow dot = spot, white ring = the walker's tile.
export function collisionDebugEnabled(search){
 return new URLSearchParams(search).get('debug')==='collision';
}
const layouts=new WeakMap();
function layout(map){
 if(layouts.has(map))return layouts.get(map);
 const p=projector(map.projection),at=(u,v)=>p.screen(u/map.cols,v/map.rows);
 const cells=[],cuts=[];
 for(let y=0;y<map.rows;y++)for(let x=0;x<map.cols;x++){
  const open=walkable(map,x,y);
  cells.push({x,y,open,quad:[at(x,y),at(x+1,y),at(x+1,y+1),at(x,y+1)],center:at(x+.5,y+.5)});
  if(!open)continue;
  if(walkable(map,x+1,y)&&!canTraverse(map,[x,y],[x+1,y]))cuts.push([at(x+1,y),at(x+1,y+1)]);
  if(walkable(map,x,y+1)&&!canTraverse(map,[x,y],[x,y+1]))cuts.push([at(x,y+1),at(x+1,y+1)]);
 }
 const out={cells,cuts};layouts.set(map,out);return out;
}
export function paintCollision(g,map,W,H,{cell=null,labels=true}={}){
 if(!g||!map)return;
 const {cells,cuts}=layout(map),pt=([x,y])=>[x*W,y*H];
 const path=points=>{g.beginPath();points.forEach((q,i)=>g[i?'lineTo':'moveTo'](...pt(q)));g.closePath();};
 g.save();
 g.lineWidth=1;g.strokeStyle='rgba(255,255,255,.35)';
 for(const c of cells){path(c.quad);g.fillStyle=c.open?'rgba(40,220,90,.20)':'rgba(240,40,40,.34)';g.fill();g.stroke();}
 g.strokeStyle='#ff2b2b';g.lineWidth=4;g.lineCap='round';
 for(const [a,b] of cuts){g.beginPath();g.moveTo(...pt(a));g.lineTo(...pt(b));g.stroke();}
 for(const f of map.footprints??[]){
  if(!(f.points?.length>=3))continue;
  path(f.points);g.strokeStyle='#29f0ff';g.lineWidth=2;g.setLineDash([]);g.stroke();
  if(f.pad>0){g.lineWidth=2+f.pad*H*2;g.strokeStyle='rgba(41,240,255,.18)';g.stroke();}
 }
 for(const s of map.spots??[]){
  const c=cells.find(k=>k.x===s.at[0]&&k.y===s.at[1]);if(!c)continue;
  const [x,y]=pt(c.center);g.fillStyle='#ffe14a';g.beginPath();g.arc(x,y,5,0,Math.PI*2);g.fill();
  if(labels){g.font='bold 13px system-ui,sans-serif';g.lineWidth=3;g.strokeStyle='rgba(0,0,0,.7)';g.strokeText(s.id,x+7,y-6);g.fillText(s.id,x+7,y-6);}
 }
 if(labels){
  g.font='10px system-ui,sans-serif';g.fillStyle='rgba(255,255,255,.85)';g.textAlign='center';
  for(const c of cells){const [x,y]=pt(c.center);g.fillText(c.x+','+c.y,x,y+3);}
 }
 const me=cell&&cells.find(k=>k.x===cell[0]&&k.y===cell[1]);
 if(me){path(me.quad);g.strokeStyle='#fff';g.lineWidth=3;g.stroke();}
 g.restore();
}
