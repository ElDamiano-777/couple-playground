begin;

-- Reviewed public listings for the weekend of 27–29 November 2026.
insert into together_private.public_date_events
  (occurrence_key, title, category, starts_at, closes_at, city, venue, price, description, source_url, rank)
values
  ('dueren:barock-im-kerzenschein:2026-11-29', 'Barockmusik im Kerzenschein', 'music', '2026-11-29 18:00+01', null,
   'Frauwüllesheim', 'St. Mariä Heimsuchung', '22,50 €', 'Kammermusik in einer kleinen gotischen Kirche.', 'https://www.dueren.de/kultur-tourismus/veranstaltungen/veranstaltungskalender/veranstaltung/barockmusik-im-kerzenschein', 1),
  ('dueren:weihnachtsmarkt:2026-w48', 'Dürener Weihnachtsmarkt', 'markets', '2026-11-27 11:00+01', '2026-11-29 21:00+01',
   'Düren', 'Marktplatz', 'Eintritt frei', 'Am Wochenende täglich von 11 bis 21 Uhr über den Marktplatz bummeln.', 'https://www.dueren.de/de/kultur-tourismus/veranstaltungen/maerkte/weihnachtsmarkt', 2),
  ('aachen:maria-stuart:2026-11-28', 'Maria Stuart', 'stage', '2026-11-28 19:00+01', null,
   'Aachen', 'Theater Aachen, Großes Haus', 'Preis beim Theater', 'Schillers Königinnen-Duell in der Inszenierung von Antigone Akgün.', 'https://www.theateraachen.de/de/produktionen/maria-stuart.html?ID_Vorstellung=1507', 3),
  ('dueren:dancetrip:2026-11-28', 'Dancetrip im KOMM', 'nightlife', '2026-11-28 21:00+01', null,
   'Düren', 'KOMM-Kulturzentrum', '6 € Abendkasse', 'Tanzen zu Rock und Alternative der 80er und 90er.', 'https://www.dueren.de/kultur-tourismus/veranstaltungen/veranstaltungskalender/veranstaltung/dancetrip-80er-23er-party', 4),
  ('juelich:repair-cafe:2026-11-28', 'Repair Café', 'making', '2026-11-28 10:00+01', null,
   'Jülich', 'Stadtbücherei', null, 'Mit Freiwilligen ein kaputtes Lieblingsstück reparieren. Ersatzteile können kostenpflichtig sein.', 'https://www.juelich.de/aktuelles?news=Alten_Dingen_wieder_neues_Leben_einhauchen_28_11_2026', 5),
  ('bonn:goldbrauner-glanz:2026-11-29', 'Vernissage Goldbrauner Glanz', 'art', '2026-11-29 18:00+01', null,
   'Bonn', 'Künstlerforum Bonn', 'Eintritt frei', 'Neun Künstlerinnen und Künstler zeigen Malerei, Fotografien und Objekte. Die Eröffnung begleitet eine Klarinettistin.', 'https://www.bonn.de/veranstaltungskalender/veranstaltungen/hauptkalender/extern/Vernissage-Goldbrauner-Glanz.php', 6),
  ('duesseldorf:makers-market:2026-w48', 'Makers Market', 'markets', '2026-11-28 11:00+01', '2026-11-29 18:00+01',
   'Düsseldorf', 'Areal Böhler, Halle am Wasserturm', 'Eintritt frei', 'Samstag und Sonntag von 11 bis 18 Uhr Keramik, Schmuck und Design lokaler Kreativer entdecken.', 'https://areal-boehler.de/makers-market/', 7),
  ('koeln:daphne-de-luxe:2026-11-27', 'Daphne de Luxe: Artgerecht', 'stage', '2026-11-27 20:00+01', null,
   'Köln', 'Rathaussaal Porz', '33,50 € im Vorverkauf', 'Kabarett und Comedy mit Daphne de Luxe.', 'https://www.stadt-koeln.de/leben-in-koeln/veranstaltungen/daten/39933/index.html', 8),
  ('euskirchen:weihnachtszeit-und-eisstock:2026-w48', 'Eisstockschießen am Gardebrunnen', 'outdoors', '2026-11-28 14:00+01', '2026-11-29 19:00+01',
   'Euskirchen', 'Platz am Gardebrunnen', null, 'Zwei Eisstockbahnen in der Innenstadt. Samstag 14 bis 21 Uhr, Sonntag 14 bis 19 Uhr.', 'https://www.euskirchen.de/leben-in-euskirchen/veranstaltungskalender/weihnachten-in-euskirchen/2026-11-27', 9),
  ('koeln:adventsmatinee-flora:2026-11-29', 'So klingt Köln im Advent', 'music', '2026-11-29 11:00+01', null,
   'Köln', 'Flora Köln', '27 €', 'Die Jugendbläser der Musikschule treffen auf das Posaunenquartett des Gürzenich-Orchesters.', 'https://www.stadt-koeln.de/leben-in-koeln/freizeit-natur-sport/veranstaltungskalender/matinee-konzert-so-klingt-koeln-im-advent', 10),
  ('dueren:kinderorchester-meilen:2026-11-28', '20 000 Meilen unter dem Meer', 'music', '2026-11-28 18:00+01', null,
   'Düren', 'Haus der Stadt', 'ab 6,50 €', 'Das Kinderorchester NRW spielt die Geschichte von Kapitän Nemo.', 'https://www.dueren.de/kultur-tourismus/veranstaltungen/veranstaltungskalender/veranstaltung/20-000-meilen-unter-dem-meer', 11);

commit;
