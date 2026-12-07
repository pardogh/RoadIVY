//==========================================
//          FUNZIONI DI FETCH E FLUSSO
// =========================================

function handleBasicCardSelection(routeIndex) {
    if (!savedGoogleRoutes[routeIndex]) return;

    if (selectedRouteIndex === routeIndex) {
        if (currentMapViewMode === "road_type") {
            showAllRoadTypeRoutes();
        } else if (currentMapViewMode === "basic") {
            showAllBasicRoutes();
        }
        return;
    }

    if (currentMapViewMode === "road_type" && (classifiedRoutesData[routeIndex] || evaluatedRoutesData[routeIndex])) {
        selectedRouteIndex = routeIndex;
        highlightSelectedCard(routeIndex);
        setMapViewMode("road_type");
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

    const includeHighways = Boolean(elemChkIncludeHighways?.checked);

    const requestBody = {
        origin: { placeId: placePartenza.place_id },
        destination: { placeId: placeDestinazione.place_id },
        travelMode: "DRIVE",
        computeAlternativeRoutes: true,
        routeModifiers: {
            avoidTolls: !includeHighways,
            avoidHighways: !includeHighways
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
        clearPoiMarkers();
        hideMapOverlays();
        savedGoogleRoutes = [];
        classifiedRoutesData = [];
        evaluatedRoutesData = [];
        favoriteRouteKeys = [];
        routeCustomTitles = [];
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

        if (selectedRouteIndex === null) {
            showAllRoadTypeRoutes();
        } else {
            updateMapControlsState();
        }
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

async function saveDashboardTitleEdit(card, titleBox, routeIndex) {
    const inputEl = titleBox.querySelector(".card-title-input");
    if (!inputEl) return;

    const newTitle = inputEl.value.trim();
    const existingRouteKey = favoriteRouteKeys[routeIndex];

    // Se il percorso è già stato salvato nei preferiti, aggiorna il titolo anche sul backend
    if (existingRouteKey) {
        const token = localStorage.getItem("token");
        if (!token) {
            showToast("Effettua il login per aggiornare il titolo salvato.", "error");
            return;
        }

        try {
            const response = await fetch(`${FAVORITES_BASE_URL}/${encodeURIComponent(existingRouteKey)}`, {
                method: "PATCH",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ title: newTitle || null })
            });

            if (!response.ok) {
                throw new Error(`Errore HTTP ${response.status}`);
            }

            showToast("Titolo aggiornato nei preferiti!", "success");
        } catch (error) {
            console.error("Errore durante l'aggiornamento del titolo:", error);
            showToast("Impossibile aggiornare il titolo sul server.", "error");
            return;
        }
    }

    routeCustomTitles[routeIndex] = newTitle;
    finishTitleEdit(titleBox, newTitle);
}

async function toggleFavoriteRoute(routeIndex, card) {
    const googleRoute = savedGoogleRoutes[routeIndex];
    if (!googleRoute) return;

    const heartBtn = card?.querySelector(".heart-btn");
    if (heartBtn?.disabled) return;

    const token = localStorage.getItem("token");
    if (!token) {
        showToast("Effettua il login per salvare i percorsi nei preferiti.", "error");
        return;
    }

    if (heartBtn) heartBtn.disabled = true;

    try {
        const existingRouteKey = favoriteRouteKeys[routeIndex];

        // Se è già nei preferiti, lo rimuove
        if (existingRouteKey) {
            try {
                const response = await fetch(`${FAVORITES_BASE_URL}/${encodeURIComponent(existingRouteKey)}`, {
                    method: "DELETE",
                    headers: {
                        "Authorization": `Bearer ${token}`
                    }
                });

                if (response.status === 401) {
                    showToast("Sessione scaduta. Effettua nuovamente il login.", "error");
                    return;
                }

                if (!response.ok) {
                    throw new Error(`Errore HTTP ${response.status}`);
                }

                favoriteRouteKeys[routeIndex] = null;
                updateFavoriteStarButton(card, false);
                showToast("Percorso rimosso dai preferiti.", "info");
            } catch (error) {
                console.error("Errore rimozione preferito:", error);
                showToast("Impossibile rimuovere il percorso dai preferiti.", "error");
            }
            return;
        }

        // Se non è ancora nei preferiti, lo salva con i dati attualmente disponibili
        const classified = classifiedRoutesData[routeIndex];
        const evaluated = evaluatedRoutesData[routeIndex];

        const startInputVal = document.getElementById("route-start")?.value.trim();
        const endInputVal = document.getElementById("route-end")?.value.trim();

        const startingPoint =
            selectedPlacePartenza?.formatted_address ||
            selectedPlacePartenza?.name ||
            startInputVal ||
            "Partenza";

        const destinationPoint =
            selectedPlaceDestinazione?.formatted_address ||
            selectedPlaceDestinazione?.name ||
            endInputVal ||
            "Destinazione";

        const durationSec = googleRoute.duration
            ? parseInt(String(googleRoute.duration).replace("s", ""), 10)
            : 0;

        let details = null;
        if (evaluated || classified) {
            details = {
                coverage: evaluated?.coverage ?? null,
                critical_m: evaluated?.critical_m ?? null,
                unrated_m: evaluated?.unrated_m ?? null,
                distance_by_road_type:
                    evaluated?.distance_by_road_type ?? classified?.distance_by_road_type ?? null,
                distance_by_non_classified_segments:
                    classified?.distance_by_non_classified_segments ?? null,
                distance_by_surface: evaluated?.distance_by_surface ?? null,
                classified_segments:
                    evaluated?.classified_segments ?? classified?.classified_segments ?? null
            };
        }

        const requestBody = {
            title: (routeCustomTitles[routeIndex] || "").trim(),
            starting_point: startingPoint,
            destination_point: destinationPoint,
            duration: Number.isNaN(durationSec) ? 0 : durationSec,
            distance: googleRoute.distanceMeters || 0,
            polyline: googleRoute.polyline.encodedPolyline,
            quality_score: evaluated?.quality_score ?? null,
            details: details
        };

        try {
            const response = await fetch(`${FAVORITES_BASE_URL}/`, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(requestBody)
            });

            if (response.status === 401) {
                showToast("Sessione scaduta. Effettua nuovamente il login.", "error");
                return;
            }

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.detail || `Errore HTTP ${response.status}`);
            }

            favoriteRouteKeys[routeIndex] = data.route_key;
            updateFavoriteStarButton(card, true);
            showToast("Percorso salvato nei preferiti!", "success");
        } catch (error) {
            console.error("Errore salvataggio preferito:", error);
            showToast(error.message || "Impossibile salvare il percorso nei preferiti.", "error");
        }
    } finally {
        if (heartBtn) heartBtn.disabled = false;
    }
}

async function loadFavoriteRouteInDashboard(route_key){
    const token = localStorage.getItem("token");
    if (!token) {
        showToast("Effettua il login per salvare i percorsi nei preferiti.", "error");
        return;
    }

    try {
        const response = await fetch(`${FAVORITES_BASE_URL}/${encodeURIComponent(route_key)}`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`,
            }
        });

        if (response.status === 401) {
            showToast("Sessione scaduta. Effettua nuovamente il login.", "error");
            return;
        }

        const fav = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(fav.detail || `Errore HTTP ${response.status}`);
        }
        const details = fav.details || {};

        savedGoogleRoutes = [{ polyline: { encodedPolyline: fav.polyline }, distanceMeters: fav.distance, duration: fav.duration != null ? `${fav.duration}s` : null}];

        favoriteRouteKeys = [fav.route_key];
        routeCustomTitles = [fav.title || ""];

        classifiedRoutesData = [{
            route_id: fav.route_key,
            classified_segments: details.classified_segments || [],
            distance_by_road_type: details.distance_by_road_type || {},
            distance_by_non_classified_sements: details.distance_by_non_classified_segments || 0,
        }];

        const isEvaluated =
            fav.quality_score != null ||
            details.coverage != null ||
            details.distance_by_surface != null;

        evaluatedRoutesData = isEvaluated ? [{
            polyline: fav.polyline,
            distance_m: fav.distance,
            duration_s: fav.duration,
            quality_score: fav.quality_score,
            coverage: details.coverage ?? 0,
            critical_m: details.critical_m ?? 0,
            unrated_m: details.unrated_m ?? 0,
            distance_by_road_type: details.distance_by_road_type || {},
            distance_by_surface: details.distance_by_surface || {},
            classified_segments: details.classified_segments || [],
        }] : [];

        let elemInputStart = document.getElementById("route-start");
        let elemInputEnd = document.getElementById("route-end");

        elemInputStart.value = fav.starting_point;
        elemInputEnd.value = fav.destination_point;

        renderRoutesCards(savedGoogleRoutes);
        updateCardWithClassification(0, classifiedRoutesData[0]);
        if (evaluatedRoutesData.length > 0) {
            updateCardWithEvaluation(0, evaluatedRoutesData[0]);
        }

        selectedRouteIndex = 0;
        highlightSelectedCard(0);

        if(evaluatedRoutesData.length > 0){
            setMapViewMode("quality");
        }
        else if(classifiedRoutesData[0]?.classified_segments?.length > 0){
            setMapViewMode("road_type");
        }else{
            showSingleBasicRoute(0);
        }

        fitMapAndPlaceMarkers(savedGoogleRoutes[0]);
        updateClearButtonVisibility();

        showToast("Caricamento del percorso effettuato con successo.", "success");
    } catch (error) {
        console.error("Errore salvataggio preferito:", error);
        showToast(error.message || "Impossibile salvare il percorso nei preferiti.", "error");
    }

}

async function fetchPoisAlongRoute(polyline, categories, radiusM = 500, limit = 100) {

    const requestBody = {
        polyline: polyline, 
        categories: categories, 
        radius_m: radiusM,
        limit: limit
    };

    try {
        const response = await fetch(`${BACKEND_BASE_URL}/pois`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(requestBody)
        });

        const pois_response = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(pois_response.detail || `Errore HTTP ${response.status}`);
        }

        drawPoiMarkers(pois_response);
        updatePoiStatus(`${pois_response.length} POI trovati`);

        showToast("Fetch dei POIs effettuato con successo", "success");
    } catch (error) {
        console.error("Errore durante il fetching dei POIs:", error);
        showToast(error.message || "Impossibile effettuare il fetching dei POIs", "error");
        updatePoiStatus("Errore nella ricerca POI");
    }

}