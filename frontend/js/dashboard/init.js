//==========================================
//     PULIZIA STATO E VISIBILITA' RESET
// =========================================

function updateClearButtonVisibility() {
    if (!elemBtnClearInputs) return;

    const startInput = document.getElementById("route-start");
    const endInput = document.getElementById("route-end");

    const hasContent =
        (startInput && startInput.value.trim() !== "") ||
        (endInput && endInput.value.trim() !== "") ||
        savedGoogleRoutes.length > 0 ||
        Boolean(markerPartenza) ||
        Boolean(markerDestinazione);

    elemBtnClearInputs.hidden = !hasContent;
}

function resetDashboardState() {
    clearMap();
    hideMapOverlays();

    if (markerPartenza) {
        markerPartenza.setMap(null);
        markerPartenza = null;
    }

    if (markerDestinazione) {
        markerDestinazione.setMap(null);
        markerDestinazione = null;
    }

    savedGoogleRoutes = [];
    classifiedRoutesData = [];
    evaluatedRoutesData = [];
    favoriteRouteKeys = [];
    routeCustomTitles = [];
    selectedPlacePartenza = null;
    selectedPlaceDestinazione = null;
    currentMapViewMode = "basic";

    if (map) {
        map.setCenter(CENTER_COORDINATES_NORTHERN_ITALY);
        map.setZoom(7);
    }

    if (elemRouteResultsGrid) {
        elemRouteResultsGrid.classList.remove("has-selected-route");
        elemRouteResultsGrid.innerHTML =
            '<p style="color: var(--color-asphalt-medium);">Inserisci partenza e destinazione per visualizzare le rotte disponibili.</p>';
    }

    window.history.replaceState({}, "", "dashboard.html");

    updateClearButtonVisibility();
}

//==========================================
//          LISTENERs ELEMENTI DOM
// =========================================

if (elemBtnClearInputs) {
    elemBtnClearInputs.addEventListener("click", () => {
        const startInput = document.getElementById("route-start");
        const endInput = document.getElementById("route-end");

        if (startInput) startInput.value = "";
        if (endInput) endInput.value = "";

        resetDashboardState();

        if (startInput) startInput.focus();
    });
}

document.getElementById("btn-my-location").addEventListener("click", () => {
    const startInput = document.getElementById("route-start");

    if (!navigator.geolocation) {
        showToast("Il tuo browser non supporta la geolocalizzazione.", "error");
        return;
    }

    startInput.value = "Ricerca posizione in corso...";
    updateClearButtonVisibility();

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;

            const geocoder = new google.maps.Geocoder();
            geocoder.geocode({ location: { lat, lng } }, (results, status) => {
                if (status === "OK" && results[0]) {
                    startInput.value = results[0].formatted_address;
                    selectedPlacePartenza = results[0];

                    if (markerPartenza) {
                        markerPartenza.setMap(null);
                    }
                    if (map) {
                        markerPartenza = new google.maps.Marker({
                            map: map,
                            position: results[0].geometry.location
                        });
                        map.panTo(results[0].geometry.location);
                        map.setZoom(9);
                    }
                } else {
                    startInput.value = "";
                    selectedPlacePartenza = null;
                    showToast("Impossibile determinare l'indirizzo esatto.", "error");
                }
                updateClearButtonVisibility();
            });
        },
        () => {
            startInput.value = "";
            selectedPlacePartenza = null;
            updateClearButtonVisibility();
            showToast("Errore nel recuperare la posizione. Controlla i permessi.", "error");
        }
    );
});

if (elemRouteResultsGrid) {
    elemRouteResultsGrid.addEventListener("click", async (event) => {
        const routeCard = event.target.closest(".route-card");

        // Conferma modifica titolo (icona check)
        const confirmTitleBtn = event.target.closest(".btn-confirm-title");
        if (confirmTitleBtn && routeCard) {
            event.preventDefault();
            event.stopPropagation();

            const titleBox = confirmTitleBtn.closest(".card-title-box");
            const index = Number(routeCard.dataset.routeIndex);
            if (titleBox) {
                await saveDashboardTitleEdit(routeCard, titleBox, index);
            }
            return;
        }

        // Click sulla barra del titolo per iniziare a scrivere
        const titleBox = event.target.closest(".card-title-box");
        if (titleBox) {
            event.stopPropagation();
            if (!isLoggedIn()) {
                showToast("Effettua il login per modificare o salvare una card.", "error");
                return;
            }
            startTitleEdit(titleBox);
            return;
        }

        // Qualsiasi click fuori dalla barra titolo chiude eventuali titoli aperti
        cancelOpenTitleEdits();

        // Click sulla stella per salvare/rimuovere dai preferiti
        const heartBtn = event.target.closest(".heart-btn");
        if (heartBtn && routeCard) {
            event.preventDefault();
            event.stopPropagation();

            const index = Number(routeCard.dataset.routeIndex);
            await toggleFavoriteRoute(index, routeCard);
            return;
        }

        const analyzeBtn = event.target.closest(".btn-view-route");
        if (analyzeBtn) {
            const index = Number(analyzeBtn.dataset.routeIndex);
            handleRouteSelection(index);
            return;
        }

        const gmapsBtn = event.target.closest(".btn-gotogmaps");
        if (gmapsBtn) {
            const index = Number(gmapsBtn.dataset.routeIndex);
            const googleRoute = savedGoogleRoutes[index];

            if (!googleRoute) {
                showToast("Percorso non disponibile per l'apertura su Maps.", "error");
                return;
            }

            const url = buildGoogleMapsRouteUrl(googleRoute, MAX_WAY_POINTS_DESKTOP);
            if (url === "#") {
                showToast("Impossibile generare il link per Google Maps.", "error");
                return;
            }

            window.open(url, "_blank", "noopener,noreferrer");
            return;
        }

        if (window.getSelection && window.getSelection().toString().trim().length > 0) {
            return;
        }

        if (routeCard) {
            const index = Number(routeCard.dataset.routeIndex);
            handleBasicCardSelection(index);
        }
    });

    elemRouteResultsGrid.addEventListener("keydown", async (event) => {
        const inputEl = event.target.closest(".card-title-input");
        if (!inputEl) return;

        const titleBox = inputEl.closest(".card-title-box");
        const card = inputEl.closest(".route-card");
        if (!titleBox || !card) return;

        const index = Number(card.dataset.routeIndex);

        if (event.key === "Enter") {
            event.preventDefault();
            await saveDashboardTitleEdit(card, titleBox, index);
        } else if (event.key === "Escape") {
            event.preventDefault();
            finishTitleEdit(titleBox, routeCustomTitles[index] || "");
        }
    });
}

document.addEventListener("click", (event) => {
    if (!event.target.closest(".card-title-box")) {
        cancelOpenTitleEdits();
    }
});

if (elemMapViewControls) {
    elemMapViewControls.addEventListener("click", (event) => {
        const toggleBtn = event.target.closest(".map-toggle-btn");
        if (!toggleBtn || toggleBtn.disabled) return;

        const mode = toggleBtn.dataset.viewMode;
        setMapViewMode(mode);
    });
}

if (elemBtnShowAllRoutes) {
    elemBtnShowAllRoutes.addEventListener("click", () => {
        showAllBasicRoutes();
    });
}


//==========================================
//   FUNZIONE UNICA PER IMPLEMENTAZIONI GOOGLE
// =========================================

function initMap() {
    const elemMapContainer = document.getElementById("map-container");
    const elemInputPartenza = document.getElementById("route-start");
    const elemInputDestinazione = document.getElementById("route-end");

    map = new google.maps.Map(elemMapContainer, {
        center: CENTER_COORDINATES_NORTHERN_ITALY,
        zoom: 7
    });

    const opzioniRicerca = {
        componentRestrictions: { country: "it" },
        fields: ["formatted_address", "geometry", "name", "place_id"],
        bounds: NORTHERN_ITALY_BOUNDS,
        strictBounds: true,
    };

    const autocompletePartenza = new google.maps.places.Autocomplete(elemInputPartenza, opzioniRicerca);
    const autocompleteDestinazione = new google.maps.places.Autocomplete(elemInputDestinazione, opzioniRicerca);

    elemInputPartenza.addEventListener("input", () => {
        selectedPlacePartenza = null;

        if (elemInputPartenza.value.trim() === "" && markerPartenza) {
            markerPartenza.setMap(null);
            markerPartenza = null;
        }
        if (elemInputPartenza.value.trim() === "" && elemInputDestinazione.value.trim() === "") {
            resetDashboardState();
        } else {
            updateClearButtonVisibility();
        }
    });

    elemInputDestinazione.addEventListener("input", () => {
        selectedPlaceDestinazione = null;

        if (elemInputDestinazione.value.trim() === "" && markerDestinazione) {
            markerDestinazione.setMap(null);
            markerDestinazione = null;
        }
        if (elemInputPartenza.value.trim() === "" && elemInputDestinazione.value.trim() === "") {
            resetDashboardState();
        } else {
            updateClearButtonVisibility();
        }
    });

    autocompletePartenza.addListener("place_changed", () => {
        const place = autocompletePartenza.getPlace();

        if (!checkPlace(place)) {
            selectedPlacePartenza = null;
            if (markerPartenza) {
                markerPartenza.setMap(null);
                markerPartenza = null;
            }
            updateClearButtonVisibility();
            return;
        }

        selectedPlacePartenza = place;

        if (markerPartenza) {
            markerPartenza.setMap(null);
        }

        markerPartenza = new google.maps.Marker({
            map: map,
            position: place.geometry.location
        });
        map.panTo(place.geometry.location);
        map.setZoom(9);
        updateClearButtonVisibility();
    });

    autocompleteDestinazione.addListener("place_changed", () => {
        const place = autocompleteDestinazione.getPlace();

        if (!checkPlace(place)) {
            selectedPlaceDestinazione = null;
            if (markerDestinazione) {
                markerDestinazione.setMap(null);
                markerDestinazione = null;
            }
            updateClearButtonVisibility();
            return;
        }

        selectedPlaceDestinazione = place;

        if (markerDestinazione) {
            markerDestinazione.setMap(null);
        }

        markerDestinazione = new google.maps.Marker({
            map: map,
            position: place.geometry.location
        });
        map.panTo(place.geometry.location);
        map.setZoom(9);
        updateClearButtonVisibility();
    });

    const btnCalculate = document.getElementById("btn-calculate-route");
    btnCalculate.addEventListener("click", () => {
        if (!checkPlace(selectedPlacePartenza) || !checkPlace(selectedPlaceDestinazione)) {
            showToast("Seleziona partenza e destinazione dai suggerimenti.", "error");
            return;
        }

        calculateRoute(selectedPlacePartenza, selectedPlaceDestinazione);
    });

    updateClearButtonVisibility();

    const favoriteKey = new URLSearchParams(window.location.search).get("favorite");
    if(favoriteKey){
        loadFavoriteRouteInDashboard(favoriteKey);
    }
}

window.initMap = initMap;
