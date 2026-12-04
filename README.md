# FTG Fahrschulsoftware

Verwaltung, Fahrlehrer-App und Schülerportal des Fahrschulteams Lingen.
Ursprünglich mit ChatGPT Sites gebaut, seit Dezember 2026 im eigenen
Cloudflare-Konto des Fahrschulteams.

## So funktioniert die Weiterentwicklung (kurz)

1. Änderungen werden in diesem GitHub-Projekt gespeichert (`main`).
2. Cloudflare baut und veröffentlicht jede Änderung an `main` automatisch
   (Workers Builds). Nach 2–4 Minuten ist sie online.
3. Geht etwas schief, kann man in Cloudflare unter *Deployments* mit einem
   Klick auf die vorige Version zurückspringen.

## Zwei Adressen, ein Programm

Dasselbe Programm läuft unter zwei Adressen:

| Adresse | Für wen | Schutz |
|---|---|---|
| `ftg-fahrschulsoftware.lingen-7bc.workers.dev` | Büro / Verwaltung | komplett hinter Cloudflare Access |
| `ftg-portal.lingen-7bc.workers.dev` | Fahrschüler, Fahrlehrer-App, Online-Anmeldung, Belege-App | öffentlich; Büro-Seiten sind dort gesperrt |

Einladungslinks und QR-Codes zeigen immer auf die Portal-Adresse
(`STUDENT_PORTAL_ORIGIN`). `pnpm run deploy` veröffentlicht beide.

## Wo liegt was?

| Teil | Ort |
|---|---|
| Programmcode | dieses GitHub-Projekt |
| Programm (Worker) | Cloudflare → Workers → `ftg-fahrschulsoftware` |
| Datenbank | Cloudflare → D1 → `ftg-verwaltung-db` (Gerichtsbarkeit EU) |
| Dateien (Belege, Fotos, Dokumente) | Cloudflare → R2 → `ftg-verwaltung-dateien` (Gerichtsbarkeit EU) |
| Geheimnisse (API-Schlüssel) | Cloudflare → Worker → Einstellungen → Variablen und Geheimnisse |
| Anmeldung Büro | Cloudflare Zero Trust → Access → Anwendung „FTG Verwaltung“ |

**Keine Schülerdaten, Sicherungen oder Passwörter in dieses Git-Projekt legen.**
Die Datei `.gitignore` verhindert das für Sicherungen (`*.zip`, `*.sqlite`) und
Geheimnisse (`.env`, `.dev.vars`).

## Einstellungen im Worker

| Name | Art | Inhalt |
|---|---|---|
| `FTG_ADMIN_EMAILS` | Variable | Büro-E-Mail-Adressen, durch Komma getrennt |
| `CF_ACCESS_TEAM_DOMAIN` | Variable | z. B. `fahrschulteam.cloudflareaccess.com` |
| `CF_ACCESS_AUD` | Variable | „Application Audience (AUD) Tag“ der Access-Anwendung |
| `STUDENT_PORTAL_ORIGIN` | Variable | öffentliche Adresse, z. B. `https://verwaltung.fahrschulteam.info` |
| `STUDENT_PORTAL_ENABLED` | Variable | wie bisher |
| `BREVO_API_KEY` | Geheimnis | E-Mail/SMS über Brevo |
| `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `BREVO_SMS_SENDER` | Variable | Absender |
| `OPENAI_API_KEY` | Geheimnis | Belegerkennung |

## Anmeldung (wichtig für die Sicherheit)

Die Büro-Anmeldung läuft über **Cloudflare Access** (siehe `lib/cf-access.ts`).
Der Code verwirft jede mitgeschickte Identitäts-Kopfzeile und akzeptiert nur den
von Cloudflare signierten Nachweis. Ohne `CF_ACCESS_TEAM_DOMAIN` und
`CF_ACCESS_AUD` ist niemand als Büro angemeldet.

Öffentlich (ohne Büro-Anmeldung) bleiben Schülerportal, Fahrlehrer-App,
Online-Anmeldung und Belege-App. Diese Pfade müssen in Access als „Bypass“
eingetragen sein; welche es sind, steht in `lib/access-policy.ts`.

## Befehle für Entwickler

```
pnpm install          # Abhängigkeiten installieren
pnpm dev              # lokale Vorschau mit Test-Anmeldung
pnpm build            # bauen
npm test              # alle Tests
pnpm db:generate      # neue Datenbank-Migration aus db/schema.ts erzeugen
pnpm db:migrate       # Migrationen auf die echte Datenbank anwenden (nach pnpm build)
```

Datenbank-Änderungen immer als neue Datei in `drizzle/` anlegen, nie eine
vorhandene Migration ändern.

Die Migrationen `0046` und `0047` enthielten einmalige Import-Daten mit
Personenbezug. Sie sind hier durch leere Platzhalter ersetzt; die Daten kommen
beim Umzug aus der Sicherung.
