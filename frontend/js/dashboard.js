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

function drawBasicRoutes(routes) {
    routes.forEach(route => {
        const encodedPolyline = route.polyline.encodedPolyline;
        const coordinates = google.maps.geometry.encoding.decodePath(encodedPolyline);

        let poly = new google.maps.Polyline({
            path: coordinates,
            strokeColor: "#0000FF", 
            strokeWeight: 3,
            strokeOpacity: 1
        })

        poly.addListener('click', () => mockAnalyzeRoute(route));

        poly.setMap(map);

        basicPolylines.push(poly);
    });
}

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
        computeAlternativeRoutes: true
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

        drawBasicRoutes(data.routes);
    } catch(error) {
        console.error("Errore durante il calcolo del percorso", error);
    }

}

document.getElementById('btn-my-location').addEventListener('click', () => {
    const startInput = document.getElementById('route-start');
    
    // 1. Controlla se il browser supporta la geolocalizzazione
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

function mockAnalyzeRoute(googleResponse) {
    console.log("Inizio l'analisi della rotta...");
    
    // Dalla risposta di Google, possiamo estrarre i dati che ci servono:
    const rottaPrincipale = googleResponse.routes[0];
    const polyline = rottaPrincipale.overview_polyline;
    const distanceMeters = rottaPrincipale.legs[0].distance.value;
    
    console.log("Polyline da mandare al backend:", polyline);
    
    // Simuliamo il tempo di attesa del server (es. 2 secondi)
    setTimeout(() => {
        // Questo è il JSON fittizio che il tuo server restituirebbe
        const mockServerResponse = {
            polyline: polyline,
            distance_m: distanceMeters,
            quality_score: 3.5,
            coverage: 0.85,
            critical_m: 1200,
            classified_segments: [
                { road_type: "urban", condition_score: 4, source: "ai", issues: [] },
                { road_type: "extraurban", condition_score: 2, source: "osm", issues: ["potholes"] }
            ]
        };

        console.log("Risposta del server ricevuta!", mockServerResponse);
        // TODO (In futuro): Qui chiamerai una funzione per aggiornare la UI con i punteggi
    }, 2000);
}

function checkPlace(googlePlace){
    if (!googlePlace.geometry || !googlePlace.geometry.location) {
        console.log("Nessuna coordinata trovata per questo input: ", googlePlace);
        return false;
    }
    return true;
}   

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