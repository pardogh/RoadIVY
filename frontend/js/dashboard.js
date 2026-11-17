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

            // 3. Traduci coordinate in indirizzo (Reverse Geocoding)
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
        fields: ["formatted_address", "geometry", "name"],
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

        if (!place.geometry || !place.geometry.location) {
            console.log("Nessuna coordinata trovata per questo input");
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

        if (!place.geometry || !place.geometry.location) {
            console.log("Nessuna coordinata trovata per questo input.");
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
}

// Esponiamo la funzione al window object per assicurarci che Google la trovi al caricamento
window.initMap = initMap;