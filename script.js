"use strict";

const LANGS = {
  en:"English", hi:"Hindi", bn:"Bengali", ta:"Tamil", te:"Telugu", mr:"Marathi", gu:"Gujarati", ur:"Urdu",
  es:"Spanish", fr:"French", de:"German", it:"Italian", pt:"Portuguese", nl:"Dutch", ru:"Russian",
  ar:"Arabic", zh:"Chinese", ja:"Japanese", ko:"Korean", tr:"Turkish", th:"Thai", vi:"Vietnamese",
  id:"Indonesian", pl:"Polish", sv:"Swedish", el:"Greek"
};
const SPEECH = { en:"en-US", hi:"hi-IN", bn:"bn-IN", ta:"ta-IN", te:"te-IN", mr:"mr-IN", gu:"gu-IN", ur:"ur-PK",
  es:"es-ES", fr:"fr-FR", de:"de-DE", it:"it-IT", pt:"pt-PT", nl:"nl-NL", ru:"ru-RU", ar:"ar-SA",
  zh:"zh-CN", ja:"ja-JP", ko:"ko-KR", tr:"tr-TR", th:"th-TH", vi:"vi-VN", id:"id-ID", pl:"pl-PL", sv:"sv-SE", el:"el-GR" };
const ENDPOINT = "https://api.mymemory.translated.net/get";
const HISTORY_KEY = "lingo-history", THEME_KEY = "lingo-theme", MAX_HISTORY = 6;

const $ = id => document.getElementById(id);
const el = {
  from:$("fromLang"), to:$("toLang"), src:$("srcText"), out:$("outText"), counter:$("counter"),
  status:$("status"), go:$("goBtn"), toast:$("toast"), hist:$("historyList"), histBox:$("historyBox")
};

let lastTranslation = "";

/* ---------- storage helpers (safe if storage is blocked) ---------- */
const store = {
  get(k){ try { return localStorage.getItem(k); } catch { return null; } },
  set(k,v){ try { localStorage.setItem(k,v); } catch {} }
};

/* ---------- setup ---------- */
function fillSelects(){
  const opts = Object.entries(LANGS).map(([c,n]) => `<option value="${c}">${n}</option>`).join("");
  el.from.innerHTML = opts;
  el.to.innerHTML = opts;
  el.from.value = "en";
  el.to.value = "hi";
}

function toast(msg){
  el.toast.textContent = msg;
  el.toast.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.toast.classList.remove("show"), 1800);
}

function setOutput(text, placeholder){
  if (placeholder){
    el.out.innerHTML = "";
    const s = document.createElement("span");
    s.className = "muted"; s.textContent = text;
    el.out.appendChild(s);
    lastTranslation = "";
  } else {
    el.out.textContent = text;
    lastTranslation = text;
  }
}

/* ---------- translation ---------- */
async function translate(){
  const text = el.src.value.trim();
  if (!text){ toast("Please enter some text first"); el.src.focus(); return; }
  if (el.from.value === el.to.value){ setOutput(text); el.status.textContent = "Same language"; return; }

  el.go.disabled = true;
  el.status.textContent = "Translating...";
  const pair = `${el.from.value}|${el.to.value}`;
  const url = `${ENDPOINT}?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(pair)}`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const result = data?.responseData?.translatedText;
    if (data.responseStatus !== 200 || !result || /MYMEMORY WARNING/i.test(result)){
      throw new Error(data.responseDetails || "Service limit reached");
    }
    setOutput(decodeEntities(result));
    el.status.textContent = "Done";
    saveHistory({ text, result: lastTranslation, from: el.from.value, to: el.to.value });
  } catch (err){
    setOutput("Could not translate right now. Check your connection and try again.", true);
    el.status.textContent = "Error: " + err.message;
  } finally {
    el.go.disabled = false;
  }
}

function decodeEntities(s){
  const t = document.createElement("textarea");
  t.innerHTML = s;
  return t.value;
}

/* ---------- history ---------- */
function loadHistory(){
  try { return JSON.parse(store.get(HISTORY_KEY)) || []; } catch { return []; }
}
function saveHistory(item){
  const list = loadHistory().filter(h => !(h.text === item.text && h.to === item.to));
  list.unshift(item);
  store.set(HISTORY_KEY, JSON.stringify(list.slice(0, MAX_HISTORY)));
  renderHistory();
}
function renderHistory(){
  const list = loadHistory();
  el.histBox.hidden = list.length === 0;
  el.hist.innerHTML = "";
  list.forEach(h => {
    const li = document.createElement("li");
    const a = document.createElement("span");
    a.textContent = h.text.length > 70 ? h.text.slice(0,70) + "…" : h.text;
    const b = document.createElement("small");
    b.textContent = `${LANGS[h.from]} → ${LANGS[h.to]}: ${h.result.slice(0,70)}`;
    li.append(a, b);
    li.addEventListener("click", () => {
      el.from.value = h.from; el.to.value = h.to;
      el.src.value = h.text; updateCounter(); setOutput(h.result);
    });
    el.hist.appendChild(li);
  });
}

/* ---------- small actions ---------- */
function updateCounter(){ el.counter.textContent = `${el.src.value.length} / 500`; }

async function copy(text){
  if (!text){ toast("Nothing to copy"); return; }
  try { await navigator.clipboard.writeText(text); toast("Copied"); }
  catch { toast("Copy not allowed in this browser"); }
}

function speak(text, lang){
  if (!text){ toast("Nothing to read"); return; }
  if (!("speechSynthesis" in window)){ toast("Speech not supported"); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = SPEECH[lang] || lang;
  speechSynthesis.speak(u);
}

function swap(){
  const btn = $("swapBtn");
  btn.classList.toggle("spin");
  [el.from.value, el.to.value] = [el.to.value, el.from.value];
  if (lastTranslation){ el.src.value = lastTranslation; updateCounter(); setOutput("Press Translate", true); }
}

function applyTheme(t){
  document.documentElement.dataset.theme = t;
  store.set(THEME_KEY, t);
}

/* ---------- events ---------- */
fillSelects();
renderHistory();
applyTheme(store.get(THEME_KEY) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));

el.src.addEventListener("input", updateCounter);
el.src.addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)){ e.preventDefault(); translate(); } });
el.go.addEventListener("click", translate);
$("swapBtn").addEventListener("click", swap);
$("clearBtn").addEventListener("click", () => { el.src.value = ""; updateCounter(); setOutput("Translation will appear here", true); el.status.textContent = ""; el.src.focus(); });
$("copySrc").addEventListener("click", () => copy(el.src.value));
$("copyOut").addEventListener("click", () => copy(lastTranslation));
$("speakSrc").addEventListener("click", () => speak(el.src.value, el.from.value));
$("speakOut").addEventListener("click", () => speak(lastTranslation, el.to.value));
$("themeBtn").addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
$("clearHistory").addEventListener("click", () => { store.set(HISTORY_KEY, "[]"); renderHistory(); });
