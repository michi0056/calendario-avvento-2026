// Configurazione Firebase (pubblica per natura: la sicurezza sta nelle regole Firestore e nel login).
// Incolla qui i valori copiati da Impostazioni progetto > App Web.
export const firebaseConfig = {
  apiKey: "INCOLLA_QUI",
  authDomain: "INCOLLA_QUI",
  projectId: "INCOLLA_QUI",
  storageBucket: "INCOLLA_QUI",
  messagingSenderId: "INCOLLA_QUI",
  appId: "INCOLLA_QUI"
};

export const CALENDAR_YEAR = 2026;
export const UNLOCK_HOUR = 4;          // le porte si aprono alle 04:00 di Roma
export const TIMEZONE = "Europe/Rome";
export const TOTAL_DAYS = 24;
export const MIN_REUSE_GAP = 3;        // una frase o un regalo torna solo dopo 3 giorni
