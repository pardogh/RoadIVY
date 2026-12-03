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


//==========================================
//     MARKER POI VETTORIALI SULLA MAPPA
// =========================================

function buildPoiPinIcon(category) {
    const cfg = POI_CATEGORY_CONFIG[category] || {
        label: "POI",
        color: "#0284c7",
        iconSvg: `<circle cx="12" cy="12" r="4" fill="#ffffff"/>`
    };

    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44">
            <path d="M18 2C9.7 2 3 8.7 3 17c0 10.2 12.6 22.8 14.3 24.4a1 1 0 0 0 1.4 0C20.4 39.8 33 27.2 33 17 33 8.7 26.3 2 18 2z" fill="${cfg.color}" stroke="#ffffff" stroke-width="2"/>
            <g transform="translate(6, 5)">${cfg.iconSvg}</g>
        </svg>
    `.trim();

    return {
        url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
        scaledSize: new google.maps.Size(34, 42),
        anchor: new google.maps.Point(17, 41)
    };
}

function clearPoiMarkers() {
    poiMarkers.forEach(marker => marker.setMap(null));
    poiMarkers = [];
    if (poiInfoWindow) {
        poiInfoWindow.close();
    }
}

function drawPoiMarkers(pois) {
    clearPoiMarkers();
    if (!map || !Array.isArray(pois) || pois.length === 0) return;

    if (!poiInfoWindow) {
        poiInfoWindow = new google.maps.InfoWindow();
    }

    pois.forEach(poi => {
        if (poi.lat == null || poi.lng == null) return;

        const cfg = POI_CATEGORY_CONFIG[poi.category] || {
            label: poi.category || "POI",
            color: "#0284c7"
        };

        const title = poi.name || poi.brand || cfg.label;
        const marker = new google.maps.Marker({
            map: map,
            position: { lat: Number(poi.lat), lng: Number(poi.lng) },
            title: title,
            icon: buildPoiPinIcon(poi.category),
            zIndex: 50
        });

        marker.addListener("click", () => {
            const subLabel = poi.subcategory
                ? escapeHtml(String(poi.subcategory).replace(/_/g, " "))
                : "";
            const brandHtml =
                poi.brand && poi.brand !== poi.name
                    ? `<p class="poi-infowindow-meta"><strong>Brand:</strong> ${escapeHtml(poi.brand)}</p>`
                    : "";
            const hoursHtml = poi.opening_hours
                ? `<p class="poi-infowindow-meta"><strong>Orari:</strong> ${escapeHtml(poi.opening_hours)}</p>`
                : "";
            const distHtml =
                poi.distance_m != null
                    ? `<p class="poi-infowindow-meta"><strong>Distanza dal percorso:</strong> ${formatDistance(poi.distance_m)}</p>`
                    : "";
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${poi.lat},${poi.lng}`)}`;

            poiInfoWindow.setContent(`
                <div class="poi-infowindow">
                    <span class="poi-infowindow-badge" style="background-color: ${cfg.color};">${escapeHtml(cfg.label)}</span>
                    <h4 class="poi-infowindow-title">${escapeHtml(title)}</h4>
                    ${subLabel ? `<p class="poi-infowindow-meta">${subLabel}</p>` : ""}
                    ${brandHtml}
                    ${distHtml}
                    ${hoursHtml}
                    <a class="poi-infowindow-link" href="${mapsUrl}" target="_blank" rel="noopener noreferrer">Apri su Google Maps →</a>
                </div>
            `);
            poiInfoWindow.open({ anchor: marker, map: map });
        });

        poiMarkers.push(marker);
    });
}