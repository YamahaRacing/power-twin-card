# Offene Punkte bis zum HACS-Standardkatalog

Stand: 22.12.2026, Version 0.1.0. Bisher nur lokal: kein Commit, kein Push, keine Veröffentlichung.

Diese Datei ist eine Arbeitsliste. Vor der Veröffentlichung entweder löschen oder in `.gitignore` aufnehmen.

## 1. Bevor das Repository öffentlich wird

- [ ] Commit freigeben („Ja, committen“).
- [ ] Öffentliches GitHub-Repository `YamahaRacing/power-twin-card` anlegen (nur mit deinem OK) und pushen.
- [ ] Beschreibung setzen, z. B. „Live 3D digital twin of your house and property with power flow, for Home Assistant“.
- [ ] Topics setzen: `home-assistant`, `hacs`, `lovelace`, `custom-card`, `threejs`, `energy`, `digital-twin`.
- [ ] Issues einschalten. HACS verlangt das für den Standardkatalog.
- [ ] Die Aktion „HACS validation“ muss grün sein. Sie prüft unter anderem Beschreibung, Topics, `hacs.json` und Release.
- [ ] Ersten Release erzeugen: `git tag v0.1.0` und `git push --tags`. Die Aktion `release.yml` baut die Karte und hängt `power-twin-card.js` an.
- [ ] Version in `package.json` vor jedem Tag hochzählen. `__VERSION__` im Bündel kommt von dort.

## 2. In einem echten Home Assistant testen (bisher nur in der Demo-Vorschau)

- [ ] Installation als HACS-Custom-Repository, Kategorie Dashboard. Danach prüfen, ob HACS die Ressource selbst anlegt.
- [ ] Kartenauswahl: `getStubConfig` mit echten Sensoren, damit `guessEntities` passende Treffer findet.
- [ ] Visueller Editor im HA-Dialog:
  - Entity- und Icon-Picker laden (Trick über `loadCardHelpers`)
  - Vollbild des Konfigurators über dem Dialog
  - Tastatur und Scrollen im Dialog
- [ ] Verlauf über den Recorder (`history/history_during_period`) mit echten Sensoren, auch mit kW-Sensoren.
- [ ] Aktionen ausprobieren: more-info, toggle, navigate, perform-action und browser_mod-Popup.
- [ ] Leistung auf Tablet und Handy: Bildrate, Akku, automatisches Absenken der Qualität. Rechne mit hoher GPU-Last auf schwachen Geräten.
- [ ] Hell- und Dunkel-Thema von HA sowie Ansicht im Panel-Modus und als normale Karte.
- [ ] Südhalbkugel und `north` ungleich 0: Stimmt der Sonnenstand?

## 3. Aufnahme in den HACS-Standardkatalog

- [ ] Im Katalog prüfen, ob der Name „Power Twin“ und das Repository `power-twin-card` schon vergeben sind.
- [ ] Pull Request an `hacs/default`: Repository in die Liste `plugin` eintragen. Die Vorlage des PR verlangt einen grünen Lauf der HACS-Aktion und einen Release.
- [ ] Erst einreichen, wenn das Repository ein paar Tage stabil läuft. Die Prüfer schauen sich README und Release an.
- [ ] Optional: ein Brand-Icon gibt es für Frontend-Plugins nicht. Es reicht ein gutes erstes Bildschirmfoto in der README.

## 4. Funktionen, die für v1 bewusst offen sind

- Das 24-h-Diagramm zeigt nur PV, Netz, Speicher und Haus, keine einzelnen Verbraucher.
- Dach-PV wird nur über Felder verschoben (`offset_u`, `offset_v`), im Plan gibt es dafür keine Griffe.
- Im Raum-Editor werden mehrere Lampen, Rollläden und Fenster als kommagetrennte Liste eingetragen, ohne Picker pro Eintrag.
- Die Simulation von Zeit und Wetter wirkt nur in der Vorschau des Editors und wird nicht gespeichert.
- Beschriftungen: Gibt es keinen Platz, werden sie ausgeblendet. Bei sehr vollen Szenen braucht das noch Feinschliff.
- Keine eigenen Schriften, nur die Schrift des HA-Themes. Die Icons sind eigene SVGs, mit `mdi:` über `ha-icon`.
- Ein animiertes GIF für die README wäre gut, z. B. Tag→Nacht oder die Arbeit im Konfigurator.
- Es gibt keine automatischen Tests, nur den Build und die Demo.
- Weitere Objekttypen denkbar: Zaun, Pool, zweites Haus mit eigener Hausleistung, mehrere Netzanschlüsse.

## 5. Hinweise

- Die Demo nutzt nur erfundene Entitäten (`sensor.demo_*`) und ein erfundenes Grundstück (`src/sample.js`, `demo/`). Es sind keine echten Hausdaten enthalten.
- Herkunft geprüft: Der neue Code ist eine Neuentwicklung. Der Abgleich mit der alten Engine ergab nur einzelne Allerweltszeilen und keinen übernommenen Fremdcode. Mitgeliefert wird nur three.js (MIT).
- Außerhalb dieses Repositorys geändert: `.claude/launch.json` im übergeordneten Projekt hat den Eintrag `power-twin-demo` bekommen (lokaler Demo-Server auf Port 8772).
