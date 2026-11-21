//==========================================
//          VARIABILI E COSTANTI
// =========================================

const NORTHERN_ITALY_BOUNDS = {
    north: 47.3,
    south: 43.6,
    west: 6.4,
    east: 14.1,
}

const CENTER_COORDINATES_NORTHERN_ITALY = {
    lat: 45.15,
    lng: 10.79
}

let map;
let markerPartenza;
let markerDestinazione;
let basicPolylines = [];
let detailedSegments = [];
const API_KEY="AIzaSyB5nZ1NHLLaJ3fy5YZMymoJAkEjwYCUx_4";

//==========================================
//          FUNZIONI DI UTILITA'
// =========================================

// Funzione di utilità per pulire la mappa
function clearMap() {
    basicPolylines.forEach(elem =>{
        elem.setMap(null);
    })
    detailedSegments.forEach(elem =>{
        elem.setMap(null);
    })
    basicPolylines = [];
    detailedSegments = [];
}

function decodePolylineFromRoute(route){
    const encodedPolyline = route.polyline.encodedPolyline;
    return google.maps.geometry.encoding.decodePath(encodedPolyline);
}

// 1. Funzione helper per i colori
function getSegmentColor(score) {
    // TODO: Implementa la logica. 
    switch(score){
        case 1:
            return "#FF0000";
        case 2:
            return "#FF3838";
        case 3:
            return "#F7A00A";
        case 4:
            return "#ACF047";
        case 5:
            return "#0ec314";
        default:
            return "#808080";
    }
}

// 2. La funzione principale chiamata al click sulla linea azzurra
function mockAnalyzeRoute(selectedRoute) {
    console.log("Inizio l'analisi dettagliata della rotta...");
    
    clearMap();

    const realCoordinates = decodePolylineFromRoute(selectedRoute);

    // Simuliamo l'attesa del server
    setTimeout(() => {
        // Generiamo circa 20 segmenti fittizi basandoci sulle coordinate REALI
        const mockedSegments = generateMockSegments(realCoordinates, 20); 

        mockedSegments.forEach(segment => {
            const segment_color = getSegmentColor(segment.condition_score);
            let poly = new google.maps.Polyline({
                path: segment.path,
                strokeColor: segment_color, 
                strokeWeight: 5,
                strokeOpacity: 1
            })

            poly.setMap(map);
            detailedSegments.push(poly);
        });

    }, 1500);
}


// 3. Strumento fornito: Il simulatore del tuo Backend
// Questa funzione prende l'array di coordinate e lo taglia in N segmenti
function generateMockSegments(coordinatesArray, numberOfSegments) {
    const segments = [];
    const pointsPerSegment = Math.ceil(coordinatesArray.length / numberOfSegments);

    for (let i = 0; i < coordinatesArray.length; i += pointsPerSegment) {
        const chunk = coordinatesArray.slice(i, i + pointsPerSegment + 1); 
        
        const randomScore = Math.floor(Math.random() * 5) + 1;

        segments.push({
            condition_score: randomScore,
            path: chunk
        });
    }
    return segments;
}

function checkPlace(googlePlace){
    if (!googlePlace.geometry || !googlePlace.geometry.location) {
        console.log("Nessuna coordinata trovata per questo input: ", googlePlace);
        return false;
    }
    return true;
}   

//==========================================
//          FUNZIONI GRAFICA
// =========================================

function drawBasicRoute(route) {
    const coordinates = decodePolylineFromRoute(route);

    let poly = new google.maps.Polyline({
        path: coordinates,
        strokeColor: "#0000FF", 
        strokeWeight: 3,
        strokeOpacity: 1
    })

    poly.addListener('click', () => mockAnalyzeRoute(route));

    poly.setMap(map);

    basicPolylines.push(poly);
}


//==========================================
//     FUNZIONI DI FETCHER(o presunti)
// =========================================

async function calcuateRoute(placePartenza, placeDestinazione){
    const url = 'https://routes.googleapis.com/directions/v2:computeRoutes';

    origin = {
        "placeId": placePartenza.place_id
    };

    destination = {
        "placeId": placeDestinazione.place_id
    };

    headers = {
        "X-Goog-Api-Key": API_KEY,
        "X-Goog-FieldMask":"routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline",
        "Content-Type": 'application/json',
    };

    const requestBody = {
        origin: origin,
        destination: destination,
        travelMode: "DRIVE",
        computeAlternativeRoutes: true,
        routeModifiers: {
            "avoidTolls": true
        },
    };

    try{
        const response = await fetch(url,{
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody)
        });
        const data = await response.json();

        if(data.error){
            console.error("Errore di google: ", data.error.message);
            return;
        }

        clearMap();

        if(data.routes && data.routes.length > 0){
            savedGoogleRoutes = data.routes;
            renderRoutesCards(savedGoogleRoutes);
            data.routes.forEach(route => drawBasicRoute(route));
        }
    } catch(error) {
        console.error("Errore durante il calcolo del percorso", error);
    }

}


//==========================================
//        LISTENERs ELEMENTI DOM
// =========================================

document.getElementById('btn-my-location').addEventListener('click', () => {
    const startInput = document.getElementById('route-start');
    
    // Controlla se il browser supporta la geolocalizzazione
    if (!navigator.geolocation) {
        alert("Il tuo browser non supporta la geolocalizzazione.");
        return;
    }

    startInput.value = "Ricerca posizione in corso...";

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;

            const geocoder = new google.maps.Geocoder();
            geocoder.geocode({ location: { lat, lng } }, (results, status) => {
                if (status === "OK" && results[0]) {
                    // Inserisci l'indirizzo formattato nell'input
                    startInput.value = results[0].formatted_address;
                    
                    // (Opzionale) Salva lat e lng in variabili globali se ti servono dopo per il routing
                } else {
                    startInput.value = "";
                    alert("Impossibile determinare l'indirizzo esatto.");
                }
            });
        },
        (error) => {
            startInput.value = "";
            alert("Errore nel recuperare la posizione. Assicurati di aver dato i permessi.");
        }
    );
});




//==========================================
//FUNZIONE UNICA PER IMPLEMENTAZIONI GOOGLE
// =========================================

function initMap() {
    const elemMapContainer = document.getElementById("map-container");
    const elemInputPartenza = document.getElementById('route-start');
    const elemInputDestinazione = document.getElementById('route-end');

    map = new google.maps.Map(mapDiv=elemMapContainer, {
        center: CENTER_COORDINATES_NORTHERN_ITALY,
        zoom: 7
    });

    const opzioniRicerca = {
        // Limita i risultati all'Italia
        componentRestrictions: { country: "it" },
        // IMPORTANTE: richiedi solo geometria e indirizzo
        fields: ["formatted_address", "geometry", "name","place_id"],
        bounds: NORTHERN_ITALY_BOUNDS,
        strictBounds: true,
    };
    
    const autocompletePartenza = new google.maps.places.Autocomplete(elemInputPartenza, opzioniRicerca);
    const autocompleteDestinazione = new google.maps.places.Autocomplete(elemInputDestinazione, opzioniRicerca);

    elemInputPartenza.addEventListener("input", () => {
        if (elemInputPartenza.value === "") {
            if (markerPartenza) {
                markerPartenza.setMap(null);
                markerPartenza = null;
                map.setZoom(7);
            }
        }
    });

    elemInputDestinazione.addEventListener("input", () => {
        if (elemInputDestinazione.value === "") {
            if (markerDestinazione) {
                markerDestinazione.setMap(null);
                markerDestinazione = null;
                map.setZoom(7);
            }
        }
    });
    
    autocompletePartenza.addListener("place_changed", () => {
        
        const place = autocompletePartenza.getPlace();

        if(!checkPlace(place)){
            if(markerPartenza){
                markerPartenza.setMap(null);
                markerPartenza = null;
            }
            return;
        }

        if(markerPartenza){
            markerPartenza.setMap(null);
        }

        markerPartenza = new google.maps.Marker({
            map: map, 
            position: place.geometry.location
        }); 
        map.panTo(place.geometry.location);
        map.setZoom(9);

        console.log("Latitudine Partenza:", place.geometry.location.lat());
        console.log("Longitudine Partenza:", place.geometry.location.lng());
    });

    autocompleteDestinazione.addListener("place_changed", () => {
        
        const place = autocompleteDestinazione.getPlace();

        if(!checkPlace(place)){
            if(markerDestinazione){
                markerDestinazione.setMap(null);
                markerDestinazione = null;
            }
            return;
        }

        if(markerDestinazione){
            markerDestinazione.setMap(null);
        }

        markerDestinazione = new google.maps.Marker({
            map: map, 
            position: place.geometry.location
        });
        map.panTo(place.geometry.location);
        map.setZoom(9);

        console.log("Latitudine Partenza:", place.geometry.location.lat());
        console.log("Longitudine Partenza:", place.geometry.location.lng());
    });
    
    const btnCalculate = document.getElementById('btn-calculate-route');
    btnCalculate.addEventListener('click', () => {
        const placePartenza = autocompletePartenza.getPlace();
        const placeDestinazione = autocompleteDestinazione.getPlace();

        if(!checkPlace(placePartenza)){return;}
        if(!checkPlace(placeDestinazione)){return;}

        calcuateRoute(placePartenza,placeDestinazione);
    });
}


// Esponiamo la funzione al window object per assicurarci che Google la trovi al caricamento
window.initMap = initMap;




//=====================================================================
//==========================================
//          IN DEVELOPEMENT
// =========================================
//=====================================================================
//TODO: Implementare bottone cuore per mettere like al percorso nel solo caso in cui venga calcolata qualità stradale.
//TODO: Mettere listener su entrambe le barre di ricerca per check che siano entrambe vuote, nel caso -> cancellare tratto stradale disegnato

// ==========================================
// 1. VARIABILI GLOBALI E RIFERIMENTI DOM
// ==========================================
const elemRouteResultsGrid = document.getElementById("route-results-grid");
let savedGoogleRoutes = []; // Qui salveremo le rotte per ripescarle al click

// ==========================================
// 2. FUNZIONE DI RENDER DELLE SCHEDE
// ==========================================
function renderRoutesCards(routes) {
    if (!elemRouteResultsGrid) return;
    
    elemRouteResultsGrid.innerHTML = "";

    routes.forEach((route, index) => {
        // La v2 restituisce distanceMeters. Convertiamolo.
        const distanceKms = route.distanceMeters ? (route.distanceMeters / 1000).toFixed(1) + " km" : "N/D";
        
        // La v2 restituisce duration come "3600s". Convertiamolo.
        let durationStr = "N/D";
        if (route.duration) {
             const secondi = parseInt(route.duration.replace("s", ""));
             const ore = Math.floor(secondi / 3600);
             const minuti = Math.floor((secondi % 3600) / 60);
             durationStr = ore > 0 ? `${ore}h ${minuti}m` : `${minuti} min`;
        }

        const via = "Opzione " + (index + 1);

        const htmlCard = `
        <article class="route-card" data-route-id="${index}">
            <div class="card-image-wrapper">
                <div style="width: 100%; height: 150px; background-color: var(--color-asphalt-light); display: flex; align-items: center; justify-content: center; color: var(--color-asphalt-dark);">
                    <svg fill="currentColor" viewBox="0 0 24 24" width="48" height="48">
                        <path d="M9 20.5L3 17.5V3.5L9 6.5M9 20.5L15 17.5M9 20.5V6.5M15 17.5L21 20.5V6.5L15 3.5M15 17.5V3.5M9 6.5L15 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </div>
            </div>

            <div class="card-content">
                <h3>${via}</h3>
                
                <div class="route-stats">
                    <span>📏 ${distanceKms}</span>
                    <span>⏱️ ${durationStr}</span>
                </div>

                <div style="margin-bottom: 1rem; padding: 0.75rem; background: var(--color-road-bg); border-radius: var(--radius-sm); border: 1px solid var(--color-asphalt-light);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                        <span style="font-size: 0.85rem; font-weight: 600;">Qualità Asfalto</span>
                        <span class="status-indicator" style="margin-bottom: 0; padding: 0.2rem 0.6rem; font-size: 0.75rem; background-color: #9e9e9e; color: white;">? / 5</span>
                    </div>
                    
                    <div style="font-size: 0.75rem; color: var(--color-asphalt-medium);">
                        Analisi: In calcolo...
                    </div>
                </div>

                <button class="btn-view-route">Analizza percorso</button>
            </div>
        </article>`;

        elemRouteResultsGrid.insertAdjacentHTML('beforeend', htmlCard);
    });
}

// ==========================================
// 4. GESTIONE DEL CLICK (EVENT DELEGATION)
// ==========================================
elemRouteResultsGrid.addEventListener('click', (event) => {
    const cardTarget = event.target.closest('.route-card');

    if(!cardTarget) return;

    const routeId = cardTarget.dataset.routeId;

    if(routeId !== undefined && savedGoogleRoutes[routeId]){
        const selectedRoute = savedGoogleRoutes[routeId];
        console.log("Hai cliccato sulla card. Dati della rotta:", selectedRoute);
            
        // Richiama l'analisi dettagliata (quella che spezzetta la linea coi colori)
        mockAnalyzeRoute(selectedRoute);
    }
    
});