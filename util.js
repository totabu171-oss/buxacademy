export const $ = s => document.querySelector(s);
export function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
export const okUrl = u => typeof u === "string" && /^https:\/\//i.test(u.trim());
export function show(id, all) { all.forEach(x => { const n = document.getElementById(x); if (n) n.hidden = x !== id; }); }
export function toast(t) {
  const d = el("div", "toast", t); document.body.appendChild(d);
  setTimeout(() => d.remove(), 2600);
}
export function initials(n) { return String(n || "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join(""); }
export function fmtDate(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString("uz-UZ", { day: "2-digit", month: "2-digit", year: "numeric" }) + " " + d.toTimeString().slice(0, 5);
}
export const money = v => (v || v === 0) && v !== "" ? Number(String(v).replace(/\s/g, "")).toLocaleString("ru-RU").replace(/,/g, " ") + " so'm" : "";

// Test matni formati:
// 1. Savol matni?
// A) variant
// B) to'g'ri variant *
export function parseTest(text) {
  const qs = []; let cur = null;
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.trim(); if (!line) continue;
    const o = line.match(/^([A-Fa-f])[\)\.]\s*(.+)$/);
    const q = line.match(/^\d+[\)\.]\s*(.+)$/);
    if (o && cur) {
      let t = o[2].trim(); const star = /\*\s*$/.test(t);
      if (star) { t = t.replace(/\s*\*\s*$/, ""); cur.a = cur.o.length; }
      cur.o.push(t);
    } else if (q) { cur = { q: q[1].trim(), o: [], a: -1 }; qs.push(cur); }
    else if (cur && !cur.o.length) cur.q += " " + line;
  }
  const bad = qs.findIndex(x => x.o.length < 2 || x.a < 0);
  return { questions: qs, error: bad >= 0 ? `${bad + 1}-savolda kamida 2 ta variant va bitta to'g'ri javob (*) bo'lishi kerak.` : "" };
}
export function testToText(qs) {
  return (qs || []).map((x, i) => `${i + 1}. ${x.q}\n` + x.o.map((o, j) => `${"ABCDEF"[j]}) ${o}${j === x.a ? " *" : ""}`).join("\n")).join("\n\n");
}
