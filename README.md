# Radsport Tippgruppe

Web-App für eine private Radsport-Tippgruppe (6–10 Personen), gehostet auf **GitHub Pages** mit **Firebase Firestore** als Datenbank und **GitHub Actions** für automatisches Web-Crawling.

## Spielmodi
1. **Monumente (5 Rennen):** 2 Fahrer-Tipps pro Monument. Niedrigste Summe der Zielränge gewinnt. Jeder Rang ab 40 sowie `DNF`/`DNS`/`OTL`/`DSQ` ergibt **40 Rangpunkte**.
2. **Grand Tours (Giro, Tour, Vuelta):** 7 Fahrer innerhalb des Budgets, 2 Transfers während der Rundfahrt. Punkte für **Etappen-Top-20** (30 bis 1 Pkt) + **Endwertung** (Top 15 GC + Punkte-/Berg-/Nachwuchstrikot).
3. **Jahreswertung:** 7 Fahrer innerhalb des Saison-Budgets. Höchste Summe der **UCI-Punkte** gewinnt.

## Lokal starten (funktioniert sofort im Demo-Modus)
```bash
npm install
npm run dev
```

## Firebase einrichten (sobald ihr live geht)
1. Neues Projekt in der [Firebase Console](https://console.firebase.google.com/) anlegen und **Firestore Database** aktivieren.
2. Web-App registrieren und die Config-Werte in `.env` (für lokal, Vorlage `.env.example`) sowie als **GitHub Repository Secrets** (`VITE_FIREBASE_*`) hinterlegen.
3. Für den automatischen Crawler (Freitag & Sonntag um 18:00 & 21:00 Uhr): in Firebase unter *Projekteinstellungen → Dienstkonten* einen neuen privaten Schlüssel generieren und das JSON als GitHub Secret `FIREBASE_SERVICE_ACCOUNT_JSON` speichern.
4. In GitHub unter *Settings → Pages* als Source **GitHub Actions** auswählen.
