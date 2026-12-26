# Dagens brev

Et kompliment og dagens spørgsmål, skrevet frem på en gammel skrivemaskine. Man
tænder maskinen, lader linjerne slå ned på papiret, skriver sit svar — og kan
gemme det som PDF eller billede, eller sende brevet videre som et link, der
åbner præcis det brev, modtageren fik.

Siden er flade filer uden byggetrin. Skrifterne ligger i `fonts/`. Til gengæld
kan der ligge en lille PHP-backend ved siden af, så skuffen med de afsendte
breve følger med til andre maskiner.

## Adresser

| hvor | hvad |
| --- | --- |
| <https://breve.villadsclaes.dk/> | den udgivne adresse. Subdomænet peger på mappen `/breve` |
| <https://villadsclaes.github.io/Samtalebreve/> | kopi uden PHP-skuffe |

## Filerne

| fil | hvad den gør |
| --- | --- |
| `index.html` | siden selv. Beder om `style.css?v=…`, `data.js?v=…`, `logic.js?v=…` og `app.js?v=…` |
| `app.js` | skrivemaskinen: anslagene, lyden, svaret, del-linket, PDF/billede og skuffen i browseren |
| `logic.js` | de rene funktioner til fingeraftryk, dato, tone og del-link |
| `style.css` | papiret, blækket, malertapen og tastaturet — også til udskrift og reduceret bevægelse |
| `data.js` | indholdet: `window.DATA.compliments` og `window.DATA.questions` |
| `fonts/` | Special Elite og Courier Prime som WOFF og TTF, så siden ikke henter skrift fra Google |
| `og.png` | billedet, et delt link viser i forhåndsvisningen |
| `favicon.svg` og `apple-touch-icon.png` | ikonet i fanen og på hjemmeskærmen |
| `skuffe/` | den valgfrie backend (PHP + MySQL/SQLite); se [skuffe/LAES-MIG.md](skuffe/LAES-MIG.md) |
| `tests/run.js` | små tests af link, dato og fingeraftryk: `node tests/run.js` |
| `.github/workflows/pages.yml` | tests, GitHub Pages og upload til webhotellet |

Hver linje i `data.js` er et lille objekt:

```js
window.DATA = {
  compliments: [
    { text: "Du er så flot, at jeg helt glemte min scorereplik.", cat: "sød" },
  ],
  questions: [
    { text: "Hvad vil du gerne have, folk siger om dig, efter du er død?", cat: "dyb" }
  ]
};
```

`cat` bruges til filtrering. Kategorien `privat` kommer ikke med i dagens brev
eller i et tilfældigt kompliment. `by` skrives som ophav, når linjen har et.
Retter du indholdet i browseren med **✎ indhold**, kan du hente en færdig
`data.js` med **hent data.js** og lægge den her i stedet.

På brevet kan tonen sættes til alle, let, dyb eller ordsprog. Ordsprog vælger
et ordsprog, citat eller en mindfulness-linje som kompliment og et dybt
spørgsmål. Dagens spørgsmål følger datoen og linjens eget aftryk, så en ny
linje i listen ikke bytter dagens spørgsmål ud.

## Sådan bliver den udgivet

Et push til `main` sætter gang i `.github/workflows/pages.yml`. Først køres
`node tests/run.js`. Derefter lægges brevets filer på GitHub Pages, og de
samme filer plus `skuffe/` sendes med explicit FTPS til Simply.

GitHub Pages får kun det, gæsten skal se: ikke `skuffe/`, ikke README og ikke
tests. Webhotel-jobbet bruger secrets `SIMPLY_FTP_HOST`, `SIMPLY_FTP_USER`,
`SIMPLY_FTP_PASS` og gerne `SIMPLY_FTP_PATH`. Hotellet er Windows, så uploaden
sker med explicit FTPS til `ftp.simply.com` på port 21.

Efter upload tjekker kørslen, at `https://breve.villadsclaes.dk/` viser
brevet og ikke splash-siden. Fejler det, er subdomænet endnu ikke bundet til
den mappe, filerne lander i.

Kørslen kan også startes i hånden fra Actions-fanen; slår du **opsætning** til
dér, kommer `skuffe/opsaet.php` med op, og næste almindelige kørsel lægger den
ikke op igen. `skuffe/config.php` og SQLite-filer på serveren bliver aldrig
rørt.

**Versionsnumrene i `index.html` skal med op, hver gang en fil ændres.** Har
du rørt `app.js`, sætter du `app.js`-tallet op ved filnavnet i `index.html`.
Hver fil har sit eget nummer. CI fejler, hvis et af de fire filnavne mangler
`?v=`.

## Skuffen

Sender man et brev videre, lægger det sig i skuffen — ikke som en kopi, men som
det link modtageren fik. Uden backend bor skuffen kun i den browser, man sidder
ved, og `gem som fil` / `læs fil` er vejen mellem maskiner.

Ligger der en `skuffe/api.php` ved siden af siden på et webhotel med PHP, kan
skuffen i stedet følge med én ind på alle maskiner: én adgangskode, ingen brugere,
ingen e-mail, ingen deling. Opsætningen står i
[skuffe/LAES-MIG.md](skuffe/LAES-MIG.md).

`skuffe/config.php` indeholder databasekodeordet. Den ligger i `.gitignore`.
På IIS lukker `web.config` for direkte hentning af `config.php` og `.sqlite`.
Hotellet er Windows/ASP, så PHP-skuffen kører ikke dér. Brevet selv er
statiske filer og virker. Skuffen bliver i browseren, medmindre hotellet
skiftes til PHP.

## Del-linket

Linket bærer de to linjer som fingeraftryk (`c` og `q`) og datoen (`d`).
Svar ligger i hash-delen efter `#`, så de ikke sendes med i almindelige
serverlogs. Gamle links med `r=` i spørgestrengen kan stadig læses.

Et link må højst fylde omkring 1800 tegn. Er et fingeraftryk væk, fordi linjen
er rettet, siger brevet det — det gætter ikke på et nyt kompliment. Svaret kan
læses af alle med linket; derfor spørger siden, før et svar sendes med.

## Prøv den af lokalt

Siden er statisk, så en vilkårlig filserver duer:

```bash
python -m http.server 8145      # åbn http://127.0.0.1:8145/
node tests/run.js
```

Vil du også prøve skuffen, skal den køres med PHP (7.4 eller nyere, med
`pdo_mysql` — eller `sqlite`, som er nemmest lokalt):

```bash
php -S 127.0.0.1:8000           # åbn http://127.0.0.1:8000/skuffe/opsaet.php
```

Sæt `driver` til `sqlite` i `config.php` undervejs, hvis du ikke vil oprette en
MySQL-database. På et webhotel er MySQL det rigtige valg.

## Krav og gode vaner

- Ingen pakkehåndtering, ingen byggetrin — rediger filen, og genindlæs.
- Skriften ligger i `fonts/`. Uden filerne vises siden i systemets skrift.
- Siden skal kunne bruges med tastatur, med reduceret bevægelse og på papir:
  `@media (prefers-reduced-motion: reduce)` og `@media print` i `style.css` er en
  del af funktionaliteten, ikke pynt.
- Mellemrum og linjeskift betyder noget i brevet: skrivefeltet og brevets linjer
  står med `white-space: pre-wrap`, så det, man skriver, også er det, der bliver
  læst tilbage, gemt og sendt.
