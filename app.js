// App logic - original code. All descriptions/text authored for this app; game data (stats,
// types, moves, trainer teams) are facts, not copyrighted expression.

let selectedMon = null;

function typePill(t){ return `<span class="type-pill t-${t}">${t}</span>`; }
function t3(t){ return t.slice(0,3).toUpperCase(); }

function exactMatchups(types){
  const mult = {};
  TYPES.forEach(t=>mult[t]=1);
  types.forEach(pt=>{
    const chart = TYPE_CHART[pt];
    chart.weak.forEach(t=>mult[t]*=2);
    chart.resist.forEach(t=>mult[t]*=0.5);
    chart.immune.forEach(t=>mult[t]*=0);
  });
  return mult;
}
function multClass(m){
  if(m===0) return "mult-0";
  if(m===4) return "mult-4";
  if(m===2) return "mult-2";
  if(m===0.5) return "mult-half";
  if(m===0.25) return "mult-quarter";
  return "mult-1";
}
function multLabel(m){
  if(m===0) return "0";
  if(m===4) return "4×";
  if(m===2) return "2×";
  if(m===0.5) return "½×";
  if(m===0.25) return "¼×";
  return "1×";
}

function renderDexList(filter=""){
  const q = filter.trim().toLowerCase();
  const rows = POKEMON.filter(p=>p.name.toLowerCase().includes(q) || String(p.id).includes(q));
  document.getElementById("dexGrid").innerHTML = rows.map(p=>`
    <div class="dex-card" onclick="openDetail(${p.id})">
      <span class="id">#${String(p.id).padStart(3,"0")}</span>
      <span class="name">${p.name}</span>
      <span>${p.types.map(typePill).join("")}</span>
    </div>
  `).join("");
}

function openDetail(id){
  selectedMon = POKEMON.find(p=>p.id===id);
  document.getElementById("navSelect").value = "detail";
  switchView("detail");
  renderDetail();
}

function statClass(v){
  if(v<50) return "stat-lt50";
  if(v<80) return "stat-lt80";
  if(v<100) return "stat-lt100";
  if(v<120) return "stat-lt120";
  if(v<150) return "stat-lt150";
  return "stat-ge150";
}

function genderLine(g){
  if(g==="genderless") return "Genderless";
  return `${g[0]}% male, ${g[1]}% female`;
}

function findEvoNode(tree, id){
  if(tree.id===id) return tree;
  for(const c of tree.children){
    const r = findEvoNode(c, id);
    if(r) return r;
  }
  return null;
}
function findParent(tree, id, parent=null){
  if(tree.id===id) return parent;
  for(const c of tree.children){
    const r = findParent(c, id, tree);
    if(r!==undefined && r!==null) return r;
  }
  return null;
}
function renderEvoNode(node, currentId){
  const isCurrent = node.id===currentId;
  let html = `<div class="evo-node ${isCurrent?"current":""}" onclick="openDetail(${node.id})">
    <div class="ename">${node.name}</div>
    <div class="enum">#${String(node.id).padStart(3,"0")}</div>
  </div>`;
  if(node.children.length){
    html += `<div style="display:flex;flex-direction:column;align-items:center;gap:2px">`;
    node.children.forEach(c=>{
      const isTrade = c.method==="Trade";
      html += `<div class="evo-method"><span class="evo-arrow">&darr;</span> ${isTrade? tradeIconSVG()+' Trade':c.method} ${isTrade?'':''}</div>`;
      html += renderEvoNode(c, currentId);
    });
    html += `</div>`;
  }
  return html;
}
function renderEvoTree(mon){
  const tree = EVO_TREES[mon.family];
  if(tree.children.length===0 && findParent(tree,mon.id)===null && tree.id===mon.id && tree.children.length===0){
    return `<p style="color:var(--muted)">This Pokemon does not evolve in Red/Blue/Yellow.</p>`;
  }
  // If tree has branches at root (e.g. Eevee), render specially
  if(tree.children.length>1){
    let html = `<div class="evo-tree"><div class="evo-node ${tree.id===mon.id?"current":""}" onclick="openDetail(${tree.id})"><div class="ename">${tree.name}</div><div class="enum">#${String(tree.id).padStart(3,"0")}</div></div>`;
    html += `<div class="evo-branch-wrap">`;
    tree.children.forEach(c=>{
      html += `<div style="display:flex;flex-direction:column;align-items:center">
        <div class="evo-method"><span class="evo-arrow">&darr;</span> ${c.method}</div>
        <div class="evo-node ${c.id===mon.id?"current":""}" onclick="openDetail(${c.id})"><div class="ename">${c.name}</div><div class="enum">#${String(c.id).padStart(3,"0")}</div></div>
      </div>`;
    });
    html += `</div></div>`;
    return html;
  }
  return `<div class="evo-tree">${renderEvoNode(tree, mon.id)}</div>`;
}

function renderDetail(){
  const p = selectedMon;
  const statNames = ["HP","ATK","DEF","SPA","SPD","SPE"];
  const statsHtml = p.stats.map((v,i)=>`
    <div class="stat-row">
      <span class="label">${statNames[i]}</span>
      <span class="stat-bar"><i class="${statClass(v)}" style="width:${Math.min(100,v/1.8)}%"></i></span>
      <span class="val">${v}</span>
    </div>
  `).join("");
  const total = p.stats.reduce((a,b)=>a+b,0);

  const matchups = exactMatchups(p.types);
  const defenseRow = TYPES.map(t=>{
    const m = matchups[t];
    return `<div class="defense-chip">
      <div class="tname t-${t}">${t3(t)}</div>
      <div class="mult ${multClass(m)}">${multLabel(m)}</div>
    </div>`;
  }).join("");

  const abilitiesHtml = `
    <div class="ability-list">
      <div><span class="ability-card slot" style="display:inline-block;margin-bottom:4px">1</span> <strong>${p.ability1}</strong></div>
      ${p.ability2 ? `<div><span class="slot" style="display:inline-block;margin:4px 0">2</span> <strong>${p.ability2}</strong></div>` : ""}
      ${p.hidden ? `<div><span class="slot" style="display:inline-block;margin:4px 0">H</span> <strong>${p.hidden}</strong> <span style="color:var(--muted);font-size:0.78rem">(hidden)</span></div>` : ""}
    </div>
  `;

  const gRatio = p.gender==="genderless" ? "Genderless" : genderLine(p.gender);

  document.getElementById("detailPanel").innerHTML = `
    <button class="back-btn" onclick="document.getElementById('navSelect').value='dex';switchView('dex')">&larr; Back to Dex</button>
    <h2>#${String(p.id).padStart(3,"0")} ${p.name}</h2>
    <div class="species-line">${p.species}</div>
    <div>${p.types.map(typePill).join("")}</div>

    <div class="section-label">Base Stats <span style="color:var(--muted);font-weight:400">(total ${total})</span></div>
    ${statsHtml}

    <div class="section-label">Abilities</div>
    ${abilitiesHtml}

    <div class="section-label">Trivia</div>
    <div class="trivia-grid">
      <div class="trivia-item"><div class="tl">Height</div><div class="tv">${p.height} m</div></div>
      <div class="trivia-item"><div class="tl">Weight</div><div class="tv">${p.weight} kg</div></div>
      <div class="trivia-item"><div class="tl">Gender Ratio</div><div class="tv">${gRatio}</div></div>
      <div class="trivia-item"><div class="tl">Egg Cycles</div><div class="tv">${p.eggCycles} (~${p.eggCycles*257} steps)</div></div>
      <div class="trivia-item"><div class="tl">Egg Groups</div><div class="tv">${p.eggGroups.join(", ")}</div></div>
      <div class="trivia-item"><div class="tl">National No.</div><div class="tv">#${String(p.id).padStart(3,"0")}</div></div>
    </div>

    <div class="section-label">Evolution Line</div>
    ${renderEvoTree(p)}

    <div class="section-label">Type Matchups (3-letter codes)</div>
    <div class="defense-row">${defenseRow}</div>

    <div class="section-label">Movesets (all generations)</div>
    <div id="movesetWrap"></div>
  `;
  renderMovesetSection(p.id);
}

function renderTypeChart(){
  let html = `<div class="chart-scroll"><table class="chart-table"><tr><th></th>`;
  TYPES.forEach(t=>html+=`<th class="t-${t}">${t3(t)}</th>`);
  html += `</tr>`;
  TYPES.forEach(atk=>{
    html += `<tr><th class="rowhead t-${atk}">${t3(atk)}</th>`;
    TYPES.forEach(def=>{
      let m = 1;
      const chart = TYPE_CHART[def];
      if(chart.weak.includes(atk)) m=2;
      if(chart.resist.includes(atk)) m=0.5;
      if(chart.immune.includes(atk)) m=0;
      const cls = m===2?"eff-2":m===0.5?"eff-05":m===0?"eff-0":"eff-1";
      const label = m===2?"2":m===0.5?"½":m===0?"0":"";
      html += `<td class="${cls}">${label}</td>`;
    });
    html += `</tr>`;
  });
  html += `</table></div>`;
  document.getElementById("typeChartWrap").innerHTML = html;
}

function renderDualTypeChart(){
  // Group every Pokemon by its exact typing (single or dual), in-game order preserved for display.
  const groups = {};
  POKEMON.forEach(p=>{
    const key = p.types.join("|");
    if(!groups[key]) groups[key] = {types: p.types, mons: []};
    groups[key].mons.push(p);
  });
  const sorted = Object.values(groups).sort((a,b)=>b.mons.length-a.mons.length);

  document.getElementById("dualTypeWrap").innerHTML = sorted.map(g=>{
    const matchups = exactMatchups(g.types);
    const defenseRow = TYPES.map(t=>{
      const m = matchups[t];
      return `<div class="defense-chip">
        <div class="tname t-${t}">${t3(t)}</div>
        <div class="mult ${multClass(m)}">${multLabel(m)}</div>
      </div>`;
    }).join("");
    return `<div class="dual-cell" style="align-items:stretch">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <div class="pills">${g.types.map(typePill).join("")}</div>
        <div class="count">${g.mons.length}</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0">
        ${g.mons.map(p=>`<span class="type-pill" style="background:var(--accent-deep);cursor:pointer" onclick="openDetail(${p.id})">${p.name}</span>`).join("")}
      </div>
      <div class="section-label" style="margin:4px 0 2px;font-size:0.62rem">Effectiveness against this typing</div>
      <div class="defense-row">${defenseRow}</div>
    </div>`;
  }).join("");
}

function renderAbilitySearch(filter=""){
  const q = filter.trim().toLowerCase();
  if(q.length < 2){
    document.getElementById("moveResults").innerHTML = `<p style="color:var(--muted);font-size:0.85rem">Type an ability name to search (e.g. "Levitate", "Intimidate").</p>`;
    return;
  }
  const matchedNames = Object.keys(ABILITY_INFO).filter(a=>a.toLowerCase().includes(q));
  if(matchedNames.length===0){
    document.getElementById("moveResults").innerHTML = `<p style="color:var(--muted);font-size:0.85rem">No ability matches "${filter}".</p>`;
    return;
  }
  let html = "";
  matchedNames.slice(0,6).forEach(abName=>{
    const info = ABILITY_INFO[abName];
    const holders = POKEMON.filter(p=>p.ability1===abName || p.ability2===abName || p.hidden===abName);
    html += `<div class="ability-card">
      <h4>${abName}</h4>
      <div class="gen-tag">Introduced: Generation ${info.gen}</div>
      <p>${info.desc}</p>
      <div class="section-label" style="margin:8px 0 4px">Found on (${holders.length})</div>
      ${holders.map(p=>{
        const slot = p.ability1===abName ? "1" : p.ability2===abName ? "2" : "H";
        return `<div class="dex-card" style="margin-bottom:4px" onclick="openDetail(${p.id})">
          <span class="slot">${slot}</span>
          <span class="id">#${String(p.id).padStart(3,"0")}</span>
          <span class="name">${p.name}</span>
        </div>`;
      }).join("")}
    </div>`;
  });
  document.getElementById("moveResults").innerHTML = html;
}

function typeColorFor(t){
  const map = {rock:"#B8A038",water:"#6890F0",electric:"#F8D030",grass:"#78C850",poison:"#A040A0",
    psychic:"#F85888",fire:"#F08030",ground:"#E0C068"};
  return map[t] || "#8ecae6";
}

function renderGames(){
  document.getElementById("gamesWrap").innerHTML = GAMES.map(g=>`
    <div class="game-card">
      <h3>${g.names.join(" / ")} (${g.year})</h3>
      <p>${g.blurb}</p>
      <div class="section-label">Version Exclusives</div>
      <div class="excl-col">
        ${Object.entries(g.exclusives).map(([ver,list])=>`
          <div><h4>${ver}</h4><ul>${list.map(n=>`<li>${n}</li>`).join("")}</ul></div>
        `).join("")}
      </div>

      <div class="section-label">Gym Leaders</div>
      ${GYM_LEADERS.map(gl=>`
        <details class="gym-card">
          <summary>
            <span class="badge" style="background:${typeColorFor(gl.type)}">${gl.order}</span>
            ${gl.name} &middot; <span style="color:var(--muted);font-weight:400;font-size:0.8rem">${gl.city}</span>
          </summary>
          ${gl.team.map(m=>`
            <div class="gym-mon">
              <span class="gm-name">${m.name}</span>
              <span class="gm-lvl">Lv. ${m.level}</span>
              ${m.types.map(typePill).join("")}
              <div class="gm-moves">${m.moves.join(" · ")}</div>
            </div>
          `).join("")}
        </details>
      `).join("")}
    </div>
  `).join("");
}

function switchView(name){
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
  document.getElementById("view-"+name).classList.add("active");
}

window.addEventListener("DOMContentLoaded", ()=>{
  renderDexList();
  renderTypeChart();
  renderDualTypeChart();
  renderGames();
  renderAbilitySearch();

  const cachedCount = countCachedMovesets();
  const statusEl = document.getElementById("syncStatus");
  if(cachedCount===151){
    statusEl.textContent = "All 151 movesets saved offline.";
  } else if(cachedCount>0){
    statusEl.textContent = `${cachedCount}/151 movesets saved offline so far - tap to continue syncing the rest.`;
  }

  document.getElementById("dexSearch").addEventListener("input", e=>renderDexList(e.target.value));
  document.getElementById("moveSearch").addEventListener("input", e=>renderAbilitySearch(e.target.value));
  document.getElementById("navSelect").addEventListener("change", e=>switchView(e.target.value));

  if("serviceWorker" in navigator){
    navigator.serviceWorker.register("./sw.js").catch(()=>{});
  }
});
