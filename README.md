# TT Training

Web-App (PWA) für Tischtennis-Übungen: 48 Übungen mit animierten Abläufen auf der Platte,
Trainingspläne nach Zielen und Dauer, Trainings-Timer mit Sätzen, Pausen und Signalton.
Läuft offline und lässt sich auf dem iPhone über Safari → Teilen → „Zum Home-Bildschirm“ installieren.

## Lokal ansehen (am PC)

```
cd tt-trainer
python -m http.server 8765
```

Dann im Browser http://127.0.0.1:8765 öffnen (in den Entwicklertools auf iPhone-Ansicht stellen).

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | App-Hülle, Tab-Leiste, iOS-Einstellungen |
| `js/data.js` | alle Übungen, Kategorien, Quellen |
| `js/dose.js` | macht aus „3 × 2 min, 1 min Pause“ einen Timer-Ablauf |
| `js/diagram.js` | Tischplatten-Grafik und Animation |
| `js/store.js` | Favoriten, Pläne, Verlauf (lokal im Gerät gespeichert) |
| `js/session.js` | Ablauf eines Trainings (Phasen, Timer über Zeitstempel) |
| `js/app.js` | Bildschirme und Bedienung |
| `sw.js` | Offline-Speicher: mit Internet immer neueste Version, offline aus dem Speicher |

Keine Abhängigkeiten, kein Build-Schritt.

## Neue Übung hinzufügen

In `js/data.js` einen Eintrag ergänzen. Positionen: `A` = du (unten), `B` = Partner (oben);
Seite `fh` / `mid` / `bh` / `out` (rechts neben dem Tisch), Tiefe `-k` (kurz), `-h` (halblang), `-l` (lang, Standard), `-e` (Grundlinie), `-o` (hinter der Grundlinie).
Optional: `cones` (Hütchen), `nonet:1` (Tisch ohne Netz), `ill` (Zeichnung statt Tisch: tippen, hoch, prellen, slalom, ziele, timing), `lv` (Stufen), `test` + `tq` (Ziel, aus Quelle).
`s` ist die Schlagfolge: `['Ziel', 'Schlagname', {d:1 gestrichelt, alt:[weitere Ziele], m:1 Laufweg}]`.
