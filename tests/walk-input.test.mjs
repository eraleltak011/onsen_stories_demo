import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {STEP_MS,carryOver,pickHeldDirection,snapTapCell} from '../src/walk-input.js';
import {route,walkable} from '../src/space.js';
import {footprintAt} from '../src/object-footprints.js';
import {projector} from '../src/space.js';
const read=file=>JSON.parse(readFileSync(new URL('../public/maps/'+file+'.json',import.meta.url)));
const box={cols:5,rows:5,projection:[[0,0],[1,0],[1,1],[0,1]],blocked:[{rect:[2,0,1,2]}]};
test('the newest held key wins when it is open',()=>{
 assert.deepEqual(pickHeldDirection(box,[1,3],['up','right']),{dir:'right',slide:false});
 assert.equal(pickHeldDirection(box,[1,3],[]),null);
});
test('a diagonal hold slides along a wall instead of stopping',()=>{
 // ↑ then → while a wall is to the right: keep walking up.
 assert.deepEqual(pickHeldDirection(box,[1,1],['up','right']),{dir:'up',slide:true});
 // An opposite older key never takes over.
 assert.deepEqual(pickHeldDirection(box,[1,1],['left','right']),{dir:'right',slide:false});
});
test('held keys a scene does not allow are ignored',()=>{
 const sideOnly=d=>d==='left'||d==='right';
 assert.deepEqual(pickHeldDirection(box,[1,3],['right','up'],sideOnly),{dir:'right',slide:false});
 assert.equal(pickHeldDirection(box,[1,3],['up'],sideOnly),null);
});
test('a tap just inside an obstacle settles on the closest open tile, never further',()=>{
 assert.deepEqual(snapTapCell(box,1.5,3.5),[1,3]);
 assert.deepEqual(snapTapCell(box,2.2,1.5),[1,1]);
 assert.deepEqual(snapTapCell(box,2.8,1.5),[3,1]);
 assert.deepEqual(snapTapCell(box,2.8,1.5,{avoid:[[3,1]]}),[2,2]);
 const walled={...box,blocked:[{rect:[0,0,5,3]}]};
 assert.equal(snapTapCell(walled,2.5,.5),null,'two tiles from the floor is too far');
});
test('overshoot carries into the next tile but is capped',()=>{
 assert.equal(carryOver(STEP_MS-5),0);
 assert.equal(carryOver(STEP_MS+20),20);
 assert.equal(carryOver(STEP_MS*3),STEP_MS*.5);
});
test('bath floor beside the tubs is walkable while the water stays guarded',()=>{
 const m=read('bath-walk'),p=projector(m.projection);
 for(const c of [[5,4],[5,7],[4,9],[10,3],[10,2],[12,2]]){
  assert.equal(walkable(m,...c),true,c.join(','));
  assert.notEqual(route(m,m.spawn,c),null,'reach '+c.join(','));
 }
 for(const c of [[2,4],[1,1],[11,0],[0,9],[2,9]])assert.equal(walkable(m,...c),false,c.join(','));
 for(let y=0;y<m.rows;y++)for(let x=0;x<m.cols;x++)if(walkable(m,x,y)){
  const pt=p.screen((x+.5)/m.cols,(y+.5)/m.rows);
  assert.equal(footprintAt(m,pt),false,'no walkable tile inside a tub '+x+','+y);
 }
});
