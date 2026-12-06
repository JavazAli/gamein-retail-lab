import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as R from './retail-model.js';
import {reservedSegments,fixtureCellSVG} from './retail-visuals.js';
import {initRetailUI,showRuleError} from './retail-ui.js';
test('visual shares reflect volume (two-volume detergent) and unused capacity',()=>{let l=R.createLayout(),p=l.placements.find(p=>p.id==='eq2'),parts=reservedSegments(l,p);assert.equal(parts[0].end,40/42);assert.equal(parts[0].count,20);assert.match(fixtureCellSVG(l,p,0),/fixture-cell-art/);p.allocation={};assert.deepEqual(reservedSegments(l,p),[]);});
test('invalid allocation shows a modal, preserves form, and cannot change saved capacity; offset drag lands correctly',()=>{
 const handlers={},nodes=new Map();let saved={assets:[{id:'a1',name:'نمونه',retail:R.createLayout()}],businesses:{retail:{cash:6000}}},messages=[];
 const node=(key)=>{if(!nodes.has(key))nodes.set(key,{innerHTML:'',textContent:'',open:false,classList:{add(){},remove(){},toggle(){}},setAttribute(){},showModal(){this.open=true},getBoundingClientRect(){return {left:0,top:0,width:1200,height:1000,right:1200,bottom:1000}},setPointerCapture(){}});return nodes.get(key);};
 globalThis.document={querySelector:s=>s==='#retail-rule-dialog'&&!nodes.has(s)?null:node(s),querySelectorAll:()=>[],addEventListener:(type,fn)=>(handlers[type]??=[]).push(fn),createElement:()=>node('#retail-rule-dialog'),body:{append(){}}};
 const host={getState:()=>saved,stock:()=>0,incoming:()=>0,openModal(){},toast(m,error){messages.push(m);if(error)showRuleError(m)},commit(type,p){saved.assets[0].retail=R.copy(p.layout);return true}};
 const ui=initRetailUI(host);ui.open('a1');const root=node('#retail-studio-root');assert.equal((root.innerHTML.match(/data-cell=/g)||[]).length,120);assert.doesNotMatch(root.innerHTML,/draggable="true"/);
 const dispatch=(type,e)=>{for(let fn of handlers[type]||[])fn(e)};
 const cell=(x,y,piece)=>({dataset:{cell:`${x}:${y}`,piece},closest:s=>s==='[data-piece]'&&piece?cell(x,y,piece):null,setPointerCapture(){}});
 const click=(c)=>dispatch('click',{target:{closest:s=>s==='[data-cell]'?c:null}});
 click(cell(0,2,'eq3'));let before=root.innerHTML;
 const Native=globalThis.FormData;globalThis.FormData=class{get(k){return k==='detergent'?'1':'0'}};
 try{dispatch('submit',{target:{id:'fixture-allocation'},preventDefault(){}});}finally{globalThis.FormData=Native;}
 assert.equal(node('#retail-rule-dialog').open,true);assert.match(node('#retail-rule-dialog').innerHTML,/شوینده در یخچال/);assert.equal(root.innerHTML,before);assert.deepEqual(saved.assets[0].retail.placements.find(p=>p.id==='eq3').allocation,{yogurt:26});
 // Grab the bottom-right cell of the freezer: preserve that grab offset on release.
 dispatch('pointerdown',{target:{closest:s=>s==='[data-piece]'?cell(10,1,'eq4'):null},button:0,pointerId:1,clientX:1050,clientY:150});
 dispatch('pointermove',{pointerId:1,clientX:1050,clientY:350,preventDefault(){}});
 dispatch('pointerup',{pointerId:1,clientX:1050,clientY:350});
 assert.match(root.innerHTML,/name="y"[^>]*value="3"/);
 let b={dataset:{lab:'save-layout'}};dispatch('click',{target:{closest:s=>s==='[data-lab]'?b:null}});
 assert.equal(saved.assets[0].retail.placements.find(p=>p.id==='eq4').y,2);
});
