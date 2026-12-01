# ⛺ Dodekagon – Jurtenbau & Jurtenburgen

Konstruktions-Tool für **Schwarzzelte und Jurtenburgen**: Jurten, Superjunten und Gigajurten als
echte n-Ecke planen, zu Burg-Konstruktionen zusammenschließen und als Plan/PDF exportieren.
Ohne Installation, ohne Build-Schritt, komplett clientseitig – ideal fürs Teilen im Stamm oder
als GitHub Pages.

## Die Basis-Zelte (Maße nach Jurtenland-Wiki)

Alle Maße aus dem [Jurtenland-Wiki](https://wiki.jurtenland.eu/wiki/Hauptseite)
(„Wichtige Maße“, „Stückliste Jurte“, „Wieviel Menschen passen in eine Jurte?“, „Dreier-Jurte“):

| Typ | Durchmesser | Ecken (Eckstangen/Aufstellstäbe) | Seitenlänge | Seitenhöhe | Dacherhöhung Δ | Dachneigung | Rauchloch |
|---|---|---|---|---|---|---|---|
| Kohte | 4,10 m | 4 | 1,57 m | 1,65 m | 1,00 m | 40° | 0,60 m |
| Jurte | 6 m (607 cm) | 12 | 1,57 m | 1,65 m | 0,97 m | 21° | 1,20 m |
| Superjurte (Großjurte) | 8 m (805 cm) | 16 | 1,56 m | 1,65 m | 1,52 m | 24° | 1,27 m |
| Gigajurte | 9 m (916 cm) | 18 | 1,56 m | 1,65 m | 1,85 m | 25° | 1,27 m |

**Weitere Varianten (Wiki „CAD“ / „Die Theaterjurte“):**
- **Theaterjurte & Langkohte (oval):** Jurte/Kohte-Grunddurchmesser, in Längsrichtung um je
  **157 cm pro Segment** verlängerbar (1 Segment = 765 cm, 2 = 922 cm, 3 = 1079 cm; +ca. 9 m² pro
  Segment). Eigenschaften: „Verlängerung (Segmente à 157 cm)“ 1–3. Im Grundriss als Oval mit 2
  Mittelstangen gezeichnet, Bemaßung Länge × Ø; Stückliste: 2 Halbjurtendächer + n Zwischendachteile
  (Theaterplanen). Ovale snappen nicht an Ecken/Kanten (keine regelmäßigen Kanten).
- **Kohte S00/52, S20/53, S45/59, S70/99:** Seitenwandhöhe 0 / 20 (Erdstreifen) / 45 / 70 cm,
  umschaltbar in den Eigenschaften („Kohte-Variante“); wirkt auf Seitenansicht und Eckstangenlänge.
- **Beispiel „Achterdom“:** 8 Jurten im Ring, Ecke-an-Ecke verbunden (Datei → Beispiel: Achterdom
  oder Befehl `beispiel achterdom`, `examples/achterdom.json`).

Dazu pro Jurte schaltbar: **Super-Variante** (Seitenhöhe 2,09 m, Super-Doppelzeltbahnen 323×209 cm,
Aufstellstäbe min 209 cm – Checkbox in den Eigenschaften).

Jede Jurte wird als echtes n-Eck gezeichnet: Außenpolygon, **Mittelstange** (Punkt in der Mitte),
**Eckstangen** (Punkte auf den Ecken) und Speichen (Dachlatten) vom Zentrum zu den Ecken.
**Abdeckplane** (Rauchloch-Abdeckung) und **Seiten-/Doppelplanen** docken an Jurten an.
**Dreieckzeltbahn** als Markierung (z. B. für die Mitte einer Dreier-Jurte).

## Stückliste & Kapazität

Die Sidebar zeigt eine **vollständige Stückliste** nach Wiki-Vorbild: Jurtendach, Jurtenkreuz/Spinne
(n-fach), Abdeckplane, 2 Mittelstangen (420/510 cm), Aufstellstäbe, Doppelzeltbahnen (n/2) bzw.
Viereckbahnen, Heringe, Abspannseile, Erdnägel, Blockseilrolle, Seile, Dachlatten 44×24 mm –
plus Seitenplanen und Kapazität (6-m-Jurte: bis 40 sitzend / 12 schlafend laut Wiki).

**Planen & Zubehör nach Wiki-Seite „CAD“** ([wiki.jurtenland.eu/wiki/CAD](https://wiki.jurtenland.eu/wiki/CAD),
Befehl `cad` / Hilfe-Menü): eigene Symbole mit echten Maßen — Viereckzeltbahn (Seitenplane) 165×165 cm
(wirksames Maß Mitte Öse–Mitte Öse 157–158 cm, steht in der Stückliste), Doppelzeltbahn 323×165 cm,
**Fensterplane 165×51**, **Doppel-Fensterplane 323×51**, **Kirchenfenster 165×165**, Jurtenabdeckplane
120×120, **Kohtenabdeckplane 90×90**; Super-Jurten bekommen Super-…-XL-Varianten (…×209 cm). In der
Seitenansicht deckt eine Plane genau ihre Höhe ab (Fensterstück also nur 51 cm der Wand). Jurten
bekommen optional **Abspannleinen** (Eigenschaft „Abspannung zeichnen“: 1 gestrichelte Leine pro
Eckstange im Grundriss, in der Seitenansicht von der Traufe zum Boden). Die verlinkten SketchUp-Dateien
(.skp) dienen dort als 3D-Referenz und werden nicht eingelesen.

**Vorlagen (Datei-Menü oder Befehl `beispiel <name>`)** – Konstruktionen nach Wiki-CAD/Wiki-Artikeln,
Verbindungen per Snap-Logik verifiziert:
`beispiel` Jurtenburg · `dreier` Dreier-Jurte (3 Jurten wabenförmig, 73,5 m²) · `achterdom` 8 Jurten im
Ring (Ecke-an-Ecke) · `jurtendom` 7 Jurten, Mitte als aufgestockter Dom (12 Kanten-Verbindungen) ·
`jurtentrapez` 5 Jurten in 2 Reihen (7 Kanten-Verbindungen) · `kapelle` Jurte + Kohtenapsis ·
`kohtenturm` Kohte mittig auf Jurte · `gigaset` 9-m-Dach + 6-m-Jurtendach oben + Abdeckplane ·
`gigaset-tuermchen` Gigaset + 2 Kohten an gegenüberliegenden Ecken (je `examples/<name>.json`).

## Jurtenburgen bauen (Snap)

Jurten rasten beim Platzieren (Klick oder Drag & Drop) und beim Verschieben automatisch an anderen
Jurten ein:

- **Eckstange an Eckstange** – funktioniert typübergreifend (z. B. Gigajurte an Jurte):
  Mittelpunktsabstand = r₁ + r₂, die Drehung wird auf die Stangen-Schrittweite gesetzt
  (Jurte 30°, Superjurte 22,5°, Gigajurte 20°)
- **Seite an Seite** – bei gleichem Jurten-Typ: Abstand = Apothem-Summe, die Jurten teilen sich
  eine Seite, die Eckstangen liegen deckungsgleich, die Drehung wird übernommen

Im Plan werden verbundene Jurten mit einer **Verbindungslinie** zwischen den Mittelpunkten
gezeichnet: durchgezogen = Seite an Seite, gepunktet = Eckstange an Eckstange.

## Seitenplanen

Jurten haben Seitenplanen – als **Einzelplane (eine Seite)** oder **Doppelplane (zwei Seiten über
eine Eckstange)**. In der Palette „Seitenplanen“ einen Typ wählen und auf eine Jurte klicken: Die
Plane dockt an der nächstgelegenen Seite an (Seite und Tiefe lassen sich afterwards in den
Eigenschaften ändern). Planen bewegen sich automatisch mit ihrer Jurte mit (auch beim Snap und
Drehen) und werden beim Löschen der Jurte mit entfernt. In der Stangenliste erscheinen sie mit
Anzahl und Planenfläche (Seiten × Seitenlänge × Tiefe).

## Stangenliste & Übersicht

Die Sidebar zeigt live die **Konstruktions-Stangenliste**: Summe der Eck-, Mittel- und
Dachstangen, Grundfläche, Ausdehnung (Bounding Box) und Anzahl der Verbindungen – plus eine
Jurtenliste (Typ, Stangenanzahl, Seitenlänge, Belegung/Beschriftung).

## Design

Dunkles Theme: dunkles Chrome (Toolbar/Panels), dunkles Zeichen-Canvas mit feinem Raster,
blaue Akzente (Auswahl, Fadenkreuz, Fang), monospace Befehlszeile. Ohne Karten-Overlays
wie Nordpfeil/Legende; Maßstab und Titelblock erscheinen im Druck/PDF.

## Funktionen

- **Fadenkreuz-Cursor** folgt der Maus im Grundriss; Koordinaten live in der Statusleiste
- **Gummiband-Mehrfachauswahl:** links auf leere Fläche ziehen → alle Elemente im Rechteck
  werden ausgewählt (Shift+Klick am Element toggelt Einzelauswahl); Verschieben/Löschen/
  Duplizieren/Pfeiltasten wirken auf die gesamte Auswahl
- **Pan:** mittlere Maustaste oder Leertaste + Ziehen
- **Ortho:** Shift während des Ziehens = nur horizontal/vertikal bewegen
- **Objektfang (OSNAP):** Jurten-Snap an/aus schaltbar (Ebenen-Panel + Statusleiste);
  beim Rasten erscheint eine amberne Raute am Rastpunkt (Eckstange/Seitenmitte)
- **Messen:** 📏 Messen oder Befehl `messen` – zwei Klicks → Abstand in m als Maßlinie
- **Befehlszeile** unten: „/“ fokussiert, `hilfe` listet Befehle, ↑/↓ blättert in der History;
  u. a. `ansicht seite|explosion`, `ebene planen aus`, `zoom 150`, `stangenliste kopieren`
  (Stückliste in die Zwischenablage), `info`, `beispiel dreier`
- **Explosionszeichnung = grafische Stückliste** der ausgewählten Jurte (Titel „Stückliste
  (Explosionszeichnung)“); die textliche Stückliste steht in der Sidebar bzw. per Befehl

## Ansichten

Über die **Ansicht**-Auswahl oben in der Werkzeugleiste:

- **Grundriss** – Draufsicht der Konstruktion (Snap, Planen, Verbindungen)
- **Seitenansicht** – Aufriss der ausgewählten Jurte (bzw. der ersten): Eckstangen/Wände,
  Dachlatten, Mittelstange (gestrichelt), angebundene Seitenplane – mit Bemaßung
  (Ø Breite, H Mittelstangenhöhe)
- **Explosionszeichnung** – Teileliste der ausgewählten Jurte als Zeichnung:
  1× Mittelstange, n× Eckstangen, n× Dachlatten (jeweils mit Länge in m) + angebundene
  Seitenplanen (Fläche in m²)

Dazu:
- **Bemaßung** im Grundriss: Ist eine Jurte ausgewählt, erscheinen Maßlinien für
  Durchmesser (Ø) und Seitenlänge
- **Ebenen** (Sidebar): Seitenplanen, Verbindungen, Bemaßung, Beschriftungen einzeln
  ein-/ausblenden – wie Layer; Ebenen sind reine Ansichtseinstellungen und landen
  nicht im Undo-Verlauf
- Maße (Wiki): Jurte 6 m → Mittelstange 2,90 m, Superjurte 8 m → 3,20 m, Gigajurte 9 m → 3,50 m;
  Wandhöhe (Eckstangen/Aufstellstäbe) 1,65 m (Super 2,09 m); Seitenlänge ≈ 1,57 m

## Bedienung

- **Jurte platzieren:** In der Palette auf „Jurte (6 m)“ etc. klicken (Tasten 1–9, oder Drag & Drop
  auf die Fläche), dann auf die Fläche klicken. Im Platziermodus folgt eine halbtransparente
  Vorschau (Ghost) inkl. Snap-Punkt dem Mauszeiger. Esc beendet den Platziermodus; Rechtsklick
  öffnet ein Kontextmenü (u. a. Platziermodus beenden, Alles auswählen, Einfügen, Messen).
- **Verschieben/Größe/Drehen:** Element anklicken und ziehen; blaue Griffe an der Auswahl
  (unten rechts = Größe, oben = Drehung in der Stangen-Schrittweite); Pfeiltasten verschieben
  (Rasterweite, mit Shift 1 m). Mehrfachauswahl: Shift+Klick oder Gummiband; alle Markierungen
  werden hervorgehoben.
- **Eigenschaften:** Beschriftung (z. B. belegte Gruppe), Farbe, Breite/Höhe (bei Jurten: Ø),
  Drehung rechts im Panel; bei Jurten zusätzlich Eckstangen-Anzahl und Seitenlänge. Doppelklick
  auf ein Element springt ins Beschriftungsfeld; Doppelklick in der Elementliste zentriert die
  Ansicht auf das Element.
- **Tastenkürzel:** Strg+A alles auswählen · Strg+C kopieren · Strg+V einfügen · Strg+D duplizieren ·
  Entf löschen · Strg+Z/Y rückgängig/wiederholen (Buttons zeigen aktiv/inaktiv) · Strg+S speichern ·
  Ziffern 1–9 Palette-Werkzeug · `/` Befehlszeile · Esc Abbruch · Mausrad = Zoom (Klick auf die
  Zoom-Anzeige = 100 %) · mittlere Maustaste/Leertaste = Pan.
- **Version:** Anzeige rechts in der Statusleiste (Klick = Info-Toast), Menü **Hilfe → „Über
  Dodekagon / Version“**, Befehl `version` in der Befehlszeile; steht außerdem im PDF-Titelblock
  (WERKZEUG) und in den PDF-Metadaten (Creator/Producer). Zentrale Quelle: `js/version.js` –
  `APP_VERSION` muss zu `"version"` in `package.json` passen (wird in `test/version.test.js` geprüft).
- **Raster:** einstellbar in Metern (Standard 5 m); Zeichenfläche-Größe ebenfalls in Metern.
- **Ansichten:** Raster, Maßstabsleiste und Titelblock einzeln ein-/ausblendbar (Nordpfeil/Legende bewusst weg).
  Seitenansicht und Stückliste (Explosionszeichnung) werden maßstäblich in Pixeln gerechnet und per
  SVG-`preserveAspectRatio` automatisch auf die verfügbare Zeichenfläche eingepasst.
  **Seitenansicht:** mit ausgewählter Jurte die Einzelansicht; ohne Auswahl bei mehreren Jurten eine
  Übersicht aller Jurten nebeneinander – Klick auf eine Jurte wählt sie einzeln aus, Esc zurück.
  Realitätsnah gezeichnet wie ein Schwarzzelt: Kegeldach mit Traufen-Überstand und Saum, Abdeckplane als
  Kappe über dem Rauchloch (dunkle Öffnung darunter), gestrichelte Mittelstange; Einzelansicht mit
  Ø/H/Δ, Eckstangen- und Dachneigungs-Maßen. **Die Wand existiert nur mit eingeknöpften Seitenplanen:**
  hat die Jurte Planen, werden Wandkante + Ösen-Saum (eine Öse pro Eckstange) gezeichnet; ohne Planen
  stehen nur die freien Eckstangen, die Wand ist offen (gestrichelt) und ein Hinweis erscheint
  („keine Seitenplanen eingeknöpft – Wand offen“); in der Mehransicht sind Jurten ohne Planen am
  Label „· ohne Planen“ erkennbar.
- **Responsive:** Palette und Seiten-Panel lassen sich über die Toolbar-Buttons „Palette“/„Panel"
  ein-/ausblenden (Auswahl wird in localStorage gespeichert). Ab 1500 px/1250 px Fensterbreite werden
  die Panels schmaler (Palette nur noch Icons); unter 1366 px ist das Panel standardmäßig zugeklappt
  (z. B. MacBook Air), unter 820 px auch die Palette. Die Statusleiste blendet ihren Hint auf kleinen
  Screens aus.
- **Rückgängig/Wiederholen:** Strg+Z / Strg+Y, Duplizieren Strg+D, Löschen Entf.
- **Speichern/Laden:** als JSON (Speichern/Öffnen, Strg+S) oder benannt im Browser (Pläne…,
  localStorage); Autosave des aktuellen Stands.
- **Export:** **Druckfertige PDF nach DIN** (Button „PDF (DIN A4)“ oder Befehl `pdf`):
  DIN EN ISO 5457 Blattrahmen (A4 quer/hoch je nach Planformat, linke Bindekante 20 mm,
  Zentrierungsmarken), DIN EN ISO 7200 Titelblock (Titel, Datei, Maßstab 1:X aus
  Standardreihe, Datum, Gezeichnet, Blatt 1/1, Format), Standard-Maßstab, Raster, Jurten
  mit Verbindungen/Bemaßung – clientseitig ohne Bibliothek generiert (`js/pdf.js`).
  Zusätzlich „Drucken“ (Browser-PDF, A4-seitenfüllend).
- **Beispiele/Vorlagen:** „Beispiel“ lädt `examples/beispiel-jurtenburg.json` (Jurtenburg aus
  5 Jurten + Superjurte + Gigajurte mit Verbindungen), Befehl `beispiel dreier` lädt
  `examples/dreier-jurte.json` (Dreier-Jurte nach Wiki).

## Starten

Lokal mit Node (npm nicht nötig, es gibt keine Abhängigkeiten):

```bash
npm start          # = node server.js
# dann öffnen: http://localhost:8000
```

Der Server hört lokal standardmäßig nur auf `127.0.0.1` (Loopback). Über die Umgebungsvariablen
`PORT` und `HOST` lässt er sich anpassen, z. B. `PORT=8080 node server.js`.

Jeder andere statische Datei-Server funktioniert ebenfalls (z. B. `python3 -m http.server`).
ES-Module erfordern `http(s)`, nicht `file://`.

## Start mit Podman

Es liegt ein `Containerfile` bei (funktioniert ebenso mit Docker):

```bash
podman build -t dodekagon .
podman run --rm -p 127.0.0.1:8000:8000 dodekagon
# dann öffnen: http://localhost:8000
```

- `-p 127.0.0.1:8000:8000` veröffentlicht den Port **nur lokal** (Loopback).
- Im Hintergrund: `podman run -d --name dodekagon -p 127.0.0.1:8000:8000 dodekagon`,
  beenden mit `podman stop dodekagon && podman rm dodekagon`.
- Anderer Port: `podman run --rm -e PORT=8080 -p 127.0.0.1:8080:8080 dodekagon`.
- Image: `node:22-alpine`, unprivilegierter Benutzer, Healthcheck, kein `npm install` nötig.

## Technik

- Reines HTML/CSS/JS (ES-Module), **keine Abhängigkeiten**, SVG als Zeichenfläche.
- `js/symbols.js` – Jurten-Familie (n-Eck-Generator) + Annotationen (DOM-frei, getestet)
- `js/model.js` – Konstruktionsmodell, Jurten-Snap (Seite/Ecke), Verbindungen, Stangenliste,
  Serialisierung, Undo-History (DOM-frei, getestet)
- `js/render.js` – SVG-Rendering (DOM + reine Spec-Funktionen), Verbindungslinien, Maßstab, Druck-Ansicht
- `js/pdf.js` – PDF-Generator (DIN A4 Blattrahmen + Titelblock, Spec→PDF-Content-Stream) – ohne externe Bibliothek
- `js/app.js` – UI, Pointer-Interaktion, Snap beim Platzieren/Verschieben
- Konstruktionen sind JSON-Dateien (`examples/beispiel-jurtenburg.json`).

## Tests

```bash
npm install        # einmalig: installiert nur die Dev-Dependency jsdom (die App selbst hat keine Abhängigkeiten)
npm test           # = node --test
```

Neben Unit-Tests für Modell/Symbole/Print-Ansicht bootet `test/app.smoke.test.js` die gesamte App
in jsdom und klickt den kompletten Flow durch (Palette, Jurten platzieren + Snap zur Burg,
Stangenliste, Eigenschaften, Druck-Ansicht, Undo).
