# ⛺ Dodekagon

Webanwendung zum Planen von **Aufbauplänen für Pfadfinderveranstaltungen** – im Mittelpunkt:
**Belegung von Zelten und Jurten** (Jurte 6 m/12 Stangen, Superjurte 8 m/16, Gigajurte 9 m/18,
mit Jurtenburg-Snap) und die **Lager-Infrastruktur** (Bühne, Lagerfeuer, Küche, Sanis …).
Optional mit Lagebezug: Fläche auf OpenStreetMap als Hintergrundkarte.
Ohne Installation, ohne Build-Schritt, komplett clientseitig – ideal fürs Teilen im Stamm oder
als GitHub Pages.

## Starten

Lokal mit Node (npm nicht nötig, es gibt keine Abhängigkeiten):

```bash
npm start          # = node server.js
# dann öffnen: http://localhost:8000
```

Der Server hört lokal standardmäßig nur auf `127.0.0.1` (Loopback). Über die Umgebungsvariablen
`PORT` und `HOST` lässt er sich anpassen, z. B. `PORT=8080 node server.js`.

Jeder andere statische Datei-Server funktioniert ebenfalls (z. B. `python3 -m http.server`),
weil die App nur aus statischen Dateien besteht. ES-Module erfordern `http(s)`, nicht `file://`.

## Start mit Podman

Es liegt ein `Containerfile` bei (funktioniert ebenso mit Docker):

```bash
podman build -t dodekagon .
podman run --rm -p 127.0.0.1:8000:8000 dodekagon
# dann öffnen: http://localhost:8000
```

- `-p 127.0.0.1:8000:8000` veröffentlicht den Port **nur lokal** (Loopback) – der Container ist
  nicht öffentlich erreichbar.
- Im Hintergrund mit eigenem Namen: `podman run -d --name dodekagon -p 127.0.0.1:8000:8000 dodekagon`,
  dann `podman stop dodekagon && podman rm dodekagon` zum Beenden.
- Anderen Port wählen: `podman run --rm -e PORT=8080 -p 127.0.0.1:8080:8080 dodekagon`.
- Das Image läuft als unprivilegierter Benutzer (`node`), enthält keine Abhängigkeiten
  (kein `npm install` nötig) und hat einen Healthcheck auf `/`.
- Die OpenStreetMap-Kacheln lädt der Browser des Nutzers direkt – der Container braucht dafür
  nur ausgehend Internet im Browser, nicht im Container selbst. Pläne liegen im Browser
  (localStorage/JSON-Download), daher ist kein Volume nötig.

## Bedienung

- **Symbol platzieren:** Links in der Palette auf ein Symbol klicken (oder es per Drag & Drop
  auf die Fläche ziehen), dann auf die Fläche klicken. Esc oder Rechtsklick beendet den Modus.
- **Übersicht:** Rechts siehst du live, wie viele Elemente welcher Kategorie auf dem Plan sind,
  plus eine Jurten-Liste mit Stangenanzahl – zum Belegen mit Gruppen/Stämmen (Beschriftung
  bearbeiten, z. B. „Jurte (6 m) – Gruppe XY“).
- **Verschieben:** Element anklicken und ziehen. Pfeiltasten verschieben die Auswahl
  (Rasterweite, mit Shift 1 m).
- **Größe/Drehung:** Blaue Griffe an der Auswahl (unten rechts = Größe, oben = Drehung in 15°-Schritten).
- **Eigenschaften:** Beschriftung (z. B. belegte Gruppe), Farbe, Breite/Höhe, Drehung rechts im
  Panel; bei Jurten zusätzlich Eckstangen-Anzahl und Durchmesser; Doppelklick auf ein Element
  springt direkt ins Beschriftungsfeld.
- **Raster:** einstellbar in Metern (Standard 5 m). Plan-Größe ebenfalls in Metern änderbar.
- **Ansichten:** Raster, Legende, Nordpfeil, Maßstabsleiste und Titelblock einzeln ein-/ausblendbar.
- **Rückgängig/Wiederholen:** Strg+Z / Strg+Y (auch für alle anderen Aktionen).
- **Speichern/Laden:** als JSON-Datei (Speichern/Öffnen, Strg+S) oder benannt im Browser
  (Pläne…, localStorage). Der aktuelle Stand wird automatisch als Autosave zwischengespeichert.
- **Export:** PNG und SVG (Vektor, ohne Hintergrundkarte) sowie Drucken → PDF (dabei wird die
  Hintergrundkarte mit ausgegeben).

### Optionaler Lagebezug: Hintergrundkarte (OpenStreetMap)

Über **🗺 Hintergrundkarte** öffnet sich eine Kartenansicht mit Kacheln von OpenStreetMap
(`tile.openstreetmap.org`, Web-Mercator). Dort kann man:

1. die Karte verschieben (Ziehen) und zoomen (Mausrad oder +/−),
2. mit **Fläche wählen** ein Rechteck aufziehen – die reale Größe in Metern wird angezeigt,
3. mit **Übernehmen** die Fläche als Planfläche setzen: Die Plan-Größe (in m) wird automatisch
   aus der Auswahl berechnet und die Karte wird als Hintergrund unter den Lageplan gelegt
   (halbtransparent, mit „Karte © OpenStreetMap-Mitwirkende“-Hinweis).

„Karte entfernen“ löscht den Hintergrund wieder. Beim Export als PNG/SVG wird die Karte aus
lizenz-/technikbedingten Gründen (CORS der Kacheln) nicht eingebettet; über **Drucken → PDF**
wird sie mit ausgegeben.

**Kachelserver:** Oben in der Werkzeugleiste neben „Karte“ lässt sich der Kachelserver umschalten
(OpenStreetMap Standard, CARTO Voyager, OpenTopoMap – jeweils mit passender Attribution). Lädt
kein Kachelbild, erscheint ein roter Hinweis in der Kartenansicht.

**Troubleshooting „Karte lädt nicht“:**
- Internetverbindung prüfen; in der Browser-Konsole (F12) nach `ERR_BLOCKED_BY_CLIENT` /
  `ERR_NAME_NOT_RESOLVED` für `tile.openstreetmap.org` suchen
- Adblocker/Privacy-Erweiterungen (uBlock, Privacy Badger, Brave Shields) blockieren OSM-Kacheln
  häufig – für die Seite erlauben oder einen anderen Kachelserver wählen
- Firmen-/Schulnetzwerke blockieren manchmal externe Kacheldienste – dann CARTO oder
  OpenTopoMap testen
- Die Kacheln lädt immer der Browser des Nutzers direkt vom jeweiligen Anbieter; der Server
  bzw. das Podman-Image braucht dafür keinen Internetzugang

## Symbol-Palette

**Jurtenburgen:** Alle Jurten-Typen rasten beim Platzieren/Verschieben automatisch an anderen
Jurten ein – **Eckstange an Eckstange** funktioniert typübergreifend (Abstand = r₁+r₂), **Seite an
Seite** bei gleichem Typ (Abstand = Apothem-Summe, Drehung wird übernommen; Jurten drehen in
ihrer Stangen-Schrittweite, z. B. 30° bei der 12-Eck-Jurte). Verbundene Jurten werden mit einer
Verbindungslinie dargestellt (durchgezogen = Seite an Seite, gepunktet = Eckstange an Eckstange).

Zelte & Unterkünfte: **Jurte (6 m, 12 Eckstangen), Superjurte (8 m, 16 Eckstangen), Gigajurte
(9 m, 18 Eckstangen)** – als echte n-Ecke mit Mittelstange und Eckstangen –, Zelt (SG30),
Kohtenplatz · Lager-Infrastruktur: Bühne, Lagerfeuer,
Küche/Kochstelle, WC/Sanitär, Saniposten, Strom/Generator, Materiallager, Müllplatz,
Fahnenmast, Eingang/Tor, Parkplatz · Gelände & Natur: Weg/Pfad, See/Gewässer, Wald/Bäume,
Wiese/Spielfeld · Markierungen: Absperrung, Rechteck, Kreis, Pfeil, Text.

## Technik

- Reines HTML/CSS/JS (ES-Module), **keine Abhängigkeiten**, SVG als Zeichenfläche.
- `js/model.js` – Planmodell, Serialisierung, Undo-History (DOM-frei, per `node --test` getestet)
- `js/symbols.js` – Symboldefinitionen (DOM-frei, getestet)
- `js/map.js` – Web-Mercator-Mathematik & OSM-Kacheln (DOM-frei, getestet)
- `js/render.js` – SVG-Rendering, Legende/Maßstab/Nordpfeil, PNG/SVG-Export
- `js/app.js` – UI, Maus-Interaktion, Kartenmodus
- Pläne sind JSON-Dateien (`examples/beispiel-lager.json` ist ein ladbares Beispiel).

## Tests

```bash
npm install        # einmalig: installiert nur die Dev-Dependency jsdom (die App selbst hat keine Abhängigkeiten)
npm test           # = node --test
```

Neben Unit-Tests für Modell/Symbole/Karten-Mathematik bootet `test/app.smoke.test.js` die gesamte
App in jsdom und klickt den kompletten Flow durch (Palette, Kartenmodus inkl. Kacheln, Fläche
übernehmen, Element platzieren, Undo).

## Kartendaten

© [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright) – die Kacheln werden zur
Laufzeit direkt vom Browser des Nutzers geladen; bitte die
[Nutzungsrichtlinien für Kacheln](https://operations.osmfoundation.org/policies/tiles/) beachten
(interaktive Nutzung wie hier ist vorgesehen).
