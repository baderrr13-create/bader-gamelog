"use strict";

/* BADER GAMELOG — static site.
   Published reviews live in reviews.json. Drafts written in the editor are
   kept in localStorage on the visitor's own device until exported. */

const DRAFTS_KEY = "bader-gamelog-drafts";
const TIER_ORDER = { S: 0, A: 1, B: 2, C: 3, D: 4 };
const TIER_COLORS = { S: "#d4af37", A: "#4caf7d", B: "#4a90d9", C: "#e08a3c", D: "#c94f4f" };

let published = [];
let drafts = loadDrafts();
let selectedTier = "";

const $ = (id) => document.getElementById(id);

function loadDrafts() {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) { return []; }
}
function saveDrafts() {
  try { localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts)); } catch (e) { /* storage unavailable */ }
}
function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function allReviews() {
  return published.concat(drafts.map((d) => Object.assign({}, d, { draft: true })));
}
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  setTimeout(() => { t.hidden = true; }, 2600);
}

/* ---------- rendering ---------- */

function metaChips(r) {
  const chips = [];
  if (r.platform) chips.push("<span>" + esc(r.platform) + "</span>");
  if (r.genre) chips.push("<span>" + esc(r.genre) + "</span>");
  if (r.status) chips.push("<span>" + esc(r.status) + "</span>");
  if (r.hours) chips.push("<span>" + esc(r.hours) + " ساعة</span>");
  if (r.date) chips.push("<span>" + esc(r.date) + "</span>");
  return chips.join("");
}
function listHtml(title, items, cls) {
  if (!items || !items.length) return "";
  return '<div class="' + cls + '"><h4>' + title + "</h4><ul>" +
    items.map((i) => "<li>" + esc(i) + "</li>").join("") + "</ul></div>";
}
function cardHtml(r, ref) {
  const score = (r.score !== "" && r.score != null)
    ? '<span class="score">' + esc(r.score) + "/10</span>" : "";
  const rec = r.recommended
    ? '<span class="recommended">👍 أنصح بها</span>'
    : '<span class="not-recommended">لا أنصح بها</span>';
  return '<article class="card">' +
    '<div class="card-head"><h3>' + esc(r.game) + "</h3>" +
    '<span class="tier-badge tier-' + esc(r.tier) + '">' + esc(r.tier) + "</span></div>" +
    '<div class="meta">' + metaChips(r) +
    (r.draft ? '<span class="draft-tag">مسودة</span>' : "") + "</div>" +
    (r.summary ? '<p class="summary">' + esc(r.summary) + "</p>" : "") +
    '<div class="pros-cons">' + listHtml("الإيجابيات", r.pros, "pros") +
    listHtml("السلبيات", r.cons, "cons") + "</div>" +
    '<div class="card-foot">' + score + rec +
    '<span><button type="button" class="btn btn-ghost btn-small" data-share-text="' + ref + '">نسخ النص</button> ' +
    '<button type="button" class="btn btn-ghost btn-small" data-share-img="' + ref + '">بطاقة صورة</button></span>' +
    "</div></article>";
}

let visibleReviews = [];
let awardsReviews = [];

function render() {
  const reviews = allReviews();
  renderStats(reviews);
  renderFilterOptions(reviews);

  const q = $("searchInput").value.trim().toLowerCase();
  const tier = $("tierFilter").value;
  const genre = $("genreFilter").value;
  const platform = $("platformFilter").value;
  const sort = $("sortSelect").value;

  visibleReviews = reviews.filter((r) =>
    (!q || String(r.game || "").toLowerCase().includes(q)) &&
    (!tier || r.tier === tier) &&
    (!genre || r.genre === genre) &&
    (!platform || r.platform === platform)
  );
  visibleReviews.sort((a, b) => {
    if (sort === "tier") return (TIER_ORDER[a.tier] ?? 9) - (TIER_ORDER[b.tier] ?? 9);
    if (sort === "score") return (Number(b.score) || 0) - (Number(a.score) || 0);
    if (sort === "hours") return (Number(b.hours) || 0) - (Number(a.hours) || 0);
    if (sort === "name") return String(a.game || "").localeCompare(String(b.game || ""));
    return String(b.date || "").localeCompare(String(a.date || "")); // newest
  });

  $("reviewsGrid").innerHTML = visibleReviews.map((r,i)=>cardHtml(r,"v:"+i)).join("");
  $("emptyState").hidden = reviews.length > 0;
  $("noResults").hidden = !(reviews.length > 0 && visibleReviews.length === 0);

  awardsReviews = reviews.filter((r) => r.tier === "S" || r.tier === "A")
    .sort((a, b) => (TIER_ORDER[a.tier] ?? 9) - (TIER_ORDER[b.tier] ?? 9));
  const candidates = awardsReviews;
  $("awardsGrid").innerHTML = candidates.map((r,i)=>cardHtml(r,"a:"+i)).join("");
  $("awardsEmpty").hidden = candidates.length > 0;
  renderDraftsList();
}

function renderStats(reviews) {
  const scores = reviews.map((r) => Number(r.score)).filter((n) => !Number.isNaN(n) && n > 0);
  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : "—";
  const sCount = reviews.filter((r) => r.tier === "S").length;
  const hours = reviews.reduce((sum, r) => sum + (Number(r.hours) || 0), 0);
  $("stats").innerHTML =
    '<div class="stat"><b>' + reviews.length + '</b><span>تقييم</span></div>' +
    '<div class="stat"><b>' + sCount + '</b><span>تيير S</span></div>' +
    '<div class="stat"><b>' + avg + '</b><span>متوسط الدرجة</span></div>' +
    '<div class="stat"><b>' + hours + '</b><span>ساعة لعب موثقة</span></div>';
}

function fillSelect(select, values) {
  const current = select.value;
  const first = select.options[0].outerHTML;
  select.innerHTML = first + values.map((v) => '<option value="' + esc(v) + '">' + esc(v) + "</option>").join("");
  select.value = values.includes(current) ? current : "";
}
function renderFilterOptions(reviews) {
  fillSelect($("genreFilter"), [...new Set(reviews.map((r) => r.genre).filter(Boolean))].sort());
  fillSelect($("platformFilter"), [...new Set(reviews.map((r) => r.platform).filter(Boolean))].sort());
}

function renderDraftsList() {
  const box = $("draftsList");
  if (!drafts.length) {
    box.innerHTML = '<p style="color:var(--muted)">لا مسودات محفوظة على هذا الجهاز.</p>';
    return;
  }
  box.innerHTML = drafts.map((d, i) =>
    '<div class="draft-item"><span><span class="tier-badge tier-' + esc(d.tier) +
    '" style="min-width:34px;height:34px;font-size:1.05rem">' + esc(d.tier) + "</span> " +
    esc(d.game) + '</span><button type="button" class="btn btn-ghost btn-small" data-delete-draft="' + i + '">حذف</button></div>'
  ).join("");
}

/* ---------- sharing ---------- */

function reviewText(r) {
  const lines = ["🎮 " + r.game + " — تيير " + r.tier + (r.score ? " (" + r.score + "/10)" : "")];
  const meta = [r.platform, r.genre, r.status, r.hours ? r.hours + " ساعة" : ""].filter(Boolean).join(" · ");
  if (meta) lines.push(meta);
  if (r.summary) lines.push(r.summary);
  if (r.pros && r.pros.length) lines.push("✅ الإيجابيات:\n" + r.pros.map((p) => "- " + p).join("\n"));
  if (r.cons && r.cons.length) lines.push("❌ السلبيات:\n" + r.cons.map((c) => "- " + c).join("\n"));
  lines.push(r.recommended ? "👍 أنصح بها" : "لا أنصح بها");
  lines.push("— BADER GAMELOG");
  return lines.join("\n");
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("نُسخ التقييم ✅");
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); toast("نُسخ التقييم ✅"); }
    catch (err) { toast("تعذّر النسخ التلقائي"); }
    ta.remove();
  }
}
function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(/\s+/);
  let line = "", lines = 0;
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y); y += lineHeight; lines++; line = word;
      if (lines >= maxLines) return y;
    } else line = test;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y); y += lineHeight; }
  return y;
}
function shareImage(r) {
  const canvas = $("shareCanvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  ctx.fillStyle = "#121218"; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#d4af37"; ctx.lineWidth = 6; ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.textAlign = "center"; ctx.direction = "rtl";
  ctx.fillStyle = "#d4af37"; ctx.font = "700 44px Georgia, serif";
  ctx.fillText("BADER GAMELOG", W / 2, 130);
  // tier box
  ctx.fillStyle = TIER_COLORS[r.tier] || "#d4af37";
  const box = 190;
  ctx.beginPath(); ctx.roundRect(W / 2 - box / 2, 180, box, box, 28); ctx.fill();
  ctx.fillStyle = "#14141c"; ctx.font = "700 120px Georgia, serif";
  ctx.fillText(r.tier, W / 2, 180 + box / 2 + 44);
  ctx.fillStyle = "#f2ead8"; ctx.font = "700 64px Tahoma, Arial, sans-serif";
  let y = wrapText(ctx, r.game, W / 2, 490, W - 180, 78, 2);
  if (r.score) {
    ctx.fillStyle = "#d4af37"; ctx.font = "700 48px Tahoma, Arial, sans-serif";
    ctx.fillText(r.score + " / 10", W / 2, y + 30); y += 100;
  }
  ctx.fillStyle = "#a89f8d"; ctx.font = "36px Tahoma, Arial, sans-serif";
  const meta = [r.platform, r.genre, r.hours ? r.hours + " ساعة" : ""].filter(Boolean).join(" · ");
  if (meta) { ctx.fillText(meta, W / 2, y + 20); y += 80; }
  if (r.summary) {
    ctx.fillStyle = "#f2ead8"; ctx.font = "42px Tahoma, Arial, sans-serif";
    y = wrapText(ctx, r.summary, W / 2, y + 30, W - 200, 58, 3) + 30;
  }
  ctx.textAlign = "right";
  const section = (title, items, color) => {
    if (!items || !items.length || y > H - 260) return;
    ctx.fillStyle = color; ctx.font = "700 40px Tahoma, Arial, sans-serif";
    ctx.fillText(title, W - 110, y); y += 56;
    ctx.fillStyle = "#d8d0bc"; ctx.font = "36px Tahoma, Arial, sans-serif";
    items.slice(0, 3).forEach((item) => { y = wrapText(ctx, "• " + item, W - 110, y, W - 220, 48, 2); });
    y += 26;
  };
  section("الإيجابيات", r.pros, "#7fd6a4");
  section("السلبيات", r.cons, "#f09a9a");
  ctx.textAlign = "center";
  ctx.fillStyle = r.recommended ? "#7fd6a4" : "#f09a9a";
  ctx.font = "700 44px Tahoma, Arial, sans-serif";
  ctx.fillText(r.recommended ? "👍 أنصح بها" : "لا أنصح بها", W / 2, H - 150);
  ctx.fillStyle = "#a89f8d"; ctx.font = "32px Tahoma, Arial, sans-serif";
  ctx.fillText("تقييمات Bader_the_bear", W / 2, H - 90);
  canvas.toBlob((blob) => {
    if (!blob) { toast("تعذّر توليد الصورة"); return; }
    const file = new File([blob], "bader-gamelog-" + r.game.replace(/[^\w\u0600-\u06FF-]+/g, "-") + ".png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: r.game + " — BADER GAMELOG" }).catch(() => {});
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast("نُزّلت بطاقة التقييم 🖼️");
    }
  }, "image/png");
}

/* ---------- editor ---------- */

function openEditor() { $("editorOverlay").hidden = false; }
function closeEditor() { $("editorOverlay").hidden = true; }

function formReview() {
  const f = new FormData($("reviewForm"));
  const lines = (name) => String(f.get(name) || "").split("\n").map((s) => s.trim()).filter(Boolean);
  return {
    game: String(f.get("game") || "").trim(),
    tier: selectedTier,
    platform: String(f.get("platform") || ""),
    genre: String(f.get("genre") || "").trim(),
    status: String(f.get("status") || ""),
    score: f.get("score") === "" || f.get("score") == null ? "" : Number(f.get("score")),
    hours: f.get("hours") === "" || f.get("hours") == null ? "" : Number(f.get("hours")),
    summary: String(f.get("summary") || "").trim(),
    pros: lines("pros"),
    cons: lines("cons"),
    recommended: f.get("recommended") === "on",
    date: new Date().toISOString().slice(0, 10)
  };
}
function exportJson() {
  const merged = published.concat(drafts);
  const blob = new Blob([JSON.stringify(merged, null, 2) + "\n"], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "reviews.json"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast("صُدّر reviews.json — استبدله في المستودع للنشر الدائم");
}

/* ---------- wiring ---------- */

document.addEventListener("click", (e) => {
  const textBtn = e.target.closest("[data-share-text]");
  const imgBtn = e.target.closest("[data-share-img]");
  const delBtn = e.target.closest("[data-delete-draft]");
  const resolve = (ref) => {
    const [src, idx] = String(ref).split(":");
    return (src === "a" ? awardsReviews : visibleReviews)[Number(idx)];
  };
  if (textBtn) { const r = resolve(textBtn.dataset.shareText); if (r) copyText(reviewText(r)); }
  if (imgBtn) { const r = resolve(imgBtn.dataset.shareImg); if (r) shareImage(r); }
  if (delBtn) {
    drafts.splice(Number(delBtn.dataset.deleteDraft), 1);
    saveDrafts(); render(); toast("حُذفت المسودة");
  }
});
["searchInput", "tierFilter", "genreFilter", "platformFilter", "sortSelect"].forEach((id) =>
  $(id).addEventListener("input", render));
$("openEditorBtn").addEventListener("click", openEditor);
$("closeEditorBtn").addEventListener("click", closeEditor);
$("editorOverlay").addEventListener("click", (e) => { if (e.target === $("editorOverlay")) closeEditor(); });
$("tierOptions").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-tier]");
  if (!btn) return;
  selectedTier = btn.dataset.tier;
  document.querySelectorAll(".tier-opt").forEach((b) => b.classList.toggle("selected", b === btn));
});
$("reviewForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const review = formReview();
  if (!review.game) { $("editorMsg").textContent = "اكتب اسم اللعبة أولاً."; return; }
  if (!review.tier) { $("editorMsg").textContent = "اختر التيير أولاً."; return; }
  drafts.unshift(review);
  saveDrafts(); render();
  $("editorMsg").textContent = "حُفظت المسودة على جهازك ✅ تظهر الآن في التقييمات بعلامة «مسودة».";
  e.target.reset();
  selectedTier = "";
  document.querySelectorAll(".tier-opt").forEach((b) => b.classList.remove("selected"));
});
$("exportBtn").addEventListener("click", exportJson);
$("copyDraftBtn").addEventListener("click", () => {
  const review = formReview();
  if (!review.game || !review.tier) { $("editorMsg").textContent = "اكتب اسم اللعبة واختر التيير أولاً."; return; }
  copyText(reviewText(review));
});

fetch("reviews.json")
  .then((res) => { if (!res.ok) throw new Error(res.status); return res.json(); })
  .then((data) => { published = Array.isArray(data) ? data : []; render(); })
  .catch(() => { published = []; render(); });
