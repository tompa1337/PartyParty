# PartyParty

Ett partyspel för soffan. TV:n visar spelet, alla spelar med sin egen mobil och tävlar mot varandra i hushållet. Ingen app behövs, allt körs i webbläsaren.

## Så spelar man

1. Öppna sidan på TV:n eller en dator kopplad till TV:n (eller casta fliken).
2. Alla skannar QR-koden med mobilen, skriver sitt namn, väljer en figur (varje figur kan bara väljas av en spelare) och trycker **Jag är redo**.
3. Spelet startar när alla är redo (minst 2, max 10 spelare).

Inför varje ny del visas reglerna, och delen börjar först när alla har tryckt **Jag är redo** i mobilen. Svarar någon inte kan man trycka **Starta ändå** på TV:n, eller i mobilen efter en halv minut.

Tappar någon spelet: skanna QR-koden som visas inför varje del (eller gå till `/spela` och skriv rumskoden) och tryck på sitt namn, så fortsätter man med sina poäng. Det går även från en annan mobil. En ny spelare kan också gå med mitt i spelet, börjar på 0 poäng och är med från nästa steg.

Alla börjar på 0. I vanliga omgångar får man **placeringspoäng**: sist får 100 och varje plats uppåt ger 100 till. Med 6 spelare blir det 600, 500, 400, 300, 200 och 100. Rätt går alltid före snabbt: tiden räknas bara mellan dem som är lika bra. Delad placering delar på poängen. Efter varje omgång visar TV:n en topplista med allas svar och totalpoäng.

I **lagspelen** (Kanotracet, Labyrinten och Bombdesarmeringen) spelar man i lag om två, och de kommer bara med när ni är ett jämnt antal. Lagen lottas om inför varje lagspel, och med minst fyra spelare får alla en ny lagkamrat varje gång. Båda i laget får samma placering och delar på poängen för de platserna. Med fyra spelare får vinnarlaget 350 var och det andra laget 150 var. Lämnar någon mitt i tar lagkamraten över: styr åt alla håll, paddlar på båda sidor eller ser både bomben och manualen.

I **finalen** är det fem snabba frågor. Snabbast rätt svar får 100 × antal spelare, nästa 100 mindre och så vidare. Fel eller inget svar ger 0.

| Del | Omgångar | Vad man gör |
| --- | --- | --- |
| Skissen | 3 | En känd plats ritas upp streck för streck. Sätt en nål på världskartan. Man börjar på 1000: varje sekund kostar 5 och varje km bort kostar 1, men de första 100 km är gratis. Högst vinner |
| Ordningen | 3 | Sortera fem uppfinningar från äldst till nyast |
| Kanotracet | 1 | Lag om två. En paddlar på vänster sida och en på höger genom att trycka i mobilen. Fåran slingrar sig och har stenar, och banan lottas inför varje race. Paddlar höger mer än vänster svänger kanoten åt vänster, och tvärtom. Kör man in i kanten eller en sten sitter kanoten fast en stund. Först i mål vinner, annars laget som kommit längst |
| Zoomen | 3 | Ett djur visas extremt inzoomat och zoomar sakta ut. Skriv vilket djur det är, en gissning. Ändelser, små stavfel, vanliga andra namn (kossa) och nära släktingar (ren för hjort) godkänns, men inte andra djur som råkar stavas likt. Rätt svar vinner, och tidigt rätt slår sent rätt |
| Mellan 0–1000 | 3 | Svaret ligger alltid mellan 0 och 1000. Dra reglaget, närmast vinner |
| Pusslet | 1 | Klassiskt pussel med 9 rutor, en tom. Alla får samma bild och samma blandning. Snabbast löst vinner, hinner ingen vinner flest brickor på rätt plats |
| Snurrpusslet | 1 | En djurbild i 4 × 4 brickor som ligger på rätt plats men är snurrade. Tryck för att vrida ett kvarts varv. Snabbast löst vinner, hinner ingen vinner flest brickor rätt vända |
| Labyrinten | 1 | Bara med jämnt antal spelare. Lagen om två lottas. Alla lag kör samma labyrint på TV:n, en i laget styr bollen vänster–höger och den andra upp–ner. Först i mål vinner, annars laget närmast målet. Lagkamraterna delar på poängen |
| Emojigåtan | 3 | En saga, film, barnvisa eller ett ordspråk som emojis. Fler emojis dyker upp hela tiden så att det blir lättare och lättare. Rätt svar vinner, och tidigt slår sent |
| Bombdesarmeringen | 1 | Lag om två. En ser bomben (trådar och serienummer) och klipper, den andra har manualen och säger vilken tråd. Rollerna byts efter varje bomb. Flest desarmerade på 2,5 minut vinner, fel tråd smäller |
| Höger eller vänster | 1 | 20 ord på 30 sekunder. Flest rätt vinner. Fel svar skakar och spärrar en sekund |
| Maskinrummet | 1 | Alla får en panel med knappar, reglage och vred. Ordern överst i mobilen gäller oftast någon annans panel, så man ropar ut den. Rätt tryck ger ett poäng till både den som ropade och den som tryckte. Trycker man på något som ingen har ropat låser sig panelen en stund. Ibland går larmet (alla trycker på röda knappen) och ibland byter panelerna plats. Blir trycket för högt smäller maskinen och startar om. Flest poäng efter 100 sekunder vinner. Funkar även med udda antal |
| Finalen | 5 | Frågor med fyra svar. Svara snabbt och rätt |

**Kingen** är pausad och är inte med i spelet. Koden finns kvar: ta bort `'king'` ur `PAUSED` i `server/game.js` och lägg tillbaka raden i `private/test.html` för att slå på den igen.

På TV:n går man vidare med **Enter**, mellanslag eller knappen Nästa. Annars går spelet vidare när alla tryckt Nästa i mobilen.

### Skärmen hålls tänd

Mobilen och TV:n går inte ner i skärmsläckare medan spelet är i gång (webbläsarens Wake Lock, kräver iOS 16.4 eller en aktuell Chrome). Händer inget på en halvtimme får skärmen slockna igen. I strömsparläge kan mobilen neka.

### Utan TV

Öppna `/mobil` i mobilen, så visas TV:n överst och handkontrollen under på samma skärm. `/mobil?rum=ABCD` går in i ett rum som redan finns. Knappen mellan dem döljer TV:n när man vill ha mer plats.

### Helskärm

- Tryck på **Helskärm** uppe till höger, tryck **F** eller dubbelklicka var som helst på TV-sidan. **Esc** går ur helskärm.
- Vill du slippa webbläsaren helt kan sidan installeras som en app: i Chrome eller Edge, klicka på installera-ikonen i adressfältet (eller menyn → *Installera PartyParty*). Appen startar sedan direkt i helskärm, utan flikar och adressfält.
- Muspekaren göms efter tre sekunder utan rörelse.
- TV-vyn anpassar sig efter skärmen. Om något inte får plats, till exempel med många spelare eller på en låg skärm, krymps innehållet automatiskt så att all text syns utan att skrolla.

## Testsidan

En egen sida för att snabbt prova spelet. Bara den som har lösenordet kommer åt den.

1. Sätt variabeln `TEST_PASSWORD` i Railway (projektet → **Variables** → *New Variable*). Utan den är testsidan avstängd.
2. Gå till `https://din-adress/test`. Webbläsaren frågar efter användarnamn och lösenord. Användarnamnet kan vara vad som helst, lösenordet är det du satte.
3. Välj vilka delar som ska vara med och hur många botar (0–5) som ska spela med dig, och tryck **Starta testrummet**.

I testläget:
- Varje del har bara **en omgång**. I Maskinrummet visas botarnas ordrar på TV:n, eftersom de inte kan ropa.
- Det räcker med en spelare. Gå med från mobilen eller öppna länken under QR-koden i en ny flik.
- **Enter** på TV:n hoppar till nästa steg, även mitt i en del. Botar som inte hunnit svara svarar då direkt.
- TV:n visar *Testläge* i övre kanten.

Lokalt: `TEST_PASSWORD=något npm start` och gå till `http://localhost:3000/test`.

## Köra lokalt

```bash
npm install
npm start          # http://localhost:3000
npm test           # spelar ett helt parti med botar
```

`TIME_SCALE=0.5 npm start` kör alla tidsgränser dubbelt så snabbt, praktiskt när man testar.

För att testa med mobilen hemma: öppna TV-sidan via datorns IP-adress (till exempel `http://192.168.1.20:3000`) så att QR-koden pekar rätt.

## Köra på Railway

1. Skapa ett nytt projekt i Railway: **Deploy from GitHub repo** och välj `PartyParty`.
2. Railway känner igen Node-appen och kör `npm start`. Inga miljövariabler behövs, porten sätts automatiskt.
3. Under **Settings → Networking**, klicka **Generate Domain** så får du en adress.
4. Öppna adressen på TV:n. QR-koden pekar automatiskt på samma adress.

Allt spelläge ligger i minnet på servern, så kör bara **en** instans. Pågående spel försvinner om servern startas om.

## Innehåll

TV:n kommer ihåg vad som spelats (i webbläsarens lagring), och nästa parti väljer helst frågor, bilder och uppmaningar som inte varit med förut. När allt i en del är spelat kommer det som spelades längst sedan tillbaka först. Byter man webbläsare eller rensar den börjar minnet om.

Allt innehåll ligger i `content/` och är lätt att bygga ut:

- `landmarks.js`: fakta om platserna i Skissen, och `landmark-art.js`: bilderna som streck i en ruta på 400 × 300 i den ordning de ritas, plus färgytor som tonas in mot slutet
- `inventions.js`: uppfinningar med årtal och vad årtalet syftar på
- `narmast.js`: frågor med svar mellan 0 och 1000
- `swipe.js`: kategoripar med ord. Orden ska kunna förväxlas, men inget ord får innehålla kategorins namn eller passa på båda sidorna
- `final.js`: finalfrågor med kategori och fyra alternativ
- `warmup.js`: uppvärmningsfrågor (används bara om man väljer Uppvärmning på testsidan)
- `maskin.js`: knapparna, reglagen och vreden i Maskinrummet. Alla namn måste vara olika
- `king.js`: uppmaningar till Kingen (pausad)
- `zoom.js`: djuren i Zoomen, med `alt` för andra svar som också godkänns. `img` är bildens namn i `public/animals` och `focus` punkten zoomen startar i
- `djurlista.js`: andra djur som folk kan skriva i Zoomen, så att ett fel djur inte tas för ett stavfel
- `snurr.js`: djurbilderna i Snurrpusslet och vilka brickor som går att snurra
- `emojigator.js`: emojigåtor med kategori, emojis i ordning från luddigt till solklart
- `puzzles.js`: bilder till Pusslet, ritade som SVG i en ruta på 300 × 300

## Struktur

```
server/index.js    webbserver och Socket.IO
server/game.js     spelrummet och alla faser
server/scoring.js  poängräkning
server/maze.js     Labyrinten: slumpad labyrint och bollens rörelse
server/kanot.js    Kanotracet: banan och kanotens rörelse
server/bomb.js     Bombdesarmeringen: bomber, regler och manual
server/maskin.js   Maskinrummet: paneler, ordrar, larm och tryck
server/bots.js     botar för testläget
private/test.html  testsidan (skyddas av TEST_PASSWORD)
public/            TV-vy (tv.html) och mobilvy (play.html)
content/           frågor och skisser
test/simulate.js   helt parti med botar
test/test-mode.js  testsidan och testläget
test/labyrint.js   Labyrinten: lag, rörelse och poäng
test/lagspel.js    Kanotracet och Bombdesarmeringen
test/djur.js       rättningen i Zoomen
test/maskin.js     Maskinrummet
test/tillbaka.js   Redo, komma tillbaka och gå med sent
test/variation.js  att spelat innehåll inte upprepas
```

Världskartan ritas från [world-atlas](https://github.com/topojson/world-atlas) (Natural Earth, fri att använda) som följer med appen. Den behöver ingen nyckel och inget konto.

Djuren i Zoomen (`public/animals`) bygger på [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) © Microsoft, MIT-licens, omarbetade med päls, fjädrar och fjäll. Licensen ligger i `public/animals/LICENSE.txt`.

Bilderna i Emojigåtan är [Twemoji](https://github.com/jdecked/twemoji) © Twitter, Inc. och andra, licensierade under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/). De följer med appen via npm-paketet `@twemoji/svg`.
