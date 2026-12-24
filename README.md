# TT Training

Web-App (PWA) für Tischtennis-Übungen: 82 Übungen mit animierten Abläufen auf der Platte,
Trainingspläne nach Zielen, Dauer, Niveau und Trainingspartner, Trainings-Timer mit Sätzen, Pausen, Rollentausch und Signalton,
Fortschritt mit Ergebnissen und Stufen (auch für mehrere Personen), Pläne per Code teilen.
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
| `js/store.js` | Favoriten, Pläne, Verlauf, Fortschritt (lokal im Gerät gespeichert), Plan-Vorschlag, Plan-Code |
| `js/session.js` | Ablauf eines Trainings (Phasen, Timer über Zeitstempel) |
| `js/voice.js` | Ansagen im Training, spielt `audio/stimme.bin` ab |
| `tools/stimme.py` | erzeugt die Ansagen neu (nur nötig nach neuen Übungen) |
| `js/app.js` | Bildschirme und Bedienung |
| `sw.js` | Offline-Speicher: startet sofort aus dem Speicher, lädt neue Versionen im Hintergrund |

Keine Abhängigkeiten, kein Build-Schritt.

## Neue Übung hinzufügen

In `js/data.js` einen Eintrag ergänzen. Positionen: `A` = du (unten), `B` = Partner (oben);
Seite `fh` / `mid` / `bh` / `out` (rechts neben dem Tisch), Tiefe `-k` (kurz), `-h` (halblang), `-l` (lang, Standard), `-e` (Grundlinie), `-o` (hinter der Grundlinie).
Optional: `cones` (Hütchen), `nonet:1` (Tisch ohne Netz), `ill` (Zeichnung statt Tisch: tippen, hoch, prellen, slalom, ziele, timing), `lv` (Stufen), `test` + `tq` (Ziel, aus Quelle), `g` (messbares Ergebnis: `[Ziel, Höchstwert oder 0, 'Einheit']` oder `1` für geschafft/nicht geschafft), `swap:1` (danach Rollen tauschen).
`s` ist die Schlagfolge: `['Ziel', 'Schlagname', {d:1 gestrichelt, alt:[weitere Ziele, wechseln in der Animation zufällig], dep:1 Antwort so kurz/lang wie der Ball davor, m:1 Laufweg}]`.
Position und Schlagseite der Figur (VH/RH, Rechtshänder) ergeben sich aus dem Balltreffpunkt; beginnt der Schlagname mit `VH` oder `RH`, gilt das.

Danach mit `tools/stimme.py` die Ansagen neu erzeugen, sonst wird der Name der neuen Übung nicht vorgelesen.

Stimme: [Thorsten-Voice](https://github.com/thorstenMueller/Thorsten-Voice) (CC0), erzeugt mit Piper.
