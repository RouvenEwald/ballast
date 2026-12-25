# Ballast

Röhrenduell für zwei Geräte (iPhone, iPad, PC) in 3D. Was man abfeuert, macht leichter und schneller.
Inspiriert vom Genre der Halfpipe-Kampfrennen der späten Neunziger. Code, Grafik, Klänge, Namen, Zahlen
und Strecken sind eigenständig.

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
| `data.js` | Fahrzeuge, Waffen, Physik, Bots, Licht. Hier wird das Balancing geändert |
| `track.js` | Zufallsstrecken, Tore |
| `sim.js` | Physik, Waffen, Bot, Abgleich |
| `render.js` | 3D-Welt, Fahrzeuge, Effekte, Kamera |
| `audio.js` | erzeugte Klänge |
| `controls.js` | Touch und Tastatur |
| `net.js` | Verbindung (aus Tiefenglut übernommen) |
| `main.js` | Menüs, Anzeige, Ablauf |

`?strecke=123` in der Adresse fährt immer dieselbe Strecke. Ändern sich Regeln oder Strecken, `VERSION` in `data.js`
und die `?v=`-Zahlen in `index.html` erhöhen.
