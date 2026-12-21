"use strict";
(() => {
  const {CatchGameConfig:c,CatchGameEngine:e,CatchGameDifficulty:d,CatchGameProfiles:p,CatchGameTransactions:t}=window;
  const note=document.getElementById("command-note");
  if(!c||!e||!d||!p||!t){if(note)note.textContent="Game engine failed to load; see browser console.";return;}
  const state={users:new Map(),current:"1001",feed:[]}, now=()=>new Date().toISOString();
  const seeds=[
    ["1001","playerone","PlayerOne",{isBroadcaster:true}],
    ["1002","stargazer","StarGazer",{watchtimeSeconds:900000,isFollowing:true,followStartedUtc:"2021-01-01T00:00:00Z",badges:["founder"]}],
    ["1003","moonlight","Moonlight",{watchtimeSeconds:180000,isFollowing:true,followStartedUtc:"2024-01-01T00:00:00Z",subscription:{currentTier:1,lifetimeSeconds:15552000,isSubscribed:true}}],
    ["1004","nightowl","NightOwl",{watchtimeSeconds:3600000,isFollowing:true,followStartedUtc:"2022-01-01T00:00:00Z",moderator:{isModerator:true,moderatorSeconds:31536000}}],
    ["1005","pixelfox","PixelFox",{watchtimeSeconds:36000,isFollowing:true,followStartedUtc:"2025-01-01T00:00:00Z"}],
    ["1006","crimson","Crimson",{watchtimeSeconds:720000,isFollowing:true,followStartedUtc:"2023-01-01T00:00:00Z",subscription:{currentTier:3,lifetimeSeconds:63072000,isSubscribed:true}}]
  ];
  seeds.forEach(([id,login,displayName,extra])=>{const x=p.createPlayerProfile({id,login,displayName},now());Object.assign(x,extra);state.users.set(id,x);});
  const me=()=>state.users.get(state.current), luck=x=>{const n=p.getCatcherLevel(x.successfulCatches),r=c.catcherProgression.find(v=>v.level===n);return r?r.mutationLuck:c.catcherProgression.at(-1).mutationLuck+(n-11)*.01;};
  const esc=s=>String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const odds=n=>Math.round(n).toLocaleString();
  function say(s,error=false){if(note){note.textContent=s;note.classList.toggle("error",error);}}
  function draw(){
    activities.length=0;state.feed.slice(-100).forEach(x=>activities.push(x));displayFeed();
    collectibles.length=0;me().collection.forEach(x=>collectibles.push({name:x.displayName,rarity:Math.round(x.combinedOddsDenominator),mutation:(x.mutations||[]).join(" + ")||null,icon:"✦",style:(x.mutations||[]).includes("Golden")?"golden":""}));displayCollection();
    const summary=document.querySelector("#collections .collection-summary");
    if(summary){const list=me().collection,rare=list.reduce((a,b)=>!a||b.combinedOddsDenominator>a.combinedOddsDenominator?b:a,null);summary.innerHTML=`<div><span>COLLECTED</span><strong>${list.length}</strong></div><div><span>UNIQUE PLAYERS</span><strong>${new Set(list.map(x=>x.targetUserId)).size}</strong></div><div><span>RAREST CATCH</span><strong>${rare?"1 / "+odds(rare.combinedOddsDenominator):"—"}</strong></div>`;}
    const leaders=e.getTopCatchers([...state.users.values()],10),list=document.querySelector("#leaderboard .leaderboard-list");
    if(list)list.innerHTML='<div class="leaderboard-header"><span>PLAYER</span><span>COLLECTION POINTS</span><span>UNIQUE PEOPLE</span></div>'+leaders.map(x=>`<div class="leader-row"><span class="leader-name"><b>${String(x.rank).padStart(2,"0")}</b> ${esc(x.displayName)}</span><strong class="leader-points">${odds(x.rarityPoints)}</strong><span class="leader-unique">${x.uniqueCollectibles}</span></div>`).join("");
    const viewer=document.querySelector(".viewer"),name=viewer?.querySelector("span:not(.online-dot)");if(name)name.textContent=me().displayName;
    const avatar=document.querySelector(".viewer-avatar");if(avatar)avatar.textContent=me().displayName[0].toUpperCase();
    const stat=document.querySelector("#profiles .profile-stats");if(stat){const prog=p.getProgressToNextLevel(me().successfulCatches);stat.innerHTML=`<div class="stat"><span>SUCCESSFUL CATCHES</span><strong>${me().successfulCatches}</strong></div><div class="stat"><span>CATCHER LEVEL</span><strong>${prog.level}</strong></div><div class="stat"><span>MUTATION LUCK</span><strong>${luck(me())}%</strong></div>`;}
    const trait=me().activeTrait||"None",card=document.querySelector("#traits .active-trait-card");if(card){card.querySelector("h2").textContent=trait;card.querySelector(".trait-description").textContent=trait==="Critical"?"Your Just_ mutation chance is increased to 5%.":"Trait effects are applied by the game engine.";}
    const msg=document.getElementById("roll-message");if(msg)msg.textContent=me().traitLastRolledUtc?"Last rolled: "+new Date(me().traitLastRolledUtc).toLocaleString():"You have not rolled a trait today.";
  }
  function catchUser(name){
    const catcher=me(),target=[...state.users.values()].find(x=>x.username.toLowerCase()===name.toLowerCase()||x.displayName.toLowerCase()===name.toLowerCase());
    if(!target){say("Unknown preview player. Try: "+[...state.users.values()].map(x=>x.username).join(", "),true);return;}
    if(target.twitchUserId===catcher.twitchUserId){say("You can't catch yourself.",true);return;}
    const result=t.executeCatch({catcherProfile:catcher,targetProfile:target,progression:c,mutationLuckPercent:luck(catcher),now:now()});
    state.users.set(catcher.twitchUserId,result.catcherProfile);state.feed.push({...result.event,time:"Just now",rarity:result.event.rarity||0});
    say(result.success?`Caught ${target.displayName}${result.collectible.mutations.length?" with "+result.collectible.mutations.join(" + "):""}! Rarity: 1 / ${odds(result.collectible.combinedOddsDenominator)}.`:`Failed to catch ${target.displayName}. Chance: ${result.targetOdds.catchChanceFraction}.`);
    draw();
  }
  const viewer=document.querySelector(".viewer");
  if(viewer){const select=document.createElement("select");select.id="preview-player-select";select.setAttribute("aria-label","Switch preview player");select.innerHTML=seeds.map(x=>`<option value="${x[0]}">${esc(x[2])}</option>`).join("");select.addEventListener("change",()=>{state.current=select.value;draw();say("Previewing as "+me().displayName+". Twitch sign-in is not connected.");});viewer.append(select);}
  catchForm.addEventListener("submit",ev=>{ev.preventDefault();ev.stopImmediatePropagation();const m=catchInput.value.trim().match(/^!catch\s+(.+)$/i);if(!m){say("Use !catch followed by a username.",true);return;}catchUser(m[1].trim().replace(/^@/,""));catchInput.value="";},true);
  document.getElementById("roll-trait")?.addEventListener("click",ev=>{ev.preventDefault();ev.stopImmediatePropagation();const x=me(),today=new Date().toISOString().slice(0,10);if(x.traitLastRolledUtc&&new Date(x.traitLastRolledUtc).toISOString().slice(0,10)===today){say("You've already rolled a trait today.",true);return;}const roll=e.rollTrait();state.users.set(x.twitchUserId,{...x,activeTrait:roll.trait,traitLastRolledUtc:now()});say(`You rolled ${roll.trait} (${roll.tier})!`);draw();},true);
  const search=document.getElementById("profile-search");search?.addEventListener("keydown",ev=>{if(ev.key!=="Enter")return;ev.preventDefault();ev.stopImmediatePropagation();const q=search.value.trim().replace(/^@/,"").toLowerCase(),x=[...state.users.values()].find(v=>v.username===q||v.displayName.toLowerCase()===q);if(!x){say("No preview profile found.",true);return;}state.current=x.twitchUserId;document.getElementById("preview-player-select").value=state.current;draw();say("Showing "+x.displayName+"'s preview profile.");},true);
  draw();say("Playable local preview ready. Switch players, use !catch username, and roll one trait per day. Twitch and saved accounts are not connected yet.");
  console.info("Catch Game playable preview initialized.");
})();