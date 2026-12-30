const assert=require("node:assert/strict"), fs=require("node:fs"), vm=require("node:vm");
const logic=require("../logic.js");
const {ALL,WORDS,ROOM_LAYOUT,roomOf,makeDeck,validateDeck,makeMatchRounds,makeThiefRound,makeDeliveryRound,pick}=logic;
for(const n of [13,21,31])for(let i=0;i<101;i++){const ids=pick(ALL,n);assert(validateDeck(makeDeck(ids),ids))}
// Both full-length and 10-round sessions cover distinct target words.
for(const n of [13,21,31])for(let i=0;i<500;i++){
 const ids=pick(ALL,n),rounds=makeMatchRounds(ids);
 assert.equal(rounds.length,n);
 assert.equal(new Set(rounds.map(r=>r.target)).size,n);
 assert.equal(new Set(rounds.slice(0,10).map(r=>r.target)).size,10);
 for(let j=0;j<rounds.length;j++){
  const {target,cards:[a,b]}=rounds[j];
  assert(ids.includes(target));
  assert.deepEqual(a.filter(x=>b.includes(x)),[target]);
  assert.equal(a.length,({13:4,21:5,31:6}[n]));
  assert.equal(b.length,a.length);
  if(j>0)for(const card of [a,b])for(const old of rounds[j-1].cards)assert(!card.every(id=>old.includes(id)));
 }
}
console.log("PASS: 1,500 complete sessions — unique target in every round, including every 10-round prefix; adjacent cards differ.");
assert.equal(new Set(ROOM_LAYOUT.flat().map(x=>x.id)).size,31);
for(let n=1;n<=31;n++)for(let i=0;i<15;i++){
 const ids=pick(ALL,n),t=makeThiefRound(ids,i),d=makeDeliveryRound(ids,i);
 assert(t.shown.every(x=>ids.includes(x)));
 assert(t.missing.every(x=>t.shown.includes(x)&&t.options.includes(x)));assert(t.missing.length>=1&&t.missing.length<=3);
 assert(t.options.every(x=>ids.includes(x)));assert.equal(t.options.length,new Set(t.options).size);
 assert(d.order.every(x=>ids.includes(x)&&d.stock.includes(x)));assert(d.stock.every(x=>ids.includes(x)));
 assert(d.order.length>=1&&d.order.length<=4);
}
for(const word of WORDS)assert(fs.statSync(__dirname+"/../assets/"+word.replaceAll(" ","-")+".webp").size>1000);
console.log("PASS: mathematics across 303 independently selected decks; all 31 sprites; 465 random thief and delivery cases.");

// Lightweight DOM harness. Runs the actual event handlers and all game transitions.
class Element{
 constructor(tag){this.tagName=tag.toLowerCase();this.children=[];this.parentNode=null;this.dataset={};this.attributes={};this.disabled=false;this.hidden=false;this.checked=false;this.value="";this.className="";this._text="";this.style={setProperty(k,v){this[k]=v}};this.handlers={};this.classList={
  contains:n=>this.className.split(/\s+/).includes(n),
  add:n=>{if(!this.classList.contains(n))this.className=(this.className+" "+n).trim()},
  remove:n=>{this.className=this.className.split(/\s+/).filter(x=>x!==n).join(" ")},
  toggle:(n,on)=>{let v=on===undefined?!this.classList.contains(n):on;if(v)this.classList.add(n);else this.classList.remove(n);return v}
 };}
 set textContent(t){this._text=""+t;this.children=[];}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join("");}
 append(...nodes){for(const node of nodes){if(typeof node==="string"){this._text+=node;continue;}node.parentNode=this;this.children.push(node);}}
 prepend(node){node.parentNode=this;this.children.unshift(node);}
 replaceChildren(...nodes){this.children=[];this._text="";this.append(...nodes);}
 replaceWith(node){let p=this.parentNode;assert(p);p.children[p.children.indexOf(this)]=node;node.parentNode=p}
 setAttribute(k,v){this.attributes[k]=""+v;}
 getAttribute(k){return this.attributes[k]??null;}
 addEventListener(type,fn){(this.handlers[type]??=[]).push(fn);}
 click(){if(!this.disabled)for(let f of this.handlers.click??[])f({target:this})}
 querySelectorAll(selector){let out=[];for(const c of this.children){if(matches(c,selector))out.push(c);out.push(...c.querySelectorAll(selector));}return out}
 querySelector(q){return this.querySelectorAll(q)[0]??null}
 focus(){}
}
function matches(node,selector){
 if(selector.startsWith("."))return node.classList.contains(selector.slice(1));
 if(selector.startsWith("#"))return node.id===selector.slice(1);
 const a=selector.match(/^\[data-mode="(.*)"\]$/);if(a)return node.dataset.mode===a[1];
 return node.tagName===selector;
}
const html=new Element("html"),body=new Element("body");html.append(body);
const ids={};
for(const id of ["picker","app","restart","vocab-grid","selected-count","show-words","picker-note","play","change-words","vocab-count","length","length-label","game-title","instruction","board","feedback","controls","counter","score","mistakes","progress","pickall","pick13","pick21","clear"]){
 let p=new Element(["restart","play","change-words","pickall","pick13","pick21","clear"].includes(id)?"button":"div");p.id=id;ids[id]=p;body.append(p);
}
ids["length"].value="all";ids["show-words"].checked=true;
let prog=new Element("div");prog.className="progress-track";body.append(prog);
for(const mode of ["match","listen","thief","lens","delivery","detective","oven"]){const b=new Element("button");b.className="mode";b.dataset.mode=mode;body.append(b)}
const document={getElementById:id=>ids[id],createElement:tag=>new Element(tag),querySelectorAll:s=>html.querySelectorAll(s),querySelector:s=>html.querySelector(s),body};
let storage={},spoken=[];
const speechSynthesis={cancel(){},getVoices(){return [{lang:"en-GB"}]},speak(u){spoken.push(u.text)}};
class SpeechSynthesisUtterance{constructor(text){this.text=text}}
const context=vm.createContext({GameLogic:logic,document,speechSynthesis,SpeechSynthesisUtterance,window:{scrollTo(){},speechSynthesis,SpeechSynthesisUtterance},localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},Image:class extends Element{constructor(){super("img")}},setTimeout:fn=>{fn();},console,Math});
vm.runInContext(fs.readFileSync(__dirname+"/../game.js","utf8"),context);
const ev=source=>vm.runInContext(source,context);const click=id=>ids[id].click();
const clickMode=mode=>document.querySelector('[data-mode="'+mode+'"]').click();
const getState=()=>ev("state");
const findButton=(cls,id)=>ids.board.querySelectorAll("."+cls).find(el=>+el.dataset.id===id);
const next=()=>ids.controls.querySelectorAll("button").find(b=>/Next round|See results/.test(b.textContent)).click();
assert.equal(ids["selected-count"].textContent,"31/31 selected");
click("pick13");assert.equal(ev("chosen.size"),13);click("play");assert.equal(getState().mode,"match");
const targetsSeen=new Set();
for(let i=0;i<13;i++){
 let s=getState();
 assert(!targetsSeen.has(s.matchCommon));targetsSeen.add(s.matchCommon);
 let targets=ids.board.querySelectorAll(".symbol");
 assert.equal(targets.length,8);assert(targets.every(x=>ev("active").includes(+x.dataset.id)));
 if(i===0){targets.find(x=>+x.dataset.id!==s.matchCommon).click();assert.equal(s.mistakes,1);}
 findButton("symbol",s.matchCommon).click();assert.equal(ids.board.querySelectorAll(".good").length,2);next();
}
assert(getState().done);assert.match(ids.board.textContent,/Well done/);
click("change-words");click("pick21");click("play");assert.equal(getState().mode,"match");assert.equal(ids.board.querySelectorAll(".symbol").length,10);
click("change-words");click("pickall");click("play");assert.equal(ids.board.querySelectorAll(".symbol").length,12);
// Explicitly check the 10-round mode end to end.
ids["length"].value="10";clickMode("match");
const tenTargets=new Set();
for(let i=0;i<10;i++){let s=getState();assert(!tenTargets.has(s.matchCommon));tenTargets.add(s.matchCommon);findButton("symbol",s.matchCommon).click();next();}
assert(getState().done);assert.equal(tenTargets.size,10);
ids["length"].value="all";
click("change-words");ids["vocab-grid"].querySelectorAll(".vocab-tile")[0].click();click("play");assert.equal(ev("active.length"),30);assert(document.querySelector('[data-mode="match"]').disabled);assert.equal(getState().mode,"listen");
const chooseZone=room=>ids.board.querySelectorAll(".room-tab").find(b=>b.textContent===ev("HOUSE_NAMES")[room]).click();
const assertTargetInZone=()=>{
 const s=getState();assert(s.total>0);assert(ev("active").includes(s.target));
 assert.equal(ev("houseSide(state.target)"),s.room);
 const objects=ids.board.querySelectorAll(".house-marker");
 assert.equal(objects.length,s.room===0?6:25);
 assert(objects.every(x=>ALL.includes(+x.dataset.id)));
 assert(findButton("house-marker",s.target));
 return s;
};
for(const mode of ["listen","detective"]){
 clickMode(mode);chooseZone(0);let outside=assertTargetInZone();
 const originalTarget=outside.target;
 const firstClue=mode==="detective"?ids.board.querySelector(".clue-text").textContent:WORDS[originalTarget];
 if(mode==="listen")ids.board.querySelectorAll("button").find(b=>b.textContent==="Show word").click();
 assert.equal(ids.board.querySelector(".clue-text").textContent,firstClue);
 // Switching before answering changes the question and clears the revealed hint.
 chooseZone(1);const inside=assertTargetInZone();assert.notEqual(inside.target,originalTarget);
 assert.equal(inside.score,0);assert.equal(inside.mistakes,0);
 ids.board.querySelector(".speak").click();assert.equal(spoken.at(-1),mode==="listen"?WORDS[inside.target]:logic.CLUES[inside.target]);
 if(mode==="listen"){assert(ids.board.querySelectorAll("button").some(b=>b.textContent==="Show word"));assert.equal(ids.board.querySelector(".clue-text"),null);}
 else assert.equal(ids.board.querySelector(".clue-text").textContent,logic.CLUES[inside.target]);
 // Answer inside first, then leave while the round is locked. It must remain possible.
 const firstInside=inside.target;
 findButton("house-marker",firstInside).click();assert(inside.locked);assert.equal(inside.score,1);
 assert(ids.board.querySelectorAll(".room-tab").every(b=>!b.disabled));
 chooseZone(0);assert.equal(getState(),outside);assert.equal(outside.target,originalTarget);assert.equal(outside.score,0);
 chooseZone(1);assert.equal(getState(),inside);assert.equal(inside.score,1);assert.equal(inside.index,1);assert.notEqual(inside.target,firstInside);assert(!inside.locked);
 // Complete each zone independently. Their targets together cover all selected words.
 const seen=new Set([firstInside]);
 for(const room of [1,0]){
  chooseZone(room);
  while(!getState().done){
   const s=assertTargetInZone();assert(!seen.has(s.target));seen.add(s.target);
   ids.board.querySelector(".speak").click();assert.equal(spoken.at(-1),mode==="listen"?WORDS[s.target]:logic.CLUES[s.target]);
   findButton("house-marker",s.target).click();assert(s.locked);next();
  }
  assert.equal(getState().score,getState().total);
  assert(ids.board.querySelectorAll(".room-tab").every(b=>!b.disabled));
 }
 assert.equal(seen.size,30);
 // Replaying the finished area leaves the other area's result intact.
 ids.controls.querySelectorAll("button").find(b=>b.textContent==="Play again").click();
 assert.equal(getState().score,0);assert(!getState().done);chooseZone(1);assert(getState().done);assert.equal(getState().score,getState().total);
}
// A ten-round limit is independent per zone. Outside has fewer than ten words.
ids["length"].value="10";clickMode("listen");chooseZone(0);assert.equal(getState().total,5);chooseZone(1);assert.equal(getState().total,10);
ids["length"].value="all";
for(const mode of ["lens","oven"]){
 clickMode(mode);
 for(let i=0;i<30;i++){
  const s=getState();assert(s.choices.every(x=>ev("active").includes(x)));
  if(mode==="lens"){assert(ids.board.querySelector(".lens-art-img").src.endsWith("magnifier.webp"));assert(ids.board.querySelector(".lens-inner"));}
  if(i===0){ids.controls.querySelector("button").click();assert.equal(s.hint,1)}
  findButton("word-choice",s.target).click();assert(s.locked);next();
 }assert(getState().done);
}
clickMode("thief");
for(let i=0;i<6;i++){
 const s=getState(),t=s.thief;const oldSlots=ids.board.querySelectorAll(".shelf-slot").map(x=>+x.dataset.id);assert.equal(oldSlots.length,t.shown.length);ids.controls.querySelector("button").click();
 assert.equal(s.phase,"find");
 assert.deepEqual(ids.board.querySelectorAll(".shelf-slot").map(x=>+x.dataset.id),oldSlots);
 assert.equal(ids.board.querySelectorAll(".empty-slot").length,t.missing.length);
 for(const id of t.missing){const b=findButton("small-picture",id);assert(b);b.click();}
 assert(s.locked);assert.equal(s.restored.size,t.missing.length);assert.equal(ids.board.querySelectorAll(".empty-slot").length,0);assert.deepEqual(ids.board.querySelectorAll(".shelf-slot").map(x=>+x.dataset.id),oldSlots);next();
}
assert(getState().done);
clickMode("delivery");
for(let i=0;i<6;i++){
 const s=getState(),d=s.delivery;assert(d.stock.every(x=>ev("active").includes(x)));assert.equal(ids.board.querySelectorAll(".shelf-row").length,2);
 if(i===0){const hide=ids.board.querySelectorAll("button").find(b=>b.textContent==="Hide order");hide.click();assert(s.hideOrder);ids.board.querySelectorAll("button").find(b=>b.textContent==="Show order").click();assert(!s.hideOrder);}
 for(const id of d.order)findButton("stock-item",id).click();
 assert.equal(s.packed.length,d.order.length);ids.controls.querySelector("button").click();assert(s.locked);next();
}
assert(getState().done);
click("change-words");click("clear");assert(ids.play.disabled);ids["vocab-grid"].querySelectorAll(".vocab-tile")[2].click();click("play");assert.equal(ev("active.length"),1);
for(const mode of ["listen","thief","lens","delivery","detective","oven"]){
 clickMode(mode);
 assert(getState().total>0);
 const s=getState();if(mode==="listen"||mode==="detective"){
  assert.equal(s.room,1);chooseZone(0);assert.equal(getState().total,0);assert.equal(ids.board.querySelectorAll(".house-marker").length,0);assert.match(ids.board.textContent,/No selected words/);
  chooseZone(1);assert.equal(getState(),s);assert.equal(s.target,2);findButton("house-marker",2).click();
  chooseZone(0);chooseZone(1);assert(s.done);assert.equal(s.score,1);
 }
 else if(mode==="thief"){ids.controls.querySelector("button").click();findButton("small-picture",2).click();}
 else if(mode==="delivery"){findButton("stock-item",2).click();ids.controls.querySelector("button").click();}
 else findButton("word-choice",2).click();
 assert(s.locked,"one picture "+mode);
}
assert.equal(new Set(ev("HOUSE_MAP.flat().map(p=>p[0])")).size,31);
for(const file of ["house-outside.webp","house-inside.webp","magnifier.webp"])assert(fs.statSync(__dirname+"/../assets/"+file).size>1000);
console.log("PASS: interactive controller tests — selection, 13/21/31 match modes, arbitrary subset, all seven games, all 30 vocabulary rounds, independent room queues, switching before and after answers, empty zones, hints, order hiding, one-word selections, and restart." )
