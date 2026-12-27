Titel: Tag 4: CAS Smart Service Engineering – Modul A: Data-Specific Service Design
Untertitel: Lukas Schweiger Ph.D. · ZHAW School of Engineering · BI Case Manufacturing
Datum: [Datum eintragen]
Zeit: 09.00 – 14.15 Uhr
Ort: Winterthur / Zürich
Themenbereich: BI Case Manufacturing: Servitization, CRISP-DM / CRISP-ML(Q), Live-Sensorik & Predictive Maintenance
Kursleitung: Lukas Schweiger Ph.D.
Kennen: Servitization-Stufen (Base / Intermediate / Advanced nach Baines & Lightfoot), Smart Product Stack (Ebene 1–5), CRISP-DM & CRISP-ML(Q), Edge-AI-Sensorik
Verstehen: Warum Risikotransfer verlässliche Daten verlangt, weshalb 1h-Cloud-Mittelwerte Stösse verpassen, wie Rolling Windows / Labeling / chronologische Splits & CHF-Servicekosten (P&L) das ML-Modell prägen
Anwenden: Live-Sensordaten am Lüfter-Teststand erfassen & kalibrieren (Arduino Nano 33 BLE Sense Rev2 / Emulator), Predictive-Maintenance-Pipeline im Browser (Pyodide + scikit-learn) auf der 100-Maschinen-Flotte evaluieren
Material: GitHub Pages Live-Plattform · Arduino Nano 33 BLE Sense Rev2 (ABX00069) + Micro-USB-Datenkabel · Deltaco FT-532 Lüfter + Binder-Clip & A5-Karton (oder Benchtop-Props: Magnet/Smartphone, Foam-Pad) · Speaker Notes (Tablet / A4) · Optional: Take-Home Google Colab Backup

---

## 09.00 – 09.10 | Block 0 – Begrüssung, Agenda & Tagesziele (00 / Einstieg)

### 1 · Vorstellung — Lukas Schweiger Ph.D. (`vorstellung`)
- **Klick:** Live-Plattform in Chrome/Edge öffnen (`P` schaltet in den Präsentationsmodus) und kurz der Linie *Vom Stahl zu den Daten* folgen:
  1. *Physische Technik:* Konstrukteur EFZ (Lehre bei Rheinmetall Air Defence) → BSc & Praktikum bei Bircher Reglomat AG (Sensorik & Automatisierung).
  2. *Industrie & Service:* Burckhardt Compression im letzten BSc-Semester sowie zwischen Bachelor und Master (Kompressoren & Service, wenn Stillstand Millionen kostet) → MSc & Migros-Genossenschafts-Bund während des Masters (Technik trifft Business/P&L).
  3. *Daten & Smart Services:* Ph.D. Smart Industry & ZHAW (Digital Twins) → Roche Diagnostics (regulierte MedTech-Praxis).
- **Kernbotschaft:** Der eigene Werdegang spiegelt exakt den Tagesbogen: physische Maschine → Service-Geschäftsmodell → datenbasierte Entscheidungen (abgerundet über die 4 persönlichen Fotos).
- **Brücke:** Kurze Vorstellungsrunde bzw. Erwartungsabfrage im Plenum, bevor der Blick auf Tagesagenda und Lernziele geht.

### 2 · Agenda — Tagesagenda (09.00 – 14.15 Uhr) (`agenda`)
- **Klick:** Die Agenda gliedert den Tag in drei Blöcke (*Strategie & Business Case* → *Live-Sensorik & ML-Pipeline* → *Service-Ökonomie & Betrieb*) inkl. Kurzpausen (je 10 Min.) und Mittagspause (12.40 – 13.30). Jede Zeile ist anklickbar und springt direkt zum jeweiligen Block (im Scroll- und Präsentationsmodus).
- **Kernbotschaft:** Roter Faden des Halbtages: Zuerst *Warum* (Servitization & Business Case bei 0 Daten), dann *Live-Sensorik & ML* (Lüfter-Teststand → 100-Maschinen-Flotte → Rolling Windows / Splits), schliesslich *CHF-Servicekosten & Digital Twin*.

### 3 · Tagesziele — Aufsteigende Themen-Treppe (`tagesziele`)
- **Klick:** Die aufsteigende Treppe von links nach rechts durchgehen:
  1. *01 · Fundament — Servitization & Business Case (Kennen):* Produktverkauf vs. Output-as-a-Service, Risikotransfer & SLA-KPIs als Auslöser für Sensorbedarf (inkl. Servitization-Stufen nach Baines & Lightfoot, Smart Product Stack Ebene 1–5 sowie CRISP-DM / CRISP-ML(Q)).
  2. *02 · Brücke — Sensorik & ML-Pipeline (Verstehen):* Vom Rohsignal zu FFT-/Zeit-Features, warum 1h-Cloud-Mittelwerte kurze Stösse verpassen, plus Datenqualität, Labeling, Drift & Failure-Modes (Lager, Druck, Temperatur).
  3. *03 · Zielbild — Service-Ökonomie & Twin (Anwenden):* Vom technischen F1-Score zur CHF-Cost-Matrix & Service-P&L (Predictive Pricing, Fehlalarm-Steuerung) sowie Abgrenzung ML vs. Digital Twin anhand von Live-Sensorik (Arduino Nano 33 BLE Sense Rev2 / Emulator) und In-Browser-Python-Pipeline.
- **Kernbotschaft:** Jeder Themenblock baut direkt auf dem vorherigen auf: Vertragsrisiko verlangt verlässliche Felddaten, Physik liefert die Signale fürs Modell, und erst die CHF-Service-P&L entscheidet über den sinnvollen Betrieb.
- **Brücke:** Kurzer Hinweis für Studierende, dass alle interaktiven Werkzeuge direkt im Browser laufen — ohne eigene Installation oder Cloud-Login.

## 09.10 – 09.55 | Block 1 – Einführung: Servitization (01 / Servitization)

### 4 · Was? — Was ist Servitization? (`was-ist-servitization`)
- **Kernbotschaft:** Vom einmaligen Produktverkauf (*Wir verkaufen Produkte*) zur laufenden Leistungserbringung (*Wir verkaufen Leistung*).
- **Klick:** Schrittweise *Added Value → Servitization → Total Shift* erklären; klarstellen, dass klassischer After-Sales erst der Anfang ist.

### 5 · Wieso? — Warum setzen Hersteller auf Servitization? (`warum-servitization`)
- **Kernbotschaft:** Vier Treiber greifen ineinander: Wirtschaftlich (höhere Marge, planbare Erlöse), Technologisch (IoT/Edge als Enabler), Wissen (Zugang zu Felddaten) und Markt/Ökologie (Kundenbindung & Kreislaufwirtschaft).
- **Frage:** Welcher der vier Treiber ist in Ihrem eigenen Unternehmen aktuell der stärkste Auslöser – und welcher bremst am meisten?

### 6 · Praxisbeispiele — Wie sieht Servitization in der Praxis aus? (`praxisbeispiele`)
- **Klick:** *Rolls-Royce* (*Power-by-the-Hour*, kein Eigentumswechsel, aber Engine Health Monitoring), *Xerox 914* (Pay-per-Copy schon 1959 ab Tag 1 als Markteintritt), *Hilti* (fixe Monatsrate statt Pay-per-Use) oder *Philips* (*Pay-per-Lux* / Schiphol).
- **Kernbotschaft:** Egal ob Flugzeugtriebwerk oder Lampe – ohne verlässliche *Messung* der Leistung am Produkt funktioniert kein Servicevertrag. *Daten sind der Enabler.*

### 7 · Fokus Schweiz — Servitization in der Schweiz (`fokus-schweiz`)
- **Klick:** 3–4 Pins live auf der Schweizer Karte öffnen statt alle 12 vorzulesen:
  - *Elite SA* (Aubonne, VD): *Pay-per-Night* ab ~CHF 0.50/Nacht; **Cashflow-Cue:** «Fish-Modell» (erst eigene Bilanz/CAPEX, später laufender Rückfluss).
  - *TRUMPF Schweiz* (Grüsch, GR): *Pay-per-Part*; **Off-Balance-Sheet-Cue:** *Munich Re* finanziert die Anlage als Risikopartner, *relayr* liefert die IoT-Daten.
  - *Burckhardt Compression* (Winterthur, ZH): *UP! Detect* erkennt ~90 % kritischer Anomalien über Hochfrequenz-Vibration + KI.
  - *PB Swiss Tools* (Wasen i.E., BE): NFC im *DigiTorque* zeigt, dass Servitization nicht erst bei Millionen-Anlagen beginnt.
- **Frage:** Wie überbrückt ein Schweizer KMU ohne Grossbank oder Rückversicherer im Rücken das Cashflow-Tal beim Wechsel auf *Pay-per-Use*?

### 8 · Service-Stufen — Servitization der Industrie (`service-stufen`)
- **Klick:** Erst Grundgrafik entlang *Services für das Produkt ↔ Services für den Kunden* erklären, dann `Beispiele einblenden` klicken und Deep Dive *Intermediate* & *Advanced* öffnen (zeigt jeweils den Unterschied zur Vorstufe: *Versprechen*, *Risiko*, *Daten*).
- **Kernbotschaft:** *Base* = Produkt & Teile (Risiko beim Kunden); *Intermediate* = Zustand aktiv halten (geteilte Verantwortung über Wartungsqualität); *Advanced* = garantierte Verfügbarkeit/Output (Betriebs- & Ausfallrisiko beim Anbieter/SPV).
- **Brücke:** **Brücke zum Tages-Case:** Mit jeder Stufe wandert mehr Risiko zum Anbieter – ab *Intermediate* werden verlässliche Sensorik (*Edge AI*) und Datenanalyse (*CRISP-DM*) entscheidend.
- **Frage:** Warum trifft ein fehlgeschlagener Sensor oder ein falsches ML-Modell bei *Advanced Services* direkt die eigene Erfolgsrechnung (P&L)?

## 09.55 – 10.05 | Pause

## 10.05 – 10.50 | Block 2 – Datennutzung im Industriellen Service & Business Understanding (02 / Datennutzung & Business)

### 9 · Stakeholder — Value Proposition Personas & Zielkonflikte (`stakeholder`)
- **Klick:** Per **Pfeiltasten (`→`/`←`) oder Logitech Presenter** der Reihe nach auf **Anna Lage** (*Werksleiterin Kunde · Anlage*), **Walter Oerker** (*Servicetechniker KMU · Worker*) und **Martin Arge** (*Geschäftsführer P&L KMU · Marge*) fokussieren (oder direkt über Karte/Polygon hovern); per Klick öffnet sich das **Value Proposition Canvas Customer Profile** (*Customer Jobs · Pains · Gains* nach Osterwalder et al., 2014) (`←`/`→`, `✕ Übersicht` oder `Esc`).
- **Kernbotschaft:** Service Engineering startet beim **Customer Profile** (Jobs, Pains, Gains) aller Beteiligten rund um den realen *Deltaco FT-532*: Die 5-Achsen-Spider-Map zeigt zugleich **Gemeinsamkeiten** (*Anna Lage* und *Walter Oerker* brauchen beide *Vorlaufzeit & Planbarkeit*) und **Zielkonflikte** (*Verfügbarkeit 5/5* vs. *wenig Fehlalarme 5/5* vs. *Service-Marge 5/5*). Ohne abgestimmte Zielmetrik optimiert das spätere Datenprojekt an den Bedürfnissen vorbei.
- **Brücke:** Um diese Jobs, Pains und Gains sauber in ein datengetriebenes Service-Projekt zu übersetzen, nutzen wir CRISP-DM & CRISP-ML(Q) als Prozess-Backbone (nächste Folie).
- **Frage:** Welche *Gains* zählen für Walter Oerker (*First-Time-Fix*, *wenig Blindfahrten*) im Vergleich zu Anna Lage (*Null Ausfallstunden*) und Martin Arge (*Netto-Service-Marge in CHF*)?

### 10 · CRISP-DM & ML(Q) — Struktur-Backbone für den Datenprozess (`crisp-dm-ml-q`)
- **Klick:** Beliebige der 6 Phasen oder die Schleife *Monitoring & Drift* im Kreis anklicken, um den Vollbild-Deep-Dive (*Kernaufgabe*, *Qualitätssicherung CRISP-ML(Q)*, *Artefakt/Risiko* & *Bezug im Tages-Case*) zu öffnen (`←`/`→`, `✕ Übersicht` oder `Esc`).
- **Kernbotschaft:** CRISP-DM (Wirth & Hipp, 2000) strukturiert jeden Datenprozess iterativ zwischen Fachproblem, Daten und Modell; CRISP-ML(Q) (Studer et al., 2021) ergänzt verbindliche Quality Gates in jeder Phase sowie laufendes Drift-Monitoring nach dem Deployment.
- **Brücke:** Mit den geklärten Stakeholder-Profilen (Folie 9) und diesem 6-Phasen-Backbone steigen wir direkt in Phase 1 (*Business Understanding*) am konkreten Ventilatoren-Case ein.

### 11 · Business Case — Problemraum Ventilatoren-KMU (`business-case`)
- **Klick:** Beliebigen isometrischen Pol (`01 · Zu spät · Reaktiv`, `02 · Blindflug-Lücke`, `03 · Zu oft · Pauschal`) anklicken, um den Vollbild-Deep-Dive (`←`/`→`, `✕ Übersicht` oder `Esc`) zu öffnen.
- **Kernbotschaft:** Wir starten bewusst rein im **Problemraum** bei **0 Felddaten**: Das Schweizer Industrie-Ventilatoren-KMU will vom Einmalverkauf (*Base*) auf garantierte Verfügbarkeit (*Intermediate/Advanced*) wechseln — doch ohne Zustands-Sichtbarkeit klemmt das Unternehmen zwischen teurem Notfall-Stillstand/SLA-Pönale (`1× CHF +++`, *zu spät*) und margenfressenden Pauschalbesuchen (`4× Besuch Q1–Q4`, *zu oft*).
- **Brücke:** Als Nächstes ordnen wir auf Folie 12 die Wartungslogik von *Reactive* bis *Predictive* ein, bevor wir ab Block 03 die zweistufige Lösung (1-Geräte-Pilot am Prüfstand → 100-Maschinen-Flotte) aufbauen. Jeder physische Fehler vom Vormittag taucht am Nachmittag im Flotten-Datensatz wieder auf.

### 12 · Wartung — Maintenance Strategien (`wartung`)
- **Klick:** Im Presentation Mode startet die P-F-Kurve leer bei **Stufe `0/4`** (nur *Deltaco FT-532* + Zustandskurve) und baut die Komplexitätsstufen **`1 → 2 → 3 → 4`** (`Reactive` → `Preventive` → `Condition-based` → `Predictive`) mit jedem Klick / `→` nacheinander auf (im Normalmodus standardmässig vollständig sichtbar; wenn unter `4/4`, baut auch ein Klick ins leere Diagramm die nächste Stufe auf). Klick auf eine beliebige Plakette (`1`–`4`) öffnet den Vollbild-Deep-Dive inklusive **5. Tab `Praxis-Nuance` (`Opportunistic & nicht-ideal`)**.
- **Kernbotschaft:** Höhere technische Komplexität (`1 → 4`) und höherer Datenbedarf verlängern direkt die nutzbare Vorlaufzeit (`F → P`) — genau diese Vorlaufzeit entscheidet, ob der Field Service noch reagieren kann, ohne dass Blindfahrten oder Pönalen die Marge fressen.
- **Brücke:** Ab *Intermediate/Advanced Service* genügt kein starres Zeitintervall mehr – der Wechsel auf Condition/Predictive entscheidet über Kosten und Marge. Damit stehen Ziel und Wartungslogik fest → Pause → ab Block 03 klären wir, welche Sensorsignale am realen *Deltaco FT-532* Punkt `P` tatsächlich sichtbar machen.

## 10.50 – 11.00 | Pause

## 11.00 – 11.45 | Block 3 – Data Understanding: Live-Sensorik → Flotte (03 / Data Understanding)

### 13 · Smart Product Stack — 3 Leitfragen (`smart-product-stack`)
- **Kernbotschaft:** Der isometrische Smart Product Stack (Fleisch et al., 2015) trennt die *Physische Welt* (Ebene 1 Deltaco FT-532 & Ebene 2 Sensorik/Aktorik) über die IoT-Schnittstelle von der *Digitalen Welt* (Ebene 3–5 inkl. Service-Rückkopplung). Start bei 0 Daten bedeutet, zuerst gemeinsam drei allgemeine Leitfragen zu diskutieren — noch ohne vorgefertigte Antworten: (1) *Welche Daten sollen erfasst werden?* (Zustand, Nutzung, Kontext, Events), (2) *Wie können Daten erfasst & gespeichert werden?*, (3) *Welche Qualitätsprobleme können auftreten?* — inklusive der klaren Gegenüberstellung von automatischen **Sensordaten** (`NaN`, `Drift`, `Spike`, `Jitter`) und manuellen **menschlichen Eingaben** (`Tippfehler/Freitext`, `falsche Labels`, `verspätete Logs`, `nicht erfasste Reparaturen`).
- **Klick:** Die 3 Leitfragen zunächst offen im Plenum besprechen; erst danach per Klick auf die jeweilige Fragekarte die generischen Mini-Diagramme einblenden (die übrigen Fragen werden automatisch kompakt). Bei Rückfragen öffnet ein Klick auf einzelne isometrische Ebenen (1–5) den Deep Dive mit dem konkreten Lüfter-Bezug.
- **Brücke:** Bei Frage 2 («Wie erfassen & speichern?») stossen wir sofort auf ein klassisches IoT-Dilemma: Abtastfrequenz vs. Datenmenge.

### 14 · Abtastfrequenz — Edge vs. Cloud (`abtastfrequenz`)
- **Kernbotschaft:** Warum analysiert *Ebene 4* nahe am Sensor? Die 2-Zeilen-Matrix stellt **SIGNAL** und **NETZ** über drei Architekturen gegenüber: *1h-Ø Cloud* spart zwar Bandbreite (`240 KB/d`), verschluckt aber einen kurzen `0.62 g`-Stoss unter der `0.35 g`-Schwelle (`✕ 0.07 g` Blindspot); *10 kHz Roh* erfasst zwar jeden Peak, sprengt bei 100 Maschinen mit `1.7 TB/d` Netz, Firewall und Marge (`✕ Datenflut`); *Hybrid (250 Hz)* berechnet Spitzenwerte & Z-Scores lokal am Edge und sendet nur kompakte Events (`15 MB/d`, `✓ Optimum`).
- **Klick:** Die Slide startet dynamisch im ruhigen `Normal`-Betrieb (`0.05 g` live). Ein **zweiter Klick** (im Presentation Mode `→`/Klicker, im Normalmodus Klick auf freien Bereich oder zweiter Klick auf Tab `14 · Abtastfrequenz`) löst nach **0.4 s** den `0.62 g`-Stoss aus, der sichtbar einläuft und dauerhaft zur Diskussion eingerastet bleibt (`✕ 0.07 g` vs. `✓ 0.62 g`). Klick auf eine Spalte stellt sie frei; `←` im Presentation Mode (oder erneuter Tab-Klick) setzt zurück auf `Normal`.
- **Brücke:** Wie sieht genau diese Sensorik konkret auf unserem Lüfter-Prüfstand aus?

### 15 · Pilot-Sensorik — 5 Sensoren & 4 Lüfter-Fehlerbilder (`pilot-sensorik`)
- **Kernbotschaft:** Das direkt am Motorgehäuse des Deltaco FT-532 montierte `ABX00069`-Board erfasst 5 komplementäre Modalitäten (`BMI270` Vibration/Gyro, `LPS22HB` Luftdruck, `BMM150` Magnetfluss als nicht-invasiver Strom-Proxy, `HS3003` Temperatur/Feuchte, `MP34DT06JTR` Akustik) und macht Unwucht (`F1`), Luftstau (`F2`), loses Fundament (`F3`) und Überlast (`F4`) visuell anhand ihrer physikalischen Signal- & `|Z|`-Signatur unterscheidbar (`SOFORT` vs. `TRÄGE`).
- **Klick:** Über `F1`–`F4` (Plaketten oder pulsierende Hotspots am Lüfter) bzw. einzelne Sensor-Zeilen fahren (Hover-Vorschau) oder klicken zum Fixieren: Sparklines und `|Z|`-Balken (`3σ`-Linie) zeigen direkt, warum z. B. bei `F4 · ÜBERLAST` das Magnetfeld (`SOFORT`, `4.6 σ`) deutlich vor der Temperatur (`TRÄGE`, `2.9 σ`) warnt. Danach ins **Live-Cockpit** direkt darunter wechseln: Baseline mit `'C'` kalibrieren und Störungen live provozieren.
- **Brücke:** Nach der Pause oder nach erfolgreichem Pilot folgt der Zeitsprung um +12 Monate auf 100 Geräte im Feld.

### 16 · Flotten-Zeitsprung — +12 Monate: 100-Maschinen-Flotte (`flotten-zeitsprung`)
- **Kernbotschaft:** Zeitsprung nach erfolgreichem Pilot: 100 Ventilatoren im Feld liefern über Monate fünf verknüpfte Tabellen aus zwei Herkunftswelten — **Sensorik automatisch (`ABX00069`)** (`telemetry.csv`, `errors.csv`) vs. **Mensch manuell (Service & IT)** (`failures.csv`, `maintenance.csv`, `machines.csv`). Die 10×10-Ventilator-Flottenwand macht die realen Hürden sofort sichtbar: extremes Klassen-Ungleichgewicht (`99.7 % Normal · nur 0.3 % Ausfälle`), der Skalenfaktor `10⁶×` (`950 hPa` vs. `0.0006 g`) samt `NaN`-Funklücken, automatische Schwellwert-Warnungen (nur ein Feature, z. B. kurzes `E_TEMP_HI`, kein Ausfall-Label), Standort-/Alters-Kontext (*warme Backstube* vs. *Kühlzone*) sowie manuell mit Tagen **Zeitverzug (`+3d`)** im ERP nachgetragene Wartungslogs (*Filterreinigung* / *Lager-Tausch* → abrupt sinkende Temperatur/Druck und damit Data-Leakage-Gefahr in Section 04).
- **Klick:** Rechts über die fünf Tabellenzeilen fahren oder klicken, um links die 10×10-Ventilatorwand live umzuschalten (Standard `failures.csv` → `0.3 % Labels`; unter `telemetry.csv` erscheint unten direkt der `10⁶×`-Skalenbalken).
- **Brücke:** Mit den 5 Flotten-Tabellen starten wir am Nachmittag in Section 04 (*Data Preparation*): Time Windows, sauberes Labeling und gruppenbasierter Train/Test-Split.

### Live-Lab — Arduino & Emulator Sensor-Cockpit (Data Understanding)
- **Klick:** Board via *USB Serial* oder *BLE* verbinden (alternativ *Virtual Emulator* nutzen), `'C'` für Baseline-Kalibrierung auslösen (blaue LED) und Fehlerbilder live testen (Unwucht / Klopfen, Luftstrom-Blockade / Blasen, Magnet/Last-Proxy), optional als CSV exportieren.
- **Brücke:** Mit den aufgezeichneten Live-Frames im Rücken wechseln wir in die strukturierte Datenvorbereitung und Modellierung auf der 100-Maschinen-Flotte.

## 11.45 – 11.55 | Pause

## 11.55 – 12.40 | Block 4 – Data Preparation & Modeling (04 / Data Prep & Modeling)

### 17 · Time Windows — Rolling vs. Tumbling Windows (`time-windows`)
- **Klick:** Rechts über *Mean / Median*, *Range*, *Std Dev / Variance* und *Kurtosis / Skewness* fahren oder klicken; oben links zwischen `Rolling` (gleitend) und `Tumbling` (Block) umschalten und direkt in der SVG-Zeitreihe auf einen anderen Zeitabschnitt (`t₁–t₁₂`) klicken.
- **Kernbotschaft:** Einzelne Messpunkte zeigen keine Dynamik. Im Stoss-Fenster `t₅–t₈` bleibt der Mittelwert (`0.24 g`) unter der `0.35 g`-Schwelle, während **Range (`0.53 g`)**, **Std Dev (`0.26 g`)** und **Kurtosis (`2.33 κ`)** den mechanischen Impuls klar sichtbar machen.

### 18 · Labeling — Labeling Strategy der Zielvariable (`labeling`)
- **Klick:** Die vier Folder-Tabs (`01 · Binary`, `02 · Multiclass`, `03 · RUL`, `04 · Time-Buckets`) schalten direkt zwischen den Zielvariablen um (`Klick` in die Grafik oder `→`/`←` im Presentation Mode schaltet `01 → 04`). Das **Aufwands-Meter** (`■□□□` → `■■■■`) zeigt die steigende Komplexität; **`⚠ Praxis-Realität: Mensch-Fehler`** blendet direkt auf der Zeitachse typische Fehleinträge aus dem Service-Log ein.
- **Kernbotschaft:** Ein Label erst im Ausfallmoment (`0 h`, `✕ Zu spät!`) nützt dem Service nichts — und der Punkt **`F` stammt vom Menschen (`Mensch / Log`)**: *Binary* prüft das Vorlauf-Fenster (`4 h`), leidet aber bei `+2 h` ERP-Verzug; *Multiclass* liefert zwar das Ersatzteil, scheitert in der Praxis oft an «Sonstiges» oder falschen Fehlercodes (→ `2. Anfahrt!`); *RUL* benötigt echte Run-to-Failure-Läufe (präventive Wartung zensiert die Daten); *Time-Buckets* fangen `±1 h` Unschärfe deutlich robuster auf.

### 19 · Train/Test Split — Zeitreihen-Split & Data Leakage (`train-test-split`)
- **Klick:** Eine der beiden Matrix-Spalten anklicken (`Random Split` vs. `Chronologisch + Gap`), um den Vergleich freizustellen.
- **Kernbotschaft:** Zufälliges Mischen lässt überlappende Rolling-Windows aus der Zukunft in das Training spicken (`0.99` im Labor vs. Absturz auf `0.61` im Feld). Ein chronologischer Split mit **Purged Gap ≥ W** sowie sauberer Trennung nach `machine_id` bildet ein zentrales CRISP-ML(Q)-Quality-Gate.

### 20 · ML-Methoden — Überblick & Bagging vs. Boosting (`ml-methoden`)
- **Klick:** Im Presentation Mode baut `→` (oder ein Klick auf die 3-Spalten-Bühne / die oberen Schritt-Pills) den Vergleich auf einer Ebene durch **5 Schritte** auf: **01 · Modelle** (`1` vs. `N Learners`) → **02 · Daten** (voll vs. Bootstrap vs. Fehler-gewichtet) → **03 · Training** (1 Durchlauf vs. parallel vs. sequentiell) → **04 · Bewerten** (`train & keep` vs. `train & evaluate` mit `keep?`-Raute) → **05 · Vorhersage** (`e` vs. `(1/N) Σ eᵢ` vs. `Σ wᵢ · eᵢ`).
- **Kernbotschaft:** Auf den *Unsupervised*-Pilot (Slide 15, ohne Labels) folgt auf der 100-Maschinen-Flotte *Supervised Learning* mit `F1–F4`-Labels: **Bagging (`Random Forest`)** mittelt parallele Bootstrap-Bäume gleichmässig (↓ Varianz), während **Boosting (`Gradient Boosting`)** schwer klassifizierbare Punkte höher gewichtet, jeden Baum bewertet und gewichtete Fehler sequentiell nachlernt (↓ Bias).

### Live-Lab — In-Browser Python Lab (Data Prep & Modeling)
- **Klick:** Studierende führen die Python-Zellen direkt im Browser (`Pyodide`) aus (aktuell Live-`df`-Verifikation, im Ausbau auf 100-Maschinen-Flotte + `scikit-learn` Vergleich von Decision Tree, Random Forest und Gradient Boosting; Take-Home-Colab als Backup).

## 12.40 – 13.30 | Mittagspause

## 13.30 – 14.15 | Block 5 – Evaluation, Service-Ökonomie & Deployment (05 / Evaluation & Deployment)

### 21 · Confusion Matrix — Schwelle τ, Fehlerarten & Metriken (`confusion-matrix`)
- **Klick:** Im **Presentation Mode** startet die Slide bewusst reduziert mit **nur der 2×2-Confusion-Matrix** (`Step 0`; auf der normalen Webseite ist direkt alles sichtbar). **1 Klick** auf die Matrix (oder `→`) blendet die **Score-Verteilung der 100 Ventilatoren (`τ`)** und die **4 Metrik-Kacheln** ein (`←` klappt zurück). Danach `τ` im Diagramm ziehen (oder `PdM` → `Balance` → `Kein Alarm`) und über **Accuracy / Recall / Precision / F1** fahren/klicken, um die beteiligten Felder live in Matrix und Score-Plot hervorzuheben.
- **Kernbotschaft:** Weil sich normale Spitzenlasten und frühe Defekte im Score-Bereich `0.35–0.70` überlappen, trennt kein Schwellwert fehlerfrei: Tieferes `τ` rettet verpasste Ausfälle (`FN → TP`), erzeugt aber mehr Fehlalarme (`TN → FP`). Bei `Kein Alarm` (`τ = 0.95`) zeigt sich sofort die **Accuracy-Falle** (`90 %` Accuracy bei `0 %` Recall).
- **Brücke:** Welche Schwelle `τ` betriebswirtschaftlich optimal ist, klärt Slide 22 (*Service-Ökonomie*) über echte Franken-Preise pro Zelle.

### 22 · Service-Ökonomie — Pareto-Front & Service-P&L (`service-oekonomie`)
- **Klick:** Oben links schrittweise **Base → Intermediate → Advanced** umschalten (direkte Brücke zu Slide 8) und beobachten, wie sich die **Iso-Kosten-Tangente** flacher neigt und der optimale Betriebspunkt entlang der **Pareto-Front** wandert (`τ = 0.55` → `0.40` → `0.30`). Einzelne Punkte auf der Pareto-Front anklicken oder `FP`/`FN`-Preise direkt in der 2×2-Matrix anpassen (`−/+`).
- **Kernbotschaft:** Auf der Pareto-Front stehen sich zwei Stakeholder-Pains gegenüber: **Fehlalarme (`FP`, Walter Oerkers Anfahrtsaufwand)** und **verpasste Ausfälle (`FN`, Anna Lages Stillstand-Pain)**. Gemäss *Meierhofer, Pascher & Wulf (2024)* (*The Value of Solving Pains*) quantifiziert der **Alleviation Factor `ω` (`= Recall`)**, welcher Anteil des potenziellen Ausfall-Schadens (`CHF 85'000/Mt.`) tatsächlich gelöst wird (`VC = ω · VC_pot`). Erst das Geschäftsmodell bestimmt die Steigung der Iso-Kosten-Tangente: Bei *Base* decken sich ML-F1-Optimum (`τ = 0.55`) und CHF-Optimum; bei *Advanced SLA* spart `τ = 0.30` rund **CHF 13'350/Mt. (−43 %)** gegenüber dem reinen F1-Optimum.
- **Brücke:** **Kreis zurück zu Slide 8 (*Service-Stufen*) & Slide 9 (*Osterwalder VPC*):** Aus qualitativen Stakeholder-Pains wird eine messbare Service-P&L — und auf Slide 23 schliesst der *Digital Twin* mit CRISP-ML(Q)-Monitoring den Regelkreis nach dem Go-Live.

### 23 · Deployment & Drift — Nach dem Go-Live & CRISP-ML(Q) Monitoring (`deployment-drift`)
- **Klick:** Die 4 Meilensteine **Jan · Go-Live → Mai · Data Drift → Aug · Concept Drift → Sep · Retrain ✓** schrittweise durchgehen (oben als Pills, per Klick auf die Punkte im Jahresverlauf oder via `→` im Presentation Mode).
- **Kernbotschaft:** Deployment ist nicht das Ziel, sondern der Start des Betriebs: **Data Drift** (Sommerhitze `+12 °C` / Staub verschiebt gesunde Lüfter über `τ` → `FP ↑`, sofort über PSI messbar) und **Concept Drift** (neuer Lüftertyp fällt schon bei tieferer Vibration aus → `FN ↑`, erst über ERP-Service-Tickets erkennbar) sprengen die Service-P&L, bis das **CRISP-ML(Q) Quality Gate** Retraining & neue Schwelle `τ*` auslöst.
- **Brücke:** Damit das Modell nicht isoliert bleibt, sondern direkt Service-Tickets, Ersatzteile und Kundenportale steuert, führt Slide 24 zum *Digital Twin*.

### 24 · Digital Twin — Digital Twin im After-Sales (`digital-twin`)
- **Kernbotschaft:** Der *Digital Twin* im After-Sales verbindet physischen Ventilator, Live-Datenlink und Service-Entscheidung — und grenzt klar ab, wann eine schlanke ML-Pipeline reicht und wann ein geschlossener Digital Twin für *Advanced Services* (Slide 8) lohnt (*Schweiger et al. 2022/2023*).

### 25 · Abschluss — Tagesrückblick & Transfer (`abschluss`)
- **Abschluss & Wrap-up:** Rückblick auf die drei Tagesziele (*Kennen · Verstehen · Anwenden* von Slide 3) und Transferfrage auf die eigenen Industrie-Cases der Teilnehmenden (inkl. Q&A).
