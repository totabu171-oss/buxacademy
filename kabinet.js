import * as fb from "./fb.js";
import { GROUPS, TELEGRAM } from "./firebase-config.js";
import { $, el, okUrl, show, toast, money } from "./util.js";

const S = ["s-load", "s-nocfg", "s-auth", "s-profile", "s-pending", "s-blocked", "s-cab", "s-test"];
const want = new URLSearchParams(location.search).get("g");
const tgUrl = "https://t.me/" + TELEGRAM;
let user = null, me = null, groups = {}, settings = {}, lessons = [], results = {};

const gname = id => (groups[id] && groups[id].name) || (GROUPS.find(g => g.id === id) || {}).name || id;
function ginfo(box, g) {
  box.textContent = "";
  [["Dars kunlari", g.days], ["Dars vaqti", g.time], ["Boshlanish", g.start], ["Narxi", money(g.price)]].forEach(([k, v]) => {
    const d = el("div"); d.append(k); d.appendChild(el("b", null, v || "Tez orada")); box.appendChild(d);
  });
}
async function loadGroups() {
  const list = await fb.list("groups").catch(() => []);
  groups = {}; list.forEach(g => groups[g.id] = g);
}

/* ---------- Kirish ---------- */
let mode = "login";
function setMode(m) {
  mode = m;
  $("#t-login").setAttribute("aria-selected", m === "login");
  $("#t-reg").setAttribute("aria-selected", m === "reg");
  $("#a-pass2w").hidden = m !== "reg";
  $("#a-reset").hidden = m !== "login";
  $("#a-go").textContent = m === "login" ? "Kirish" : "Ro'yxatdan o'tish";
  $("#a-pass").autocomplete = m === "login" ? "current-password" : "new-password";
  $("#a-err").textContent = "";
}
$("#t-login").onclick = () => setMode("login");
$("#t-reg").onclick = () => setMode("reg");
$("#f-auth").onsubmit = async e => {
  e.preventDefault();
  const em = $("#a-email").value.trim(), p = $("#a-pass").value, err = $("#a-err");
  err.textContent = "";
  if (mode === "reg" && p !== $("#a-pass2").value) { err.textContent = "Parollar bir xil emas."; return; }
  $("#a-go").disabled = true;
  try { mode === "login" ? await fb.login(em, p) : await fb.register(em, p); }
  catch (x) { err.textContent = fb.msg(x); }
  $("#a-go").disabled = false;
};
$("#a-google").onclick = async () => { try { await fb.google(); } catch (x) { $("#a-err").textContent = fb.msg(x); } };
$("#a-reset").onclick = async () => {
  const em = $("#a-email").value.trim();
  if (!em) { $("#a-err").textContent = "Avval emailingizni yozing."; return; }
  try { await fb.reset(em); $("#a-err").textContent = ""; toast("Parolni tiklash havolasi emailingizga yuborildi."); }
  catch (x) { $("#a-err").textContent = fb.msg(x); }
};
$("#out").onclick = async () => { await fb.logout(); location.href = "kabinet.html"; };

/* ---------- Profil / guruh ---------- */
function renderProfile(editing) {
  $("#htitle").textContent = editing ? "Ma'lumotlarni o'zgartirish" : "Guruhga yozilish";
  $("#p-name").value = (me && me.name) || (user.displayName || "");
  $("#p-phone").value = (me && me.phone) || "";
  $("#p-tg").value = (me && me.tg) || "";
  $("#p-cancel").hidden = !editing;
  const box = $("#p-groups"); box.textContent = "";
  const sel = (me && me.group) || want || "";
  GROUPS.forEach(({ id }) => {
    const g = groups[id] || {}, cap = g.capacity || 10, left = Math.max(cap - (g.taken || 0), 0);
    const full = left <= 0 && sel !== id;
    const lab = el("label", "gopt" + (full ? " full" : ""));
    const r = el("input"); r.type = "radio"; r.name = "grp"; r.value = id; r.disabled = full; r.checked = sel === id && !full;
    const t = el("div");
    t.appendChild(el("div", "gname", gname(id)));
    const det = [g.days, g.time, g.start && ("boshlanish: " + g.start), money(g.price)].filter(Boolean).join(" · ");
    if (det) t.appendChild(el("div", "muted", det));
    t.appendChild(el("div", "seats", full ? "Joy qolmadi" : `${cap} tadan ${left} ta joy bo'sh`));
    lab.append(r, t); box.appendChild(lab);
  });
  show("s-profile", S);
}
$("#p-cancel").onclick = () => route();
$("#s-profile").onsubmit = async e => {
  e.preventDefault();
  const name = $("#p-name").value.trim(), phone = $("#p-phone").value.trim();
  let tg = $("#p-tg").value.trim().replace(/^https?:\/\/t\.me\//i, "");
  if (tg && !tg.startsWith("@")) tg = "@" + tg;
  const g = (document.querySelector("input[name=grp]:checked") || {}).value;
  const err = $("#p-err"); err.textContent = "";
  if (name.length < 3) { err.textContent = "Ism va familiyangizni yozing."; return; }
  if (phone.replace(/\D/g, "").length < 9) { err.textContent = "Telefon raqamingizni to'g'ri yozing."; return; }
  if (!g) { err.textContent = "Guruhni tanlang."; return; }
  $("#p-go").disabled = true;
  try {
    if (me) await fb.update("users/" + user.uid, { name, phone, tg, group: g });
    else await fb.set("users/" + user.uid, { name, phone, tg, group: g, email: user.email || "", status: "pending", createdAt: fb.now() });
    await route();
  } catch (x) { err.textContent = fb.msg(x); }
  $("#p-go").disabled = false;
};

/* ---------- To'lov kutilmoqda ---------- */
async function renderPending() {
  settings = (await fb.get("settings/main").catch(() => null)) || {};
  const g = groups[me.group] || {};
  $("#htitle").textContent = "To'lov kutilmoqda";
  $("#hlead").textContent = "To'lov tasdiqlangach, darslar shu kabinetda ochiladi.";
  $("#w-group").textContent = gname(me.group);
  ginfo($("#w-ginfo"), g);
  $("#w-price").textContent = money(g.price) || "kurs narxini";
  const card = (settings.card || "").replace(/\D/g, "").replace(/(\d{4})(?=\d)/g, "$1 ");
  $("#w-card").textContent = card || "Tez orada";
  $("#w-owner").textContent = settings.owner ? "Karta egasi: " + settings.owner : "";
  const tg = (settings.telegram || TELEGRAM).replace(/^@/, "");
  $("#w-tgname").textContent = "@" + tg;
  $("#w-note").textContent = `${me.name}, ${gname(me.group)}`;
  $("#w-tg").href = "https://t.me/" + tg;
  $("#w-copy").onclick = async () => { try { await navigator.clipboard.writeText(card.replace(/\s/g, "")); toast("Karta raqami nusxalandi"); } catch { toast("Raqamni qo'lda nusxalang"); } };
  show("s-pending", S);
}
$("#w-refresh").onclick = () => route();
$("#w-edit").onclick = () => renderProfile(true);

/* ---------- Kabinet ---------- */
async function renderCab() {
  const g = groups[me.group] || {};
  $("#htitle").textContent = "Salom, " + me.name.split(" ")[0] + "!";
  $("#hlead").textContent = "Guruhingiz darslari, Zoom havolalari va testlar.";
  $("#c-group").textContent = gname(me.group);
  ginfo($("#c-ginfo"), g);
  const [priv, ls, rs] = await Promise.all([
    fb.get("private/" + me.group).catch(() => null),
    fb.list("lessons", ["group", "==", me.group]).catch(() => []),
    fb.list("results", ["uid", "==", user.uid]).catch(() => [])
  ]);
  const zw = $("#c-zoomw"); zw.textContent = "";
  if (priv && okUrl(priv.zoom)) {
    const a = el("a", "btn", "Zoom darsiga kirish"); a.href = priv.zoom.trim(); a.target = "_blank"; a.rel = "noopener"; zw.appendChild(a);
    if (priv.note) zw.appendChild(el("span", "muted", priv.note));
  }
  lessons = ls.sort((a, b) => (a.n || 0) - (b.n || 0));
  results = {}; rs.forEach(r => results[r.lessonId] = r);
  const box = $("#c-lessons"); box.textContent = "";
  lessons.forEach(l => {
    const row = el("div", "lrow");
    row.appendChild(el("div", "lnum", String(l.n || "")));
    const mid = el("div"); mid.appendChild(el("div", "ltitle", l.title || "Dars"));
    if (l.when) mid.appendChild(el("div", "lwhen", l.when));
    row.appendChild(mid);
    const act = el("div", "lact");
    if (okUrl(l.zoom)) { const a = el("a", "btn s", "Zoom"); a.href = l.zoom.trim(); a.target = "_blank"; a.rel = "noopener"; act.appendChild(a); }
    if (okUrl(l.video)) { const a = el("a", "btn o s", "Yozuv"); a.href = l.video.trim(); a.target = "_blank"; a.rel = "noopener"; act.appendChild(a); }
    if (l.questions && l.questions.length) {
      const r = results[l.id];
      if (r) { const b = el("button", "score", `Test: ${r.score}/${r.total}`); b.type = "button"; b.style.border = "0"; b.style.cursor = "pointer"; b.onclick = () => openTest(l); act.appendChild(b); }
      else { const b = el("button", "btn o s", "Testni boshlash"); b.type = "button"; b.onclick = () => openTest(l); act.appendChild(b); }
    }
    row.appendChild(act); box.appendChild(row);
  });
  box.hidden = !lessons.length; $("#c-empty").hidden = !!lessons.length;
  show("s-cab", S);
}

/* ---------- Test ---------- */
function openTest(l) {
  const r = results[l.id], f = $("#t-form"), res = $("#t-res");
  $("#t-title").textContent = `${l.n}-dars testi`;
  $("#t-sub").textContent = l.title + " · " + l.questions.length + " ta savol" + (r ? "" : " · faqat bir marta topshiriladi");
  f.textContent = ""; res.hidden = true;
  l.questions.forEach((q, i) => {
    const box = el("div", "q"); box.appendChild(el("h3", null, `${i + 1}. ${q.q}`));
    q.o.forEach((o, j) => {
      const lab = el("label"); const inp = el("input"); inp.type = "radio"; inp.name = "q" + i; inp.value = j;
      if (r) { inp.disabled = true; inp.checked = r.answers && r.answers[i] === j; if (j === q.a) lab.classList.add("right"); else if (inp.checked) lab.classList.add("wrong"); }
      lab.append(inp, document.createTextNode(o)); box.appendChild(lab);
    });
    f.appendChild(box);
  });
  if (r) showResult(r.score, r.total);
  else {
    const b = el("button", "btn", "Javoblarni topshirish"); b.type = "submit"; f.appendChild(b);
    f.onsubmit = async e => {
      e.preventDefault();
      const answers = l.questions.map((_, i) => { const c = f.querySelector(`input[name=q${i}]:checked`); return c ? +c.value : -1; });
      const miss = answers.indexOf(-1);
      if (miss >= 0) { toast(`${miss + 1}-savolga javob bering`); return; }
      if (!confirm("Javoblarni topshirasizmi? Keyin o'zgartirib bo'lmaydi.")) return;
      const score = answers.filter((a, i) => a === l.questions[i].a).length, total = answers.length;
      b.disabled = true;
      try {
        await fb.set(`results/${user.uid}_${l.id}`, { uid: user.uid, lessonId: l.id, group: me.group, name: me.name, score, total, answers, at: fb.now() });
        results[l.id] = { score, total, answers }; openTest(l);
      } catch (x) { toast(fb.msg(x)); b.disabled = false; }
    };
  }
  show("s-test", S); scrollTo(0, 0);
}
function showResult(score, total) {
  const res = $("#t-res"); res.textContent = "";
  res.appendChild(el("h2", null, `Natija: ${score} / ${total}`));
  res.appendChild(el("p", "muted", Math.round(score / total * 100) + "% to'g'ri. Yashil — to'g'ri javob, qizil — sizning xato javobingiz."));
  res.hidden = false;
}
$("#t-back").onclick = () => renderCab();

/* ---------- Yo'naltirish ---------- */
async function route() {
  show("s-load", S);
  $("#hlead").textContent = "Guruhga yoziling, to'lovni tasdiqlating va darslarga shu yerdan kiring.";
  $("#htitle").textContent = "Shaxsiy kabinet";
  if (!user) { setMode(want ? "reg" : "login"); show("s-auth", S); return; }
  try {
    await loadGroups();
    me = await fb.get("users/" + user.uid);
  } catch (x) { toast(fb.msg(x)); }
  if (!me) return renderProfile(false);
  if (me.status === "paid") return renderCab();
  if (me.status === "blocked") { $("#b-tg").href = tgUrl; return show("s-blocked", S); }
  return renderPending();
}

if (!fb.configured) show("s-nocfg", S);
else fb.onUser(u => {
  user = u;
  $("#out").hidden = !u;
  $("#who").textContent = u ? (u.email || "") : "";
  route();
}).catch(() => show("s-nocfg", S));
