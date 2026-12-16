// Firebase loyihangiz sozlamalari.
// Firebase Console → Project settings → General → Your apps → Web app → "firebaseConfig"
// qiymatlarini shu yerga qo'ying. Bu ma'lumotlar maxfiy emas, ularni saytda saqlash xavfsiz:
// himoyani firestore.rules qoidalari bajaradi.
export const firebaseConfig = {
  apiKey: "AIzaSyCC7PL0u5HIruxGbJBhRYtAktyaFtbGle4",
  authDomain: "buxpro-academy.firebaseapp.com",
  projectId: "buxpro-academy",
  storageBucket: "buxpro-academy.firebasestorage.app",
  messagingSenderId: "1046979547332",
  appId: "1:1046979547332:web:69e774f036ae98ad4cf991"
};

// Admin panelga faqat shu Google akkaunt kira oladi (firestore.rules ichida ham shu email yozilgan).
export const ADMIN_EMAIL = "totabu171@gmail.com";

// Guruhlar. Nomi, kunlari, narxi va boshqalarni admin paneldan o'zgartirasiz.
export const GROUPS = [
  { id: "uwed1", name: "UWED-1" },
  { id: "uwed2", name: "UWED-2" },
  { id: "uwed3", name: "UWED-3" }
];

export const TELEGRAM = "abdumalikq";
