//==========================================
//          FUNZIONI DI FETCH E FLUSSO
// =========================================

function handleBasicCardSelection(routeIndex) {
    if (!savedGoogleRoutes[routeIndex]) return;

    if (currentMapViewMode === "basic" && selectedRouteIndex === routeIndex) {
        showAllBasicRoutes();
        return;
    }

    showSingleBasicRoute(routeIndex);
}

async function handleRouteSelection(routeIndex) {
    const classifiedData = classifiedRoutesData[routeIndex];
    const googleRoute = savedGoogleRoutes[routeIndex];

    if (!classifiedData || !googleRoute) {
        showToast("Attendi il completamento della classificazione prima di analizzare.", "error");
        return;
    }

    selectedRouteIndex = routeIndex;
    highlightSelectedCard(routeIndex);

    // Se il percorso è già stato valutato, mostra subito la vista attiva senza rifare la fetch
    if (evaluatedRoutesData[routeIndex]) {
        const targetMode = currentMapViewMode === "road_type" ? "road_type" : "quality";
        setMapViewMode(targetMode);
        return;
    }

    // Nell'attesa della valutazione asfalto, mostra subito i segmenti accorpati per tipologia stradale
    setMapViewMode("road_type");

    // Evita chiamate duplicate se l'analisi per questa rotta è già in corso
    if (evaluatingRouteIndex === routeIndex) {
        return;
    }

    await evaluateRouteSurface(routeIndex);
}

async function calculateRoute(placePartenza, placeDestinazione) {
    const url = "https://routes.googleapis.com/directions/v2:computeRoutes";

    const headers = {
        "X-Goog-Api-Key": API_KEY,
        "X-Goog-FieldMask": "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline",
        "Content-Type": "application/json",
    };

    const requestBody = {
        origin: { placeId: placePartenza.place_id },
        destination: { placeId: placeDestinazione.place_id },
        travelMode: "DRIVE",
        computeAlternativeRoutes: true,
        routeModifiers: {
            avoidTolls: true
        },
    };

    try {
        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(requestBody)
        });
        const data = await response.json();

        if (data.error) {
            console.error("Errore di Google: ", data.error.message);
            showToast("Errore durante la ricerca del percorso su Google.", "error");
            return;
        }

        clearMap();
        hideMapOverlays();
        savedGoogleRoutes = [];
        classifiedRoutesData = [];
        evaluatedRoutesData = [];
        currentMapViewMode = "basic";

        if (data.routes && data.routes.length > 0) {
            savedGoogleRoutes = data.routes;
            renderRoutesCards(savedGoogleRoutes);
            showAllBasicRoutes();
            await classifyRoutesBatch(savedGoogleRoutes);
        }
    } catch (error) {
        console.error("Errore durante il calcolo del percorso:", error);
        showToast("Errore di rete nel calcolo del percorso.", "error");
    }
}

async function classifyRoutesBatch(googleRoutes) {
    const url = `${BACKEND_BASE_URL}/classify-batch`;

    const requestBody = googleRoutes.map(route => ({
        polyline: route.polyline.encodedPolyline,
        distance_m: route.distanceMeters || 0,
        duration_s: route.duration ? parseInt(route.duration.replace("s", ""), 10) : 0
    }));

    try {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            throw new Error(`Errore HTTP ${response.status}`);
        }

        const data = await response.json();
        classifiedRoutesData = data;

        classifiedRoutesData.forEach((item, index) => {
            updateCardWithClassification(index, item);
        });

        showToast(`Classificazione completata per ${classifiedRoutesData.length} percorsi!`, "info");
    } catch (error) {
        console.error("Errore durante classify-batch:", error);
        showToast("Impossibile classificare i tipi di strada.", "error");
    }
}

async function evaluateRouteSurface(routeIndex) {
    const classifiedData = classifiedRoutesData[routeIndex];
    const googleRoute = savedGoogleRoutes[routeIndex];

    if (!classifiedData || !googleRoute) return;

    evaluatingRouteIndex = routeIndex;
    updateMapControlsState();

    const statusElem = document.getElementById(`status-text-${routeIndex}`);
    const btnElem = document.getElementById(`btn-route-${routeIndex}`);
    if (statusElem) {
        statusElem.textContent = "Valutazione qualità asfalto in corso...";
    }
    if (btnElem) {
        btnElem.textContent = "Analisi in corso...";
    }

    const url = `${BACKEND_BASE_URL}/evaluate-surface/${classifiedData.route_id}`;

    const fallbackBody = {
        polyline: googleRoute.polyline.encodedPolyline,
        distance_m: googleRoute.distanceMeters || 0,
        duration_s: googleRoute.duration ? parseInt(googleRoute.duration.replace("s", ""), 10) : 0
    };

    try {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(fallbackBody)
        });

        if (!response.ok) {
            throw new Error(`Errore HTTP ${response.status}`);
        }

        const summaryData = await response.json();
        evaluatedRoutesData[routeIndex] = summaryData;

        updateCardWithEvaluation(routeIndex, summaryData);

        // Passa alla visualizzazione qualità asfalto solo se l'utente sta ancora guardando questo percorso
        if (selectedRouteIndex === routeIndex && currentMapViewMode !== "basic") {
            setMapViewMode("quality");
        }

        showToast(`Qualità asfalto calcolata per Opzione ${routeIndex + 1}!`, "success");
    } catch (error) {
        console.error("Errore durante evaluate-surface:", error);
        if (statusElem) {
            statusElem.textContent = "Errore durante l'analisi dell'asfalto.";
        }
        if (btnElem) {
            btnElem.textContent = "Riprova analisi";
        }
        showToast("Errore durante la valutazione della superficie.", "error");
    } finally {
        evaluatingRouteIndex = null;
        updateMapControlsState();
    }
}
