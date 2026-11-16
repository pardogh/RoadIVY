const NORTHERN_ITALY_BOUNDS = {
    north: 47.3,
    south: 43.6,
    west: 6.4,
    east: 14.1,
}

document.getElementById('btn-my-location').addEventListener('click', () => {
    const startInput = document.getElementById('route-start');
    
    // 1. Controlla se il browser supporta la geolocalizzazione
    if (!navigator.geolocation) {
        alert("Il tuo browser non supporta la geolocalizzazione.");
        return;
    }

    startInput.value = "Ricerca posizione in corso...";

    // 2. Chiedi la posizione all'utente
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
    
    const inputPartenza = document.getElementById('route-start');
    const inputDestinazione = document.getElementById('route-end');

    const opzioniRicerca = {
        // Limita i risultati all'Italia
        componentRestrictions: { country: "it" },
        // IMPORTANTE: richiedi solo geometria e indirizzo
        fields: ["formatted_address", "geometry", "name"],
        bounds: NORTHERN_ITALY_BOUNDS,
        strictBounds: true,
    };
    
    const autocompletePartenza = new google.maps.places.Autocomplete(inputPartenza, opzioniRicerca);
    const autocompleteDestinazione = new google.maps.places.Autocomplete(inputDestinazione, opzioniRicerca);
    
    autocompletePartenza.addListener("place_changed", () => {
        
        const place = autocompletePartenza.getPlace();

        if (!place.geometry || !place.geometry.location) {
            console.log("Nessuna coordinata trovata per questo input");
            return;
        }

        console.log("Latitudine Partenza:", place.geometry.location.lat());
        console.log("Longitudine Partenza:", place.geometry.location.lng());
    });

    autocompleteDestinazione.addListener("place_changed", () => {
        
        const place = autocompleteDestinazione.getPlace();

        if (!place.geometry || !place.geometry.location) {
            console.log("Nessuna coordinata trovata per questo input.");
            return;
        }

        console.log("Latitudine Partenza:", place.geometry.location.lat());
        console.log("Longitudine Partenza:", place.geometry.location.lng());
    });
}

// Esponiamo la funzione al window object per assicurarci che Google la trovi al caricamento
window.initMap = initMap;