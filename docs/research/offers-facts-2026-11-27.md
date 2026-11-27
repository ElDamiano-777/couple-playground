# Angebotsbestand: belegte Fakten, 27.11.2026

**Ergebnis:** Der öffentliche Bestand enthält 411 heute gültige Angebotszeilen; die bestehende Anzeige reduziert sie auf 408 Produktschlüssel. Belegt sind breite Sortimentskategorien einschließlich Nichtlebensmitteln, nicht ein Bestandsproblem durch Hunderte Duplikate.

## Umfang und Grenzen

- Reine Recherche auf Basis `5d96617`, isolierter Branch `research/offers-facts-2026-11-27`. Keine App-, Schema- oder Produktionsänderung, kein Login, keine privaten Favoriten oder Haushaltsangebote gelesen.
- Nutzerbeobachtung: ungefähr 400 Angebote aus „zwei Broschüren“. Welche konkreten Broschüren gemeint sind, ist nicht nachgewiesen. Der öffentliche Check kann private Screenshot-Importe nicht bestätigen oder ausschließen.
- Graft zuerst: `find_code` und `find_all` lieferten keine indexierten Quellsymbole. Ersparnis: **0 belegte eingesparte Dateizugriffe**, zwei erfolglose Abfragen; anschließend begrenzte direkte Quellensuche.

## Öffentlicher Lesecheck

- Zeitpunkt: **2026-11-27 14:51:27 UTC**. Ein GET auf `https://lyewmhtufesdccisqmin.supabase.co/rest/v1/offers` mit `household_id=is.null`, `valid_to=gte.2026-11-27`, `valid_from=lte.2026-11-29`, `order=id`, `limit=10000`, `Prefer: count=exact`. Nur öffentlicher Browser-Schlüssel aus lokaler Konfiguration; kein privilegiertes Zugangsmittel.
- HTTP Content-Range **`0-410/411`** belegt vollständige Antwort. SHA-256 der Antwort: `6ddf14edf44eb761a651c16bb4bcd496f063bd12f861c19370f3a0986e88e18e`.
- **411** Rohzeilen: Kaufland **352**, ALDI SÜD **59**. Alle 411 heute gültig, keine nur zukünftig gültig; je Store daher dieselben Gültigkeitszahlen.
- **408** eindeutige UI-Schlüssel, **2** mehrfach vorkommende Schlüssel, **3** darüber hinausgehende Zeilen. **0** doppelte Import-Schlüssel `(store, source_id, valid_from)`.
- Das sind keine 408 unabhängig geprüften identischen Handelsprodukte: `offerKey` berücksichtigt nur Store, Marke und Titel, weder Menge noch Varianten. Quelle: `supabase/functions/_shared/offerMatching.ts:23`; Auswahl nach Gültigkeit und Preis: `src/offers/useOffers.ts:50`.

| Store | Quellkategorie | Zeilen |
|---|---|---:|
| Kaufland | Fleisch, Geflügel, Wurst | 61 |
| Kaufland | Drogerie, Tiernahrung | 31 |
| Kaufland | Molkereiprodukte, Fette | 37 |
| Kaufland | Feinkost, Konserven | 41 |
| Kaufland | Kaffee, Tee, Süßwaren, Knabberartikel | 62 |
| Kaufland | Obst, Gemüse, Pflanzen | 35 |
| Kaufland | Getränke, Spirituosen | 42 |
| Kaufland | Grundnahrungsmittel | 31 |
| Kaufland | Tiefkühlkost | 11 |
| Kaufland | Fisch | 1 |
| ALDI SÜD | Markenartikel | 27 |
| ALDI SÜD | Gekühlte Produkte | 18 |
| ALDI SÜD | Tiefkühlprodukte | 7 |
| ALDI SÜD | Haushalt & Reinigung | 3 |
| ALDI SÜD | Frischekracher | 4 |

- Nachgewiesene gleiche UI-Schlüssel: **Adventsgestecke**, Kaufland, drei Zeilen vom 23.–28.11., jeweils „je“, Preise 6,99 / 27,99 / 15,99 Euro; **Helva**, Kaufland, zwei Zeilen vom 23.–28.11., beide 2,99 Euro, aber „350–360 g“ versus „360 g“. Verschiedene Quellenkennungen; Produktgleichheit nicht belegt. Keine nachgewiesene Überschneidung zweier konkreter Broschüren.
- **Lebensmittelzahl unbekannt:** Mischkategorien „Obst, Gemüse, Pflanzen“ und „Markenartikel“ erlauben keine zuverlässige Ableitung. Adventsgestecke belegen tatsächlich enthaltene Nichtlebensmittel. Ganze Mischkategorien als Lebensmittel zu zählen wäre falsch.

## Bestehendes Verhalten aus dem Quellcode

| Bereich | Belegter Stand | Quelle |
|---|---|---|
| Quellenumfang | Kaufland-Filialübersicht DE4183 und ALDI-Angebotsübersicht; ALDI extrahiert mehrere Datum-/Thema-Seiten zwischen heute−6 und heute+7. Keine Begrenzung auf genau zwei Broschüren. | `supabase/migrations/20261116010000_store_offers.sql:240`, `:242`, `:196` |
| Filter | Kategorie-Regel erlaubt neben Lebensmitteln ausdrücklich Drogerie, Tiernahrung, Haushalt, Reinigung, Kosmetik und Baby; kein strenger Lebensmittel-Einzelfilter. | `supabase/migrations/20261116010000_store_offers.sql:147` |
| Zeitraum | Frontend lädt bis Sonntag startende, heute noch gültige Angebote; zählt nach `currentOffers`. Nicht ausschließlich „heute gestartet“. | `src/offers/useOffers.ts:61`, `:98`; `src/offers/Offers.tsx:123` |
| Angebote speichern | Angebotsmetadaten in PostgreSQL `public.offers`, keine Bildspalte im Schema oder im gelesenen Offer-Typ. Import eindeutig nach Store/Quellkennung/Startdatum. | `supabase/migrations/20261116010000_store_offers.sql:11`, `:32`; `src/offers/useOffers.ts:5` |
| Screenshot | OCR liest Dateien lokal über Tesseract; Speichern übermittelt Titel, Preis, Gültigkeit und feste Screenshot-Kategorie, keine Screenshot-Datei und kein Produktfoto. | `src/offers/brochureText.ts:59`; `src/offers/useOffers.ts:148` |
| Angebotsbilder | Karten rendern immer `ProductIllustration`; gespeicherte Favoritenbilder werden dort nicht gelesen. | `src/offers/Offers.tsx:33` |
| Favoriten laden | `useOffers` liest ausschließlich `id,name,brand,quantity,category`; **kein photo, size oder flavor**. | `src/offers/useOffers.ts:20`, `:93` |
| Zuordnung | Textvergleich über Name und Marke, Wortformen und Wortenden; Ergebnis `sure`/`maybe`, Ablehnungen über Favoriten-ID plus Angebots-Schlüssel. Kein Beleg einer gespeicherten Produktidentität. | `supabase/functions/_shared/offerMatching.ts:17`, `:37` |
| Badge gegenüber Listenlink | „Your favorite“ ist ein berechnetes Match-Badge. „+ List“ übergibt nur Angebotstitel und Notiz; `addOffer` schreibt **keine favorite_id oder offer_id**. Das Badge verknüpft den neuen Listeneintrag daher nicht mit dem Favoritenfoto. | `src/offers/Offers.tsx:35`, `:45`; `src/shared/useSharedShopping.ts:454` |
| Vorhandene Fotoreferenz | Andere Listenpfade können `favorite_id` speichern. Laden liest Fotos für diese IDs; `shoppingPhoto` löst ausschließlich Favoriten-/Tierfutter-ID auf. Keine textbasierte Bildsuche. | `src/shared/useSharedShopping.ts:162`, `:349`; `src/shared/ShoppingItemDetail.tsx:4` |
| Favoritenbild speichern | Uploadbilder als Data-URL im PostgreSQL-Textfeld `shopping_favorites.photo`, höchstens 1.400.000 Zeichen; alternativ öffentliche Open-Food-Facts-HTTPS-URL. Kein Storage-Bucket in diesem Speicherpfad. | `supabase/migrations/20261103010000_shopping_favorites.sql:11`; `supabase/migrations/20261117010000_favorite_barcode_photos.sql:4`; `src/shared/useShoppingFavorites.ts:40` |
| Einkaufsgruppen | Liste lädt nach Erstellungszeit absteigend; filtert Home/Pets/Kids und trennt offen/gekauft. Store, Preis und Datum liegen bei Angebotsübernahme nur als Notiztext vor. Keine Gruppierung Store → Lebensmittelgruppe in diesem Renderer. | `src/shared/useSharedShopping.ts:148`; `src/shared/SharedShopping.tsx:294`; `src/offers/Offers.tsx:23` |
| Rezept-/Vorratsempfehlungen | In Angebotsansicht und Matching-Modul keine Rezept-/Vorratsauswertung. Bestehendes Angebotskonzept ordnet Rezepte V2 und Vorrat V3 zu; das ist Plantext, kein Implementierungsbeleg. | `src/offers/Offers.tsx:106`; `supabase/functions/_shared/offerMatching.ts:37`; `docs/offers-plan.md:12` |
| Aufräumen | Importverarbeitung löscht Angebote mit Ende vor heute−28 Tagen, Requests nach 14 und Laufprotokolle nach 60 Tagen. Tatsächliche Cron-Ausführung hier nicht geprüft. | `supabase/migrations/20261116010000_store_offers.sql:288` |

## Speichergrenzen und unbekannte Belegung

- **Dokumentierter Projektstand:** `docs/owner-setup.md:32` nennt Projekt `lyewmhtufesdccisqmin`, Free, Organisation Together. `src/shared/client.ts:4` verbindet die App mit diesem Projekt; der öffentliche API-Check bestätigt dessen Erreichbarkeit. **Aktueller Kontotarif, Org-Konfiguration und reale Datenbank-/Storage-/Transferbelegung bleiben unbestätigt.** Öffentliche Angebote beantworten diese Verwaltungsfragen nicht.
- **Offizielle Free-Kontingente**, abgerufen 27.11.2026: 500 MB Datenbank pro Projekt, 1 GB Dateispeicher; Transfer separat. Kontingente werden grundsätzlich organisationsweit gerechnet, Datenbank ausdrücklich pro Projekt. Quelle: [Supabase Billing](https://supabase.com/docs/guides/platform/billing-on-supabase).
- **Transfer:** Supabase erklärt 5 GB ungecachten plus 5 GB gecachten Transfer. Datenbank, Storage und Functions tragen zum Transfer bei. Quelle: [Supabase Bandwidth & Storage Egress](https://supabase.com/docs/guides/storage/serving/bandwidth), abgerufen 27.11.2026.
- **GitHub Pages:** 1 GB veröffentlichte Website, weiche Grenze 100 GB Transfer monatlich. Diese Grenze beschreibt das Frontend, nicht die Supabase-Datenbank. Quelle: [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), abgerufen 27.11.2026.
- **Folgerung aus dem Speicherpfad:** Base64-Favoritenfotos beanspruchen Datenbankkapazität, nicht automatisch das 1-GB-Storage-Bucket-Kontingent. Open-Food-Facts-URLs speichern im Feld nur den Verweis. Anzahl Angebote allein beweist weder knappen Speicher noch freie Kapazität. Private Fotos, konkrete Gouda-Favoritendaten und deren Größen wurden nicht gelesen.

## Reproduktion ohne private Daten

Im Repo mit Node ausführen. Der öffentliche Schlüssel bleibt aus der Ausgabe ausgeschlossen; ausschließlich GET. Der Check entspricht dem Frontend-Zeitfenster, ergänzt um den expliziten Ausschluss privater Haushaltsdaten. Ein geänderter Bestand kann andere Zahlen ergeben.

```js
import fs from 'node:fs';
import crypto from 'node:crypto';
const config=fs.readFileSync(new URL('./src/shared/client.ts', `file://${process.cwd()}/`),'utf8');
const base=config.match(/https:\/\/[^`]+/)[0], key=config.match(/sb_publishable_[^`]+/)[0];
const query=new URLSearchParams({select:'id,store,origin,source_id,title,brand,quantity_text,price_cents,category,valid_from,valid_to,source_url',household_id:'is.null',valid_to:'gte.2026-11-27',valid_from:'lte.2026-11-29',order:'id',limit:'10000'});
const response=await fetch(base+'/rest/v1/offers?'+query,{headers:{apikey:key,Prefer:'count=exact'},signal:AbortSignal.timeout(25000)});
if(!response.ok) throw Error('HTTP '+response.status);
const raw=await response.text(), rows=JSON.parse(raw), today='2026-11-27';
if(rows.some(r=>r.household_id!=null))throw Error('Unexpected private row');
const count=(xs,fn)=>Object.fromEntries(xs.reduce((m,r)=>(m.set(fn(r),(m.get(fn(r))??0)+1),m),new Map()));
const groups=new Map();
for(const row of rows){const key=`${row.store}|${row.brand} ${row.title}`.toLocaleLowerCase('de-DE').replace(/\s+/g,' ').trim().slice(0,400);groups.set(key,[...(groups.get(key)??[]),row]);}
console.log(JSON.stringify({checked_utc:new Date().toISOString(),content_range:response.headers.get('content-range'),response_sha256:crypto.createHash('sha256').update(raw).digest('hex'),response_bytes:Buffer.byteLength(raw),rows:rows.length,by_store:count(rows,r=>r.store),by_category:count(rows,r=>r.store+' / '+r.category),valid_now:rows.filter(r=>r.valid_from<=today&&r.valid_to>=today).length,future_this_week:rows.filter(r=>r.valid_from>today).length,ui_product_keys:groups.size,extra_rows_same_ui_key:rows.length-groups.size,same_import_unique_key_extra:rows.length-new Set(rows.map(r=>[r.store,r.source_id,r.valid_from].join('|'))).size,source_url_counts:count(rows,r=>r.store+' / '+r.source_url),overlap_examples:[...groups.values()].filter(x=>x.length>1).map(x=>({store:x[0].store,title:x[0].title,source_ids:x.map(r=>r.source_id),periods:x.map(r=>[r.valid_from,r.valid_to,r.quantity_text,r.price_cents])}))},null,2));
```

## Offen

- Welche zwei konkreten Broschüren und welcher Zeitpunkt der Nutzerbeobachtung gemeint sind.
- Exakte Lebensmittelzahl und echte Produktdubletten nach Varianten/Packungsgrößen; Kategorien und Titel allein beweisen dies nicht.
- Aktuelle Kontobelegung und Kontotarif sowie Bildnutzungsrechte konkreter Angebotsquellen. Keine neue Anbieterfreigabe oder Bildlizenz aus öffentlichen URLs abgeleitet.
- Ob ein bestimmter gespeicherter Gouda-Favorit korrekt zu einem konkreten Angebot passt; Haushaltsdaten wurden bewusst nicht abgefragt. Dieser Bericht entscheidet keine Identitätsregel.
