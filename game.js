"use strict";
const {WORDS,CLUES,ROOM_NAMES,ROOM_LAYOUT,ALL,roomOf,shuffle,pick,arrayEq,supported,makeMatchRounds,choices,makeThiefRound,makeDeliveryRound}=GameLogic;
const asset = id => "assets/" + WORDS[id].replaceAll(" ","-") + ".webp";
const $=id=>document.getElementById(id);
const board=$("board"),feedback=$("feedback"),controls=$("controls");
const CONFIG={
 match:["Find the Match","Find the one picture that appears on both cards. Say the word!"],
 listen:["Listen & Find","Listen to the word and find the object in the gingerbread house."],
 thief:["The Gingerbread Thief","Look carefully. What will the thief take?"],
 lens:["Magic Magnifying Glass","Look closely at the tiny details. What is hiding in the lens?"],
 delivery:["Gingerbread Delivery","Read the order and pack the right gingerbread objects."],
 detective:["Gingerbread Detective","Read the clue and find the matching object in the house."],
 oven:["The Magic Oven","Guess which cookie is baking. Then watch the icing appear!"]
};
let chosen=new Set(ALL),active=[...ALL],state={},generation=0,previousMode="match";
let explorerSessions=[],preferredSide=0;
const isExplorer=mode=>mode==="listen"||mode==="detective";
try{const stored=JSON.parse(localStorage.getItem("gingerbread-vocabulary-selection"));if(Array.isArray(stored)&&stored.length&&stored.every(x=>Number.isInteger(x)&&ALL.includes(x)))chosen=new Set(stored);}catch{}
const make=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;};
function image(id,cls){const im=make("img",cls);im.src=asset(id);im.alt="";im.draggable=false;return im;}
function graphic(src,cls){const im=make("img",cls);im.src="assets/"+src;im.alt="";im.draggable=false;return im;}
function btn(label,cls,fn){const b=make("button",cls,label);b.type="button";b.addEventListener("click",fn);return b;}
function speakText(text,onError){
 if(!("speechSynthesis" in window)||!("SpeechSynthesisUtterance" in window))return false;
 try{
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="en-GB";u.rate=.88;
  const voices=speechSynthesis.getVoices();const v=voices.find(v=>v.lang.toLowerCase()==="en-gb")||voices.find(v=>v.lang.toLowerCase().startsWith("en"));
  if(v)u.voice=v;u.onerror=event=>{if(!["canceled","interrupted"].includes(event.error))onError?.()};speechSynthesis.speak(u);return true;
 }catch{return false;}
}
function listenButton(text,label="Listen",large=false,onUnavailable=()=>setFeedback("Audio unavailable in this browser. You can show the word.","bad")){
 const b=btn(label,"speak"+(large?" large":""),()=>{if(!speakText(text,onUnavailable))onUnavailable()});
 const speaker=make("span","speak-icon","♪");speaker.setAttribute("aria-hidden","true");b.prepend(speaker);
 return b;
}
function setFeedback(msg="",tone=""){feedback.className="feedback"+(tone?" "+tone:"");feedback.textContent=msg;}
function selectWords(ids){chosen=new Set(ids);refreshPicker();}
function refreshPicker(){
 $("selected-count").textContent=chosen.size+"/31 selected";
 const show=$("show-words").checked;
 $("vocab-grid").replaceChildren();
 ALL.forEach(id=>{
  const selected=chosen.has(id);
  const b=btn("","vocab-tile"+(selected?" selected":""),()=>{
   if(chosen.has(id))chosen.delete(id);else chosen.add(id);
   b.classList.toggle("selected",chosen.has(id));b.setAttribute("aria-pressed",String(chosen.has(id)));
   check.textContent=chosen.has(id)?"✓":"";
   updatePickerNote();
  });
  b.setAttribute("aria-pressed",String(selected));b.setAttribute("aria-label",WORDS[id]);b.title=WORDS[id];b.dataset.id=id;
  const check=make("span","check-indicator",selected?"✓":"");check.setAttribute("aria-hidden","true");
  b.append(image(id),check);if(show)b.append(make("span","vocab-name",WORDS[id]));
  $("vocab-grid").append(b);
 });
 updatePickerNote();
}
function updatePickerNote(){
 $("selected-count").textContent=chosen.size+"/31 selected";
 const n=chosen.size;const note=$("picker-note");
 note.textContent=n===0?"Choose at least one picture to continue.":supported(n)?n+" pictures · "+({13:4,21:5,31:6}[n])+" per match card · All seven games available.":"All games except Find the Match (choose exactly 13, 21 or 31 pictures to unlock it).";
 note.classList.toggle("ok",supported(n));$("play").disabled=!n;
}
function openPicker(){
 generation++;if("speechSynthesis" in window)speechSynthesis.cancel();
 $("app").hidden=true;$("picker").hidden=false;$("restart").hidden=true;
 refreshPicker();window.scrollTo(0,0);
}
function launch(){
 if(!chosen.size)return;
 active=ALL.filter(id=>chosen.has(id));
 try{localStorage.setItem("gingerbread-vocabulary-selection",JSON.stringify(active));}catch{}
 $("picker").hidden=true;$("app").hidden=false;$("restart").hidden=false;
 $("vocab-count").textContent=active.length+" words";
 const match=document.querySelector('[data-mode="match"]');
 match.disabled=!supported(active.length);
 match.title=match.disabled?"Select exactly 13, 21 or 31 words to play this game.":"";
 start(previousMode==="match"&&!supported(active.length)?"listen":previousMode);window.scrollTo(0,0);
}
function totalFor(mode){
 if(mode==="thief"||mode==="delivery")return 6;
 const max=active.length;
 return $("length").value==="all"?max:Math.min(10,max);
}
function newZoneSession(mode,room){
 const order=shuffle(active.filter(id=>houseSide(id)===room));
 const total=$("length").value==="all"?order.length:Math.min(10,order.length);
 return {mode,room,order:order.slice(0,total),total,index:0,score:0,mistakes:0,locked:false,done:false};
}
function start(mode=previousMode){
 if(mode==="match"&&!supported(active.length)){mode="listen";}
 generation++;if("speechSynthesis" in window)speechSynthesis.cancel();
 previousMode=mode;
 state={mode,index:0,score:0,mistakes:0,total:totalFor(mode),locked:false,done:false};
 if(isExplorer(mode)){
  explorerSessions=HOUSE_NAMES.map((_,room)=>newZoneSession(mode,room));
  state=explorerSessions[preferredSide].total?explorerSessions[preferredSide]:explorerSessions.find(zone=>zone.total);
  preferredSide=state.room;
 }
 else if(mode==="match")state.matchRounds=makeMatchRounds(active);
 else if(mode==="thief"||mode==="delivery"){}
 else state.order=shuffle(active);
 document.querySelectorAll(".mode").forEach(b=>{b.classList.toggle("active",b.dataset.mode===mode);b.setAttribute("aria-pressed",String(b.dataset.mode===mode));});
 $("game-title").textContent=CONFIG[mode][0];$("instruction").textContent=CONFIG[mode][1];
 $("length-label").hidden=mode==="thief"||mode==="delivery";
 prepareRound();render();
}
function prepareRound(){
 state.locked=false;state.done=false;state.phase=null;state.hint=0;
 if(state.mode==="match"){state.matchCommon=state.matchRounds[state.index].target;}
 else if(state.mode==="thief"){state.thief=makeThiefRound(active,state.index);state.phase="memorise";state.restored=new Set();}
 else if(state.mode==="delivery"){state.delivery=makeDeliveryRound(active,state.index);state.packed=[];state.hideOrder=false;}
 else {
  state.target=state.order[state.index];
  if(["lens","oven"].includes(state.mode))state.choices=choices(state.target,active);
 }
}
function updateStats(){
 $("counter").textContent=Math.min(state.index+1,state.total)+"/"+state.total;
 $("score").textContent=state.score;$("mistakes").textContent=state.mistakes;
 const percent=Math.round(state.score/state.total*100)||0;
 $("progress").style.width=percent+"%";
 document.querySelector(".progress-track").setAttribute("aria-valuenow",percent);
}
function render(){
 board.replaceChildren();controls.replaceChildren();setFeedback("");updateStats();
 if(isExplorer(state.mode)){renderExplorer();return;}
 if(state.done){renderComplete();return;}
 if(state.mode==="match")renderMatch();
 else if(state.mode==="thief")renderThief();
 else if(state.mode==="lens")renderLens();
 else if(state.mode==="delivery")renderDelivery();
 else if(state.mode==="oven")renderOven();
}
function advanceRound(){
 if(state.index+1>=state.total){state.done=true;return;}
 state.index++;prepareRound();
}
function next(){
 if(!state.locked||state.done)return;
 generation++;
 advanceRound();render();
}
function markBad(el,message="Not quite. Try again!"){
 if(state.locked)return;state.mistakes++;updateStats();
 if(el){el.classList.add("bad");const t=generation;setTimeout(()=>{if(t===generation)el.classList.remove("bad")},420);}
 setFeedback(message,"bad");
}
function completeRound(message,id=null){
 if(state.locked)return;
 state.locked=true;state.score++;updateStats();
 board.querySelectorAll("button").forEach(b=>{if(!b.classList.contains("speak")&&!b.classList.contains("room-tab"))b.disabled=true;});
 setFeedback(message,"good");
 if(id!==null)feedback.append(make("strong","",WORDS[id]),listenButton(WORDS[id],"Say"));
 controls.replaceChildren(btn(state.index+1===state.total?"See results":"Next round →","primary",next));
}
function renderMatch(){
 const [l,r]=state.matchRounds[state.index].cards;
 const k=l.length,grid=make("div","match-board");
 [l,r].forEach((list,side)=>{
  const card=make("div","cookie-card");card.setAttribute("aria-label",side===0?"First card":"Second card");
  const positions=[];
  if(k===4){for(let i=0;i<4;i++){const a=(45+i*90)*Math.PI/180;positions.push({x:50+25.5*Math.cos(a),y:50+25.5*Math.sin(a),s:35});}}
  else if(k===5){for(let i=0;i<5;i++){const a=(-90+i*72)*Math.PI/180;positions.push({x:50+28.5*Math.cos(a),y:50+28.5*Math.sin(a),s:31});}}
  else {
   positions.push({x:50,y:50,s:27});
   for(let i=0;i<5;i++){const a=(-90+i*72)*Math.PI/180;positions.push({x:50+31*Math.cos(a),y:50+31*Math.sin(a),s:26});}
  }
  shuffle(list).forEach((id,pos)=>{
   const b=btn("","symbol",()=>{
    if(state.locked)return;
    if(id===state.matchCommon){
     board.querySelectorAll(".symbol").forEach(x=>{if(Number(x.dataset.id)===id)x.classList.add("good")});
     completeRound("Great match! Say it:",id);
    }else markBad(b);
   });
   b.dataset.id=id;b.setAttribute("aria-label","Picture "+(pos+1)+" on card "+(side+1));
   b.style.setProperty("--x",positions[pos].x+"%");b.style.setProperty("--y",positions[pos].y+"%");
   b.style.setProperty("--size",positions[pos].s+"%");b.style.setProperty("--rot",(Math.random()*18-9)+"deg");
   b.append(image(id));card.append(b);
  });
  grid.append(card);
 });
 board.append(grid);
}
// The illustrated house is always intact. Only lesson targets are selected;
// the other squares give children meaningful visual distractors.
const HOUSE_NAMES=["Outside","Inside"];
const HOUSE_MAP=[
 [[0,40.8,65.1],[1,32.8,61.7],[3,46.7,30.4],[4,54.2,17.8],[5,60.6,82.8],[6,80,51.9]],
 [[2,40.8,93.3],[7,18.1,76.9],[8,3.9,71.4],[9,13.2,70.5],[10,50.3,60.6],[11,69,69.3],[12,75.4,89.3],
  [13,23.1,62],[14,15.7,64.1],[15,35.3,11.5],[16,47.5,26.8],[17,69.8,15.3],[18,72.1,29.1],[19,28.8,27.4],
  [20,38.5,29.3],[21,56.1,18.5],[22,57.7,29.5],[23,87.1,47.8],[24,93.5,44.9],[25,83,70.5],
  [26,69,50.6],[27,92.6,60.6],[28,90,70.7],[29,22.5,89.9],[30,17.9,85.8]]
];
const houseSide=id=>HOUSE_MAP.findIndex(points=>points.some(([word])=>word===id));
function roomTabs(current,change){
 const tabs=make("div","room-tabs");tabs.setAttribute("aria-label","House views");
 HOUSE_NAMES.forEach((name,index)=>{
  const b=btn(name,"room-tab"+(index===current?" current":""),()=>change(index));
  b.setAttribute("aria-pressed",String(index===current));tabs.append(b);
 });
 return tabs;
}
function houseScene(side,onClick){
 const stage=make("div","scene house-scene");
 stage.setAttribute("aria-label",HOUSE_NAMES[side]+" of the gingerbread house");
 stage.append(graphic(side===0?"house-outside.webp":"house-inside.webp","house-picture"));
 if(onClick)HOUSE_MAP[side].forEach(([id,x,y],index)=>{
  const b=btn("","house-marker",()=>onClick(id,b));
  b.dataset.id=id;b.setAttribute("aria-label","Picture "+(index+1));
  b.style.setProperty("--x",x+"%");b.style.setProperty("--y",y+"%");
  stage.append(b);
 });
 return stage;
}
// Two fixed shelves with balanced rows. All pictures have the same maximum
// bounds, and removing an item never changes the remaining positions.
function shelfRows(stage,items){
 const split=Math.ceil(items.length/2);
 [items.slice(0,split),items.slice(split)].forEach((list,index)=>{
  const row=make("div","shelf-row shelf-row-"+index);
  row.style.setProperty("--cols",Math.max(1,list.length));
  row.append(...list);stage.append(row);
 });
 return stage;
}
function thiefShelf(t,remember=false){
 const stage=make("div","scene shelf-stage thief-shelf");
 const slots=t.shown.map(id=>{
  const restored=state.restored.has(id);
  const missing=!remember&&t.missing.includes(id)&&!restored;
  const slot=make("div","shelf-slot"+(missing?" empty-slot":"")+(restored?" restored-slot":""));
  slot.dataset.id=id;
  if(!missing)slot.append(image(id));
  else slot.setAttribute("aria-label","Empty shelf space");
  return slot;
 });
 return shelfRows(stage,slots);
}
// Each house view has its own shuffled question list and score. Changing
// the view also changes the target, rather than asking about hidden objects.
function switchRoom(room){
 if(room===state.room)return;
 generation++;if("speechSynthesis" in window)speechSynthesis.cancel();
 // If an answer was accepted, save its score and advance before leaving.
 if(state.locked&&!state.done)advanceRound();
 state=explorerSessions[room];preferredSide=room;
 if(state.total&&!state.done)prepareRound();
 render();
}
function restartZone(){
 const {mode,room}=state;
 generation++;if("speechSynthesis" in window)speechSynthesis.cancel();
 state=explorerSessions[room]=newZoneSession(mode,room);
 if(state.total)prepareRound();render();
}
function renderExplorer(){
 const id=state.target,task=make("div","explorer-task");
 const tabs=roomTabs(state.room,switchRoom);
 if(!state.total||state.done){
  const area=HOUSE_NAMES[state.room];
  task.append(make("span","clue-text",state.done?"Well done! "+area+" completed.":"No selected words for "+area+"."));
  board.append(task,tabs,houseScene(state.room));
  if(state.done){
   setFeedback(state.score+" rounds completed · "+state.mistakes+" mistakes","good");
   controls.append(btn("Play again","primary",restartZone));
  }else setFeedback("Choose the other area or change vocabulary.");
  controls.append(btn("Change vocabulary","secondary",openPicker));
  return;
 }
 if(state.mode==="listen"){
  task.append(listenButton(WORDS[id],"Listen",true,()=>{setFeedback("Audio unavailable. Use Show word.","bad")}));
  const hint=btn("Show word","secondary",()=>hint.replaceWith(make("strong","clue-text",WORDS[id])));
  task.append(hint);
 }else {
  task.append(make("span","clue-text",CLUES[id]),listenButton(CLUES[id],"Listen"));
 }
 board.append(task,tabs);
 function check(candidate,b){
  if(state.locked)return;
  if(candidate===id){b.classList.add("good");completeRound(state.mode==="detective"?"Case solved!":"You found it!",id);}
  else markBad(b);
 }
 board.append(houseScene(state.room,check));
}
function renderThief(){
 const t=state.thief;
 const heading=make("div","story-prompt");
 if(state.phase==="memorise"){
  heading.textContent="Remember these pictures. Click Ready when you have looked carefully.";
  board.append(heading,thiefShelf(t,true));
  controls.append(btn("I'm ready!","primary",()=>{
   if(state.phase!=="memorise")return;state.phase="dark";
   const stage=board.querySelector(".scene");const cover=make("div","blackout");
   cover.append(graphic("guide.webp","shadow-guide"),make("strong","","Oh no! The thief is here…"));stage.append(cover);
   controls.replaceChildren();const stamp=generation;
   setTimeout(()=>{if(generation!==stamp)return;state.phase="find";render();},1150);
  }));
 }else if(state.phase==="find"){
  const remaining=t.missing.filter(id=>!state.restored.has(id));
  heading.textContent="The lights are back! Find "+remaining.length+" missing "+(remaining.length===1?"object.":"objects.");
  const stage=thiefShelf(t);
  board.append(heading,stage);
  const tray=make("div","thief-tray");
  t.options.forEach(id=>{
   const b=btn("","small-picture",()=>{
    if(state.locked)return;
    if(!t.missing.includes(id)||state.restored.has(id)){markBad(b,"That wasn't stolen. Try another picture.");return;}
    state.restored.add(id);b.classList.add("good");b.disabled=true;
    board.querySelector(".scene").replaceWith(thiefShelf(t));
    const count=t.missing.length-state.restored.size;
    heading.textContent=count?"Find "+count+" more.":"Everything is back!";
    if(count===0)completeRound("Wonderful! You found every missing object.");
    else {setFeedback("Found: "+WORDS[id]+"!","good");feedback.append(listenButton(WORDS[id],"Say"));}
   });
   b.dataset.id=id;b.setAttribute("aria-label","Picture option "+(t.options.indexOf(id)+1));b.append(image(id));
   if(state.restored.has(id)){b.disabled=true;b.classList.add("good");}
   tray.append(b);
  });
  board.append(tray);
 }
}
function wordChoices(correct,after){
 const grid=make("div","word-grid");state.choices.forEach(id=>{
  const b=btn(WORDS[id],"word-choice",()=>{
   if(state.locked)return;
   if(id!==correct){markBad(b);return;}
   b.classList.add("good");after();completeRound("That's it!",correct);
  });
  b.dataset.id=id;grid.append(b);
 });return grid;
}
function renderLens(){
 const id=state.target,visual=make("div","lens-visual"),frame=make("div","lens-art"),inner=make("div","lens-inner"),pic=image(id,"lens-picture");
 frame.append(graphic("magnifier.webp","lens-art-img"),inner);inner.append(pic);visual.append(frame);
 const setZoom=()=>{pic.style.transform="scale("+[4.2,2.4,1.4][Math.min(2,state.hint)]+")"};
 setZoom();
 const hint=btn("Zoom out","secondary",()=>{
  if(state.locked)return;state.hint=Math.min(2,state.hint+1);setZoom();hint.disabled=state.hint===2;
 });
 board.append(visual,wordChoices(id,()=>{pic.style.transform="scale(1)";visual.classList.add("revealed");}));
 controls.append(hint);setFeedback("Say the word, then choose your answer.");
}
function renderOven(){
 const id=state.target,oven=make("div","oven-visual"),casing=make("div","oven-body"),mouth=make("div","oven-mouth"),tray=make("div","oven-tray"),layer=make("div","oven-object"),shadow=image(id,"silhouette"),colour=image(id,"iced-cookie");
 layer.append(shadow,colour);tray.append(layer);mouth.append(tray);casing.append(make("div","oven-icing"),mouth,make("div","oven-shelf"));oven.append(casing);
 const hint=btn("Reveal a little icing","secondary",()=>{
  if(state.locked)return;state.hint=Math.min(2,state.hint+1);
  colour.style.clipPath="inset(0 0 "+(state.hint===1?70:40)+"% 0)";
  hint.disabled=state.hint===2;
 });
 board.append(oven,wordChoices(id,()=>{colour.style.clipPath="inset(0)";oven.classList.add("baked");}));
 controls.append(hint);setFeedback("What is baking inside?");
}
function renderDelivery(){
 const d=state.delivery;
 const area=make("div","delivery-area"),orderCard=make("div","order-card"),orderText=make("div","order-list"),header=make("div","order-header");
 header.append(make("h3","","Order #"+(state.index+1).toString().padStart(2,"0")),btn(state.hideOrder?"Show order":"Hide order","secondary",()=>{state.hideOrder=!state.hideOrder;render();}));
 orderCard.append(header);
 if(state.hideOrder)orderText.append(make("p","hidden-order","Order hidden. Can you remember it?"));
 else d.order.forEach(id=>orderText.append(make("div","order-line",WORDS[id])));
 orderCard.append(orderText);
 const crate=make("div","parcel");crate.append(make("h3","","Your parcel"));
 const slots=make("div","parcel-slots");
 for(let i=0;i<d.order.length;i++){
  const id=state.packed[i];
  const b=btn("","parcel-slot"+(id!==undefined?" filled":""),()=>{
   if(id===undefined||state.locked)return;state.packed.splice(i,1);render();
  });
  if(id!==undefined){b.append(image(id),make("span","remove-mark","×"));b.setAttribute("aria-label","Remove item "+(i+1));}
  else {b.disabled=true;b.textContent="+";b.setAttribute("aria-label","Empty parcel space");}
  slots.append(b);
 }
 crate.append(slots);
 area.append(orderCard,crate);
 const stock=make("div","shelf-stage stock-tray"),stockItems=[];
 d.stock.forEach(id=>{
  const b=btn("","stock-item",()=>{
   if(state.locked||state.packed.length>=d.order.length||state.packed.includes(id))return;
   state.packed.push(id);render();
  });
  b.dataset.id=id;b.setAttribute("aria-label","Stock picture "+(d.stock.indexOf(id)+1));b.append(image(id));
  if(state.packed.includes(id)){b.disabled=true;b.classList.add("packed");}
  else if(state.packed.length>=d.order.length)b.disabled=true;
  stockItems.push(b);
 });
 shelfRows(stock,stockItems);
 board.append(area,make("h3","stock-heading","Choose from the gingerbread shop"),stock);
 const send=btn("Send parcel","primary",()=>{
  if(state.locked)return;
  if(arrayEq(state.packed,d.order)){crate.classList.add("delivered");completeRound("Order delivered! Great work.");}
  else markBad(crate,"Check the order. Remove the wrong pictures from the parcel.");
 });
 send.disabled=state.packed.length!==d.order.length;
 controls.append(send);
 setFeedback("Choose "+d.order.length+" pictures. Tap a packed picture to remove it.");
}
function renderComplete(){
 const wrap=make("div","completed");
 wrap.append(graphic("guide.webp","celebration-guide"),make("h3","","Well done!"),make("p","",state.score+" rounds completed · "+state.mistakes+" mistakes"));
 board.append(wrap);controls.append(btn("Play again","primary",()=>start()),btn("Change vocabulary","secondary",openPicker));
}
$("pickall").addEventListener("click",()=>selectWords(ALL));
$("pick13").addEventListener("click",()=>selectWords(pick(ALL,13)));
$("pick21").addEventListener("click",()=>selectWords(pick(ALL,21)));
$("clear").addEventListener("click",()=>selectWords([]));
$("show-words").addEventListener("change",refreshPicker);
$("play").addEventListener("click",launch);
$("change-words").addEventListener("click",openPicker);
$("restart").addEventListener("click",()=>start());
$("length").addEventListener("change",()=>start());
document.querySelectorAll(".mode").forEach(b=>b.addEventListener("click",()=>start(b.dataset.mode)));
ALL.forEach(id=>{const im=new Image();im.src=asset(id)});
refreshPicker();
