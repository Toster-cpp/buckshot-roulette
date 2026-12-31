const $ = s => document.querySelector(s);
const state = { mode: "medium", live: 4, blank: 4, shells: [], used: 0, peeked: null };
const customControls = $("#customControls");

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
  const magazineNumber = (i % 4) + 1;
  const ordinal = ["Первый", "Второй", "Третий", "Четвёртый"][magazineNumber - 1];
  const result = $("#peekResult");
  result.className = `peek-result ${type==="live"?"live-text":""}`;
  result.innerHTML = `<small>ТЕЛЕФОН ПОКАЗАЛ · ${ordinal.toUpperCase()} ПАТРОН В ТЕКУЩЕЙ ЗАРЯДКЕ</small><b>${ordinal} ${type==="live"?"боевой":"холостой"}</b><small>Общая позиция ${i+1}. Порядок и количество патронов не изменились.</small>`;
});
chooseMode("medium"); updateCustom(); render();
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
