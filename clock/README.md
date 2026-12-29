# Ein Herzschlag von Celle · Die Uhr in Bewegung

Neuenhäuser Kirche, Celle · J. F. Weule, Bockenem  
[Zur Ausstellung](https://history.promptpeak.ai/celle/herzschlag/?lang=de) · [So entsteht das Uhrwerk im Film](https://history.promptpeak.ai/celle/herzschlag/aufbau.html?lang=de) · [English below](#a-heartbeat-of-celle)

## Die Uhr ansehen

Entpacke das Archiv vollständig. Öffne ein Terminal im entpackten Ordner und starte den Betrachter mit Node.js 20 oder neuer.

```sh
node ansehen.mjs
```

[Die Uhr öffnen](http://127.0.0.1:4198/raum.html?lang=de). Die Szene läuft auf deinem Computer. Mit Strg+C im Terminal beendest du den Server. Dein Browser braucht WebGL 2. Die 3D-Ansicht, der Fotovergleich und die nachgebildeten Geräusche funktionieren auch ohne Internet. Den Ton schaltest du auf Wunsch ein. Zum Film, zur Fotoführung und zu den übrigen Kapiteln führen Links in die Online-Ausstellung.

Klicke in der 3D-Ansicht auf ein Bauteil, um seine Aufgabe zu lesen. Für die 2.624 Objekte in Uhrwerk und Turmzimmer gibt es 56 Erklärungen auf Deutsch und Englisch.

- [Mittag](http://127.0.0.1:4198/raum.html?lang=de&uhr=12&blick=kammer) zeigt, wie die zwölf Schläge aufeinander folgen. Die ersten Minuten bis zur vollen Stunde sind gerafft.
- [Tasthebel](http://127.0.0.1:4198/raum.html?lang=de&uhr=12&blick=stift&s=13.63) zeigt, wie hoch ein Stift den Hebel anhebt. Mit den Pfeiltasten gehst du jeweils ein Bild vor oder zurück. Ein Bild entspricht 1/30 Sekunde in der Szene.
- [Sperre](http://127.0.0.1:4198/raum.html?lang=de&uhr=21&blick=haken&s=7.28&tempo=0.1) führt dich zum Moment kurz vor der Auslösung. Drücke die Leertaste und beobachte den Haken. Unter dem Bild kannst du seine Rückkehr in Zeitlupe verfolgen.
- [Schnitt](http://127.0.0.1:4198/raum.html?lang=de&uhr=21&blick=innen&s=13.15&tempo=0.5) zeigt eine mögliche Anordnung der Zahnräder in Trommel III. Für diese Variante haben wir mit 72, 24 und 24 Zähnen gerechnet.
- [Der Weg vom Seil zur Querstange](http://127.0.0.1:4198/raum.html?lang=de&uhr=9&blick=seil&s=22.733&tempo=0.1). Eine zweite Schnittansicht von hinten zeigt die angenommene Anordnung von Seil, Tastschuh und Wippe.
- [Das Zählrad drehen](http://127.0.0.1:4198/raum.html?lang=de&rad=1). Zieh den goldenen Punkt mit dem Finger oder der Maus, um zu einer früheren oder späteren Stellung zu springen. Mit den Pfeiltasten gehst du von Schlag zu Schlag.
- [Mit dem Foto vergleichen](http://127.0.0.1:4198/raum.html?lang=de&foto=rechts). Schiebe die Linie über das Zifferblatt. Das Modell erscheint aus dem geschätzten Blickwinkel der Kamera. Wähle „16 Messpunkte“. Die Kreise zeigen unsere Markierungen auf dem Foto. Für jede Markierung haben wir im Modell einen Quader um das zugehörige Teil gelegt und seine Mitte ins Bild projiziert. Dort siehst du eine Raute. Die beiden Bilder dienten auch zum Aufbau der Geometrie. Aus den Abständen lässt sich keine Genauigkeit in Millimetern ableiten.

## Die Rechnung prüfen

```sh
node pruefen.mjs
```

Das Programm vergleicht die Dateien mit der Prüfsummenliste im Ordner. Es rechnet die Projektion der 16 Punkte für jedes der beiden Fotos nach. Dann prüft es die Übersetzungen der Zahnräder und vergleicht die Bewegung mit 82.120 berechneten Zuständen, den Schaltpunkten und den 1.275 Stellungen der Szenen für 12 und 21 Uhr.

In den 24 Stundenfolgen müssen 156 Schläge zusammenkommen. Am Ende jeder Folge muss die Sperre greifen. Die Zeitpunkte für das Ticken ergeben sich aus den Umkehrpunkten des Hemmungsrads in der Rechnung.

Für den Vergleich mit dem ursprünglichen 3D-Netz stellt das Programm die Reihenfolge der Ecken jedes Dreiecks wieder her. Bei der Bewegungsrechnung können die letzten Nachkommastellen der Winkelfunktionen je nach System abweichen. `bitExactTrajectory` zeigt an, ob auch die Textdatei der Bewegungsdaten bytegleich ist.

### Die Woche nachzählen

Mit `node pruefen.mjs` läuft auch der Wochentest. Wenn du nur die Woche nachrechnen möchtest, wechsle mit `cd woche` in den Unterordner, starte `node wochenprobe.mjs` und kehre mit `cd ..` zurück.

Wir beginnen um zwölf Uhr mittags. Zu jeder vollen Stunde erhält das Schlagwerk einen Impuls. Wann es wieder anhält, bestimmt das Zählrad. Erst nach dem Lauf vergleicht das Programm die Zahl der Schläge mit der jeweiligen Stunde.

In 168 Stundenfolgen schlägt die Uhr 1.092-mal. Das Seil wickelt sich 14-mal wieder auf die Trommel. Für die Bewegungen und das Abklingen nach jedem Stopp braucht das Modell 5.766.253 Rechenschritte. Nahe an einem Schaltpunkt teilt das Programm einen Schritt bei Bedarf weiter auf. Die langen Pausen zwischen den Stunden überspringt es. Die Schrittzahl gibt weder die Rechenzeit noch die Ganggenauigkeit der Turmuhr an.

`woche/Schrittliste.json` enthält für jede Stunde die Zahl der übernommenen Schritte. `motion` zählt den Lauf des Schlagwerks, `winding` den angetriebenen Aufzug und `coasting` den Nachlauf. `mixed` bezeichnet gleichzeitig ablaufende Bewegungen und wird in der Summe einmal abgezogen. `waiting` zählt das Abklingen in Ruhe. `halvings` gibt die höchste Zahl aufeinanderfolgender Halbierungen eines Schrittes an. Die Rechnung verwendet die veröffentlichte Wochenprobe mit einem zusätzlichen Zähler. Die kürzeren Pausen, der Bezug der Hebelwege und das vereinfachte Antriebsmodell sind Annahmen.

### Flächen der Bauteile vergleichen

Für diese zusätzliche Prüfung brauchst du einen C++17-Compiler mit aktivierten Zusicherungen (`assert`), ein 64-Bit-System mit Little-Endian-Bytefolge und rund 115 MB freien Speicher. Starte die Befehle in einer frisch entpackten Kopie. Ist der Unterordner `geometrie` schon vorhanden, bricht das Programm ab, damit frühere Ergebnisse erhalten bleiben.

```sh
node pruefen.mjs --geometrie
c++ -O2 -std=c++17 atelier/lauf/raumtest.cpp -o geometrie/pruefung
./geometrie/pruefung geometrie/WerkF.glb < geometrie/Bahnen.dat
```

In der letzten Zeile sollte `samples 1963, pairs 0` stehen. Dann hat das Programm in den 1.963 geprüften Stellungen keine sich durchdringenden Dreiecksflächen gefunden. Bei einem Treffer meldet es die Nummern der Stellung und der beteiligten Teile. Es vergleicht bewegliche Gruppen untereinander und mit dem festen Rahmen. Flächen derselben starren Gruppe und Flächen, die in derselben Ebene liegen, lässt es aus. Zwischen zwei Stichproben kann eine Überschneidung unbemerkt bleiben. Für diesen Test müssen alle drei Befehle laufen.

Die übrigen Stunden lassen sich mit demselben Prüfprogramm untersuchen. Für eine Stunde von 00 bis 23 die erste Zeile verwenden. Der zweite Aufruf prüft für 09, 10, 21 oder 22 besonders enge Kontaktstellen an 74 Teilen.

```sh
node atelier/lauf/stunden.mjs 09 | ./geometrie/pruefung geometrie/WerkF.glb
node atelier/lauf/stunden.mjs 09 --contacts | ./geometrie/pruefung geometrie/WerkF.glb
```

Der erste Aufruf erzeugt die Stellungen im Abstand von 1/30 Sekunde einschließlich der Endlage. Über alle 24 Stundenfolgen ergeben sich 9.192 Stichproben. Der zweite Aufruf prüft Ausschnitte mit 120 und beim Einrasten mit 600 Stellungen pro Sekunde. Die vier Ausschnitte ergeben zusammen 6.798 zusätzliche Stichproben. Die Zahlen beziehen sich auf die Bewegungszeit in der Darstellung. Bei den Kontaktprüfungen gibt die Fehlerausgabe die Zuordnung der Teilnummern und Zeitpunkte als JSON aus.

Beim Haken und beim Seil trennen wir die nominellen Werte der Bewegungsrechnung von der tatsächlich dargestellten Geometrie. Der Haken folgt der oberen Kontur des Stifts. `e` ist der berechnete Weg unter Last, `actual` der Weg, den der Finger vor der gekrümmten Platte zurücklegen kann. Für das Ausweichen des Seils am Tastschuh setzen wir eine örtliche, glatte Biegung an. Sie berücksichtigt die realen Konturen des 3D-Netzes. Eine Messung der Seilsteifigkeit am Original fehlt.

### Was zwischen zwei Bildern geschah

Bei 3,95 Sekunden im Mittagsschlag streifte im ersten Versuch ein Bolzen an Walzenrad III die Hebelauflage. Bei 30 Bildern pro Sekunde liegt dieser Moment genau zwischen zwei Bildern. Die ideale Kreisrechnung hatte das Aufliegen korrekt vorausgesagt. Im exportierten Netz hat der Bolzen aber 48 Seiten. Dort überschnitten sich einzelne Dreiecke.

Für die Darstellung prüft `atelier/lauf/auflage29.mjs` die Stützebene des 48-seitigen Schafts, die Fase und die Stellung der Auflage. Eine kleine Winkelkorrektur hält im Rechenmodell 0,000035 Modelleinheiten Abstand zur idealisierten Hüllfläche. Der Draht am anderen Ende folgt dem Hebel. Dieser Zahlenwert gleicht die Rundung des Netzes aus. Er sagt nichts über das Spiel an der Celler Uhr aus. Die 9.192 gespeicherten Stellungen der 24 Folgen bleiben gleich.

`node pruefen.mjs` liest die sechs Schäfte und die Auflage am Dreiecksnetz nach und tastet den Winkel zwischen zwei Bolzen an 600.000 Stellen ab. Nach dem Schritt mit `--geometrie` prüft der folgende zweite Durchlauf die 1.963 Vergleichsstellungen mit der Korrektur, den Fund bei 3,95 Sekunden, 128 weitere Positionen je Bolzen und die 788 Einzelbilder der Nahaufnahmen.

```sh
./geometrie/pruefung geometrie/WerkF.glb < geometrie/Zusatz.dat
```

Die letzte Zeile sollte `samples 3520, pairs 0` lauten. Die Gruppen dieser zweiten Prüfung überschneiden sich mit den früheren Stichproben.

### Herkunft und Grenzen

Auf den Originalfotos steht die Uhr still. Aus den Bildern konnten wir die Lage der Wellen bestimmen und untersuchen, welche Räder ineinandergreifen. Die Bewegungsdaten im Archiv haben wir berechnet. Die verdeckte Kopplung, die genaue Massenverteilung, Reibung, Lagerspiel und Kräfte bleiben offen. Pendeltakt, Schlagabstand, Aufzugstempo und Klang sind Annahmen. Die vorderen Windflügel bleiben stehen, bis sich ihr Antrieb belegen lässt. Das Turmzimmer und die Stadtansicht sind eine Inszenierung nach dem Bildentwurf.

## A Heartbeat of Celle

A reconstruction of the Weule tower clock at Neuenhäuser Church in Celle. [Visit the exhibition](https://history.promptpeak.ai/celle/herzschlag/en.html?lang=en) · [Watch the assembly film](https://history.promptpeak.ai/celle/herzschlag/aufbau.html?lang=en)

Extract the archive and open a terminal in the resulting folder. With Node.js 20 or later, run `node ansehen.mjs`, then [open the clock](http://127.0.0.1:4198/raum.html?lang=en). Press Ctrl+C in the terminal to stop the local server. The WebGL 2 scene, photo comparison and optional sound effects work offline. The films and other chapters open online.

Select any part to see what it does. The viewer matches 2,624 objects in the room and the clock to 56 descriptions in English and German. The approach to each hour and parts of the winding sequence run faster than real time. Space plays and pauses. The arrow keys step by 1/30 second of scene time. Try [the lever at noon](http://127.0.0.1:4198/raum.html?lang=en&uhr=12&blick=stift&s=13.63) and [the latch at 9 pm](http://127.0.0.1:4198/raum.html?lang=en&uhr=21&blick=haken&s=7.28&tempo=0.1).

[Turn the count wheel](http://127.0.0.1:4198/raum.html?lang=en&rad=1) to move forwards or backwards through the twelve strikes. The arrow keys step between them. [Compare the clock to the source photographs](http://127.0.0.1:4198/raum.html?lang=en&foto=links) by dragging the line. In this view the camera follows the estimated pose and lens of each photograph. Circles mark the 16 points selected on each image. Diamonds show the projected centres of the corresponding axis-aligned bounding boxes. Both photographs also informed the reconstruction. These distances cannot establish accuracy in millimetres. [The rear section](http://127.0.0.1:4198/raum.html?lang=en&uhr=9&blick=seil&s=22.733&tempo=0.1) shows the proposed linkage from the cable to the crossbar.

Run `node pruefen.mjs` to check the file list, both camera projections, ratios, contact tables, 82,120 computed states, all 24 hours and the 156 strikes. It compares 1,275 poses with the 12 pm and 9 pm camera sequences and reconstructs the original mesh byte for byte. The final digits of trigonometric functions can differ across platforms. The field `bitExactTrajectory` reports byte equality of the trajectory text.

### Count a week of strikes

`node pruefen.mjs` also runs the week test. To run it on its own, enter `cd woche`, run `node wochenprobe.mjs` and return with `cd ..`.

Starting at noon, a signal sets the striking train in motion once an hour. The count wheel determines when the train stops. Only after the run does the program compare each tally with the hour. In 168 sequences the model strikes 1,092 times and winds the cable back onto its drum 14 times. The solver takes 5,766,253 steps, shortening them near contact and skipping the long intervals when the clock is idle. This count tells us how finely the solver tracked the mechanism. It gives no measure of how accurately the original clock kept time.

In `woche/Schrittliste.json`, add `motion`, `winding`, `coasting` and `waiting`, then subtract `mixed` to count concurrent motion only once. `halvings` gives the deepest subdivision of a step. An observer records these counts in the published week model.

### Check for intersections

For an independent intersection test use the three commands under “Flächen der Bauteile vergleichen” above, in a clean folder on a little-endian 64-bit machine. Allow 115 MB of extra space and use a C++17 compiler with assertions enabled. Expect the final line `samples 1963, pairs 0`. The discrete check covers strict crossings of faces between moving groups and against the fixed structure. It excludes coplanar contact, faces in the same rigid group and times between samples. The Node test alone does not run this geometric check. The two additional commands in the same section test an hour from 00 to 23 at 30 Hz through its final pose, or 74 bodies in selected windows at 120 and 600 Hz for 09, 10, 21 or 22. These amount to 9,192 and 6,798 sampled poses respectively. The contact test writes the part IDs and timestamps to standard error. These rates refer to time in the scene.

The hook follows the stud contour. The finger’s effective stroke, `actual`, is limited by the curved plate, while `e` denotes the nominal loaded stroke. A local bend keeps the cable clear of the feeler shoe. Cable stiffness has not been measured.

### What the photographs show

The photographs record a stationary mechanism. The tables are computed references. They cannot establish concealed couplings, masses, forces, friction or bearing clearances. The 72/24/24 planetary arrangement, beat, strike interval, winding speed and sound are hypotheses. The front vanes are held still because the drive has not been identified. The room and town are staged.

### Between frames

At 3.95 seconds into the noon sequence, the first test found a tiny intersection between a pin on drum III and a lever pad. That instant falls exactly halfway between frames at 30 fps. The analytic circle was tangent. Its conversion to a finite mesh left a small overlap.

The display uses `atelier/lauf/auflage29.mjs` to fit the 48-sided pin and the bevelled pad. A correction at the pivot keeps a numerical margin of 0.000035 model units against the ideal envelope. The wire follows the same corrected arm. This accounts for mesh rounding. The clearance at the actual clock is unknown. All 9,192 stored poses in the 24 sequences are unchanged.

`node pruefen.mjs` checks the exported faces on all six pins and the pad, then samples 600,000 phases within a single pin pitch. After running the geometry commands above, compare all 1,963 poses with the extra fit, the position at 3.95 seconds, another 128 positions per pin and all 788 close-up frames in the film.

```sh
./geometrie/pruefung geometrie/WerkF.glb < geometrie/Zusatz.dat
```

Expect `samples 3520, pairs 0`. These samples overlap the earlier tests.

## Code

- `atelier/lauf/bewegung.mjs` computes shaft positions, contact, winding, the rope and the displayed time. `twin/doppelschlag.mjs` defines the linkage.
- `buehne/Uhr29.json` contains the axes, cycle and motion tables. `buehne/Ansichten.json` maps consecutive vertex and face counts to a moving group and photo key. The GLB contains the indexed geometry. The lighting passes, motion and cables are applied in the viewer.
- `atelier/lauf/buehne.ts`, `werk29.ts`, `licht29.ts`, `fotoglas.ts`, `fuehren.ts`, `kontakte.mjs`, `klang29.ts` and `atelier/lauf/bauteil29.ts` contain the controls, rendering, sound and part descriptions.
- `daten/` contains the reference poses, contact samples, mesh checks, triangle order and sampled intersection report. `dateien.json` lists the SHA-256 values of the packaged files excluding the list itself.
- The prebuilt viewer needs no install. To experiment in a separate copy, use Three.js 0.180.0 and esbuild 0.25.12. Setting `WERKSTATT=1` lets the local server display changed files without checking their hashes. Use it only in your working copy. Run the unmodified copy to check the published results.

```sh
npm install --no-save --no-package-lock three@0.180.0 esbuild@0.25.12
./node_modules/.bin/esbuild atelier/lauf/buehne.ts --bundle --format=esm --target=es2022 --legal-comments=inline --minify --outfile=buehne/uhr.js
WERKSTATT=1 node ansehen.mjs
```

Third-party code and notices for Three.js and meshoptimizer are in [werk/Hinweise.txt](werk/Hinweise.txt). Those licences cover their respective libraries. Rights in the photographs, reconstruction and exhibition material remain with their respective holders.
