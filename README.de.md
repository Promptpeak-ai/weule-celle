# Ein Herzschlag von Celle

[English](README.md) · [Zur Ausstellung](https://history.promptpeak.ai/celle/herzschlag/?lang=de&weg=astra) · [Zum Erklärfilm](https://history.promptpeak.ai/celle/herzschlag/aufbau.html?lang=de) · [Zur Blender-Datei](https://github.com/Promptpeak-ai/weule-celle/releases/tag/v1.0.0)

[![Das blaue Weule-Werk am Turmfenster mit Blick über Celle](clock/buehne/AmFenster.webp)](https://history.promptpeak.ai/celle/herzschlag/raum.html?lang=de&rad=1)

Dreh am [Zählrad](https://history.promptpeak.ai/celle/herzschlag/raum.html?lang=de&rad=1) und beobachte den Hebel am Rand. Nach dem zwölften Schlag fällt er in eine Vertiefung. Das Schlagwerk hält an, während die Hemmung weitertickt.

2020 haben wir das Uhrwerk der Neuenhäuser Kirche in Celle fotografiert. Vom damaligen 3D-Scan sind 800 Fotos erhalten. Die Fotos zeigen einzelne Stellungen aus vielen Blickwinkeln. Wir wollten wissen, wie weit sich die Bewegung allein aus diesen Bildern erschließen lässt.

Mit Astra 6.3 haben wir die Wellen auf den Fotos verfolgt, mögliche Verbindungen im Modell aufgebaut und die bewegten Teile auf Überschneidungen geprüft. Einen Fehler hätten wir beim Abspielen leicht übersehen. [Bei 3,95 Sekunden ragte ein Bolzen in die Hebelauflage hinein](https://history.promptpeak.ai/celle/herzschlag/takt.html?lang=de#kammerlauf). Der Moment lag genau zwischen zwei Bildern der Animation.

## Die Schläge nachzählen

Öffne im Projektordner ein Terminal. Die folgenden Prüfungen laufen ab Node.js 20. Alle nötigen Daten sind im Projekt enthalten.

```sh
node inspect.mjs 12
node inspect.mjs 09
node inspect.mjs all
```

Der erste Befehl zeigt die zwölf Mittagsschläge. Zwischen zwei Schlägen dreht sich das Zählrad um zwei Zahnteilungen. Der zweite Befehl zeigt die Folge um neun Uhr, bei der sich das Seil wieder aufwickelt. Mit `all` prüfst du alle 24 Stundenfolgen mit 156 Schlägen und 9.192 Stellungen anhand der Bildbereiche in [timeline.csv](timeline.csv).

**Achte auf den Drehsinn.** Bei 78 Schlägen dreht sich das Zählrad einmal. Das vordere Stiftrad macht in derselben Zeit eine halbe Umdrehung in Gegenrichtung. [Die Prüfung](inspect.mjs) vergleicht die beiden Winkel zwischen aufeinanderfolgenden Schlägen. Außerdem berechnet sie den Abstand zur Hebelauflage bei 3,95 Sekunden. Sie berücksichtigt dabei die 48 Seiten des Bolzens im 3D-Netz.

## Drei Stifte für die Betglocke

[Wähle einen Stift auf dem Originalfoto](https://history.promptpeak.ai/celle/herzschlag/?lang=de#betglocke) und verfolge ihn in 3D. In seiner Antwort vom 30. Dezember 2026 erklärte uns das Turmuhren- und Heimatmuseum Bockenem den Zweck des rechten Messingrads. Es dreht sich einmal in 24 Stunden. Morgens, mittags und abends löst es ein eigenes Betglockenwerk aus, das jeweils neunmal schlägt.

```sh
node check-prayer.mjs
```

[Die Prüfung](check-prayer.mjs) verfolgt den Hebel in 18.336 Stellungen aus allen 24 Stundenfolgen. Die Stifte bei 7, 12 und 6 heben ihn im Modell um 9,40°, 9,93° und 11,58°. Morgens und abends beginnt der Kontakt eine Stunde vor dem höchsten Hub. In der [Vorführung](prayer-bell.mjs) löst deshalb das Zurückfallen den Ruf aus. Die Schaltkante, die Zeiten im Turm und das verdeckte Gestänge bleiben offen. Klang und Schlagabstände sind nachgebildet.

Die 27 Schläge der Betglocke pro Tag sind eine eigene Hörprobe nach der Auskunft des Museums. Die Simulation, der Wochentest und die Blender-Zeitleiste zählen weiterhin die Stundenschläge. Der Film entstand vor der Antwort aus Bockenem.

## Eine Woche durchrechnen

```sh
(cd clock/woche && node wochenprobe.mjs)
```

Zu jeder vollen Stunde startet das Schlagwerk. Wann es wieder anhält, bestimmt das Zählrad. In 168 Stundenfolgen schlägt die Uhr 1.092-mal. Das Seil wickelt sich 14-mal wieder auf die dritte Trommel. Die Rechnung braucht dafür 5.766.253 Schritte. Sie rechnet an Kontaktstellen in kürzeren Schritten und überspringt die langen Pausen zwischen den Stunden. Wie genau die Uhr im Turm die Zeit hält, lässt sich daraus nicht ableiten.


## Das Modell öffnen

1. Lade [Weule-Celle.blend](https://github.com/Promptpeak-ai/weule-celle/releases/download/v1.0.0/Weule-Celle.blend) und [SHA256SUMS.txt](https://github.com/Promptpeak-ai/weule-celle/releases/download/v1.0.0/SHA256SUMS.txt) herunter. Wir haben die Szene in Blender 5.3.1 gespeichert und nach dem Öffnen erneut geprüft. Sie enthält alle nötigen Dateien. Die automatische Ausführung von Skripten kann ausgeschaltet bleiben.
2. Drücke in der Kameraansicht die Wiedergabetaste. Die Szene läuft mit 30 Bildern pro Sekunde. Die Mittagsfolge beginnt mit Bild 1, die Folge um 21 Uhr mit Bild 2.881. Die Marken in der Zeitleiste zeigen auf Deutsch und Englisch, wie oft die Uhr in jeder der 24 Folgen schlägt. Die Zeit bis zur vollen Stunde und Teile des Aufzugs sind gerafft.
3. Beim [Abgleich mit dem Foto](https://history.promptpeak.ai/celle/herzschlag/raum.html?lang=de&foto=links) kannst du die Trennlinie über das Zifferblatt schieben. Die Originalserie liegt außerhalb dieses Projekts.

## Fotovergleich und vollständiger Test

Für die 3D-Ansicht im Browser brauchst du zusätzlich zwei Vergleichsfotos und den Bildentwurf. Der erste Befehl holt diese drei öffentlichen Bilder von der Ausstellungsseite und gleicht sie mit der [Prüfsummenliste](clock/dateien.json) ab. Wenn du das [Paket der Ausstellung](https://history.promptpeak.ai/celle/herzschlag/buehne/Herzschlag-K29.zip) schon entpackt hast, kannst du stattdessen mit `node prepare.mjs --from /Pfad/zum/entpackten-Ordner` ohne Internet arbeiten.

```sh
node prepare.mjs
cd clock
node pruefen.mjs
node ansehen.mjs
```

[Die Szene öffnen](http://127.0.0.1:4198/raum.html?lang=de). Der Browser benötigt WebGL 2. Mit Strg+C endet der lokale Server. Die [Anleitung](clock/README.md) beschreibt auch die Flächenprüfung mit C++17 und ihre Sollwerte. Die Browserfassung und ihre TypeScript-Quellen liegen beide im Projekt.

## Was lässt sich belegen?

| Frage | Befund und Grenzen |
| --- | --- |
| Stimmen die Positionen? | Wir haben 776 Kamerapositionen geschätzt. Auf zwei der Fotos kannst du je 16 markierte Punkte mit den Positionen im Modell vergleichen. Beide Aufnahmen flossen in die Rekonstruktion ein. Daraus lässt sich keine Maßgenauigkeit in Millimetern ableiten. |
| Stimmt die Schlagzahl? | [Die Bewegungsrechnung](clock/woche/rueckweg_motor.mjs) und [die Zählprobe](clock/woche/wochenprobe.mjs) prüfen Schlagwerk und Aufzug. Wir vergleichen die [Wiedergabe](clock/atelier/lauf/bewegung.mjs) mit 82.120 berechneten Zuständen. |
| Durchdringen sich Teile? | Die [Flächenprüfung](clock/atelier/lauf/raumtest.cpp) prüft, ob sich die Dreiecke zweier Bauteile schneiden. Sie erfasst auch ausgewählte Stellungen zwischen Videobildern. Wir lassen Flächen derselben starren Gruppe und Flächen in derselben Ebene aus. Das Verfahren kann Kontakte zwischen Stichproben übersehen und prüft keine Kräfte. |
| Was bleibt offen? | Die Fotos zeigen weder alle Verbindungen noch die tatsächlichen Lasten. Offen sind der Antrieb in Trommel III, die genaue Auslösung des Betglockenwerks und die letzten Verbindungen zu den Glocken. Turmraum, Stadtblick, Licht und Klang sind für die Szene gestaltet. |

[Quellen und Rekonstruktion](https://history.promptpeak.ai/celle/herzschlag/takt.html?lang=de) · [Hinweise zu fremden Komponenten](clock/werk/Hinweise.txt)

Das Projekt steht zur Einsicht bereit. Für die enthaltenen Komponenten Dritter gelten deren Lizenzen. Für das übrige Material wird hier keine zusätzliche Lizenz erteilt.
