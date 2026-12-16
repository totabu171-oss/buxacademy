import * as fb from "./fb.js";
import { GROUPS, ADMIN_EMAIL } from "./firebase-config.js";
import { $, el, okUrl, show, toast, fmtDate, money, parseTest, testToText } from "./util.js";

const S = ["s-load", "s-nocfg", "s-auth", "s-deny", "s-app"];
const P = ["req", "stu", "les", "res", "grp", "set"];
let users = [], groups = {}, curTab = "req", stuG = "", lesG = GROUPS[0].id, resG = GROUPS[0].id, lessons = [], editing = null;
const gname = id => (groups[id] && groups[id].name) || (GROUPS.find(g => g.id === id) || {}).name || id;
const btn = (txt, cls, fn) => { const b = el("button", "btn s " + (cls || ""), txt); b.type = "button"; b.onclick = fn; return b; };
const err = x => toast(fb.msg(x));

function contact(u) {
  const d = el("td"); d.appendChild(el("div", null, u.phone || ""));
  if (u.tg) { const a = el("a", null, u.tg); a.href = "https://t.me/" + u.tg.replace(/^@/, ""); a.target = "_blank"; a.rel = "noopener"; d.appendChild(a); }
  return d;
}
function who(u) { const d = el("td"); d.appendChild(el("b", null, u.name || "—")); d.appendChild(el("div", "muted", u.email || "")); return d; }
function chips(box, cur, withAll, fn) {
  box.textContent = "";
  (withAll ? [["", "Hammasi"]] : []).concat(GROUPS.map(g => [g.id, gname(g.id)])).forEach(([id, n]) => {
    const b = el("button", "tab", n); b.type = "button"; b.setAttribute("aria-selected", String(cur === id)); b.onclick = () => fn(id); box.appendChild(b);
  });
}

async function load() {
  const [us, gs] = await Promise.all([fb.list("users"), fb.list("groups")]);
  users = us; groups = {}; gs.forEach(g => groups[g.id] = g);
  // Guruhlar hali yo'q bo'lsa — yaratamiz
  const missing = GROUPS.filter(g => !groups[g.id]);
  if (missing.length) {
    await fb.batch(missing.map(g => ["set", "groups/" + g.id, { name: g.name, capacity: 10, taken: 0, days: "", time: "", start: "", price: "" }]));
    missing.forEach(g => groups[g.id] = { id: g.id, name: g.name, capacity: 10, taken: 0 });
  }
  const n = users.filter(u => u.status === "pending").length;
  $("#n-req").hidden = !n; $("#n-req").textContent = n;
}
async function tab(t) {
  curTab = t;
  document.querySelectorAll("#tabs .tab").forEach(b => b.setAttribute("aria-selected", String(b.dataset.t === t)));
  P.forEach(x => $("#p-" + x).hidden = x !== t);
  ({ req: rReq, stu: rStu, les: rLes, res: rRes, grp: rGrp, set: rSet })[t]();
}
document.querySelectorAll("#tabs .tab").forEach(b => b.onclick = () => tab(b.dataset.t));

/* So'rovlar */
function rReq() {
  const body = $("#req-body"); body.textContent = "";
  const list = users.filter(u => u.status === "pending").sort((a, b) => ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0));
  list.forEach(u => {
    const tr = el("tr"); tr.append(who(u), contact(u), el("td", null, gname(u.group)), el("td", "muted", fmtDate(u.createdAt)));
    const a = el("td"); const r = el("div", "row");
    r.append(btn("To'landi ✓", "g", () => approve(u)), btn("O'chirish", "r", () => remove(u)));
    a.appendChild(r); tr.appendChild(a); body.appendChild(tr);
  });
  $("#req-empty").hidden = !!list.length; body.closest(".tbl").hidden = !list.length;
}
async function approve(u) {
  const g = groups[u.group] || {};
  if ((g.taken || 0) >= (g.capacity || 10) && !confirm(`${gname(u.group)} guruhida joy qolmagan. Baribir qo'shasizmi?`)) return;
  try {
    await fb.batch([["update", "users/" + u.id, { status: "paid", paidAt: fb.now() }], ["update", "groups/" + u.group, { taken: fb.inc(1) }]]);
    toast(`${u.name} — darslar ochildi`); await load(); tab(curTab);
  } catch (x) { err(x); }
}
async function remove(u) {
  if (!confirm(`${u.name} so'rovini o'chirasizmi? U qaytadan guruh tanlashi mumkin bo'ladi.`)) return;
  try { await fb.del("users/" + u.id); toast("O'chirildi"); await load(); tab(curTab); } catch (x) { err(x); }
}

/* O'quvchilar */
function rStu() {
  chips($("#stu-f"), stuG, true, id => { stuG = id; rStu(); });
  const body = $("#stu-body"); body.textContent = "";
  const list = users.filter(u => (u.status === "paid" || u.status === "blocked") && (!stuG || u.group === stuG)).sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  list.forEach(u => {
    const tr = el("tr"); tr.append(who(u), contact(u));
    const gtd = el("td"); const sel = el("select"); sel.style.minWidth = "110px";
    GROUPS.forEach(g => { const o = el("option", null, gname(g.id)); o.value = g.id; o.selected = g.id === u.group; sel.appendChild(o); });
    sel.onchange = () => move(u, sel.value); gtd.appendChild(sel); tr.appendChild(gtd);
    const st = el("td"); st.appendChild(el("span", "pill " + (u.status === "paid" ? "paid" : "blk"), u.status === "paid" ? "Faol" : "Yopiq")); tr.appendChild(st);
    const a = el("td");
    a.appendChild(u.status === "paid" ? btn("Kirishni yopish", "r", () => setSt(u, "blocked")) : btn("Qayta ochish", "g", () => setSt(u, "paid")));
    tr.appendChild(a); body.appendChild(tr);
  });
  $("#stu-empty").hidden = !!list.length; body.closest(".tbl").hidden = !list.length;
}
async function setSt(u, st) {
  if (st === "blocked" && !confirm(`${u.name} uchun darslarga kirishni yopasizmi?`)) return;
  try {
    await fb.batch([["update", "users/" + u.id, { status: st }], ["update", "groups/" + u.group, { taken: fb.inc(st === "paid" ? 1 : -1) }]]);
    await load(); tab(curTab);
  } catch (x) { err(x); }
}
async function move(u, g) {
  if (g === u.group) return;
  const ops = [["update", "users/" + u.id, { group: g }]];
  if (u.status === "paid") ops.push(["update", "groups/" + u.group, { taken: fb.inc(-1) }], ["update", "groups/" + g, { taken: fb.inc(1) }]);
  try { await fb.batch(ops); toast(`${u.name} → ${gname(g)}`); await load(); tab(curTab); } catch (x) { err(x); }
}

/* Darslar */
async function rLes() {
  chips($("#les-f"), lesG, false, id => { lesG = id; $("#lesf").hidden = true; rLes(); });
  try {
    const [priv, ls] = await Promise.all([fb.get("private/" + lesG), fb.list("lessons", ["group", "==", lesG])]);
    $("#z-link").value = (priv && priv.zoom) || ""; $("#z-note").value = (priv && priv.note) || "";
    lessons = ls.sort((a, b) => (a.n || 0) - (b.n || 0));
  } catch (x) { err(x); lessons = []; }
  const box = $("#les-list"); box.textContent = "";
  lessons.forEach(l => {
    const row = el("div", "lrow"); row.appendChild(el("div", "lnum", String(l.n)));
    const mid = el("div"); mid.appendChild(el("div", "ltitle", l.title));
    const meta = [l.when, okUrl(l.zoom) && "Zoom bor", okUrl(l.video) && "Yozuv bor", l.questions && l.questions.length && `Test: ${l.questions.length} ta savol`].filter(Boolean).join(" · ");
    if (meta) mid.appendChild(el("div", "lwhen", meta));
    row.appendChild(mid);
    const a = el("div", "lact"); a.appendChild(btn("Tahrirlash", "o", () => editLesson(l))); row.appendChild(a);
    box.appendChild(row);
  });
  box.hidden = !lessons.length; $("#les-empty").hidden = !!lessons.length;
}
$("#zoomf").onsubmit = async e => {
  e.preventDefault();
  const z = $("#z-link").value.trim();
  if (z && !okUrl(z)) { toast("Havola https:// bilan boshlanishi kerak"); return; }
  try { await fb.set("private/" + lesG, { zoom: z, note: $("#z-note").value.trim() }); toast("Saqlandi"); } catch (x) { err(x); }
};
function editLesson(l) {
  editing = l || null;
  $("#lf-title").textContent = l ? `${l.n}-dars — ${gname(lesG)}` : `Yangi dars — ${gname(lesG)}`;
  $("#lf-n").value = l ? l.n : (lessons.length ? Math.max(...lessons.map(x => x.n || 0)) + 1 : 1);
  $("#lf-t").value = l ? l.title : ""; $("#lf-w").value = (l && l.when) || "";
  $("#lf-z").value = (l && l.zoom) || ""; $("#lf-v").value = (l && l.video) || "";
  $("#lf-q").value = l ? testToText(l.questions) : ""; $("#lf-err").textContent = "";
  $("#lf-del").hidden = !l; $("#lesf").hidden = false; $("#lesf").scrollIntoView({ behavior: "smooth" });
}
$("#les-add").onclick = () => editLesson(null);
$("#lf-cancel").onclick = () => { $("#lesf").hidden = true; };
$("#lf-del").onclick = async () => {
  if (!editing || !confirm(`${editing.n}-darsni o'chirasizmi?`)) return;
  try { await fb.del("lessons/" + editing.id); $("#lesf").hidden = true; toast("O'chirildi"); rLes(); } catch (x) { err(x); }
};
$("#lesf").onsubmit = async e => {
  e.preventDefault();
  const n = parseInt($("#lf-n").value, 10), title = $("#lf-t").value.trim(), z = $("#lf-z").value.trim(), v = $("#lf-v").value.trim();
  const E = $("#lf-err"); E.textContent = "";
  if (!n || !title) { E.textContent = "Dars raqami va mavzuni yozing."; return; }
  if ((z && !okUrl(z)) || (v && !okUrl(v))) { E.textContent = "Havolalar https:// bilan boshlanishi kerak."; return; }
  const t = parseTest($("#lf-q").value);
  if (t.error) { E.textContent = t.error; return; }
  const id = editing ? editing.id : `${lesG}-${n}-${Date.now().toString(36)}`;
  try {
    await fb.set("lessons/" + id, { group: lesG, n, title, when: $("#lf-w").value.trim(), zoom: z, video: v, questions: t.questions });
    $("#lesf").hidden = true; toast("Dars saqlandi"); rLes();
  } catch (x) { err(x); }
};

/* Natijalar */
async function rRes() {
  chips($("#res-f"), resG, false, id => { resG = id; rRes(); });
  let rs = [], ls = [];
  try { [rs, ls] = await Promise.all([fb.list("results", ["group", "==", resG]), fb.list("lessons", ["group", "==", resG])]); } catch (x) { err(x); }
  ls = ls.filter(l => l.questions && l.questions.length).sort((a, b) => a.n - b.n);
  const head = $("#res-head"), body = $("#res-body"); head.textContent = ""; body.textContent = "";
  const hr = el("tr"); hr.appendChild(el("th", null, "O'quvchi")); ls.forEach(l => hr.appendChild(el("th", null, l.n + "-dars"))); hr.appendChild(el("th", null, "O'rtacha")); head.appendChild(hr);
  const stud = users.filter(u => u.group === resG && u.status === "paid").sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  stud.forEach(u => {
    const tr = el("tr"); tr.appendChild(el("td", null, u.name)); let s = 0, t = 0;
    ls.forEach(l => { const r = rs.find(x => x.uid === u.id && x.lessonId === l.id); if (r) { s += r.score; t += r.total; } tr.appendChild(el("td", null, r ? `${r.score}/${r.total}` : "—")); });
    tr.appendChild(el("td", null, t ? Math.round(s / t * 100) + "%" : "—")); body.appendChild(tr);
  });
  const has = stud.length && ls.length;
  $("#res-empty").hidden = !!has; body.closest(".tbl").hidden = !has;
}

/* Guruhlar */
function rGrp() {
  const box = $("#grp-list"); box.textContent = "";
  GROUPS.forEach(({ id }) => {
    const g = groups[id] || {}, f = el("form", "card stack");
    const paid = users.filter(u => u.group === id && u.status === "paid").length;
    f.appendChild(el("h3", null, gname(id)));
    f.appendChild(el("div", "seats", `${g.capacity || 10} tadan ${paid} ta band`));
    const fld = (lab, key, ph, type) => { const l = el("label", null, lab); const i = el("input"); i.name = key; i.value = g[key] != null ? g[key] : ""; if (ph) i.placeholder = ph; if (type) i.type = type; l.appendChild(i); f.appendChild(l); };
    fld("Nomi", "name"); fld("Dars kunlari", "days", "Du, Chor, Ju"); fld("Dars vaqti", "time", "19:00–20:30");
    fld("Boshlanish sanasi", "start", "5-yanvar"); fld("Narxi (so'm)", "price", "500000", "number"); fld("O'rinlar soni", "capacity", "10", "number");
    const b = el("button", "btn s", "Saqlash"); b.type = "submit"; f.appendChild(b);
    f.onsubmit = async e => {
      e.preventDefault(); const d = Object.fromEntries(new FormData(f));
      try {
        await fb.update("groups/" + id, { name: d.name.trim() || gname(id), days: d.days.trim(), time: d.time.trim(), start: d.start.trim(), price: d.price.trim(), capacity: parseInt(d.capacity, 10) || 10, taken: paid });
        toast("Saqlandi"); await load(); rGrp();
      } catch (x) { err(x); }
    };
    box.appendChild(f);
  });
}

/* Sozlamalar */
async function rSet() {
  const s = (await fb.get("settings/main").catch(() => null)) || {};
  $("#s-card").value = s.card || ""; $("#s-owner").value = s.owner || ""; $("#s-tg").value = s.telegram || "@abdumalikq";
}
$("#p-set").onsubmit = async e => {
  e.preventDefault();
  const card = $("#s-card").value.replace(/\D/g, "");
  if (card && card.length < 16) { toast("Karta raqami 16 xonali bo'lishi kerak"); return; }
  try { await fb.set("settings/main", { card, owner: $("#s-owner").value.trim(), telegram: $("#s-tg").value.trim() }); toast("Saqlandi"); } catch (x) { err(x); }
};

/* Kirish */
$("#a-google").onclick = async () => { try { await fb.google(); } catch (x) { $("#a-err").textContent = fb.msg(x); } };
$("#out").onclick = () => fb.logout();
$("#d-out").onclick = () => fb.logout();

if (!fb.configured) show("s-nocfg", S);
else fb.onUser(async u => {
  $("#out").hidden = !u; $("#who").textContent = u ? u.email : "";
  if (!u) return show("s-auth", S);
  if ((u.email || "").toLowerCase() !== ADMIN_EMAIL) return show("s-deny", S);
  show("s-load", S);
  try { await load(); show("s-app", S); tab(curTab); } catch (x) { err(x); show("s-deny", S); }
});
