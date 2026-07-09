// Moveset fetching - pulls real learnset data from PokeAPI on demand (needs internet the
// first time per Pokemon), then caches locally so it's available offline after that.
// This exists because hand-typing accurate multi-generation movesets for 151 Pokemon
// isn't reliable to do from memory - PokeAPI is the actual source of truth for this.

const VG_TO_GEN = {
  "red-blue":1,"yellow":1,
  "gold-silver":2,"crystal":2,
  "ruby-sapphire":3,"emerald":3,"firered-leafgreen":3,"colosseum":3,"xd":3,
  "diamond-pearl":4,"platinum":4,"heartgold-soulsilver":4,
  "black-white":5,"black-2-white-2":5,
  "x-y":6,"omega-ruby-alpha-sapphire":6,
  "sun-moon":7,"ultra-sun-ultra-moon":7,"lets-go-pikachu-lets-go-eevee":7,
  "sword-shield":8,"brilliant-diamond-shining-pearl":8,"legends-arceus":8,
  "scarlet-violet":9
};
const GEN_ROMAN = {1:"I",2:"II",3:"III",4:"IV",5:"V",6:"VI",7:"VII",8:"VIII",9:"IX"};

function titleCaseMove(kebab){
  return kebab.split("-").map(w=>w[0].toUpperCase()+w.slice(1)).join(" ");
}

function movesetCacheKey(id){ return `moveset_v1_${id}`; }
function getCachedMoveset(id){
  try{
    const cached = localStorage.getItem(movesetCacheKey(id));
    return cached ? JSON.parse(cached) : null;
  }catch(e){ return null; }
}
function setCachedMoveset(id, data){
  try{ localStorage.setItem(movesetCacheKey(id), JSON.stringify(data)); }catch(e){}
}

// Called automatically when a detail page renders - shows cached data instantly, no click needed.
function renderMovesetSection(id){
  const cached = getCachedMoveset(id);
  if(cached){
    renderMovesetData(cached);
    return;
  }
  const container = document.getElementById("movesetWrap");
  container.innerHTML = `<button class="back-btn" style="background:var(--accent-deep);color:#fff;padding:9px 16px;border-radius:999px;font-weight:600" onclick="loadMovesets(${id})">Load this Pokemon's movesets &darr;</button>
    <p style="color:var(--muted);font-size:0.78rem;margin-top:6px">Or use "Sync All" on the Dex tab to fetch and save every Pokemon's movesets in one go.</p>`;
}

async function loadMovesets(id){
  const container = document.getElementById("movesetWrap");
  container.innerHTML = `<p style="color:var(--muted);font-size:0.85rem">Loading from PokeAPI...</p>`;
  try{
    const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
    if(!res.ok) throw new Error("Fetch failed: " + res.status);
    const data = await res.json();
    const parsed = parsePokeApiMoves(data.moves);
    setCachedMoveset(id, parsed);
    renderMovesetData(parsed);
  }catch(err){
    container.innerHTML = `<p style="color:var(--muted);font-size:0.85rem">
      Couldn't reach PokeAPI (no internet right now?). Try again when you're online, or use "Sync All" on the Dex tab once you have a connection.
    </p>`;
  }
}

function countCachedMovesets(){
  let n = 0;
  for(let id=1; id<=151; id++){ if(getCachedMoveset(id)) n++; }
  return n;
}

let syncing = false;
async function syncAllMovesets(){
  if(syncing) return;
  syncing = true;
  const btn = document.getElementById("syncBtn");
  const status = document.getElementById("syncStatus");
  let done = countCachedMovesets();
  let failed = 0;
  btn.disabled = true;
  for(let id=1; id<=151; id++){
    if(getCachedMoveset(id)) continue;
    status.textContent = `Syncing... ${done}/151 (Pokemon #${id})`;
    try{
      const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
      if(!res.ok) throw new Error();
      const data = await res.json();
      setCachedMoveset(id, parsePokeApiMoves(data.moves));
      done++;
    }catch(e){
      failed++;
    }
    // small delay between requests to be a good API citizen (PokeAPI's fair-use ask)
    await new Promise(r=>setTimeout(r, 120));
  }
  status.textContent = failed>0
    ? `Done - ${done}/151 saved offline. ${failed} failed (connection dropped?) - run Sync All again to retry those.`
    : `All 151 movesets saved offline. You won't need internet for this again.`;
  btn.disabled = false;
  syncing = false;
}

function parsePokeApiMoves(moves){
  // Structure: { [gen]: { levelUp: [{name,level}], machine: [name], tutor: [name], egg: [name] } }
  const byGen = {};
  moves.forEach(mEntry=>{
    const moveName = titleCaseMove(mEntry.move.name);
    mEntry.version_group_details.forEach(vgd=>{
      const gen = VG_TO_GEN[vgd.version_group.name];
      if(!gen) return; // skip version groups we haven't mapped (rare side-games)
      if(!byGen[gen]) byGen[gen] = {levelUp:[], machine:new Set(), tutor:new Set(), egg:new Set()};
      const method = vgd.move_learn_method.name;
      if(method==="level-up"){
        if(!byGen[gen].levelUp.some(m=>m.name===moveName && m.level===vgd.level_learned_at)){
          byGen[gen].levelUp.push({name:moveName, level:vgd.level_learned_at});
        }
      } else if(method==="machine"){
        byGen[gen].machine.add(moveName);
      } else if(method==="tutor"){
        byGen[gen].tutor.add(moveName);
      } else if(method==="egg"){
        byGen[gen].egg.add(moveName);
      }
    });
  });
  // Convert sets to sorted arrays, level-up sorted by level
  const out = {};
  Object.keys(byGen).forEach(gen=>{
    const g = byGen[gen];
    out[gen] = {
      levelUp: g.levelUp.sort((a,b)=>a.level-b.level),
      machine: [...g.machine].sort(),
      tutor: [...g.tutor].sort(),
      egg: [...g.egg].sort()
    };
  });
  return out;
}

function renderMovesetData(byGen){
  const container = document.getElementById("movesetWrap");
  const gens = Object.keys(byGen).map(Number).sort((a,b)=>a-b);
  if(gens.length===0){
    container.innerHTML = `<p style="color:var(--muted);font-size:0.85rem">No moveset data returned.</p>`;
    return;
  }
  container.innerHTML = gens.map(gen=>{
    const g = byGen[gen];
    return `<details class="gym-card">
      <summary><span class="badge" style="background:var(--accent-deep)">${GEN_ROMAN[gen]||gen}</span> Generation ${GEN_ROMAN[gen]||gen}</summary>
      ${g.levelUp.length ? `<div class="section-label" style="margin:8px 0 4px">Level-up</div>
        <div class="gym-mon">${g.levelUp.map(m=>`Lv.${m.level||"-"} ${m.name}`).join(" · ")}</div>` : ""}
      ${g.machine.length ? `<div class="section-label" style="margin:8px 0 4px">Machine (TM/HM)</div>
        <div class="gym-mon">${g.machine.join(" · ")}</div>` : ""}
      ${g.tutor.length ? `<div class="section-label" style="margin:8px 0 4px">Tutor</div>
        <div class="gym-mon">${g.tutor.join(" · ")}</div>` : ""}
      ${g.egg.length ? `<div class="section-label" style="margin:8px 0 4px">Egg Moves</div>
        <div class="gym-mon">${g.egg.join(" · ")}</div>` : ""}
    </details>`;
  }).join("");
}
