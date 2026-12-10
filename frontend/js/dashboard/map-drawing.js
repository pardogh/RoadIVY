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

            if (savedGoogleRoutes.length > 1) {
                const c0 = getBasicRouteColor(0);
                const c1 = getBasicRouteColor(1);
                const gradient =
                    savedGoogleRoutes.length >= 3
                        ? `repeating-linear-gradient(90deg, ${c0} 0 4px, ${c1} 4px 8px, ${getBasicRouteColor(2)} 8px 12px)`
                        : `repeating-linear-gradient(90deg, ${c0} 0 5px, ${c1} 5px 10px)`;

                items.push({
                    background: gradient,
                    label: "Tratto condiviso (zebrato)"
                });
            }
        }
    } else if (mode === "road_type") {
        title = "Tipologia Strada";
        items = Object.entries(ROAD_TYPE_LABELS).map(([key, label]) => ({
            color: ROAD_TYPE_COLORS[key] || DEFAULT_ROAD_TYPE_COLOR,
            label
        }));
    } else if (mode === "quality") {
        title = "Qualità Asfalto";
        elemMapLegendTitle.textContent = title;

        const c5 = getSegmentColor(5);
        const c4 = getSegmentColor(4);
        const c3 = getSegmentColor(3);
        const c2 = getSegmentColor(2);
        const c1 = getSegmentColor(1);

        elemMapLegendList.innerHTML = `
            <li class="map-legend-gradient">
                <div class="legend-gradient-bar" style="background: linear-gradient(to bottom, ${c5} 0%, ${c4} 25%, ${c3} 50%, ${c2} 75%, ${c1} 100%);"></div>
                <div class="legend-gradient-labels">
                    <span class="legend-gradient-tick"><strong>5.0</strong><span>Ottimo</span></span>
                    <span class="legend-gradient-tick"><strong>4.0</strong><span>Buono</span></span>
                    <span class="legend-gradient-tick"><strong>3.0</strong><span>Discreto</span></span>
                    <span class="legend-gradient-tick"><strong>2.0</strong><span>Scadente</span></span>
                    <span class="legend-gradient-tick"><strong>1.0</strong><span>Critico</span></span>
                </div>
            </li>
        `;

        if (elemBtnShowAllRoutes) {
            const canShowAll = selectedRouteIndex !== null && savedGoogleRoutes.length > 1;
            elemBtnShowAllRoutes.style.display = canShowAll ? "block" : "none";
        }

        elemMapLegend.style.display = "block";
        return;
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
                <span class="legend-color-swatch" style="background: ${item.background || item.color};"></span>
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

    if (!savedGoogleRoutes || savedGoogleRoutes.length === 0) {
        elemMapViewControls.style.display = "none";
        return;
    }

    elemMapViewControls.style.display = "flex";

    const targetIndex = selectedRouteIndex !== null ? selectedRouteIndex : 0;
    const hasClassification = Boolean(
        classifiedRoutesData[targetIndex] || evaluatedRoutesData[targetIndex]
    );
    const hasEvaluation = Boolean(evaluatedRoutesData[targetIndex]);
    const isEvaluatingCurrent = evaluatingRouteIndex === targetIndex;

    if (elemBtnViewBasic) {
        elemBtnViewBasic.classList.toggle("active", currentMapViewMode === "basic");
    }

    if (elemBtnViewRoadType) {
        elemBtnViewRoadType.classList.toggle("active", currentMapViewMode === "road_type");
        elemBtnViewRoadType.disabled = !hasClassification;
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

function drawRoadTypeRoute(segments, shouldClear = true, routeIndex = null) {
    if (shouldClear) {
        clearMap();
    }

    const mergedGroups = mergeAdjacentSegmentsByRoadType(segments);

    mergedGroups.forEach(group => {
        if (group.path.length === 0) return;

        const poly = new google.maps.Polyline({
            path: group.path,
            strokeColor: getRoadTypeColor(group.roadType),
            strokeWeight: 5,
            strokeOpacity: 0.92
        });

        if (routeIndex !== null) {
            poly.addListener("click", () => {
                selectedRouteIndex = routeIndex;
                highlightSelectedCard(routeIndex);
                setMapViewMode("road_type");
            });
        }

        poly.setMap(map);
        detailedSegments.push(poly);
    });
}

function _toLatLngLiteral(pt) {
    if (!pt) return null;
    if (typeof pt.lat === "function") {
        return { lat: pt.lat(), lng: pt.lng() };
    }
    return { lat: Number(pt.lat), lng: Number(pt.lng) };
}

function _pickLabelPositionForRoute(routeIndex, allPaths) {
    const path = allPaths[routeIndex];
    if (!path || path.length === 0) return null;

    const fallbackRatios = [0.35, 0.5, 0.65];
    const fallbackIdx = Math.min(
        path.length - 1,
        Math.floor(path.length * fallbackRatios[routeIndex % fallbackRatios.length])
    );

    if (allPaths.length <= 1 || path.length < 5) {
        return _toLatLngLiteral(path[fallbackIdx]);
    }

    // Campiona ~24 candidati tra il 20% e l'80% del percorso e sceglie il più lontano dagli altri percorsi
    const startIdx = Math.floor(path.length * 0.2);
    const endIdx = Math.floor(path.length * 0.8);
    const step = Math.max(1, Math.floor((endIdx - startIdx) / 24));

    const otherSamples = [];
    allPaths.forEach((otherPath, idx) => {
        if (idx === routeIndex || !otherPath || otherPath.length === 0) return;
        const oStep = Math.max(1, Math.floor(otherPath.length / 80));
        for (let j = 0; j < otherPath.length; j += oStep) {
            otherSamples.push(_toLatLngLiteral(otherPath[j]));
        }
    });

    if (otherSamples.length === 0) {
        return _toLatLngLiteral(path[fallbackIdx]);
    }

    let bestPt = _toLatLngLiteral(path[fallbackIdx]);
    let bestMinDistSq = -1;

    for (let i = startIdx; i <= endIdx; i += step) {
        const cand = _toLatLngLiteral(path[i]);
        let minDistSq = Infinity;
        for (let k = 0; k < otherSamples.length; k++) {
            const dLat = cand.lat - otherSamples[k].lat;
            const dLng = cand.lng - otherSamples[k].lng;
            const dSq = dLat * dLat + dLng * dLng;
            if (dSq < minDistSq) minDistSq = dSq;
        }
        if (minDistSq > bestMinDistSq) {
            bestMinDistSq = minDistSq;
            bestPt = cand;
        }
    }

    return bestPt;
}

function _createRouteLabelOverlay(position, route, routeIndex) {
    const routeColor = getBasicRouteColor(routeIndex);
    const durationText = formatDuration(route.duration);
    const distanceText = formatDistance(route.distanceMeters);

    const overlay = new google.maps.OverlayView();
    overlay.position = new google.maps.LatLng(position.lat, position.lng);
    overlay.div = null;

    overlay.onAdd = function () {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "map-route-label";
        btn.style.setProperty("--route-label-color", routeColor);
        btn.title = `Opzione ${routeIndex + 1} — ${durationText} (${distanceText})`;
        btn.innerHTML = `
            <span class="map-route-label-dot"></span>
            <span class="map-route-label-time">${escapeHtml(durationText)}</span>
            <span class="map-route-label-sep">·</span>
            <span class="map-route-label-dist">${escapeHtml(distanceText)}</span>
        `;

        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            handleBasicCardSelection(routeIndex);
        });

        this.div = btn;
        const panes = this.getPanes();
        if (panes && panes.overlayMouseTarget) {
            panes.overlayMouseTarget.appendChild(btn);
        }
    };

    overlay.draw = function () {
        if (!this.div) return;
        const projection = this.getProjection();
        if (!projection) return;
        const point = projection.fromLatLngToDivPixel(this.position);
        if (!point) return;
        this.div.style.left = `${point.x}px`;
        this.div.style.top = `${point.y}px`;
    };

    overlay.onRemove = function () {
        if (this.div && this.div.parentNode) {
            this.div.parentNode.removeChild(this.div);
        }
        this.div = null;
    };

    overlay.setMap(map);
    return overlay;
}

function renderRouteLabels(routeIndices) {
    if (!map || !savedGoogleRoutes || savedGoogleRoutes.length === 0) return;

    routeLabelOverlays.forEach(ov => ov.setMap(null));
    routeLabelOverlays = [];

    const allPaths = savedGoogleRoutes.map(r => decodePolylineFromRoute(r));

    routeIndices.forEach(idx => {
        const route = savedGoogleRoutes[idx];
        if (!route) return;
        const pos = _pickLabelPositionForRoute(idx, allPaths);
        if (!pos) return;
        routeLabelOverlays.push(_createRouteLabelOverlay(pos, route, idx));
    });
}

function showAllRoadTypeRoutes() {
    if (!savedGoogleRoutes || savedGoogleRoutes.length === 0) return;

    clearMap();
    selectedRouteIndex = null;
    currentMapViewMode = "road_type";

    savedGoogleRoutes.forEach((_, index) => {
        const sourceData = evaluatedRoutesData[index] || classifiedRoutesData[index];
        if (sourceData?.classified_segments) {
            drawRoadTypeRoute(sourceData.classified_segments, false, index);
        }
    });

    renderRouteLabels(savedGoogleRoutes.map((_, i) => i));
    highlightSelectedCard(null);
    updateMapLegend("road_type");
    updateMapControlsState();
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
    if (!savedGoogleRoutes || savedGoogleRoutes.length === 0) return;

    if (mode === "basic") {
        if (selectedRouteIndex !== null) {
            showSingleBasicRoute(selectedRouteIndex);
        } else {
            showAllBasicRoutes();
        }
        return;
    }

    if (mode === "road_type") {
        if (selectedRouteIndex === null) {
            showAllRoadTypeRoutes();
            return;
        }

        const sourceData =
            evaluatedRoutesData[selectedRouteIndex] ||
            classifiedRoutesData[selectedRouteIndex];
        if (!sourceData) return;

        currentMapViewMode = "road_type";
        drawRoadTypeRoute(sourceData.classified_segments || [], true);
        renderRouteLabels([selectedRouteIndex]);
        updateMapLegend(currentMapViewMode);
        updateMapControlsState();
        return;
    }

    if (mode === "quality") {
        if (selectedRouteIndex === null) {
            selectedRouteIndex = 0;
            highlightSelectedCard(0);
        }

        const summaryData = evaluatedRoutesData[selectedRouteIndex];
        if (!summaryData) return;

        currentMapViewMode = "quality";
        drawEvaluatedRoute(summaryData);
        renderRouteLabels([selectedRouteIndex]);
        updateMapLegend(currentMapViewMode);
        updateMapControlsState();
    }
}

function drawBasicRoute(route, routeIndex, totalRoutes = 1) {
    const coordinates = decodePolylineFromRoute(route);
    const routeColor = getBasicRouteColor(routeIndex);

    // 1. Traccia solida di base (visibile piena dove il percorso non si sovrappone)
    const basePoly = new google.maps.Polyline({
        path: coordinates,
        strokeColor: routeColor,
        strokeWeight: 5,
        strokeOpacity: 0.9,
        zIndex: 10 + routeIndex
    });

    basePoly.addListener("click", () => {
        handleRouteSelection(routeIndex);
    });

    basePoly.setMap(map);
    basicPolylines.push(basePoly);

    // 2. Quando sono visibili più percorsi, sovrappone trattini sfalsati:
    //    dove un percorso è da solo (colore su stesso colore) resta pieno;
    //    dove due o più percorsi si sovrappongono emerge l'effetto zebrato alternato.
    if (totalRoutes > 1) {
        const dashStepPx = 12;
        const dashPoly = new google.maps.Polyline({
            path: coordinates,
            strokeOpacity: 0,
            zIndex: 30 + routeIndex,
            icons: [
                {
                    icon: {
                        path: "M 0,-1 0,1",
                        strokeColor: routeColor,
                        strokeOpacity: 0.95,
                        strokeWeight: 5,
                        scale: 5
                    },
                    offset: `${routeIndex * dashStepPx}px`,
                    repeat: `${totalRoutes * dashStepPx}px`
                }
            ]
        });

        dashPoly.addListener("click", () => {
            handleRouteSelection(routeIndex);
        });

        dashPoly.setMap(map);
        basicPolylines.push(dashPoly);
    }
}

function showAllBasicRoutes() {
    if (!savedGoogleRoutes || savedGoogleRoutes.length === 0) return;

    clearMap();
    selectedRouteIndex = null;
    currentMapViewMode = "basic";

    const totalRoutes = savedGoogleRoutes.length;
    savedGoogleRoutes.forEach((route, index) => {
        drawBasicRoute(route, index, totalRoutes);
    });

    renderRouteLabels(savedGoogleRoutes.map((_, i) => i));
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
    renderRouteLabels([routeIndex]);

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

const POI_SUBCATEGORY_LABELS = {
    fuel: "Distributore",
    charging_station: "Colonnina ricarica",
    restaurant: "Ristorante",
    cafe: "Bar / Caffè",
    bar: "Bar",
    pub: "Pub",
    fast_food: "Fast food",
    ice_cream: "Gelateria",
    car_repair: "Autofficina",
    tyres: "Gommista",
    motorcycle: "Officina moto",
    museum: "Museo",
    castle: "Castello",
    monument: "Monumento",
    memorial: "Memoriale",
    ruins: "Rovine storiche",
    archaeological_site: "Sito archeologico",
    attraction: "Attrazione",
    viewpoint: "Belvedere",
    peak: "Vetta / Passo",
    waterfall: "Cascata",
    park: "Parco",
    picnic_site: "Area picnic",
    camp_site: "Campeggio"
};

function formatPoiSubcategory(rawSubcategory) {
    if (!rawSubcategory) return "";
    const key = String(rawSubcategory).trim().toLowerCase();
    if (POI_SUBCATEGORY_LABELS[key]) return POI_SUBCATEGORY_LABELS[key];
    const cleaned = key.replace(/_/g, " ");
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function formatOpeningHoursHtml(rawHours) {
    if (!rawHours || !String(rawHours).trim()) {
        return `<span class="poi-hours-empty">Orari non disponibili</span>`;
    }

    const trimmed = String(rawHours).trim();
    if (trimmed === "24/7") {
        return `<span class="poi-hours-pill is-247">Aperto 24/7</span>`;
    }

    const translated = trimmed
        .replace(/\bMo\b/g, "Lun")
        .replace(/\bTu\b/g, "Mar")
        .replace(/\bWe\b/g, "Mer")
        .replace(/\bTh\b/g, "Gio")
        .replace(/\bFr\b/g, "Ven")
        .replace(/\bSa\b/g, "Sab")
        .replace(/\bSu\b/g, "Dom")
        .replace(/\bPH\b/g, "Festivi")
        .replace(/\boff\b/gi, "Chiuso");

    const lines = translated
        .split(";")
        .map(part => part.trim())
        .filter(Boolean);

    return lines
        .map(line => `<span class="poi-hours-line">${escapeHtml(line)}</span>`)
        .join("");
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
            const subLabel = formatPoiSubcategory(poi.subcategory);
            const showBrand = Boolean(poi.brand && poi.brand !== poi.name);
            const distText = poi.distance_m != null ? `${formatDistance(poi.distance_m)} dal percorso` : null;
            const coordsText = `${Number(poi.lat).toFixed(4)}, ${Number(poi.lng).toFixed(4)}`;
            const hoursContent = formatOpeningHoursHtml(poi.opening_hours);
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${poi.lat},${poi.lng}`)}`;
            const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${poi.lat},${poi.lng}`)}`;

            poiInfoWindow.setContent(`
                <div class="poi-infowindow" style="--poi-accent: ${cfg.color};">
                    <div class="poi-iw-header">
                        <div class="poi-iw-badges">
                            <span class="poi-infowindow-badge" style="background-color: ${cfg.color};">${escapeHtml(cfg.label)}</span>
                            ${subLabel ? `<span class="poi-iw-subbadge">${escapeHtml(subLabel)}</span>` : ""}
                        </div>
                        <h4 class="poi-infowindow-title">${escapeHtml(title)}</h4>
                        ${showBrand ? `<div class="poi-iw-brand">${escapeHtml(poi.brand)}</div>` : ""}
                    </div>

                    <div class="poi-iw-details">
                        ${distText ? `
                            <div class="poi-iw-row">
                                <svg class="poi-iw-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                                    <circle cx="12" cy="10" r="3"></circle>
                                </svg>
                                <span>${escapeHtml(distText)}</span>
                            </div>
                        ` : ""}

                        <div class="poi-iw-row poi-iw-row-hours">
                            <svg class="poi-iw-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <circle cx="12" cy="12" r="10"></circle>
                                <polyline points="12 6 12 12 16 14"></polyline>
                            </svg>
                            <div class="poi-iw-hours-list">${hoursContent}</div>
                        </div>

                        <div class="poi-iw-row poi-iw-coords">
                            <svg class="poi-iw-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <circle cx="12" cy="12" r="3"></circle>
                                <path d="M12 2v3M12 19v3M2 12h3M19 12h3"></path>
                            </svg>
                            <span>${coordsText}</span>
                        </div>
                    </div>

                    <div class="poi-iw-actions">
                        <a class="poi-iw-btn poi-iw-btn-primary" href="${dirUrl}" target="_blank" rel="noopener noreferrer">Indicazioni</a>
                        <a class="poi-iw-btn poi-iw-btn-secondary" href="${mapsUrl}" target="_blank" rel="noopener noreferrer">Apri su Maps ↗</a>
                    </div>
                </div>
            `);
            poiInfoWindow.open({ anchor: marker, map: map });
        });

        poiMarkers.push(marker);
    });
}