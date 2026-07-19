# Wattwurm-Webseite

Dies ist der Quellcode meiner persönlichen Webseite rund um Digitalisierung und KI. Die Seite ist bewusst verspielt, warm und ein wenig sonderbar: Eine illustrative Szene, frei bewegliche Schrift und ein scrollender Frosch machen aus der Startseite eher einen kleinen digitalen Bildraum als eine klassische Visitenkarte.

## Status

**Work in Progress** – Gestaltung, Inhalte und Interaktionen werden weiterentwickelt.

## Vorschau

Eine öffentliche Vorschau ist derzeit noch nicht verlinkt. Bis dahin lässt sich die Webseite lokal mit Vite starten.

## Funktionen und Besonderheiten

- individuelle, illustrative Hero-Szene mit eigenen Bildmotiven
- auswählbare, verschiebbare und skalierbare Textelemente
- Font-Werkzeugleiste für ausgewählte Texte
- Canvas-basiertes XOR-Rendering für die beweglichen Schriften
- dynamischer Textfluss um andere Seitenelemente
- Scroll-Animation mit realer und skizzierter Froschdarstellung
- zustandsabhängige Figurenbilder bei Überlappungen
- internes Debug-Overlay für räumliche Beziehungen und Rendering-Daten
- Unterstützung für reduzierte Bewegung in der Frosch-Animation

## Verwendete Technologien

- HTML und CSS
- Vanilla JavaScript mit ES-Modulen
- [Vite](https://vite.dev/) für Entwicklung und Produktions-Build
- [Bun](https://bun.sh/) als Paketmanager
- [GSAP](https://gsap.com/) mit ScrollTrigger für die Scroll-Animation
- [Pretext](https://www.npmjs.com/package/@chenglou/pretext) für den Textfluss
- Node.js Test Runner für die automatisierten JavaScript-Tests
- ESLint für die statische Codeprüfung

## Lokale Entwicklung

Vorausgesetzt wird eine aktuelle Bun-Version.

```bash
git clone https://github.com/ErikLoewen/wattwurm-webseite.git
cd wattwurm-webseite
bun install
bun run dev
```

Vite zeigt anschließend die lokale Adresse im Terminal an.

### Qualitätssicherung und Build

```bash
bun run test
bun run lint
bun run build
bun run preview
```

`preview` stellt den zuvor erzeugten Produktions-Build lokal bereit.

## Umgebungsvariablen

Für den aktuellen Stand werden keine Umgebungsvariablen und keine `.env`-Datei benötigt. Geheime Schlüssel dürfen grundsätzlich weder im Frontend noch im Repository gespeichert werden: Von Vite an Browser-Code übergebene Werte sind für Besucher einsehbar.

## Projektstruktur

```text
assets/images/   Optimierte Illustrationen und Bildzustände
docs/            Technische Hinweise und projektinterne Dokumentation
src/core/        Gemeinsame räumliche Berechnungen und Ereignisse
src/features/    Getrennte interaktive Funktionen samt Tests und Styles
styles/          Globale Gestaltung der Startseite
index.html       Einstieg und semantische Grundstruktur
```

## Lizenz

Der Quellcode dieses Projekts steht unter der [MIT-Lizenz](LICENSE).

Sofern nicht ausdrücklich anders angegeben, sind Texte, Branding, Figuren, Illustrationen, Grafiken, Fotografien, Animationen und sonstige Medieninhalte **nicht** Bestandteil dieser Lizenz und bleiben urheberrechtlich geschützt. Inhalte Dritter unterliegen ihren jeweiligen Lizenzen.

## Autor

[Erik Löwen](https://github.com/ErikLoewen)
