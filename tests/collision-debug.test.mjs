import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {collisionDebugEnabled,paintCollision} from '../src/collision-debug.js';
import {route,walkable} from '../src/space.js';
import {cast,withCast} from '../src/cast.js';
test('the overlay turns on only with ?debug=collision',()=>{
 assert.equal(collisionDebugEnabled('?room=bath&debug=collision'),true);
 assert.equal(collisionDebugEnabled('?room=bath'),false);
 assert.equal(collisionDebugEnabled('?debug=1'),false);
});
test('the overlay paints every tile and each footprint-cut step without throwing',()=>{
 const calls={fill:0,stroke:0};
 const g=new Proxy({},{get:(o,k)=>k in o?o[k]:k==='fill'?()=>calls.fill++:k==='stroke'?()=>calls.stroke++:()=>{},set:(o,k,v)=>(o[k]=v,true)});
 const map={cols:2,rows:1,projection:[[0,0],[1,0],[1,1],[0,1]],blocked:[],spots:[{id:'a',at:[0,0]}],
  footprints:[{points:[[.48,.48],[.51,.48],[.51,.52],[.48,.52]],pad:.008}]};
 paintCollision(g,map,1440,811,{cell:[0,0]});
 assert.ok(calls.fill>=3,'two tiles and a spot');
 assert.ok(calls.stroke>=5,'grid, cut step, footprint, pad, current tile');
 paintCollision(null,map,1440,811);
});
test('station: the floor left of the window bench is open, its legs stay blocked',()=>{
 const m=withCast(JSON.parse(readFileSync(new URL('../public/maps/station.json',import.meta.url))),cast.station);
 for(const c of [[16,3],[16,4]]){assert.equal(walkable(m,...c),true,c.join(','));assert.notEqual(route(m,m.spawn,c),null);}
 for(const c of [[16,2],[17,3],[17,4],[18,5],[19,0]])assert.equal(walkable(m,...c),false,c.join(','));
});
