# Wealthior Radar Classic

Diese statische Web-App beantwortet zwei Fragen. Welche jungen Projekte finde ich mit welchem Ranking? Und was hat sich seit meiner ersten Beobachtung tatsächlich verändert?

## Schnellstart

Im Browser `public/classic/index.html` oder die einzelne HTML-Datei öffnen. Für einen lokalen Server im entpackten Projektordner `python3 -m http.server 8080 --bind 127.0.0.1 --directory public/classic` starten und [den Radar öffnen](http://127.0.0.1:8080/). Die Grundansicht braucht weder Installation noch Login, API-Key oder Netzwerk. Merkliste und lokale Importe gehören zum jeweiligen Browserprofil und Ursprung. Bei einer direkt geöffneten Datei kann der Browser die Speicherung einschränken.

1. In «Entdecken» einen Punkt wählen. Rechts stehen Projekte mit mehr Stars je Kalendertag seit Erstellung. Oben ist die Zahl der Forks pro 100 Stars höher. Bei grossen Punkten lohnt sich auch der Blick auf das Alter. Die Tabelle bietet eine Alternative für überlappende Positionen.
2. «Ränge» zeigt die jeweils zehn ersten Projekte der gefilterten Auswahl nach Gesamtzahl und Durchschnitt. Bei Gleichstand entscheidet der volle Repository-Name. Eine Verbindung steht für dasselbe Repository. «NEU» bedeutet, dass es nur rechts erscheint. Das ist ein Wechsel der Sortierung zum selben Zeitpunkt.
3. «Vergleichen» schlägt das Projekt mit der ähnlichsten Star-Zahl vor. Das zweite Projekt lässt sich über die Liste austauschen. «Grafik und Text» zeichnet ein PNG mit 1600 × 900 oder 1200 × 1500 Pixeln. Ein Deep Link aus dem eingebauten Datensatz enthält nur Projektnamen und setzt dieselben Zugriffsrechte voraus wie die Website.
4. Über das Lesezeichen ein Projekt speichern. Unter «Merkliste» lädt «Jetzt prüfen» einmalig die aktuellen öffentlichen Zähler auf GitHub. Die Differenz gilt gegenüber dem gespeicherten Stand. Ein Rückgang ist möglich. Bei Namenswechsel oder abweichender numerischer Repository-ID wird kein Vergleich erstellt. Einen Eintrag entfernen und erneut aus einer aktuellen Suche speichern, um einen neuen Ausgangspunkt zu setzen.
5. Die Suchmaske per Cmd+K oder Ctrl+K öffnen. «Lokal filtern» sucht auch in den Beschreibungen. «GitHub durchsuchen» sendet das Stichwort an die [GitHub-Repository-Suche](https://docs.github.com/en/rest/search/search#search-repositories). Eine Anfrage führt zu höchstens 50 Treffern mit denselben Alters- und Star-Grenzen, absteigend nach Stars. Es gibt keine automatische Aktualisierung und keine bezahlten Anfragen aus der Website.

## Herkunft und Berechnung

Die Ausgabe vom 19. Dezember 2026 enthält 100 unterschiedliche Projekte. Pro GitHub-Thema wurden die ersten 20 Repositories nach Gesamtzahl der Stars abgerufen. Themen sind `ai-agents`, `llm`, `developer-tools`, `react`, `self-hosted` und `automation`. Erstellt vom 20. September bis 16. Dezember 2026 inklusive, mindestens 20 Stars, öffentlich, kein Fork, nicht archiviert. Von 120 Treffern bleiben nach Zusammenführung identischer GitHub-IDs 100 übrig. Je ID gilt der erste gelesene Stand. Die sechs Abrufe sind zeitlich leicht versetzt. Die Auswahl bevorzugt populäre Projekte mit passenden Themen. Beschreibungen stammen von den Projekten oder sind kurze deutsche Zusammenfassungen.

Der Quotient `Stars / UTC-Kalendertage seit Erstellung` teilt einen Bestand durch eine Datumsdifferenz. Die zweite Kennzahl ist `100 × Forks / Stars`. Beide Achsen verwenden log(1 + Wert). Die gestrichelten Linien sind die Mediane vor den interaktiven Filtern. Positive Werte ab Median gehören zur oberen Kategorie. Die Merkliste referenziert die mitgelieferte Stichprobe. Eine GitHub-Suche hat eigene Mediane. Im X-Modus gilt die Schnittmenge mit vollständigen Importen. Unterschiedliche Stichtage im Direktvergleich werden ausgewiesen. Die Werte sagen nichts über die Echtheit von Stars, Produktionsnutzung, Sicherheit oder künftige Entwicklung aus.

### Neuen Stand erstellen

```sh
python3 -B scripts/snapshot.py "private/$(date -u +%F)"
node --test tests/*.cjs
python3 -B tests/collectors.py
python3 -B scripts/standalone.py Wealthior-Radar.html
```

`scripts/snapshot.py` benötigt Python 3.10+ und curl. Der Cache liegt ausserhalb von public/classic. Der Generator ersetzt `public/classic/current.js` erst nach sechs vollständigen Trefferlisten. Den vorherigen Stand zum Nachvollziehen externer Publikationen zusammen mit dem Quellcode archivieren. Einen unterbrochenen Abruf am selben UTC-Tag mit demselben Cache wiederholen. Neue Suchergebnisse lassen keine Rückschlüsse auf frühere Zähler zu.

## X im aktuellen Radar

«X + GitHub» zeigt einen optionalen Abrufplan für höchstens zwölf Projekte. Der erste Eintrag ist das gewählte Projekt, die restlichen sind nach Durchschnitt sortiert. Die CSV enthält je Projekt genau sieben vollständige UTC-Tage vor dem GitHub-Stichtag. Es zählt die URL-Suche ohne Reposts. Sie misst verlinkende Posts und erfasst keine vollständige Diskussion.

```sh
python3 Radar-X7.py --plan
python3 Radar-X7.py
```

Der erste Befehl prüft den Plan lokal. Erst beim zweiten Befehl nach START und verdeckter Token-Eingabe wird die X-API kontaktiert. Ein Zeitfenster pro Projekt, falls es noch nicht lokal gespeichert wurde. Den [aktuellen Tarif](https://docs.x.com/x-api/getting-started/pricing) und das Ausgabenlimit vorab prüfen. Das Token gehört ausschliesslich ins lokale Terminal. Die resultierende CSV im selben Datensatz über «X + GitHub» importieren. Exakt `repo,date,posts` als Kopfzeile verwenden. Jede Zeile enthält den Repository-Namen, das Datum im ISO-Format und eine nichtnegative ganze Zahl. Eine Lücke ist ein Fehler. Keine Importe mit fremden Projekten, fehlenden Tagen oder doppelten Zeilen.

## Zeitreise mit dem separaten Archiv

Die folgenden Hinweise betreffen ausschliesslich «Zeitreise». Diese Ansicht verwendet tägliche Star-Ereignisse, eine eigene historische Suche, ein separates X-Skript für 112 Tage und eine eigene Auswahl von Projekten.


## In einer Minute ausprobieren

1. Wechsle zu «Zeitreise». Das Archiv startet am 18. Mai 2025. «Archiv» bietet Zugriff auf weitere Datenquellen.
2. Wähle «AI Agents» und «7T». Klicke das Datum links neben der Zeitachse an und setze es auf den 23. März 2025. UI-TARS-desktop von bytedance verzeichnete in den letzten sieben Tagen 1’585 Star-Ereignisse gegenüber 85 in der Vorwoche.
3. Öffne einen Punkt. «Merken» speichert das Repository in diesem Browser. «PNG» erzeugt eine Karte zum Teilen. Die CSV-Schaltfläche exportiert die gesamte gefilterte Auswahl.
4. Drücke Play oder ziehe den Regler. Bei Überschneidungen kannst du hineinzoomen, die Karte verschieben oder ein Projekt direkt über die Tabelle aufrufen. Die beiden Ringe markieren das Projekt mit den meisten Stars und den ersten Top Mover.
5. Mit «Projekt suchen» oder Cmd+K beziehungsweise Ctrl+K durchsuchst du Projektnamen, Themen und redaktionelle Stichworte. «GitHub» im Suchdialog startet eine separate Onlinesuche. «EN» schaltet die Bedienoberfläche auf Englisch um.

## Welche Daten stecken darin?

* Das mitgelieferte Archiv enthält 100 im Voraus ausgewählte Projekte mit 346’223 WatchEvents an 112 Tagen vom 27. Januar bis 18. Mai 2025. Es stammt aus der vorherigen Wealthior-Studie. WatchEvents erfassen gesetzte Stars. Entfernte Stars werden nicht abgezogen. Umbenennungen und Lücken verzerren die Werte. Der Datensatz deckt eine feste Auswahl ab, kein globales Ranking. Die Zuordnung zu Themen ist redaktionell und kann sich überschneiden.
* Die Abfragen in data verwenden [GH Archive](https://www.gharchive.org/) via [ClickHouse](https://clickhouse.com/docs/get-started/sample-datasets/github). Für events.sql sind anstelle von {NAMES} die SQL-Strings aus der ersten Spalte von cohort.tsv einzusetzen. Alle Tabellendaten sind UTF-8, ohne Kopfzeile und durch Tabulatoren getrennt.
* Die separate Liste unter «Datenquellen» enthält zwölf Suchtreffer vom 18. Dezember 2026. Suchbegriff «AI agents», vom 28. August bis 17. Dezember 2026 erstellte öffentliche Repositories mit 1 bis 300 Stars, ohne Forks und archivierte Projekte, nach Stars absteigend. Die Suche kann unscharfe Treffer enthalten. Tageswerte waren beim Abruf mit HTTP 401 gesperrt. Die Liste dient lediglich zur Orientierung.
* Neue GitHub-Suchen laufen über die öffentliche REST-API. Bis zu zwölf Projekte mit 1 bis 300 aktuell verbliebenen Stars aus den letzten 112 abgeschlossenen UTC-Tagen werden geladen. Maximal 37 Aufrufe. Bei erfolgreicher Abfrage werden die Zeitstempel der heute noch vorhandenen Stars nach UTC-Tagen gruppiert. In der Zwischenzeit zurückgezogene Stars fehlen. Unvollständige Projekte werden übersprungen. Ein neues Projekt kann allein durch sein kurzes Alter stark wachsen. Die Auswahl enthält nur heute sichtbare Treffer und eignet sich nicht für eine rückwirkende Prognosestudie.
* Beim Wechsel zum Archiv beziehungsweise zur letzten Suche bleiben importierte X-Daten lokal dem jeweiligen Datensatz zugeordnet. Browserprofile, die private Website und die lokale Datei haben getrennte Speicher. Beim Öffnen als Datei kann der Browser dauerhafte Speicherung einschränken. Originale CSV und JSON aufbewahren.

## Wenn die öffentliche GitHub-Suche scheitert

Der Browser sendet keine Zugangsdaten. Bei einer Sperre kannst du auf deinem Mac im entpackten Projektordner den lokalen Abruf versuchen. Auch dieser Weg benötigt Netz und GitHub-Zugriff.

```sh
python3 scripts/github.py "AI agents"
```

Falls GitHub die anonyme Anfrage ablehnt, unterstützt das Skript optional eine verdeckte Eingabe eines eigenen GitHub-Tokens für öffentliche Leserechte. Dafür ist kein X-Token geeignet.

```sh
python3 scripts/github.py --auth "AI agents"
```

Importiere das erzeugte JSON unter «Datenquellen» mit «GitHub-JSON laden». Eine gespeicherte Suche enthält nur die Namen und die Tageszahlen. Bei Limits später erneut versuchen.

## X-Daten kontrolliert ergänzen

Die Website führt keine X-Anfragen aus. Es wurden keine Credits verbraucht und keine X-Werte mitgeliefert. Ein fehlender X-Wert ist unbekannt. Eine Null muss explizit gemessen worden sein.

1. Thema, Zeitraum und optional die Merkliste wählen. «X + GitHub» öffnet den Importdialog. Der Download wählt bis zu zwölf der gefilterten Projekte nach Star-Anzahl am Stichtag aus.
2. Wer die CSV schon hat, kann sie direkt einlesen. Andernfalls «Radar-X.py» herunterladen. Es handelt sich um ein eigenständiges Skript für Python ab 3.10 auf macOS oder Linux. Nichts in der Website erfordert einen Token.
3. Optional im Terminal in den Downloadordner wechseln und zuerst den Plan ohne Netz prüfen.

```sh
cd ~/Downloads
python3 Radar-X.py --plan
```

4. Nur für einen kostenpflichtigen Abruf zuerst Preis, Archivzugriff und Ausgabenlimit in deiner X-Konsole prüfen. Dann den separaten Befehl ausführen.

```sh
python3 Radar-X.py
```

5. Nach der lokalen Bestätigung mit START fragt das Skript verdeckt nach dem App Bearer Token. Er wird nicht gespeichert. Gib ihn ausschliesslich in deinem eigenen Terminal ein. Die erzeugte CSV im Radar importieren. Es genügt, das Skript bei einem Abbruch später unverändert erneut zu starten.

Das Skript fragt pro Projekt vier Blöcke mit je 28 Tagen beim [X Counts All Endpoint](https://docs.x.com/x-api/posts/get-count-of-all-posts) ab. Bei zwölf Projekten sind das 48 Aufrufe. Mit dem [Listenpreis](https://docs.x.com/x-api/getting-started/pricing) von 0,01 USD pro Aufruf ergibt das geschätzt 0,48 USD für einen vollständigen Lauf. Keine automatische Wiederholung. Jeder neue Lauf erfordert bei fehlenden Daten eine erneute Bestätigung. Die Anzahl der Versuche ist auf die bestätigte Zahl pro Lauf und auf insgesamt 420 pro unverändertem lokalem Journal beschränkt. Ein neues Journal oder eine andere Maschine setzt dieses lokale Limit zurück. Es ist kein kontoweites Ausgabenlimit. Cache und Journal liegen in ~/.wealthior-radar. Diese Dateien nicht veröffentlichen.

CSV-Kopfzeile und Werteformat

```csv
repo,date,posts
```

Ein vollständiger Repository-Name wie owner/project, das UTC-Datum als YYYY-MM-DD und eine nichtnegative ganze Zahl pro Tag. Keine doppelten Zeilen. Die «Vorlage» enthält leere Zellen zum Befüllen. Bei erneutem Import ersetzt ein Wert den betreffenden Tag. Nicht gelieferte ältere Werte bleiben erhalten. Falls nötig den Import zuerst entfernen. Zum Plotten muss mindestens ein vollständiger Zeitraum vorliegen. Tageswerte beruhen auf der URL-Suche ohne Reposts. Sie erfassen weder jede Erwähnung noch einzelne Personen. Eine Zuordnung kann durch geteilte Unterseiten oder die Suchsemantik verzerrt werden.

## Wie die Karte funktioniert

* Die tägliche Star-Rate des gewählten Fensters wird mit den unmittelbar vorangehenden verfügbaren Tagen verglichen. Die vorangehende Periode hat höchstens dieselbe Länge. Mindestens sieben Tage Vorgeschichte sind erforderlich. Bei 90 Tagen gibt es im Archiv höchstens 22 Vergleichstage. Der Detaildialog zeigt die tatsächlichen Längen. Das Diagramm vergleicht Raten. Bei einer leeren Vorperiode wird ein positiver Wert als «Neu» angezeigt.
* Rechts liegen steigende Raten. Die Darstellung ist nicht linear. Für die Position wird (Stars + 1) durch (erwartete Stars + 1) geteilt und mit Logarithmus und tanh gestaucht. Die Prozentangabe ist unbereinigt. Die obere Hälfte beginnt bei fünf GitHub-Ereignissen pro Tag, im X-Modus bei einem verlinkenden Post pro Tag. Diese fixen, veränderbaren Annahmen in core.js sind keine trainierten Schwellenwerte.
* Unten rechts liegen im X-Modus Projekte mit steigender GitHub-Aktivität und wenigen X-Links. Die Begriffe «Hidden Gems», «Hype» und «Breakouts» bezeichnen Quadranten. Sie erlauben keine Aussagen über die Qualität, künftige Verbreitung oder tatsächliche Nutzung eines Projekts. Die Ansicht trifft keine Vorhersage.
* Der Radar beschränkt Top Movers im Archiv auf positives Wachstum mit mindestens 20 Ereignissen im aktuellen Zeitraum und 10 im normierten Vergleich. Bei neuen GitHub-Projekten gelten 2 und 1. Kleine Ausgangszahlen können hohe Prozentwerte erzeugen.

## Entwicklung

Das statische Frontend benötigt keine Build-Tools. Nach Änderungen der Daten oder der Python-Vorlagen zuerst die eingebetteten Daten aktualisieren. Die Tests laufen lokal mit Python ab 3.10 auf macOS oder Linux und Node ab 20. Geprüft werden unter anderem die Tagesgrenzen, leere Zeitfenster, alle vier Quadranten, fehlende X-Tage, CSV-Validierung und die lokale Abrufbegrenzung. Bezahlte Aufrufe sind kein Teil der Tests.

```sh
python3 -B scripts/prepare.py
node --test tests/*.cjs
python3 -B tests/collectors.py
python3 -B scripts/standalone.py Wealthior-Radar.html
```

Für das Hosting den Inhalt von public/classic als statische Website bereitstellen. Sämtliche Schriften sind lokal eingebettet. Die OFL-Lizenzen liegen im Ordner public/classic/fonts. Exportierte Dateien, Zugangsdaten und lokale Cachedateien gehören nicht ins Hosting.
