# Sperrmüll-Lageplan Karlsruhe

### nach Tagen sortiert

Sperrmüll-Kalender der Stadt Karlsruhe nach Datum sortiert. Auf der Karte seht ihr, an welchem Tag wo in Karlsruhe Straßensperrmüll ist. Das Jahr lässt sich oben auswählen, dazu gibt es eine Straßensuche.

Ihr könnt den Plan hier sehen: https://skjerns.github.io/Sperrmuell-KA/

> **Ab 1. Januar 2027 gibt es in Karlsruhe keinen Straßensperrmüll mehr.**
> Stattdessen kann jeder Haushalt zweimal im Jahr kostenlos [Sperrmüll auf Abruf](https://tsk.karlsruhe.de/unsere-leistungen/formulare/sperrmuell-auftragsannahme) anmelden
> ([Pressemeldung der Stadt vom 24. Juni 2026](https://www.karlsruhe.de/fileadmin/user_upload/01_Stadt_Rathaus/018_Aktuelles_Newsroom/TSK/20260624_Pressemeldung_Neuausrichtung_Sperrmuellsammlung.pdf)).
> Die Seite bleibt als Archiv der Termine 2022 bis 2026 online.

Fehler gefunden? Einfach ein [Issue](https://github.com/skjerns/Sperrmuell-KA/issues) erstellen oder mir eine Mail schreiben unter skjerns [ät] mailbox [punkt] org

[![image](https://user-images.githubusercontent.com/14980558/210863785-2fb7a0ef-f044-4e5d-8c7a-5f0e19d4d34b.png)](https://skjerns.github.io/Sperrmuell-KA/)

## Aufbau

- `index.html`, `assets/`: die Webseite (Leaflet, keine externen Skripte oder Schriften, nur die Kartenkacheln von OpenStreetMap)
- `data/<jahr>.json`: Termine mit Koordinaten, wird von der Seite geladen; `data/years.json` listet die verfügbaren Jahre
- `code/kalender/<jahr>.json`: Rohdaten, Datum → Straßen
- `code/street_coords.json`: Koordinaten je Straße (Cache für Nominatim)

Neues Jahr hinzufügen (falls die Stadt wieder Straßensperrmüll anbietet):

```bash
cd code
python 0_Sperrmuell_extractor.py 2027   # schreibt kalender/2027.json
python 1_build_site_data.py             # schreibt data/*.json, geokodiert neue Straßen
```

Adapted from "J.Schmidt: Sperrmüll nach Tagen in Karlsruhe"
