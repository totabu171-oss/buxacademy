// Firebase bilan ishlash uchun yupqa qatlam: sahifalar faqat shu funksiyalardan foydalanadi.
import { firebaseConfig } from "./firebase-config.js";

const V = "10.14.1";
export const configured = !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("PASTE");

let A, F, auth, db;
async function boot() {
  if (!configured) throw new Error("not-configured");
  if (db) return;
  const [app, a, f] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`)
  ]);
  A = a; F = f;
  const inst = app.initializeApp(firebaseConfig);
  auth = a.getAuth(inst);
  db = f.getFirestore(inst);
}
const ref = p => F.doc(db, ...p.split("/"));

export async function onUser(cb) { await boot(); A.onAuthStateChanged(auth, cb); }
export async function login(email, pass) { await boot(); return A.signInWithEmailAndPassword(auth, email, pass); }
export async function register(email, pass) { await boot(); return A.createUserWithEmailAndPassword(auth, email, pass); }
export async function google() {
  await boot();
  const p = new A.GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  try { return await A.signInWithPopup(auth, p); }
  catch (e) {
    if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") return A.signInWithRedirect(auth, p);
    throw e;
  }
}
export async function reset(email) { await boot(); return A.sendPasswordResetEmail(auth, email); }
export async function logout() { await boot(); return A.signOut(auth); }

export async function get(path) { await boot(); const s = await F.getDoc(ref(path)); return s.exists() ? { id: s.id, ...s.data() } : null; }
export async function set(path, data, merge = false) { await boot(); return F.setDoc(ref(path), data, { merge }); }
export async function update(path, data) { await boot(); return F.updateDoc(ref(path), data); }
export async function del(path) { await boot(); return F.deleteDoc(ref(path)); }
// list("lessons", ["group","==","uwed1"])
export async function list(coll, ...conds) {
  await boot();
  const q = conds.length ? F.query(F.collection(db, coll), ...conds.map(c => F.where(...c))) : F.collection(db, coll);
  const s = await F.getDocs(q);
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}
// batch([["update","users/x",{...}],["set","groups/a",{...},true],["delete","users/y"]])
export async function batch(ops) {
  await boot();
  const b = F.writeBatch(db);
  for (const [op, path, data, merge] of ops) {
    if (op === "set") b.set(ref(path), data, { merge: !!merge });
    else if (op === "update") b.update(ref(path), data);
    else if (op === "delete") b.delete(ref(path));
  }
  return b.commit();
}
export const inc = n => F.increment(n);
export const now = () => F.serverTimestamp();

// Xatoliklarni o'zbekchaga o'girish
export function msg(e) {
  const c = (e && e.code) || (e && e.message) || "";
  const M = {
    "auth/invalid-email": "Email noto'g'ri yozilgan.",
    "auth/missing-password": "Parolni kiriting.",
    "auth/weak-password": "Parol kamida 6 ta belgidan iborat bo'lsin.",
    "auth/email-already-in-use": "Bu email bilan akkaunt allaqachon bor. \"Kirish\" bo'limidan kiring.",
    "auth/invalid-credential": "Email yoki parol noto'g'ri.",
    "auth/wrong-password": "Email yoki parol noto'g'ri.",
    "auth/user-not-found": "Bu email bilan akkaunt topilmadi.",
    "auth/too-many-requests": "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring.",
    "auth/popup-closed-by-user": "Google oynasi yopildi. Qayta urinib ko'ring.",
    "auth/network-request-failed": "Internet aloqasini tekshiring.",
    "auth/unauthorized-domain": "Bu sayt Firebase'da ruxsat etilmagan (Authorized domains).",
    "permission-denied": "Ruxsat yo'q.",
    "not-configured": "Tizim hali sozlanmagan."
  };
  return M[c] || "Xatolik yuz berdi. Qayta urinib ko'ring.";
}
