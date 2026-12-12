// ===== 共用工具 =====
const $ = (s) => document.querySelector(s);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("jp_" + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("jp_" + k, JSON.stringify(v)); } catch {} },
};

// 日文發音（瀏覽器內建語音）
let jaVoice = null;
function loadVoice() {
  const vs = speechSynthesis.getVoices();
  jaVoice = vs.find(v => v.lang === "ja-JP") || vs.find(v => v.lang.startsWith("ja")) || null;
}
if ("speechSynthesis" in window) { loadVoice(); speechSynthesis.onvoiceschanged = loadVoice; }
function speak(text, rate = 0.85) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ja-JP"; u.rate = rate;
  if (jaVoice) u.voice = jaVoice;
  speechSynthesis.speak(u);
}

// 分段按鈕
function segment(id, onChange) {
  const el = $(id);
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    el.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    onChange(b.dataset.v);
  });
  return () => el.querySelector(".on").dataset.v;
}

function fillCategories(sel, list, allLabel = "全部分類") {
  const cats = [...new Set(list.map(x => x.cat))];
  sel.innerHTML = `<option value="">${allLabel}（${list.length}）</option>` +
    cats.map(c => `<option value="${c}">${c}（${list.filter(x => x.cat === c).length}）</option>`).join("");
}

// ===== 分頁切換 =====
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x === t));
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === t.dataset.view));
  store.set("tab", t.dataset.view);
}));
const savedTab = store.get("tab", "chart");
document.querySelector(`.tab[data-view="${savedTab}"]`)?.click();

// ===== 五十音表 =====
const chart = { script: 0, set: "basic" };
function renderChart() {
  const data = { basic: KANA_BASIC, dakuten: KANA_DAKUTEN, yoon: KANA_YOON }[chart.set];
  const cols = data[0].length;
  $("#kanaGrid").innerHTML = data.map(row =>
    `<div class="kana-row" style="--cols:${cols}">` + row.map(c => c
      ? `<div class="kana-cell" data-k="${c[chart.script]}"><div class="k">${c[chart.script]}</div><div class="r">${c[2]}</div><div class="sub">${c[1 - chart.script]}</div></div>`
      : `<div class="kana-cell empty"></div>`).join("") + `</div>`
  ).join("");
}
$("#kanaGrid").addEventListener("click", (e) => {
  const c = e.target.closest(".kana-cell:not(.empty)"); if (!c) return;
  speak(c.dataset.k, 0.7);
  c.classList.add("playing"); setTimeout(() => c.classList.remove("playing"), 500);
});
segment("#chartScript", v => { chart.script = +v; renderChart(); });
segment("#chartSet", v => { chart.set = v; renderChart(); });
$("#showRomaji").addEventListener("change", e => $("#kanaGrid").classList.toggle("no-romaji", !e.target.checked));
renderChart();

// ===== 假名測驗 =====
const kq = { script: "0", mode: "choice", score: 0, total: 0, current: null, answered: false, miss: store.get("kanaMiss", {}) };
const flat = (rows) => rows.flat().filter(Boolean);
function kqPool() {
  let pool = flat(KANA_BASIC);
  if ($("#kqDakuten").checked) pool = pool.concat(flat(KANA_DAKUTEN));
  return pool;
}
function kqNext() {
  const pool = kqPool();
  // 錯過的字比較容易再出現
  const weighted = pool.flatMap(c => Array(1 + Math.min(kq.miss[c[0]] || 0, 4)).fill(c));
  let c; do { c = pick(weighted); } while (kq.current && c[0] === kq.current.item[0] && pool.length > 1);
  const s = kq.script === "mix" ? (Math.random() < .5 ? 0 : 1) : +kq.script;
  kq.current = { item: c, char: c[s] }; kq.answered = false;
  $("#kqQuestion").textContent = kq.current.char;
  $("#kqFeedback").textContent = ""; $("#kqFeedback").className = "feedback";
  $("#kqNext").classList.add("hidden");
  const isChoice = kq.mode === "choice";
  $("#kqChoices").classList.toggle("hidden", !isChoice);
  $("#kqForm").classList.toggle("hidden", isChoice);
  if (isChoice) {
    const romajiSet = [...new Set(pool.map(x => x[2]))].filter(r => r !== c[2]);
    const opts = shuffle([c[2], ...shuffle(romajiSet).slice(0, 3)]);
    $("#kqChoices").innerHTML = opts.map(o => `<button data-v="${o}">${o}</button>`).join("");
  } else {
    $("#kqInput").value = ""; $("#kqInput").focus();
  }
  kqRenderScore();
}
function kqAnswer(ans) {
  if (kq.answered) return;
  kq.answered = true; kq.total++;
  const right = kq.current.item[2];
  // 接受常見替代拼法
  const alt = { shi: ["si"], chi: ["ti"], tsu: ["tu"], fu: ["hu"], ji: ["zi", "di"], zu: ["du"], wo: ["o"], n: ["nn"] };
  const ok = ans === right || (alt[right] || []).includes(ans);
  const k = kq.current.item[0];
  if (ok) { kq.score++; if (kq.miss[k]) kq.miss[k]--; if (!kq.miss[k]) delete kq.miss[k]; }
  else kq.miss[k] = (kq.miss[k] || 0) + 1;
  store.set("kanaMiss", kq.miss);
  $("#kqFeedback").textContent = ok ? "答對了！ ⭕" : `答錯了 ❌　正確答案：${right}`;
  $("#kqFeedback").className = "feedback " + (ok ? "ok" : "bad");
  $("#kqChoices").querySelectorAll("button").forEach(b => {
    b.disabled = true;
    if (b.dataset.v === right) b.classList.add("right");
    else if (b.dataset.v === ans) b.classList.add("wrong");
  });
  speak(kq.current.char, 0.7);
  $("#kqNext").classList.remove("hidden"); $("#kqNext").focus();
  kqRenderScore();
}
function kqRenderScore() {
  $("#kqScore").textContent = kq.total ? `本次：${kq.score} / ${kq.total}（${Math.round(kq.score / kq.total * 100)}%）` : "看假名，選出正確的讀音";
  const weak = Object.entries(kq.miss).sort((a, b) => b[1] - a[1]).slice(0, 12);
  $("#kqWeak").innerHTML = weak.length ? "需要加強：" + weak.map(([k]) => `<span>${k}</span>`).join("") : "";
}
$("#kqChoices").addEventListener("click", e => { const b = e.target.closest("button"); if (b) kqAnswer(b.dataset.v); });
$("#kqForm").addEventListener("submit", e => { e.preventDefault(); if (kq.answered) kqNext(); else kqAnswer($("#kqInput").value.trim().toLowerCase()); });
$("#kqNext").addEventListener("click", kqNext);
$("#kqQuestion").addEventListener("click", () => speak(kq.current.char, 0.7));
segment("#kqScript", v => { kq.script = v; kqNext(); });
segment("#kqMode", v => { kq.mode = v; kqNext(); });
$("#kqDakuten").addEventListener("change", kqNext);
kqNext();

// ===== 單字卡 =====
const fc = { list: [], i: 0, known: new Set(store.get("known", [])) };
fillCategories($("#cardCat"), VOCAB);
function fcBuild(doShuffle = false) {
  const cat = $("#cardCat").value;
  let list = VOCAB.filter(w => !cat || w.cat === cat);
  if ($("#cardHideKnown").checked) list = list.filter(w => !fc.known.has(w.jp));
  fc.list = doShuffle ? shuffle(list) : list;
  fc.i = 0; fcRender();
}
function fcRender() {
  const card = $("#flashcard");
  card.classList.remove("flipped");
  const cat = $("#cardCat").value;
  const all = VOCAB.filter(w => !cat || w.cat === cat);
  const knownCount = all.filter(w => fc.known.has(w.jp)).length;
  $("#cardProgress").style.width = (all.length ? knownCount / all.length * 100 : 0) + "%";
  if (!fc.list.length) {
    $("#cardStat").textContent = `已記住 ${knownCount} / ${all.length}`;
    $("#fcFront").innerHTML = `<div class="empty-msg">🎉 這個分類都記住了！</div>`;
    $("#fcBack").innerHTML = "";
    return;
  }
  const w = fc.list[fc.i];
  $("#cardStat").textContent = `第 ${fc.i + 1} / ${fc.list.length} 張 · 已記住 ${knownCount} / ${all.length}`;
  const jpSide = `<div class="fc-big">${w.jp}</div>` + (w.kana !== w.jp ? `<div class="fc-mid">${w.kana}</div>` : "");
  const zhSide = `<div class="fc-zh">${w.zh}</div>`;
  const tag = `<div class="fc-tag">${w.cat}</div>` + (fc.known.has(w.jp) ? `<div class="fc-known">✓ 已記住</div>` : "");
  const rev = $("#cardReverse").checked;
  // 等翻轉動畫回正後再換背面，避免偷看到答案
  $("#fcFront").innerHTML = tag + (rev ? zhSide : `<div class="fc-big">${w.jp}</div>`);
  setTimeout(() => { $("#fcBack").innerHTML = tag + jpSide + (rev ? "" : zhSide); }, 200);
  $("#cardKnown").classList.toggle("on", fc.known.has(w.jp));
  $("#cardKnown").textContent = fc.known.has(w.jp) ? "↺ 取消記住" : "✓ 記住了";
}
function fcMove(d) { if (!fc.list.length) return; fc.i = (fc.i + d + fc.list.length) % fc.list.length; fcRender(); }
$("#flashcard").addEventListener("click", () => {
  const card = $("#flashcard"); card.classList.toggle("flipped");
  if (card.classList.contains("flipped") && fc.list.length) speak(fc.list[fc.i].kana);
});
$("#cardPrev").addEventListener("click", () => fcMove(-1));
$("#cardNext").addEventListener("click", () => fcMove(1));
$("#cardSpeak").addEventListener("click", () => fc.list.length && speak(fc.list[fc.i].kana));
$("#cardKnown").addEventListener("click", () => {
  if (!fc.list.length) return;
  const w = fc.list[fc.i];
  if (fc.known.has(w.jp)) fc.known.delete(w.jp); else fc.known.add(w.jp);
  store.set("known", [...fc.known]);
  if ($("#cardHideKnown").checked && fc.known.has(w.jp)) {
    fc.list.splice(fc.i, 1); if (fc.i >= fc.list.length) fc.i = 0; fcRender();
  } else fcMove(1);
});
$("#cardCat").addEventListener("change", () => fcBuild());
$("#cardHideKnown").addEventListener("change", () => fcBuild());
$("#cardReverse").addEventListener("change", fcRender);
$("#cardShuffle").addEventListener("click", () => fcBuild(true));
document.addEventListener("keydown", e => {
  if (!$("#cards").classList.contains("active") || e.target.matches("input, select")) return;
  if (e.key === " ") { e.preventDefault(); $("#flashcard").click(); }
  if (e.key === "ArrowRight") fcMove(1);
  if (e.key === "ArrowLeft") fcMove(-1);
});
fcBuild();

// ===== 單字測驗 =====
const vq = { dir: "jp2zh", score: 0, total: 0, current: null, answered: false };
fillCategories($("#vqCat"), VOCAB);
function vqNext() {
  const cat = $("#vqCat").value;
  const pool = VOCAB.filter(w => !cat || w.cat === cat);
  let w; do { w = pick(pool); } while (vq.current && w === vq.current && pool.length > 1);
  vq.current = w; vq.answered = false;
  const sameCat = VOCAB.filter(x => x.cat === w.cat && x !== w);
  const others = shuffle(sameCat.length >= 3 ? sameCat : VOCAB.filter(x => x !== w)).slice(0, 3);
  const opts = shuffle([w, ...others]);
  if (vq.dir === "jp2zh") {
    $("#vqQuestion").innerHTML = `<div class="main">${w.jp}</div>` + (w.kana !== w.jp ? `<div class="sub">${w.kana}</div>` : "") ;
    $("#vqChoices").innerHTML = opts.map((o, i) => `<button data-i="${i}">${o.zh}</button>`).join("");
    if ($("#vocabQuiz").classList.contains("active")) speak(w.kana);
  } else {
    $("#vqQuestion").innerHTML = `<div class="main">${w.zh}</div>`;
    $("#vqChoices").innerHTML = opts.map((o, i) => `<button data-i="${i}">${o.jp}${o.kana !== o.jp ? `<br><small>${o.kana}</small>` : ""}</button>`).join("");
  }
  vq.opts = opts;
  $("#vqFeedback").textContent = ""; $("#vqFeedback").className = "feedback";
  $("#vqNext").classList.add("hidden");
  vqScore();
}
function vqScore() { $("#vqScore").textContent = vq.total ? `本次：${vq.score} / ${vq.total}` : (vq.dir === "jp2zh" ? "選出正確的中文意思" : "選出正確的日文"); }
$("#vqChoices").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || vq.answered) return;
  vq.answered = true; vq.total++;
  const chosen = vq.opts[+b.dataset.i], ok = chosen === vq.current;
  if (ok) vq.score++;
  $("#vqChoices").querySelectorAll("button").forEach(x => {
    x.disabled = true;
    if (vq.opts[+x.dataset.i] === vq.current) x.classList.add("right");
    else if (x === b) x.classList.add("wrong");
  });
  const w = vq.current;
  $("#vqFeedback").textContent = ok ? "答對了！ ⭕" : `答錯了 ❌　${w.jp}（${w.kana}）＝ ${w.zh}`;
  $("#vqFeedback").className = "feedback " + (ok ? "ok" : "bad");
  if (vq.dir === "zh2jp") speak(w.kana);
  $("#vqNext").classList.remove("hidden"); $("#vqNext").focus();
  vqScore();
});
$("#vqQuestion").addEventListener("click", () => vq.current && speak(vq.current.kana));
$("#vqNext").addEventListener("click", vqNext);
$("#vqCat").addEventListener("change", vqNext);
segment("#vqDir", v => { vq.dir = v; vqNext(); });
vqNext();

// ===== 常用句子 =====
fillCategories($("#phCat"), PHRASES);
function renderPhrases() {
  const cat = $("#phCat").value;
  $("#phraseList").innerHTML = PHRASES.filter(p => !cat || p.cat === cat).map(p => `
    <div class="phrase">
      <button class="speak-btn" data-say="${p.kana}">🔊</button>
      <div class="txt"><div class="jp">${p.jp}</div>${p.kana === p.jp.replace(/。$/, "") ? "" : `<div class="kana">${p.kana}</div>`}<div class="zh">${p.zh}</div></div>
    </div>`).join("");
}
$("#phraseList").addEventListener("click", e => {
  const b = e.target.closest(".speak-btn"); if (b) return speak(b.dataset.say);
  const z = e.target.closest(".zh"); if (z) z.classList.toggle("reveal");
});
$("#phCat").addEventListener("change", renderPhrases);
$("#phHideZh").addEventListener("change", e => $("#phrases").classList.toggle("hide-zh", e.target.checked));
renderPhrases();

// ===== 清除進度 =====
$("#resetAll").addEventListener("click", (e) => {
  const b = e.target;
  if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = "再按一次確認清除"; setTimeout(() => { delete b.dataset.armed; b.textContent = "清除進度"; }, 3000); return; }
  try { Object.keys(localStorage).filter(k => k.startsWith("jp_")).forEach(k => localStorage.removeItem(k)); } catch {}
  location.reload();
});
