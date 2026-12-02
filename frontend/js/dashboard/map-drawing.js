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

function fitMapAndPlaceMarkers(googleRoute) {
    if (!map || !googleRoute?.polyline?.encodedPolyline) return;

    const path = decodePolylineFromRoute(googleRoute);
    if (path.length === 0) return;

    if (markerPartenza) markerPartenza.setMap(null);
    if (markerDestinazione) markerDestinazione.setMap(null);

    markerPartenza = new google.maps.Marker({ map, position: path[0] });
    markerDestinazione = new google.maps.Marker({ map, position: path[path.length - 1] });

    const bounds = new google.maps.LatLngBounds();
    path.forEach(pt => bounds.extend(pt));
    map.fitBounds(bounds);
}