# RicoDessau Smart Repair

Windows-Programm: Bilder, Videos und Kontakte eines Android-Handys sichern und zurückspielen, Gerät erkennen, durch Werksreset und Neuinstallation führen.

## Bauen und testen
```
npm install
npm test
npm start
```

## Werksreset vom PC
`helper/` enthält eine kleine Android-App (`helper/build.sh`), die als Geräteverwalter den Reset auslöst. Voraussetzung: vollständige Sicherung, keine Konten, keine weiteren Benutzer. Lehnt das Handy ab, wird sie entfernt und die Anleitung gezeigt. Noch nicht an einem echten Handy geprüft.

## Stand (0.2.0)
Gebaut und mit nachgestelltem Handy getestet: Erkennen, Marke/Modell, Sichern mit Größen- und Prüfsummenkontrolle, Zurückspielen, Anleitungen je Marke.

Noch nicht geprüft: echtes Handy, Windows. Noch offen: Installer, Download über ricodessau.de, Auto-Updater, automatisches Laden der Nothing-Firmware.

## Grenzen
Display- und Google-Sperre werden nicht umgangen. Ohne gestartetes, entsperrtes und freigegebenes Handy lassen sich keine Daten sichern.
