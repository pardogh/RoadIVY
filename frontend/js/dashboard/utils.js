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

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function clearMap() {
    basicPolylines.forEach(elem => elem.setMap(null));
    detailedSegments.forEach(elem => elem.setMap(null));
    routeLabelOverlays.forEach(overlay => overlay.setMap(null));
    basicPolylines = [];
    detailedSegments = [];
    routeLabelOverlays = [];
}

function decodeEncodedPolylineJS(encoded) {
    const points = [];
    let index = 0;
    let lat = 0;
    let lng = 0;

    while (index < encoded.length) {
        let b;
        let shift = 0;
        let result = 0;
        do {
            b = encoded.charCodeAt(index++) - 63;
            result |= (b & 0x1f) << shift;
            shift += 5;
        } while (b >= 0x20);
        lat += (result & 1) ? ~(result >> 1) : (result >> 1);

        shift = 0;
        result = 0;
        do {
            b = encoded.charCodeAt(index++) - 63;
            result |= (b & 0x1f) << shift;
            shift += 5;
        } while (b >= 0x20);
        lng += (result & 1) ? ~(result >> 1) : (result >> 1);

        points.push({ lat: lat / 1e5, lng: lng / 1e5 });
    }

    return points;
}

function decodePolylineFromRoute(route) {
    const encodedPolyline =
        typeof route?.polyline === "string"
            ? route.polyline
            : route?.polyline?.encodedPolyline;

    if (!encodedPolyline) return [];

    if (typeof google !== "undefined" && google.maps?.geometry?.encoding) {
        return google.maps.geometry.encoding.decodePath(encodedPolyline);
    }

    return decodeEncodedPolylineJS(encodedPolyline);
}

function formatPreviewPlaceLabel(rawLabel) {
    if (!rawLabel || typeof rawLabel !== "string") return "";
    const firstPart = rawLabel.split(",")[0].trim();
    if (!firstPart) return "";
    return firstPart.length > 18 ? `${firstPart.slice(0, 17).trim()}…` : firstPart;
}

function buildRoutePreviewSvg(route, strokeColor = "#2563eb", uid = "0", labels = {}) {
    const fallbackSvg = `
        <svg fill="currentColor" viewBox="0 0 24 24" width="48" height="48" aria-hidden="true">
            <path d="M9 20.5L3 17.5V3.5L9 6.5M9 20.5L15 17.5M9 20.5V6.5M15 17.5L21 20.5V6.5L15 3.5M15 17.5V3.5M9 6.5L15 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;

    const encodedPolyline =
        typeof route?.polyline === "string"
            ? route.polyline
            : route?.polyline?.encodedPolyline;

    if (!encodedPolyline) return fallbackSvg;

    const rawPoints = decodeEncodedPolylineJS(encodedPolyline);
    if (rawPoints.length < 2) return fallbackSvg;

    // Sottocampiona a max 120 punti mantenendo sempre partenza e arrivo
    const MAX_SVG_POINTS = 120;
    let points = rawPoints;
    if (rawPoints.length > MAX_SVG_POINTS) {
        points = [];
        const step = (rawPoints.length - 1) / (MAX_SVG_POINTS - 1);
        for (let i = 0; i < MAX_SVG_POINTS; i++) {
            points.push(rawPoints[Math.round(i * step)]);
        }
    }

    let minLat = Infinity, maxLat = -Infinity;
    for (const p of points) {
        if (p.lat < minLat) minLat = p.lat;
        if (p.lat > maxLat) maxLat = p.lat;
    }

    const midLatRad = ((minLat + maxLat) / 2) * (Math.PI / 180);
    const cosLat = Math.max(0.1, Math.cos(midLatRad));

    const projected = points.map(p => ({ x: p.lng * cosLat, y: p.lat }));

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of projected) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
    }

    const width = 320;
    const height = 140;
    const padX = 32;
    const padTop = 44;
    const padBottom = 22;
    const usableW = width - padX * 2;
    const usableH = height - padTop - padBottom;

    const spanX = maxX - minX;
    const spanY = maxY - minY;
    const scale =
        spanX === 0 && spanY === 0
            ? 1
            : Math.min(
                  spanX > 0 ? usableW / spanX : Infinity,
                  spanY > 0 ? usableH / spanY : Infinity
              );

    const drawnW = spanX * scale;
    const drawnH = spanY * scale;
    const offsetX = padX + (usableW - drawnW) / 2;
    const offsetY = padTop + (usableH - drawnH) / 2;

    const svgCoords = projected.map(p => ({
        x: +(offsetX + (p.x - minX) * scale).toFixed(1),
        y: +(offsetY + (maxY - p.y) * scale).toFixed(1),
    }));

    const pointsAttr = svgCoords.map(p => `${p.x},${p.y}`).join(" ");
    const startPt = svgCoords[0];
    const endPt = svgCoords[svgCoords.length - 1];
    const patternId = `route-grid-${String(uid).replace(/[^a-zA-Z0-9_-]/g, "")}`;

    const buildPointLabel = (pt, otherPt, rawText) => {
        const text = formatPreviewPlaceLabel(rawText);
        if (!text) return "";

        let anchor = "middle";
        let tx = pt.x;
        if (pt.x >= width * 0.62) {
            anchor = "end";
            tx = Math.min(width - 8, pt.x - 8);
        } else if (pt.x <= width * 0.38) {
            anchor = "start";
            tx = Math.max(8, pt.x + 8);
        }

        const preferBelow =
            pt.y < padTop + 12 ||
            (Math.abs(pt.x - otherPt.x) < 90 && pt.y > otherPt.y);
        let ty = preferBelow ? pt.y + 15 : pt.y - 9;
        ty = Math.max(padTop + 8, Math.min(height - 6, ty));

        return `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}" font-size="10.5" font-weight="700" font-family="system-ui, -apple-system, sans-serif" fill="#1e293b" paint-order="stroke" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round">${escapeHtml(text)}</text>`;
    };

    const startLabelSvg = buildPointLabel(startPt, endPt, labels.startLabel);
    const endLabelSvg = buildPointLabel(endPt, startPt, labels.endLabel);

    return `
        <svg class="route-preview-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
                <pattern id="${patternId}" width="22" height="22" patternUnits="userSpaceOnUse">
                    <path d="M 22 0 L 0 0 0 22" fill="none" stroke="rgba(148, 163, 184, 0.24)" stroke-width="1"/>
                </pattern>
            </defs>
            <rect width="${width}" height="${height}" fill="#eef2f7"/>
            <rect width="${width}" height="${height}" fill="url(#${patternId})"/>
            <polyline points="${pointsAttr}" fill="none" stroke="${strokeColor}" stroke-opacity="0.22" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
            <polyline points="${pointsAttr}" fill="none" stroke="${strokeColor}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="${startPt.x}" cy="${startPt.y}" r="5" fill="#16a34a" stroke="#ffffff" stroke-width="2"/>
            <circle cx="${endPt.x}" cy="${endPt.y}" r="5" fill="#dc2626" stroke="#ffffff" stroke-width="2"/>
            ${startLabelSvg}
            ${endLabelSvg}
        </svg>`;
}

const QUALITY_COLOR_STOPS = [
    { score: 1, rgb: [220, 38, 38] },   // #dc2626 - Critico
    { score: 2, rgb: [255, 77, 42] },   // #ff4d2a - Scadente
    { score: 3, rgb: [247, 160, 10] },  // #f7a00a - Discreto
    { score: 4, rgb: [172, 240, 71] },  // #acf047 - Buono
    { score: 5, rgb: [14, 195, 20] },   // #0ec314 - Ottimo
];

function getSegmentColor(score) {
    const numericScore = Number(score);
    if (!Number.isFinite(numericScore)) {
        return "#808080";
    }

    const clamped = Math.min(5, Math.max(1, numericScore));

    for (let i = 0; i < QUALITY_COLOR_STOPS.length - 1; i++) {
        const lower = QUALITY_COLOR_STOPS[i];
        const upper = QUALITY_COLOR_STOPS[i + 1];

        if (clamped >= lower.score && clamped <= upper.score) {
            const t = (clamped - lower.score) / (upper.score - lower.score);
            const r = Math.round(lower.rgb[0] + (upper.rgb[0] - lower.rgb[0]) * t);
            const g = Math.round(lower.rgb[1] + (upper.rgb[1] - lower.rgb[1]) * t);
            const b = Math.round(lower.rgb[2] + (upper.rgb[2] - lower.rgb[2]) * t);
            return `#${[r, g, b].map(v => v.toString(16).padStart(2, "0")).join("")}`;
        }
    }

    return "#808080";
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
    if (durationStr == null || durationStr === "") return "N/D";
    const secondi =
        typeof durationStr === "string"
            ? parseInt(durationStr.replace("s", ""), 10)
            : Number(durationStr);
    if (Number.isNaN(secondi)) return "N/D";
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
//   FUNZIONI PER LINK DIRETTO A MAPS
// =========================================

function formatLatLngPoint(latLngPoint) {
    const latVal = typeof latLngPoint.lat === "function" ? latLngPoint.lat() : latLngPoint.lat;
    const lngVal = typeof latLngPoint.lng === "function" ? latLngPoint.lng() : latLngPoint.lng;

    return `${Number(latVal).toFixed(5)},${Number(lngVal).toFixed(5)}`;
}

function buildGoogleMapsRouteUrl(googleRoute, maxWaypoints = 9) {
    const encodedPolyline =
        typeof googleRoute?.polyline === "string"
            ? googleRoute.polyline
            : googleRoute?.polyline?.encodedPolyline;

    if (!encodedPolyline) {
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
