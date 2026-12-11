# RoadIVY — Analisi Qualità del Manto Stradale & Routing Intelligente

**RoadIVY** è un'applicazione web full-stack per la pianificazione di itinerari stradali che affianca al routing tradizionale una **valutazione automatica della qualità dell'asfalto** e una **ricerca spaziale di Punti di Interesse (POI)** lungo il percorso.

---

## 1. Obiettivo e problema risolto

I navigatori tradizionali (come Google Maps o Waze) ottimizzano i percorsi quasi esclusivamente in base a **tempo di percorrenza** e **distanza**, ignorando lo stato effettivo del manto stradale. Quando si evitano le autostrade o si viaggia su strade provinciali, terziarie e rurali (ad esempio in moto, in camper, con auto con assetto rigido o durante viaggi panoramici), questo comporta spesso imprevisti: asfalto fortemente degradato, buche, rattoppi sconnessi o tratti sterrati non segnalati.

**RoadIVY risolve questo problema** offrendo:
* **Classificazione dettagliata della tipologia stradale** per ciascun itinerario proposto (Autostrada, Statale/Primaria, Provinciale/Secondaria, Locale/Terziaria, Urbana, Rurale).
* **Valutazione della qualità del manto stradale** (scala `1.0 – 5.0`) visualizzabile sulla mappa con gradiente continuo di colore, combinando metadati OpenStreetMap, decadimento temporale Bayesiano e analisi visiva tramite Computer Vision AI su immagini Google Street View orientate lungo il senso di marcia.
* **Scoperta dei Punti di Interesse lungo il corridoio di viaggio** (benzinai, ristorazione, officine, cultura e natura) tramite query spaziali PostGIS entro un raggio personalizzabile (100 m – 5 km).
* **Gestione account e percorsi preferiti**, con salvataggio degli itinerari analizzati e consultazione rapida.

---

## 2. Architettura e stack tecnologico

### Panoramica dell'architettura

```mermaid
flowchart LR
    U["Browser (HTML/CSS/JS + Google Maps JS API)"]
    API["FastAPI Backend (StaticFiles + REST API)"]
    VAL["Valhalla (Docker + OSM Nord Italia)"]
    DB[("PostgreSQL 16 + PostGIS 3.4")]
    GR["Google Routes API"]
    SV["Google Street View Static API"]
    AI["Google Gemini Vision AI"]

    U <-->|"HTTP/JSON + JWT"| API
    API -->|"Proxy calcolo rotte"| GR
    API -->|"Map matching /trace_attributes"| VAL
    API <-->|"Cache segmenti + POI PostGIS + Utenti + Percorsi Salvati"| DB
    API -->|"Fetch immagini streetview + metadata date"| SV
    API -->|"Valutazione manto stradale"| AI
```

### Pipeline di classificazione e valutazione a 3 livelli

1. **Map Matching & Regole OSM (`Valhalla` + `OsmRulesClassifier`)**:
   Le polyline restituite da Google Routes API vengono mappate sugli edge reali di OpenStreetMap tramite l'endpoint `/trace_attributes` di Valhalla (con suddivisione automatica in sotto-tracce per percorsi > 150 km). Ogni segmento viene classificato in 6 categorie stradali sfruttando `road_class`, `surface`, `speed` e `use` (`track`, `driveway`, `alley`), producendo una stima iniziale (*prior*) con punteggio e confidenza.
2. **Cache Spaziale & Modello Bayesiano (`PostgreSQL/PostGIS`)**:
   I segmenti già valutati dall'AI vengono salvati in `classified_segments` insieme alla data reale dello scatto Street View (`imagery_date`). In lettura, la confidenza decade in modo continuo tramite emivita(tempo di dimezzamento) differenziata per tipologia stradale (es. 6 mesi per `rural`, 12 per `secondary`, 24 per `motorway`) e il voto finale viene combinato con il *prior* OSM tramite fusione Bayesiana. Un meccanismo a "due orologi" (cooldown minimo su `updated_at` + soglia sulla confidenza effettiva) evita ri-analisi inutili su immagini Street View datate.
3. **Computer Vision AI selettiva (`Street View` + `Gemini`)**:
   I segmenti incerti o degradati vengono aggregati in *chunk* contigui e filtrati tramite una policy per tipologia stradale (`motorway` e `primary` escluse; `urban` inclusa solo su ciottolato/sterrato; `secondary`, `tertiary` e `rural` ordinate per uno *score* di priorità multi-fattore basato su incertezza, rischio stradale, lunghezza e severità). Un budget massimo di foto per percorso applica una rarefazione selettiva solo sui chunk a criticità media, preservando il campionamento pieno sui tratti più critici. Per ogni punto campionato viene calcolato l'azimut geografico (`heading`) per orientare la telecamera lungo la strada e il modello Gemini valuta il manto stradale a passi di `0.5` con fallback automatico tra modelli.

### Stack tecnologico e motivazione delle scelte

| Componente | Tecnologia scelta | Motivazione |
| :--- | :--- | :--- |
| **Backend API** | **Python 3.12 + FastAPI + Pydantic** | Validazione rigorosa dei DTO, documentazione OpenAPI automatica, supporto nativo al multithreading per chiamate I/O parallele e serving unificato del frontend tramite `StaticFiles`. Permette inoltre di fungere da proxy sicuro (BFF) verso Google Routes API senza esporre la chiave server al browser. |
| **Database & Spaziale** | **PostgreSQL 16 + PostGIS 3.4** (`SQLAlchemy 2.0`, `GeoAlchemy2`) | Gestione nativa di geometrie `LINESTRING` (cache segmenti) e `GEOGRAPHY` WGS84 (POI) con indici spaziali GiST e funzioni `ST_DWithin`, `ST_Simplify` e `ST_Length` per calcoli metrici precisi su ellissoide senza API esterne a pagamento. |
| **Map Matching** | **Valhalla (self-hosted via Docker)** | Motore open-source ad alte prestazioni basato su dati OpenStreetMap: consente di estrarre attributi stradali ricchi (`road_class`, `surface`, `speed`, `use`) a costo zero e senza rate-limit esterni. |
| **Vision AI** | **Google Gemini (`google-genai`, famiglia Flash / Flash-Lite)** | Modelli nativamente multimodali con output JSON strutturato (Pydantic schema), bassa latenza (`thinking_budget=0`) e ottimo rapporto qualità/costo per la classificazione visiva di superfici stradali. |
| **Servizi Cartografici** | **Google Maps JS API, Places, Geocoding, Routes API, Street View Static API** | Elevata copertura stradale e fotografica in Italia. Le chiavi sono separate per principio di minimo privilegio: chiave browser ristretta per HTTP Referrer alle sole API client, chiave server isolata in `.env` per Routes e Street View. |
| **Frontend** | **HTML5, CSS3, JavaScript ES6 modulare** | Architettura leggera e trasparente senza overhead di build/bundler, con moduli separati per stato, disegno mappa (tratti condivisi zebrati, viste `Percorso` / `Tipologia Strada` / `Qualità Asfalto` a gradiente continuo), gestione card, API e autenticazione JWT. |
| **Autenticazione** | **JWT (`HS256`) + Hashing password (`bcrypt`)** | Autenticazione stateless leggera per proteggere il salvataggio e la gestione dei percorsi preferiti dell'utente. |

### Struttura principale del progetto

```text
enhanced-gmaps/
├── app/
│   ├── main.py                        # Entrypoint FastAPI, CORS, router API e StaticFiles
│   ├── models.py                      # Dataclass di dominio (ValhallaSegment, ClassifiedSegment, ...)
│   ├── api/routes/
│   │   ├── auth.py                    # Registrazione, login JWT, cambio password
│   │   ├── dashboard.py               # /compute (proxy Google), /classify-batch, /evaluate-surface, /pois
│   │   ├── favorites.py               # CRUD percorsi salvati
│   │   └── index.py                   # Statistiche globali /api/stats/
│   ├── classification/
│   │   ├── base.py                    # Interfaccia BaseClassifier
│   │   └── osm_classifier.py          # Regole OSM su 6 classi + raffinamento speed/use
│   ├── db/
│   │   ├── schema.py                  # Modelli ORM SQLAlchemy / PostGIS
│   │   ├── session.py                 # Engine e gestione sessioni DB
│   │   └── repository.py              # Query cache segmenti, utenti, preferiti, POI e statistiche
│   ├── schemas/                       # Schemi Pydantic (request/response) e mapper
│   ├── services/
│   │   ├── valhalla_client.py         # Client /trace_attributes con split automatico > 150 km
│   │   ├── google_client.py           # Proxy Routes API + Street View metadata/image con heading
│   │   ├── vision_ai_client.py        # Client Gemini con structured output, cooldown e fallback
│   │   ├── route_classifier.py        # Fase 1: lookup DB + decadimento/fusione Bayesiana + OSM
│   │   ├── route_evaluator.py         # Fase 2: priorità chunk, budget selettivo, persistenza DB
│   │   ├── chunk_evaluator.py         # Valutazione parallela campioni Street View + Gemini
│   │   └── route_cache.py             # Cache in-memory tra Fase 1 e Fase 2
│   └── utils/
│       ├── geometry.py                # Policy AI, chunking, bearing/heading, priorità e summarize
│       └── segments_functions_util.py # Decadimento temporale, fusione Bayesiana, refresh AI
├── frontend/
│   ├── index.html                     # Landing page con statistiche live dal DB
│   ├── dashboard.html                 # Dashboard interattiva (mappa, filtri POI, card percorsi)
│   ├── favorites.html                 # Gestione percorsi salvati
│   ├── auth.html / forgot_password.html
│   ├── css/                           # Fogli di stile dedicati per pagina
│   └── js/                            # Moduli JS (session, auth, favorites, index, dashboard/*)
├── scripts/
│   ├── import_pois.py                 # Importazione POI OpenStreetMap su PostGIS
│   └── reset_db_tables.py             # Utility di reset tabelle applicative (preserva pois)
├── docker-compose.yml                 # Servizi Docker: Valhalla + PostgreSQL/PostGIS
└── requirements.txt                   # Dipendenze Python
```

---

## 3. Istruzioni di installazione e avvio

### Prerequisiti
* **Python 3.12+**
* **Docker** e **Docker Compose**
* Una **Google Cloud API Key (Backend)** con `Routes API` e `Street View Static API` abilitate
* Una **Google Cloud API Key (Frontend)** ristretta per HTTP Referrer (`http://localhost:8000/*`) con `Maps JavaScript API`, `Places API` e `Geocoding API` abilitate
* Una **Google AI Studio API Key** (`GEMINI_API_KEY`)

### 1. Clonazione del repository e ambiente virtuale

```bash
git clone <URL_DEL_REPOSITORY>
cd enhanced-gmaps

python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Configurazione delle variabili d'ambiente

Crea un file `.env` nella root del progetto con le seguenti variabili:

```env
# Database PostgreSQL / PostGIS (allineato a docker-compose.yml)
DATABASE_URL=postgresql+psycopg2://gmaps:dev@localhost:5432/enhanced_gmaps

# Servizio Valhalla locale
VALHALLA_URL=http://localhost:8002

# Chiave server-side Google Maps (Routes API + Street View Static API)
GOOGLE_MAPS_API_KEY=la_tua_chiave_backend

# Chiave client-side Google Maps (Maps JavaScript API + Places API + Geocoding API)
GOOGLE_MAPS_FRONTEND_API_KEY=la_tua_chiave_frontend

# Chiave Google AI Studio (Gemini Vision)
GEMINI_API_KEY=la_tua_chiave_gemini

# Configurazione autenticazione JWT
JWT_SECRET_KEY=una_chiave_segreta_lunga_e_casuale
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
```

Inserisci inoltre la tua chiave **frontend** (ristretta per HTTP Referrer) nello `<script>` di Google Maps in fondo a `frontend/dashboard.html`.

### 3. Avvio dei servizi Docker (Valhalla + PostgreSQL/PostGIS)

```bash
docker compose up -d
```

> **Nota:** al primo avvio, il container `valhalla` scarica i dati OSM del Nord Italia (`nord-est` e `nord-ovest`) e genera le tile di routing in `./valhalla_data`. L'operazione richiede alcuni minuti solo la prima volta; agli avvii successivi le tile già costruite vengono riutilizzate immediatamente.

Verifica che entrambi i container siano attivi:

```bash
docker compose ps
```

### 4. Popolamento opzionale dei Punti di Interesse (POI)

Per abilitare i filtri POI lungo il percorso, importa i POI nel database PostGIS tramite lo script dedicato(per il nord italia può richiede circa 20 minuti):

```bash
python scripts/import_pois.py
```

### 5. Avvio dell'applicazione (Backend + Frontend)

Le tabelle del database vengono create automaticamente all'avvio tramite SQLAlchemy. Lancia il server FastAPI (che serve sia le API `/api/...` sia l'interfaccia web statica su `/`):

```bash
uvicorn app.main:app --reload
```

Apri il browser su:
* **Home:** `http://localhost:8000/`
* **Dashboard:** `http://localhost:8000/dashboard.html`
* **Documentazione Swagger API:** `http://localhost:8000/docs`

---

## 4. Dichiarazione dell'uso di strumenti di AI

In ottemperanza alle linee guida del progetto, si dichiara l'utilizzo di strumenti di Intelligenza Artificiale su due piani distinti:

1. **AI come componente applicativa del software**:
   L'applicazione integra le API di **Google Gemini** (`gemini-3.6-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite` tramite SDK `google-genai`) per eseguire l'analisi visiva automatica del manto stradale a partire dalle immagini di Google Street View.
2. **AI come supporto allo sviluppo**:
   Durante lo sviluppo del progetto sono stati utilizzati assistenti AI (in particolare **Antigravity / Gemini** integrato nell'IDE) come supporto per:
   * analisi architetturale e raffinamento dell'algoritmo di classificazione (decadimento temporale Bayesiano, priorità multi-fattore, taratura del prompt);
   * debugging, individuazione di edge case e refactoring mirato di moduli backend e frontend;
   * sviluppo e miglioramento dell'interfaccia utente (CSS, componenti mappa, legenda gradiente, schede POI) e redazione della documentazione (`README.md`).

Tutte le scelte progettuali, l'integrazione complessiva, la configurazione dell'infrastruttura (Docker, Valhalla, PostGIS, Google Cloud) e i test su percorsi reali sono stati guidati, verificati e validati direttamente dallo studente.
