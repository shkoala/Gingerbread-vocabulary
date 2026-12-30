"use strict";
(function(root,factory){const v=factory();if(typeof module==="object"&&module.exports)module.exports=v;else root.GameLogic=v;})(typeof globalThis!=="undefined"?globalThis:this,()=>{
 const WORDS=["door","walls","floor","roof","chimney","yard","tree","table","chairs","plates","stairs","couch","rug","drinks","mug","window","bed","clothes","thread","toys","blocks","teddy bear","socks","clock","plant","books","lamp","fireplace","logs","bone","dog"];
 const CLUES=[
  "You open it to go into a room.",
  "These go around a room. You can hang pictures on them.",
  "You walk on it inside the house.",
  "It is on top of the house. It keeps the rain out.",
  "Smoke goes out through it.",
  "It is an open space outside the house. You can play there.",
  "It has a trunk and branches. You can decorate it at Christmas.",
  "You put food on it when you eat.",
  "These have seats and backs. One person can sit on each one.",
  "You put your food on these when you eat.",
  "You walk up and down these to get to another floor.",
  "Two or three people can sit on it at the same time.",
  "It is soft and colourful. You put it on the floor.",
  "You can have water, juice or hot chocolate. What are these?",
  "You drink from it. It has a handle.",
  "You look through it to see outside.",
  "You sleep in it at night.",
  "You wear these on your body: shirts, trousers and jumpers.",
  "It is long and thin. You use it to sew.",
  "Children play with these. A train and a rocking horse are examples.",
  "You can build a tower with these little cubes.",
  "It is a soft toy. It looks like a bear.",
  "You wear these on your feet inside your shoes.",
  "It tells you the time.",
  "It grows in a pot. It needs water and light.",
  "You can open these and read stories.",
  "You turn it on when it is dark.",
  "You can make a fire in it to keep a room warm.",
  "These are pieces of wood. You can put them on a fire.",
  "A dog likes to chew it.",
  "It is an animal. It can bark and wag its tail."
 ];
 const ROOM_NAMES=["Courtyard","Kitchen","Living room","Bedroom"];
 const ROOM_LAYOUT=[
  // Outside: pieces of the gingerbread house and courtyard.
  [{id:0,x:51,y:57,w:20,h:43,z:4},{id:1,x:50,y:45,w:46,h:49,z:2},{id:3,x:49,y:18,w:50,h:29,z:3},{id:4,x:72,y:13,w:12,h:30,z:4},{id:5,x:50,y:84,w:57,h:27,z:1},{id:6,x:88,y:62,w:18,h:48,z:3}],
  // Kitchen: wall, furnishings and tableware. Small objects are placed at the table's height.
  [{id:2,x:51,y:85,w:66,h:28,z:1},{id:7,x:48,y:67,w:40,h:43,z:2},{id:8,x:21,y:68,w:25,h:40,z:3},{id:9,x:43,y:48,w:17,h:17,z:5},{id:13,x:58,y:43,w:18,h:23,z:5},{id:14,x:71,y:52,w:13,h:21,z:5}],
  // Living room: objects on the wall, floor and furniture.
  [{id:10,x:87,y:49,w:20,h:68,z:2},{id:11,x:34,y:63,w:39,h:42,z:2},{id:12,x:42,y:87,w:46,h:22,z:1},{id:15,x:32,y:23,w:23,h:35,z:2},{id:23,x:60,y:22,w:12,h:24,z:4},{id:24,x:14,y:48,w:13,h:25,z:4},{id:25,x:63,y:77,w:17,h:23,z:4},{id:26,x:58,y:45,w:13,h:41,z:3},{id:27,x:74,y:52,w:24,h:47,z:2},{id:28,x:77,y:77,w:15,h:18,z:4},{id:29,x:14,y:89,w:15,h:14,z:5},{id:30,x:19,y:76,w:18,h:24,z:4}],
  // Bedroom: toys, bed, clothes and sewing things.
  [{id:16,x:37,y:60,w:47,h:55,z:2},{id:17,x:74,y:28,w:26,h:35,z:3},{id:18,x:81,y:77,w:17,h:23,z:4},{id:19,x:18,y:85,w:27,h:22,z:4},{id:20,x:53,y:88,w:17,h:21,z:4},{id:21,x:39,y:53,w:16,h:29,z:4},{id:22,x:68,y:69,w:17,h:26,z:4}]
 ];
 const ALL=WORDS.map((_,i)=>i);
 const roomOf=id=>ROOM_LAYOUT.findIndex(room=>room.some(item=>item.id===id));
 const shuffle=list=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 const pick=(list,n)=>shuffle(list).slice(0,Math.max(0,n));
 const arrayEq=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
 const supported=n=>[13,21,31].includes(n);
 // For q=4 use GF(2^2), not arithmetic modulo four.
 const add=(a,b,q)=>q===4?a^b:(a+b)%q;
 function mul(a,b,q){
  if(q!==4)return a*b%q;
  let result=0;
  while(b){if(b&1)result^=a;b>>=1;a<<=1;if(a&4)a^=7;}
  return result;
 }
 function makeDeck(ids){
  if(!supported(ids.length)||new Set(ids).size!==ids.length)throw Error("Choose exactly 13, 21 or 31 distinct symbols.");
  const q=({13:3,21:4,31:5})[ids.length],map=shuffle(ids),deck=[];
  for(let m=0;m<q;m++)for(let b=0;b<q;b++){
   const line=[];for(let x=0;x<q;x++)line.push(map[x*q+add(mul(m,x,q),b,q)]);
   line.push(map[q*q+m]);deck.push(line);
  }
  for(let x=0;x<q;x++){const line=[];for(let y=0;y<q;y++)line.push(map[x*q+y]);line.push(map[q*q+q]);deck.push(line);}
  deck.push(Array.from({length:q+1},(_,i)=>map[q*q+i]));
  validateDeck(deck,ids);
  return shuffle(deck).map(shuffle);
 }
 function validateDeck(deck,ids){
  const n=ids.length,k=Math.round((1+Math.sqrt(4*n-3))/2);
  if(deck.length!==n||deck.some(l=>l.length!==k||new Set(l).size!==k||l.some(x=>!ids.includes(x))))throw Error("Invalid deck");
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(deck[i].filter(x=>deck[j].includes(x)).length!==1)throw Error("Two cards must share exactly one picture");
  for(const id of ids)if(deck.filter(l=>l.includes(id)).length!==k)throw Error("Invalid picture frequency");
  return true;
 }
 // Each round gets a different target word. Every pair still comes from
 // the mathematically valid deck; once a target is used it cannot recur.
 // Avoid both cards from the previous round and balance card usage.
 function makeMatchRounds(ids){
  const deck=makeDeck(ids),usage=deck.map(()=>0);
  let previous=[];
  return shuffle(ids).map(target=>{
   const eligible=shuffle(deck.map((card,index)=>({card,index})).filter(({card,index})=>card.includes(target)&&!previous.includes(index)));
   eligible.sort((a,b)=>usage[a.index]-usage[b.index]);
   const pair=eligible.slice(0,2);
   if(pair.length!==2)throw Error("Not enough cards for target");
   previous=pair.map(({index})=>index);
   previous.forEach(index=>usage[index]++);
   return {target,cards:pair.map(({card})=>shuffle(card))};
  });
 }
 function choices(target,ids,max=4){return shuffle([target,...pick(ids.filter(x=>x!==target),max-1)]);}
 function makeThiefRound(ids,index){
  const rooms=ROOM_LAYOUT.map((_,r)=>ids.filter(id=>roomOf(id)===r)).filter(a=>a.length);
  const max=Math.max(...rooms.map(a=>a.length));
  const usable=rooms.filter(a=>a.length>=Math.min(3,max));
  const group=pick(usable,1)[0],room=roomOf(group[0]);
  const shown=pick(group,Math.min(8,group.length));
  const missing=pick(shown,Math.min(shown.length,1+Math.floor(index/2),3));
  const distract=pick(ids.filter(id=>!missing.includes(id)),Math.max(3,5-missing.length));
  return {room,shown,missing,options:shuffle([...missing,...distract])};
 }
 function makeDeliveryRound(ids,index){
  const order=pick(ids,Math.min(ids.length,2+Math.floor(index/2),4));
  const stock=shuffle([...order,...pick(ids.filter(id=>!order.includes(id)),Math.max(0,Math.min(ids.length,10)-order.length))]);
  return {order,stock};
 }
 return {WORDS,CLUES,ROOM_NAMES,ROOM_LAYOUT,ALL,roomOf,shuffle,pick,arrayEq,supported,makeDeck,validateDeck,makeMatchRounds,choices,makeThiefRound,makeDeliveryRound};
});
