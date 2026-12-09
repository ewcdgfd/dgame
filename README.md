# 🌍 Wild World — Open World Adventure

Een kleine 2D-platformgame die rechtstreeks in de browser draait. Race door acht levels in vier gebieden, voltooi leveluitdagingen, spring over obstakels, versla monsters, verzamel kristallen en haal drie rivalen in.

## Bestanden

- `index.html` — de pagina en de game-interface.
- `style.css` — de vormgeving en mobiele bediening.
- `game.js` — alle spelregels, bewegingen, vijanden en wereldonderdelen.

## Spelen in GitHub Codespaces

1. Maak op GitHub een nieuwe repository, bijvoorbeeld `wild-world`.
2. Open de repository en kies **Code → Codespaces → Create codespace on main**.
3. Maak in Codespaces de drie bestanden hierboven aan en plak de bijbehorende code erin. Of upload de bestanden uit deze projectmap.
4. Open de terminal in Codespaces.
5. Start een eenvoudige webserver met:

   ```bash
   python3 -m http.server 8000
   ```

6. Open het tabblad **Ports** in Codespaces. Bij poort `8000` kies je **Open in Browser**.

Je game verschijnt dan in een nieuw tabblad. Je hoeft geen packages te installeren of te bouwen.

## Besturing

- `A` of `←` — naar links lopen.
- `D` of `→` — naar rechts lopen.
- `W`, `↑` of `spatie` — springen.
- Op mobiel gebruik je de knoppen onder het speelveld.

## Speldoel

Verzamel minstens 20 kristallen en bereik het portaal aan het einde van de wereld. Elk van de acht levels heeft een eigen uitdaging. Race tegen Nova, Bliksem en Pixel; open de kaart om de leveldoelen te bekijken. Schatkisten geven extra kristallen. Spring op monsters om ze te verslaan en gebruik de vlaggen als checkpoints.

## Zelf aanpassen

Open `game.js` en zoek naar `gemSpots`, `platformData`, `spikeSpots`, `chestSpots` of `WORLD_WIDTH` om de wereld aan te passen. Je kunt ook de kleuren en lettertypes aanpassen in `style.css`.
