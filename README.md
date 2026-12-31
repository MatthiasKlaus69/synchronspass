# SynchronSpaß – Das Filmstudio für Freunde

Ein deutschsprachiges Mehrspieler-Partyspiel für 2–12 Smartphones. Keine Anmeldung zum Spielen.

## Spielen

- GitHub Pages: https://matthiasklaus69.github.io/synchronspass/
- Bestehende Spielseite: https://synchronspass-filmstudio.appealingpecan128.chatgpt.site/

Ein Spieler erstellt den Raum, die anderen treten mit dem Raumcode bei. Die Spielleitung wählt einen mitgelieferten stummen Beispielclip oder lädt einen eigenen Filmclip hoch. Nach getrennten Mikrofonaufnahmen werden die Takes gemeinsam abgespielt und bewertet.

## Struktur

- `index.html`: vollständige mobile Weboberfläche mit Aufnahmefunktion und Raumverwaltung.
- `media/`: drei echte, stumme Filmausschnitte und Vorschaubilder aus historischen Originalfilmen. Quellen und Zeitbereiche: [FILMQUELLEN.md](FILMQUELLEN.md).
- `backend/game-api.ts`: Quellcode der serverseitigen Spiel-API (Cloudflare Workers / Next-kompatibler Route-Handler).
- `backend/schema.sql`: Datenbankschema (D1).
- `FILMQUELLEN.md`: Provenienz der drei echten Filme und bearbeitete Ausschnitte.

GitHub Pages stellt die statische Oberfläche bereit. Für die Räume, Aufnahmen, Medien und Abstimmung verwendet sie den bereits laufenden Spielserver. Der Server akzeptiert Browserzugriffe von der GitHub-Pages-Origin; beim eigenen Hosting müssen API-Origin und CORS-Freigabe entsprechend angepasst werden. Für einen eigenen Server werden D1- und R2-Bindings (`DB`, `BUCKET`) benötigt. Diese Infrastruktur wird von GitHub Pages nicht bereitgestellt.

Das Mikrofon wird erst nach ausdrücklicher Freigabe verwendet. Der Host kann Raum und Uploads mit „Raum & Dateien löschen“ entfernen. Eigene Videoclips nur mit den erforderlichen Nutzungsrechten verwenden.

Hinweis: Das Repository enthält keine Zugangsdaten, Nutzeraufnahmen oder laufenden Spielräume.

## Zum Homescreen hinzufügen

Auf dem iPhone in Safari: Teilen → „Zum Home-Bildschirm“. Android: im Browser-Menü „Zum Startbildschirm hinzufügen“. Das eigene goldene Filmklappen-Mikrofon-Icon und der App-Name sind im Web-App-Manifest hinterlegt.
