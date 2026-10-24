# Dagens brev

Et kompliment og dagens spørgsmål, skrevet frem på en gammel skrivemaskine. Man
tænder maskinen, lader linjerne slå ned på papiret, skriver sit svar — og kan
gemme det som PDF eller billede, eller sende brevet videre som et link, der
åbner præcis det brev, modtageren fik.

Siden er fire flade filer uden byggetrin og uden afhængigheder. Til gengæld kan
der ligge en lille PHP-backend ved siden af, så skuffen med de afsendte breve
følger med til andre maskiner.

## Adresser

| hvor | hvad |
| --- | --- |
| <https://breve.villadsclaes.dk/> | den udgivne adresse, som linkene peger på (`<link rel="canonical">`) — webhotel, hvor også skuffens login kan virke |
| <https://villadsclaes.github.io/Samtalebreve/> | kopien på GitHub Pages; den følger `main` med det samme, men kan ikke køre PHP |

## Filerne

| fil | hvad den gør |
| --- | --- |
| `index.html` | siden selv. Beder om `style.css?v=…`, `data.js?v=…` og `app.js?v=…` |
| `app.js` | skrivemaskinen: anslagene, lyden, svaret, del-linket, PDF/billede og skuffen i browseren |
| `style.css` | papiret, blækket, malertapen og tastaturet — også til udskrift og reduceret bevægelse |
| `data.js` | indholdet: `window.DATA.compliments` og `window.DATA.questions` |
| `skuffe/` | den valgfrie backend (PHP + MySQL/SQLite); se [skuffe/LAES-MIG.md](skuffe/LAES-MIG.md) |
| `.github/workflows/pages.yml` | udgivelsen til GitHub Pages |

Hver linje i `data.js` er enten en almindelig tekst eller et lille objekt:

```js
window.DATA = {
  compliments: [
    "Du ser godt ud idag, tror jeg",
    { text: "Du er så flot, at jeg helt glemte min scorereplik", cat: "sød" },
  ],
  questions: [
    { text: "Hvad vil du gerne have, folk siger om dig, efter du er død?", cat: "dyb" }
  ]
};
```

`cat` bruges til filtrering i indholdspanelet, og `by` skrives som ophav, når
linjen har et. Retter du indholdet i browseren med **✎ indhold**, kan du hente en færdig
`data.js` med **hent data.js** og lægge den her i stedet — det er den vej, listen
plejer at blive rettet.

## Sådan bliver den udgivet

Et push til `main` sætter gang i `.github/workflows/pages.yml`, som lægger hele
roden op på GitHub Pages og — med rsync over SSH — i mappen `~/breve` på
webhotellet hos Simply, som `breve.villadsclaes.dk` peger på. Der er intet at
bygge og intet at køre: det, der står i repoet, er det, der bliver serveret.
Kørslen kan også startes i hånden fra Actions-fanen; slår du **opsætning** til
dér, kommer `skuffe/opsaet.php` med op, og næste almindelige kørsel fjerner den
igen. `skuffe/config.php` og SQLite-filer på serveren bliver aldrig rørt.

Webhotel-jobbet bruger to secrets i repoet: `SIMPLY_SSH_KEY` (en privat
ed25519-nøgle, hvis offentlige del er lagt ind under *SSH Keys* i Simplys
kontrolpanel) og `SIMPLY_KNOWN_HOSTS` (output af
`ssh-keyscan -t ed25519 ssh.simply.com`).

**Versionsnumrene i `index.html` skal med op, hver gang en fil ændres.** Der står
`style.css?v=33` og `app.js?v=34` — tallet er der, fordi browserne ellers kan
blive ved at bruge den gamle udgave fra cachen. Har du rørt `app.js`, sætter du
`app.js`-tallet op det ene sted, det står: ved filnavnet i `index.html`. Hver fil
har sit eget nummer, så kun den, der er ændret, skal have et nyt. `data.js` har
sit af samme grund.

## Skuffen

Sender man et brev videre, lægger det sig i skuffen — ikke som en kopi, men som
det link modtageren fik. Uden backend bor skuffen kun i den browser, man sidder
ved, og `gem som fil` / `læs fil` er vejen mellem maskiner.

Ligger der en `skuffe/api.php` ved siden af siden på et webhotel med PHP, kan
skuffen i stedet følge med én ind på alle maskiner: én adgangskode, ingen brugere,
ingen e-mail, ingen deling. Opsætningen — database, `opsaet.php`, slet den igen —
står skridt for skridt i [skuffe/LAES-MIG.md](skuffe/LAES-MIG.md), og selve
lageret er `skuffe/api.php` med handlingerne `hvem`, `log-ind`, `log-ud` og
`skuffe`.

`skuffe/config.php` indeholder databasekodeordet. Den ligger i `.gitignore`, bliver
skrevet af `opsaet.php` på serveren og skal ikke med i git eller i en
upload-pakke.

## Del-linket

Linket bærer de to linjer som fingeraftryk (`c` og `q`), så brevet kan findes igen
i listen, og hvert svar som `r=` i base64url. Et link må højst fylde omkring
1800 tegn; er svaret for langt, siges det, i stedet for at der sendes et link, der
knækker. Er et link klippet over, skriver siden det — den gætter ikke på, hvad der
stod.

## Prøv den af lokalt

Siden er statisk, så en vilkårlig filserver duer:

```bash
python -m http.server 8145      # åbn http://127.0.0.1:8145/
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
- Skriften hentes fra Google Fonts; uden net vises siden i systemets skrift.
- Siden skal kunne bruges med tastatur, med reduceret bevægelse og på papir:
  `@media (prefers-reduced-motion: reduce)` og `@media print` i `style.css` er en
  del af funktionaliteten, ikke pynt.
- Mellemrum og linjeskift betyder noget i brevet: skrivefeltet og brevets linjer
  står med `white-space: pre-wrap`, så det, man skriver, også er det, der bliver
  læst tilbage, gemt og sendt.
