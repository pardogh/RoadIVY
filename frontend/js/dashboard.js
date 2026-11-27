//==========================================
//          VARIABILI E COSTANTI
// =========================================

const NORTHERN_ITALY_BOUNDS = {
    north: 47.3,
    south: 43.6,
    west: 6.4,
    east: 14.1,
};

const CENTER_COORDINATES_NORTHERN_ITALY = {
    lat: 45.15,
    lng: 10.79,
};

const MAX_WAY_POINTS_DESKTOP = 9;

const API_KEY = "AIzaSyB5nZ1NHLLaJ3fy5YZMymoJAkEjwYCUx_4";
const BACKEND_BASE_URL = "http://localhost:8000/api/routes";

const ROAD_TYPE_LABELS = {
    highway: "Autostrada",
    extraurban: "Extraurbana",
    urban: "Urbana",
    rural: "Rurale"
};

const BASIC_ROUTES_COLOR = [
    "#0000FF",
    "#c53be0",
    "#3699db",
];

const ROAD_TYPE_COLORS = {
    highway: "#7c3aed",
    extraurban: "#2563eb",
    urban: "#0d9488",
    rural: "#d97706",
};

const DEFAULT_ROAD_TYPE_COLOR = "#64748b";

const SURFACE_TYPE_LABELS = {
    asphalt: "Asfalto",
    unknown_paved: "Pavimentata (ruvida)",
    dirt: "Sterrato / Ghiaia"
};

let map;
let markerPartenza;
let markerDestinazione;
let basicPolylines = [];
let detailedSegments = [];

// Array paralleli indicizzati per opzione di percorso (0, 1, 2...)
let savedGoogleRoutes = [];
let classifiedRoutesData = [];
let evaluatedRoutesData = [];

// Stato selezione e modalità mappa
let selectedRouteIndex = null;
let evaluatingRouteIndex = null;
let currentMapViewMode = "basic"; // "basic" | "road_type" | "quality"

const elemRouteResultsGrid = document.getElementById("route-results-grid");
const elemMapViewControls = document.getElementById("map-view-controls");
const elemBtnViewRoadType = document.getElementById("btn-view-road-type");
const elemBtnViewQuality = document.getElementById("btn-view-quality");
const elemMapLegend = document.getElementById("map-legend");
const elemMapLegendTitle = document.getElementById("map-legend-title");
const elemMapLegendList = document.getElementById("map-legend-list");
const elemBtnShowAllRoutes = document.getElementById("btn-show-all-routes");
const elemBtnClearInputs = document.getElementById("btn-clear-inputs");

let selectedPlacePartenza = null;
let selectedPlaceDestinazione = null;


//==========================================
//          NOTIFICHE TOAST (ALERT)
// =========================================

function showToast(messaggio, tipo = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast toast--${tipo}`;
    toast.textContent = messaggio;

    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.add("show");
    }, 10);

    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3500);
}


//==========================================
//          FUNZIONI DI UTILITA'
// =========================================

function clearMap() {
    basicPolylines.forEach(elem => elem.setMap(null));
    detailedSegments.forEach(elem => elem.setMap(null));
    basicPolylines = [];
    detailedSegments = [];
}

function decodePolylineFromRoute(route) {
    const encodedPolyline = route.polyline.encodedPolyline;
    return google.maps.geometry.encoding.decodePath(encodedPolyline);
}

function getSegmentColor(score) {
    switch (Math.round(score)) {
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

function getBasicRouteColor(routeIndex) {
    if (!Number.isInteger(routeIndex) || routeIndex < 0) {
        return BASIC_ROUTES_COLOR[0];
    }
    return BASIC_ROUTES_COLOR[routeIndex % BASIC_ROUTES_COLOR.length];
}

function getRoadTypeColor(roadType) {
    if (!roadType) return DEFAULT_ROAD_TYPE_COLOR;
    const key = String(roadType).trim().toLowerCase();
    return ROAD_TYPE_COLORS[key] || DEFAULT_ROAD_TYPE_COLOR;
}

function formatEnumLabel(rawValue, dictionary) {
    if (!rawValue) return "Altro";
    const key = String(rawValue).trim().toLowerCase();
    if (dictionary[key]) return dictionary[key];
    const cleaned = key.replace(/_/g, " ");
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function formatDistance(meters) {
    if (meters == null) return "N/D";
    if (meters < 1000) return Math.round(meters) + " m";
    return (meters / 1000).toFixed(1) + " km";
}

function formatDuration(durationStr) {
    if (!durationStr) return "N/D";
    const secondi = parseInt(durationStr.replace("s", ""), 10);
    const ore = Math.floor(secondi / 3600);
    const minuti = Math.floor((secondi % 3600) / 60);
    return ore > 0 ? `${ore}h ${minuti}m` : `${minuti} min`;
}

function checkPlace(googlePlace) {
    if (!googlePlace || !googlePlace.geometry || !googlePlace.geometry.location) {
        console.log("Nessuna coordinata trovata per questo input: ", googlePlace);
        return false;
    }
    return true;
}

function areCoordsAdjacent(coordA, coordB, tolerance = 0.00015) {
    if (!coordA || !coordB) return false;
    return (
        Math.abs(coordA.lat - coordB.lat) <= tolerance &&
        Math.abs(coordA.lng - coordB.lng) <= tolerance
    );
}

/**
 * Unisce in un unico tracciato continuo i segmenti consecutivi adiacenti
 * che appartengono alla stessa tipologia stradale.
 */
function mergeAdjacentSegmentsByRoadType(segments) {
    const mergedGroups = [];
    let currentGroup = null;

    for (const seg of segments || []) {
        const coords = seg.coords || [];
        if (coords.length === 0) continue;

        const roadType = (seg.road_type || "other").trim().toLowerCase();
        const firstPoint = { lat: coords[0].lat, lng: coords[0].lng };

        if (currentGroup && currentGroup.roadType === roadType) {
            const lastPoint = currentGroup.path[currentGroup.path.length - 1];
            if (areCoordsAdjacent(lastPoint, firstPoint)) {
                const pointsToAppend = coords.slice(1).map(c => ({ lat: c.lat, lng: c.lng }));
                currentGroup.path.push(...pointsToAppend);
                continue;
            }
        }

        if (currentGroup) {
            mergedGroups.push(currentGroup);
        }

        currentGroup = {
            roadType,
            path: coords.map(c => ({ lat: c.lat, lng: c.lng }))
        };
    }

    if (currentGroup) {
        mergedGroups.push(currentGroup);
    }

    return mergedGroups;
}


//==========================================
//     FUNZIONI GRAFICA (MAPPA E LEGENDA)
// =========================================

function updateMapLegend(mode) {
    if (!elemMapLegend || !elemMapLegendTitle || !elemMapLegendList) return;

    let title = "";
    let items = [];

    if (mode === "basic") {
        const hasSingleSelection =
            selectedRouteIndex !== null && Boolean(savedGoogleRoutes[selectedRouteIndex]);
        title = hasSingleSelection ? "Percorso Base" : "Percorsi Base";

        if (hasSingleSelection) {
            items = [
                {
                    color: getBasicRouteColor(selectedRouteIndex),
                    label: `Opzione ${selectedRouteIndex + 1}`
                }
            ];
        } else {
            items = savedGoogleRoutes.map((_, index) => ({
                color: getBasicRouteColor(index),
                label: `Opzione ${index + 1}`
            }));
        }
    } else if (mode === "road_type") {
        title = "Tipologia Strada";
        items = [
            { color: ROAD_TYPE_COLORS.highway, label: ROAD_TYPE_LABELS.highway },
            { color: ROAD_TYPE_COLORS.extraurban, label: ROAD_TYPE_LABELS.extraurban },
            { color: ROAD_TYPE_COLORS.urban, label: ROAD_TYPE_LABELS.urban },
            { color: ROAD_TYPE_COLORS.rural, label: ROAD_TYPE_LABELS.rural }
        ];
    } else {
        title = "Qualità Asfalto";
        items = [
            { color: getSegmentColor(5), label: "5 - Ottimo" },
            { color: getSegmentColor(4), label: "4 - Buono" },
            { color: getSegmentColor(3), label: "3 - Discreto" },
            { color: getSegmentColor(2), label: "2 - Scadente" },
            { color: getSegmentColor(1), label: "1 - Critico" }
        ];
    }

    if (items.length === 0) {
        elemMapLegend.style.display = "none";
        if (elemBtnShowAllRoutes) elemBtnShowAllRoutes.style.display = "none";
        return;
    }

    elemMapLegendTitle.textContent = title;
    elemMapLegendList.innerHTML = items
        .map(
            item => `
            <li class="map-legend-item">
                <span class="legend-color-swatch" style="background-color: ${item.color};"></span>
                <span>${item.label}</span>
            </li>
        `
        )
        .join("");

    if (elemBtnShowAllRoutes) {
        const canShowAll = selectedRouteIndex !== null && savedGoogleRoutes.length > 1;
        elemBtnShowAllRoutes.style.display = canShowAll ? "block" : "none";
    }

    elemMapLegend.style.display = "block";
}

function updateMapControlsState() {
    if (!elemMapViewControls) return;

    if (selectedRouteIndex === null || currentMapViewMode === "basic") {
        elemMapViewControls.style.display = "none";
        return;
    }

    elemMapViewControls.style.display = "flex";

    const hasEvaluation = Boolean(evaluatedRoutesData[selectedRouteIndex]);
    const isEvaluatingCurrent = evaluatingRouteIndex === selectedRouteIndex;

    if (elemBtnViewRoadType) {
        elemBtnViewRoadType.classList.toggle("active", currentMapViewMode === "road_type");
    }

    if (elemBtnViewQuality) {
        elemBtnViewQuality.classList.toggle("active", currentMapViewMode === "quality");
        elemBtnViewQuality.disabled = !hasEvaluation;
        elemBtnViewQuality.textContent = isEvaluatingCurrent
            ? "Analisi asfalto..."
            : "Qualità Asfalto";
    }
}

function hideMapOverlays() {
    selectedRouteIndex = null;
    evaluatingRouteIndex = null;
    if (elemMapViewControls) elemMapViewControls.style.display = "none";
    if (elemMapLegend) elemMapLegend.style.display = "none";
    if (elemBtnShowAllRoutes) elemBtnShowAllRoutes.style.display = "none";
    highlightSelectedCard(null);
}

function drawRoadTypeRoute(segments) {
    clearMap();

    const mergedGroups = mergeAdjacentSegmentsByRoadType(segments);

    mergedGroups.forEach(group => {
        if (group.path.length === 0) return;

        const poly = new google.maps.Polyline({
            path: group.path,
            strokeColor: getRoadTypeColor(group.roadType),
            strokeWeight: 5,
            strokeOpacity: 0.95
        });

        poly.setMap(map);
        detailedSegments.push(poly);
    });
}

function drawEvaluatedRoute(summaryData) {
    clearMap();

    const segments = summaryData.classified_segments || [];

    segments.forEach(segment => {
        const path = (segment.coords || []).map(coord => ({
            lat: coord.lat,
            lng: coord.lng
        }));

        if (path.length === 0) return;

        const segmentColor = getSegmentColor(segment.condition_score);

        const poly = new google.maps.Polyline({
            path: path,
            strokeColor: segmentColor,
            strokeWeight: 5,
            strokeOpacity: 0.95
        });

        poly.setMap(map);
        detailedSegments.push(poly);
    });
}

function setMapViewMode(mode) {
    if (selectedRouteIndex === null) return;

    if (mode === "quality") {
        const summaryData = evaluatedRoutesData[selectedRouteIndex];
        if (!summaryData) return;

        currentMapViewMode = "quality";
        drawEvaluatedRoute(summaryData);
    } else {
        const sourceData =
            evaluatedRoutesData[selectedRouteIndex] ||
            classifiedRoutesData[selectedRouteIndex];
        if (!sourceData) return;

        currentMapViewMode = "road_type";
        drawRoadTypeRoute(sourceData.classified_segments || []);
    }

    updateMapLegend(currentMapViewMode);
    updateMapControlsState();
}

function drawBasicRoute(route, routeIndex) {
    const coordinates = decodePolylineFromRoute(route);

    const poly = new google.maps.Polyline({
        path: coordinates,
        strokeColor: getBasicRouteColor(routeIndex),
        strokeWeight: 4,
        strokeOpacity: 0.85
    });

    poly.addListener("click", () => {
        handleRouteSelection(routeIndex);
    });

    poly.setMap(map);
    basicPolylines.push(poly);
}

function showAllBasicRoutes() {
    if (!savedGoogleRoutes || savedGoogleRoutes.length === 0) return;

    clearMap();
    selectedRouteIndex = null;
    currentMapViewMode = "basic";

    savedGoogleRoutes.forEach((route, index) => {
        drawBasicRoute(route, index);
    });

    highlightSelectedCard(null);
    updateMapControlsState();
    updateMapLegend("basic");
}

function showSingleBasicRoute(routeIndex) {
    const googleRoute = savedGoogleRoutes[routeIndex];
    if (!googleRoute) return;

    clearMap();
    selectedRouteIndex = routeIndex;
    currentMapViewMode = "basic";

    drawBasicRoute(googleRoute, routeIndex);

    highlightSelectedCard(routeIndex);
    updateMapControlsState();
    updateMapLegend("basic");
}


//==========================================
//          FUNZIONI GRAFICA (CARD)
// =========================================

function highlightSelectedCard(activeIndex) {
    const hasSelection = activeIndex !== null && activeIndex !== undefined;

    if (elemRouteResultsGrid) {
        elemRouteResultsGrid.classList.toggle("has-selected-route", hasSelection);
    }

    const cards = document.querySelectorAll(".route-card");
    cards.forEach(card => {
        const cardIndex = Number(card.dataset.routeIndex);
        const isSelected = hasSelection && cardIndex === activeIndex;
        card.classList.toggle("is-selected", isSelected);
        card.classList.toggle("is-dimmed", hasSelection && !isSelected);
    });
}

function renderRoutesCards(routes) {
    if (!elemRouteResultsGrid) return;

    elemRouteResultsGrid.classList.remove("has-selected-route");
    elemRouteResultsGrid.innerHTML = "";

    routes.forEach((route, index) => {
        const distanceKms = formatDistance(route.distanceMeters);
        const durationStr = formatDuration(route.duration);
        const via = "Opzione " + (index + 1);
        const routeColor = getBasicRouteColor(index);

        const htmlCard = `
        <article class="route-card" data-route-index="${index}" style="--route-color: ${routeColor};">
            <div class="card-image-wrapper">
                <div class="card-placeholder-map">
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

                <div class="route-quality-box">
                    <div class="quality-header">
                        <span class="quality-title">Qualità Asfalto</span>
                        <span id="score-badge-${index}" class="quality-badge">? / 5</span>
                    </div>

                    <div id="status-text-${index}" class="quality-status">
                        Classificazione strade in corso...
                    </div>

                    <div id="extra-metrics-${index}" class="quality-extra-metrics" style="display: none;"></div>

                    <div id="road-types-${index}" class="data-subsection" style="display: none;"></div>

                    <div id="surface-types-${index}" class="data-subsection" style="display: none;"></div>
                </div>

                <div class="card-actions">
                    <button type="button" id="btn-route-${index}" class="btn-view-route" data-route-index="${index}">Analizza percorso</button>
                    <button type="button" id="btn-gotogmaps-${index}" class="btn-gotogmaps" data-route-index="${index}">Vai a Maps</button>
                </div>
            </div>
        </article>`;

        elemRouteResultsGrid.insertAdjacentHTML("beforeend", htmlCard);
    });
}

function updateCardWithClassification(index, classificationData) {
    const statusElem = document.getElementById(`status-text-${index}`);
    const roadTypesElem = document.getElementById(`road-types-${index}`);

    if (statusElem) {
        statusElem.textContent = "Strade classificate. Premi 'Analizza percorso' per valutare l'asfalto.";
    }

    if (!roadTypesElem) return;

    const byRoadType = classificationData.distance_by_road_type || {};
    const nonClassifiedMeters = classificationData.distance_by_non_classified_segments || 0;

    const sortedEntries = Object.entries(byRoadType)
        .filter(([, meters]) => meters > 0)
        .sort((a, b) => b[1] - a[1]);

    const totalMeters =
        sortedEntries.reduce((acc, [, m]) => acc + m, 0) + nonClassifiedMeters;

    if (sortedEntries.length === 0 && nonClassifiedMeters <= 0) {
        roadTypesElem.style.display = "none";
        return;
    }

    let listItemsHtml = sortedEntries
        .map(([roadType, meters]) => {
            const cssKey = String(roadType).trim().toLowerCase();
            const label = formatEnumLabel(roadType, ROAD_TYPE_LABELS);
            const perc = totalMeters > 0 ? Math.round((meters / totalMeters) * 100) : 0;

            return `
                <li class="road-breakdown-item road-type-${cssKey}">
                    <span class="road-label">
                        <span class="road-dot"></span>
                        ${label}
                    </span>
                    <span class="road-value">
                        ${formatDistance(meters)}<span class="road-percent">(${perc}%)</span>
                    </span>
                </li>
            `;
        })
        .join("");

    if (nonClassifiedMeters > 0) {
        const perc = totalMeters > 0 ? Math.round((nonClassifiedMeters / totalMeters) * 100) : 0;
        listItemsHtml += `
            <li class="road-breakdown-item is-unclassified">
                <span class="road-label">
                    <span class="road-dot"></span>
                    Non classificato
                </span>
                <span class="road-value">
                    ${formatDistance(nonClassifiedMeters)}<span class="road-percent">(${perc}%)</span>
                </span>
            </li>
        `;
    }

    roadTypesElem.innerHTML = `
        <div class="data-subsection-title">Tipologia stradale</div>
        <ul class="road-breakdown-list">${listItemsHtml}</ul>
    `;
    roadTypesElem.style.display = "flex";
}

function updateCardWithEvaluation(index, summaryData) {
    const badgeElem = document.getElementById(`score-badge-${index}`);
    const statusElem = document.getElementById(`status-text-${index}`);
    const metricsElem = document.getElementById(`extra-metrics-${index}`);
    const surfaceTypesElem = document.getElementById(`surface-types-${index}`);
    const btnElem = document.getElementById(`btn-route-${index}`);

    if (badgeElem) {
        if (summaryData.quality_score != null) {
            const roundedScore = Math.round(summaryData.quality_score);
            badgeElem.textContent = `${summaryData.quality_score.toFixed(1)} / 5`;
            badgeElem.style.backgroundColor = getSegmentColor(summaryData.quality_score);
            badgeElem.style.color = roundedScore === 4 ? "#1e293b" : "#ffffff";
        } else {
            badgeElem.textContent = "N/D";
        }
    }

    if (statusElem) {
        statusElem.textContent = "Analisi qualità asfalto completata.";
    }

    if (btnElem) {
        btnElem.textContent = "Mostra su mappa";
    }

    if (metricsElem) {
        const coveragePerc = Math.round((summaryData.coverage || 0) * 100);
        const hasCritical = summaryData.critical_m > 0;

        metricsElem.innerHTML = `
            <div class="metric-item">
                <span class="metric-label">Copertura</span>
                <span class="metric-value">${coveragePerc}%</span>
            </div>
            <div class="metric-item ${hasCritical ? "is-critical" : "is-ok"}">
                <span class="metric-label">Tratti critici</span>
                <span class="metric-value">${hasCritical ? formatDistance(summaryData.critical_m) : "Nessuno"}</span>
            </div>
        `;
        metricsElem.style.display = "grid";
    }

    if (surfaceTypesElem && summaryData.distance_by_surface) {
        const sortedSurfaces = Object.entries(summaryData.distance_by_surface)
            .filter(([, meters]) => meters > 0)
            .sort((a, b) => b[1] - a[1]);

        if (sortedSurfaces.length > 0) {
            const pillsHtml = sortedSurfaces
                .map(([surfaceType, meters]) => {
                    const cssKey = String(surfaceType).trim().toLowerCase();
                    const label = formatEnumLabel(surfaceType, SURFACE_TYPE_LABELS);
                    return `<span class="surface-pill surface-type-${cssKey}">${label} <strong>${formatDistance(meters)}</strong></span>`;
                })
                .join("");

            surfaceTypesElem.innerHTML = `
                <div class="data-subsection-title">Tipo di superficie</div>
                <div class="surface-pills-list">${pillsHtml}</div>
            `;
            surfaceTypesElem.style.display = "flex";
        } else {
            surfaceTypesElem.style.display = "none";
        }
    }
}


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
    elemRouteResultsGrid.addEventListener("click", (event) => {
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

        const routeCard = event.target.closest(".route-card");
        if (routeCard) {
            const index = Number(routeCard.dataset.routeIndex);
            handleBasicCardSelection(index);
        }
    });
}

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
//   FUNZIONI PER LINK DIRETTO A MAPS
// =========================================

function formatLatLngPoint(latLngPoint) {
    const lat = latLngPoint.lat().toFixed(5);
    const lng = latLngPoint.lng().toFixed(5);

    return `${lat},${lng}`;
}

function buildGoogleMapsRouteUrl(googleRoute, maxWaypoints = 9) {
    if (!googleRoute?.polyline?.encodedPolyline) {
        return "#";
    }

    const coordinates = decodePolylineFromRoute(googleRoute);
    const coordinatesLength = coordinates.length;

    if (coordinatesLength < 2) {
        return "#";
    }

    const origin = formatLatLngPoint(coordinates[0]);
    const destination = formatLatLngPoint(coordinates[coordinatesLength - 1]);

    const count = Math.min(maxWaypoints, coordinatesLength - 2);
    const step = (coordinatesLength - 1) / (count + 1);

    const intermediateCoordinates = [];

    for (let i = 1; i <= count; i++) {
        const formattedPoint = formatLatLngPoint(coordinates[Math.round(i * step)]);
        if (
            formattedPoint !== origin &&
            formattedPoint !== destination &&
            !intermediateCoordinates.includes(formattedPoint)
        ) {
            intermediateCoordinates.push(formattedPoint);
        }
    }

    const params = new URLSearchParams({
        api: "1",
        origin: origin,
        destination: destination,
        travelmode: "driving",
    });

    if (intermediateCoordinates.length > 0) {
        params.set("waypoints", intermediateCoordinates.join("|"));
    }

    return `https://www.google.com/maps/dir/?${params.toString()}`;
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
}

window.initMap = initMap;


//TODO: Suddividire in maniera questo file e rendere il pulsante esci funzionante con redirect a index.html e delete del jwt