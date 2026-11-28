// Configurazione Firebase (pubblica per natura: la sicurezza sta nelle regole Firestore e nel login).
export const firebaseConfig = {
  apiKey: "AIzaSyAIHQ-Zu94R_KeTrCPvLHcdCXgERDX0NMg",
  authDomain: "calendario-avvento-2026-9c9b4.firebaseapp.com",
  projectId: "calendario-avvento-2026-9c9b4",
  storageBucket: "calendario-avvento-2026-9c9b4.firebasestorage.app",
  messagingSenderId: "846671032426",
  appId: "1:846671032426:web:f22ea8826c30c3d7851a13"
};

export const CALENDAR_YEAR = 2026;
export const UNLOCK_HOUR = 4;          // le porte si aprono alle 04:00 di Roma
export const TIMEZONE = "Europe/Rome";
export const TOTAL_DAYS = 25;          // 25 porte, la 25 è fissa (Natale)
export const MIN_REUSE_GAP = 3;        // una frase o un regalo torna solo dopo 3 giorni

// Creazione account dalla schermata di accesso. Ogni account ha il proprio albero e i propri regali.
// Metti false quando hai creato gli account che ti servono.
export const ALLOW_SIGNUP = true;
