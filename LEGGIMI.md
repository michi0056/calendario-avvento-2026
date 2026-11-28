# Calendario dell'Avvento 2026

Sito privato per un solo utente, con 25 porte che si aprono ogni giorno alle 04:00 (ora di Roma).

## Primo accesso
1. Entra con email e password.
2. Aggiungi i regali (foto, dediche, audio, link) e almeno 4 frasi benvenuto.
3. Scegli il regalo del giorno 25: è fisso.
4. Salva: la configurazione si blocca e i giorni 1–24 vengono assegnati a caso tra gli altri regali.

## Uso quotidiano
- Clicca la porta del giorno. Le porte future mostrano un lucchetto.
- Frasi benvenuto: scritte solo in configurazione, poi bloccate. Ogni giorno ne esce una a caso; la stessa frase non torna prima di 3 giorni.
- Archivio: compare a calendario completato.

## Note
- Foto piccole: meglio caricarle come link (Google Drive o simili). Il limite di un documento Firestore è 1 MB.
- Audio: link a un file su Google Drive (condiviso "chiunque abbia il link"). Il file deve essere breve e compresso.
- `firestore.rules` contiene le regole di sicurezza, incluso il blocco dopo la configurazione: vanno incollate in Firebase > Firestore > Regole e pubblicate.
