const $ = s => document.querySelector(s);
const state = { mode: "medium", live: 4, blank: 4, shells: [], used: 0, peeked: null };
const customControls = $("#customControls");

const itemTypes = [
  { id: "magnifier", name: "Лупа", emoji: "🔎" },
  { id: "handcuffs", name: "Наручники", emoji: "⛓️" },
  { id: "saw", name: "Пила", emoji: "🪚" },
  { id: "beer", name: "Пиво", emoji: "🥤" },
  { id: "cigarettes", name: "Сигареты", emoji: "🫧" },
  { id: "phone", name: "Телефон", emoji: "📱" },
  { id: "adrenaline", name: "Адреналин", emoji: "💉" }
];
const itemState = {
  players: 2,
  perPlayer: 3,
  mode: "balanced",
  limits: Object.fromEntries(itemTypes.map(item => [item.id, 2])),
  inventory: null
};

function switchTab(tab){
  const showItems = tab === "items";
  $("#gameTab").classList.toggle("hidden", showItems);
  $("#itemsTab").classList.toggle("hidden", !showItems);
  document.querySelectorAll(".tab").forEach(button => {
    const active = button.dataset.tab === tab;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
}
document.querySelectorAll(".tab").forEach(button => button.addEventListener("click", () => switchTab(button.dataset.tab)));

function renderItemSettings(){
  $("#playerCount").textContent = itemState.players;
  $("#itemsPerPlayer").textContent = itemState.perPlayer;
  document.querySelectorAll("[data-item-adjust]").forEach(button => {
    const key = button.dataset.itemAdjust;
    const delta = Number(button.dataset.delta);
    const value = itemState[key];
    button.disabled = key === "players" ? (delta < 0 ? value <= 1 : value >= 4) : (delta < 0 ? value <= 1 : value >= 8);
  });
  document.querySelectorAll("[data-item-mode]").forEach(button => button.classList.toggle("active", button.dataset.itemMode === itemState.mode));
  $("#itemLimits").innerHTML = itemTypes.map(item => `
    <div class="item-limit">
      <span>${item.emoji} ${item.name}</span>
      <div class="counter">
        <button data-limit="${item.id}" data-delta="-1" aria-label="Уменьшить лимит ${item.name}">−</button>
        <output>${itemState.limits[item.id]}</output>
        <button data-limit="${item.id}" data-delta="1" aria-label="Увеличить лимит ${item.name}">+</button>
      </div>
    </div>`).join("");
  $("#itemLimits").querySelectorAll("[data-limit]").forEach(button => button.addEventListener("click", () => {
    const id = button.dataset.limit;
    itemState.limits[id] = Math.max(0, Math.min(8, itemState.limits[id] + Number(button.dataset.delta)));
    renderItemSettings();
  }));
}
document.querySelectorAll("[data-item-adjust]").forEach(button => button.addEventListener("click", () => {
  const key = button.dataset.itemAdjust;
  itemState[key] = Math.max(key === "players" ? 1 : 1, Math.min(key === "players" ? 4 : 8, itemState[key] + Number(button.dataset.delta)));
  renderItemSettings();
}));
document.querySelectorAll("[data-item-mode]").forEach(button => button.addEventListener("click", () => {
  itemState.mode = button.dataset.itemMode;
  renderItemSettings();
}));

function randomInt(maxInclusive){ return Math.floor(Math.random() * (maxInclusive + 1)); }
function shuffleItems(array){
  const copy = [...array];
  for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}
  return copy;
}
function makeRandomPool(required){
  // Build only a complete, valid pool. Counts are random, but each stays within the GM's limit.
  const capacities = itemTypes.map(item => ({
    item,
    left: Math.min(itemState.limits[item.id], itemState.mode === "balanced" ? itemState.players * 2 : required)
  }));
  const pool = [];
  for(let slot=0;slot<required;slot++){
    const available = capacities.filter(entry => entry.left > 0);
    if(!available.length) return null;
    const chosen = available[Math.floor(Math.random()*available.length)];
    pool.push(chosen.item);
    chosen.left--;
  }
  return shuffleItems(pool);
}
function assignBalanced(pool){
  // Retry randomized placements; each player gets exactly the requested count and at most two of each item.
  for(let attempt=0;attempt<500;attempt++){
    const assignments = Array.from({length:itemState.players},()=>[]);
    const counts = Array.from({length:itemState.players},()=>({}));
    const order = shuffleItems(pool);
    let valid = true;
    for(const item of order){
      const eligible = assignments.map((_,i)=>i).filter(i =>
        assignments[i].length < itemState.perPlayer && (counts[i][item.id] || 0) < 2
      );
      if(!eligible.length){valid=false;break;}
      const minLoad = Math.min(...eligible.map(i=>assignments[i].length));
      const leastLoaded = eligible.filter(i=>assignments[i].length===minLoad);
      const player = leastLoaded[Math.floor(Math.random()*leastLoaded.length)];
      assignments[player].push(item);
      counts[player][item.id]=(counts[player][item.id]||0)+1;
    }
    if(valid && assignments.every(items=>items.length===itemState.perPlayer)){
      return assignments.map(shuffleItems);
    }
  }
  return null;
}
function renderInventory(){
  const has = !!itemState.inventory;
  $("#inventoryEmpty").classList.toggle("hidden", has);
  $("#inventoryResult").classList.toggle("hidden", !has);
  $("#inventoryStatus").textContent = has ? "СОЗДАНА" : "НЕ СОЗДАНА";
  $("#inventoryStatus").classList.toggle("neutral", !has);
  $("#generateItems").textContent = has ? "⟳　Перегенерировать предметы" : "▤　Создать предметы";
  if(!has) return;
  const inv = itemState.inventory;
  $("#inventoryPlayers").textContent = inv.players;
  $("#inventoryTotal").textContent = inv.players * inv.perPlayer;
  $("#inventoryEach").textContent = inv.perPlayer;
  $("#playerInventories").innerHTML = inv.assignments.map((items,index) => `
    <div class="player-inventory">
      <div class="player-inventory-head"><b>ИГРОК ${index+1}</b><span class="muted">${items.length} ПРЕДМ.</span></div>
      <div class="item-chips">${items.map(item => `<span class="item-chip"><span class="item-emoji">${item.emoji}</span>${item.name}</span>`).join("")}</div>
    </div>`).join("");
  $("#inventorySummary").innerHTML = itemTypes.map(item => {
    const count = inv.assignments.flat().filter(x => x.id === item.id).length;
    return `<div class="summary-line"><span>${item.emoji} ${item.name}</span><b>${count} шт.</b></div>`;
  }).join("");
}
function generateItems(){
  const required = itemState.players * itemState.perPlayer;
  const maxAvailable = itemTypes.reduce((sum,item) => sum + Math.min(itemState.limits[item.id], itemState.mode === "balanced" ? itemState.players*2 : required),0);
  if(maxAvailable < required){
    $("#inventoryWarning").innerHTML = `<b>Недостаточно предметов!</b>По заданным лимитам доступно максимум ${maxAvailable} предметов, а необходимо ${required}. Увеличь лимиты или уменьши количество предметов на игрока.`;
    $("#inventoryWarning").classList.remove("hidden");
    return;
  }
  const pool = makeRandomPool(required);
  let assignments;
  if(itemState.mode === "balanced"){
    assignments = assignBalanced(pool);
    if(!assignments){
      // A rare random composition can be awkward to place; generate another valid composition silently.
      for(let attempt=0;attempt<100;attempt++){
        const nextPool = makeRandomPool(required);
        assignments = assignBalanced(nextPool);
        if(assignments) break;
      }
    }
  } else {
    assignments = Array.from({length:itemState.players},(_,i)=>
      pool.slice(i*itemState.perPlayer,(i+1)*itemState.perPlayer)
    ).map(shuffleItems);
  }
  if(!assignments){
    $("#inventoryWarning").innerHTML = `<b>Не удалось создать набор</b>Попробуй нажать кнопку ещё раз. Лимиты позволяют выдать нужное количество предметов, но случайное распределение не прошло проверку баланса.`;
    $("#inventoryWarning").classList.remove("hidden");
    return;
  }
  itemState.inventory = { players:itemState.players, perPlayer:itemState.perPlayer, assignments };
  $("#inventoryWarning").classList.add("hidden");
  renderInventory();
}
function requestItemGeneration(){
  if(itemState.inventory){
    if(!confirm("Перегенерировать предметы? Текущий набор будет заменён.")) return;
  }
  generateItems();
}
$("#generateItems").addEventListener("click", requestItemGeneration);
renderItemSettings();
renderInventory();

function updateCustom(){
  $("#liveCount").textContent = state.live;
  $("#blankCount").textContent = state.blank;
  $("#customTotal").textContent = state.live + state.blank;
  document.querySelector('[data-adjust="live"][data-delta="-1"]').disabled = state.live <= 0;
  document.querySelector('[data-adjust="blank"][data-delta="-1"]').disabled = state.blank <= 0;
  document.querySelectorAll('[data-delta="1"]').forEach(b => b.disabled = state.live + state.blank >= 8);
}
function chooseMode(mode){
  state.mode = mode;
  document.querySelectorAll(".mode").forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
  customControls.classList.toggle("hidden", mode !== "custom");
}
document.querySelectorAll(".mode").forEach(b => b.addEventListener("click", () => chooseMode(b.dataset.mode)));
document.querySelectorAll("[data-adjust]").forEach(b => b.addEventListener("click", () => {
  const key = b.dataset.adjust;
  const next = state[key] + Number(b.dataset.delta);
  if(next >= 0 && state.live + state.blank + Number(b.dataset.delta) <= 8) state[key] = next;
  updateCustom();
}));
function shuffle(a){
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
function generate(){
  let total, live;
  if(state.mode === "custom"){
    total = state.live + state.blank; live = state.live;
    if(total < 1){alert("Добавь хотя бы один патрон.");return;}
  } else {
    if(state.mode === "easy"){total = 2 + Math.floor(Math.random()*3);live = Math.round(total*.3);}
    if(state.mode === "medium"){total = 2 + Math.floor(Math.random()*7);live = Math.round(total*.5);}
    if(state.mode === "hard"){total = 4 + Math.floor(Math.random()*5);live = Math.round(total*.7);}
  }
  state.shells = shuffle([...Array(live).fill("live"), ...Array(total-live).fill("blank")]);
  state.used = 0; state.peeked = null;
  $("#peekResult").classList.add("hidden");
  render();
}
function render(){
  const has = state.shells.length > 0;
  $("#emptyState").classList.toggle("hidden", has);
  $("#roundView").classList.toggle("hidden", !has);
  $("#remainingPill").textContent = has ? `${state.shells.length-state.used} ОСТАЛОСЬ` : "НЕ СОЗДАН";
  if(!has){$("#peek").disabled = true; return;}
  const live = state.shells.filter(x=>x==="live").length;
  $("#totalCount").textContent = state.shells.length;
  $("#composition").textContent = `${live} / ${state.shells.length-live}`;
  $("#usedCount").textContent = state.used;
  $("#shells").innerHTML = "";
  state.shells.forEach((type,i)=>{
    const el = document.createElement("div");
    el.className = `shell ${type} ${i<state.used?"spent":""} ${i===state.used?"current":""}`;
    el.innerHTML = `${i<state.used?"✓":type==="live"?"●":"○"}<small>${i+1}</small>`;
    el.title = `${i+1}: ${type==="live"?"боевой":"холостой"}${i<state.used?" · использован":""}`;
    $("#shells").append(el);
  });
  const current = state.shells[state.used];
  $("#currentType").textContent = state.used >= state.shells.length ? "РАУНД ЗАВЕРШЁН" : current==="live"?"БОЕВОЙ":"ХОЛОСТОЙ";
  $("#currentType").className = `current-type ${current==="live"?"live-text":"blank-text"}`;
  $("#currentPosition").textContent = state.used >= state.shells.length ? "Все патроны использованы" : `Позиция ${state.used+1} · следующий неиспользованный патрон`;
  $("#markUsed").disabled = state.used >= state.shells.length;
  $("#peek").disabled = state.used + 1 >= state.shells.length;
}
$("#generate").addEventListener("click", generate);
$("#markUsed").addEventListener("click", ()=>{if(state.used<state.shells.length){state.used++;state.peeked=null;$("#peekResult").classList.add("hidden");render();}});
$("#peek").addEventListener("click", ()=>{
  const candidates = state.shells.map((_,i)=>i).filter(i=>i>state.used);
  if(!candidates.length)return;
  const i = candidates[Math.floor(Math.random()*candidates.length)];
  state.peeked = i;
  const type = state.shells[i];
  const result = $("#peekResult");
  result.className = `peek-result ${type==="live"?"live-text":""}`;
  result.innerHTML = `<small>ТЕЛЕФОН ПОКАЗАЛ · ПОЗИЦИЯ ${i+1}</small><b>${type==="live"?"БОЕВОЙ":"ХОЛОСТОЙ"}</b><small>Порядок и количество патронов не изменились.</small>`;
});
chooseMode("medium"); updateCustom(); render();
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
