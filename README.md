# Ballast

Röhrenrennen in 3D, allein gegen den Bot oder zu zweit auf zwei Geräten (iPhone, iPad, PC).
Zufallsstrecken mit Lücken, Rampen, Loopings, Schrauben, Toren, Rotoren, Minen und Item-Boxen. Bewaffnet wird mit Laser und
Raketen, jede abgefeuerte Rakete macht leichter und schneller. Credits kaufen Fahrzeuge, Motor, Laser, Raketen und Schild.
Der Look orientiert sich an PC-Rennspielen von 1999: dunkle Zukunftsstadt, kleine schmutzige Texturen, 16-Bit-Raster, grüne
Menüs. Code, Grafik, Klänge, Namen, Zahlen und Strecken sind eigenständig, alle Texturen malt das Spiel beim Start selbst.

## Auf GitHub Pages stellen

Settings > Pages > Source „Deploy from a branch“ > `main`, Ordner `/ (root)` > Save.
Nach etwa einer Minute läuft das Spiel unter `https://<name>.github.io/<repo>/`. Es gibt keinen Build-Schritt.

## Zu zweit

Ein Gerät eröffnet das Rennen, das andere scannt den QR-Code oder tippt den Code ein. PeerJS bringt die Geräte
zusammen, danach fließen die Daten direkt (WebRTC). Jedes Gerät rechnet sein eigenes Fahrzeug und entscheidet über
Treffer daran. Der Eröffnende würfelt die Strecke und legt den Sieger fest.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `data.js` | Fahrzeuge, Ausbaustufen, Preise, Credits, Item-Boxen, Physik, Bots, Streckenhärte, Licht. Hier wird das Balancing geändert |
| `track.js` | Zufallsstrecken, Tore, Rotoren |
| `sim.js` | Physik, Waffen, Bot, Abgleich |
| `muster.js` | gemalte Texturen: Röhre, Stadt, Tafeln, Himmel, Menürahmen |
| `render.js` | 3D-Welt, Fahrzeuge, Effekte, Kamera, Bildraster |
| `audio.js` | erzeugte Klänge |
| `controls.js` | Touch und Tastatur |
| `net.js` | Verbindung (aus Tiefenglut übernommen) |
| `main.js` | Menüs, Werkstatt, Kasse, Anzeige, Ablauf |

Der Spielstand (Credits, Fahrzeuge, Ausbau) liegt im Browser des jeweiligen Geräts unter `ballast-kasse`.

`?strecke=123` in der Adresse fährt immer dieselbe Strecke. Ändern sich Regeln oder Strecken, `VERSION` in `data.js`
und die `?v=`-Zahlen in `index.html` erhöhen.
