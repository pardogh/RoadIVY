//==========================================
//          COSTANTI E STATO
// =========================================

const ROAD_TYPE_LABELS = {
    highway: "Autostrada",
    extraurban: "Extraurbana",
    urban: "Urbana",
    rural: "Rurale"
};

const SURFACE_TYPE_LABELS = {
    asphalt: "Asfalto",
    unknown_paved: "Pavimentata (ruvida)",
    dirt: "Sterrato / Ghiaia"
};

let currentFavorites = [];
const elemGridContainer = document.getElementById("favorites-grid");
const elemSearchInput = document.getElementById("search-favs");
const elemSortSelect = document.getElementById("sort-favs");


//==========================================
//          FUNZIONI DI UTILITA'
// =========================================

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
            return "#94a3b8";
    }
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

function formatDuration(duration) {
    if (duration == null || duration === "") return "N/D";
    const secondi =
        typeof duration === "string"
            ? parseInt(duration.replace("s", ""), 10)
            : Number(duration);
    if (Number.isNaN(secondi)) return "N/D";
    const ore = Math.floor(secondi / 3600);
    const minuti = Math.floor((secondi % 3600) / 60);
    return ore > 0 ? `${ore}h ${minuti}m` : `${minuti} min`;
}


//==========================================
//     COSTRUZIONE SEZIONI EXTRA CARD
// =========================================

function buildExtraMetricsHtml(route) {
    if (route.coverage == null && route.critical_m == null) return "";

    const coveragePerc = Math.round((route.coverage || 0) * 100);
    const hasCritical = (route.critical_m || 0) > 0;

    return `
        <div class="quality-extra-metrics">
            <div class="metric-item">
                <span class="metric-label">Copertura</span>
                <span class="metric-value">${coveragePerc}%</span>
            </div>
            <div class="metric-item ${hasCritical ? "is-critical" : "is-ok"}">
                <span class="metric-label">Tratti critici</span>
                <span class="metric-value">${hasCritical ? formatDistance(route.critical_m) : "Nessuno"}</span>
            </div>
        </div>
    `;
}

function buildRoadTypesHtml(route) {
    const byRoadType = route.distance_by_road_type || {};
    const nonClassifiedMeters = route.distance_by_non_classified_segments || 0;

    const sortedEntries = Object.entries(byRoadType)
        .filter(([, meters]) => meters > 0)
        .sort((a, b) => b[1] - a[1]);

    const totalMeters =
        sortedEntries.reduce((acc, [, m]) => acc + m, 0) + nonClassifiedMeters;

    if (sortedEntries.length === 0 && nonClassifiedMeters <= 0) {
        return "";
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

    return `
        <div class="data-subsection">
            <div class="data-subsection-title">Tipologia stradale</div>
            <ul class="road-breakdown-list">${listItemsHtml}</ul>
        </div>
    `;
}

function buildSurfaceTypesHtml(route) {
    if (!route.distance_by_surface) return "";

    const sortedSurfaces = Object.entries(route.distance_by_surface)
        .filter(([, meters]) => meters > 0)
        .sort((a, b) => b[1] - a[1]);

    if (sortedSurfaces.length === 0) return "";

    const pillsHtml = sortedSurfaces
        .map(([surfaceType, meters]) => {
            const cssKey = String(surfaceType).trim().toLowerCase();
            const label = formatEnumLabel(surfaceType, SURFACE_TYPE_LABELS);
            return `<span class="surface-pill surface-type-${cssKey}">${label} <strong>${formatDistance(meters)}</strong></span>`;
        })
        .join("");

    return `
        <div class="data-subsection">
            <div class="data-subsection-title">Tipo di superficie</div>
            <div class="surface-pills-list">${pillsHtml}</div>
        </div>
    `;
}


//==========================================
//          RENDERING CARD PREFERITI
// =========================================

function renderFavoritesCard(routes) {
    elemGridContainer.innerHTML = "";

    if (routes.length === 0) {
        elemGridContainer.innerHTML =
            '<p style="grid-column: 1/-1; text-align: center; color: var(--color-asphalt-medium);">Nessun percorso trovato.</p>';
        return;
    }

    routes.forEach((route, index) => {
        const distanceText = formatDistance(route.distance ?? route.distance_m);
        const durationText = formatDuration(route.duration ?? route.duration_s);

        const hasScore = route.quality_score != null;
        const roundedScore = hasScore ? Math.round(route.quality_score) : null;
        const scoreText = hasScore ? `${Number(route.quality_score).toFixed(1)} / 5` : "N/D";
        const badgeBg = hasScore ? getSegmentColor(route.quality_score) : "#94a3b8";
        const badgeColor = roundedScore === 4 ? "#1e293b" : "#ffffff";

        const extraMetricsHtml = buildExtraMetricsHtml(route);
        const roadTypesHtml = buildRoadTypesHtml(route);
        const surfaceTypesHtml = buildSurfaceTypesHtml(route);
        const hasExtraDetails = Boolean(extraMetricsHtml || roadTypesHtml || surfaceTypesHtml);
        const detailsId = `fav-details-${index}`;

        const extraDetailsSection = hasExtraDetails
            ? `
                <button type="button" class="btn-toggle-details" aria-expanded="false" aria-controls="${detailsId}">
                    <span class="toggle-label">Mostra dettagli</span>
                    <svg class="toggle-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                </button>
                <div id="${detailsId}" class="card-extra-details" hidden>
                    ${extraMetricsHtml}
                    ${roadTypesHtml}
                    ${surfaceTypesHtml}
                </div>
            `
            : "";

        const routeTitle = `${route.starting_point} ➔ ${route.destination_point}`;

        const htmlCard = `
        <article class="route-card" data-route-id="${route.route_key}">
            <div class="card-image-wrapper">
                <div class="card-placeholder-map">
                    <svg fill="currentColor" viewBox="0 0 24 24" width="48" height="48">
                        <path d="M9 20.5L3 17.5V3.5L9 6.5M9 20.5L15 17.5M9 20.5V6.5M15 17.5L21 20.5V6.5L15 3.5M15 17.5V3.5M9 6.5L15 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </div>
                <button type="button" class="heart-btn is-favorite" title="Rimuovi dai preferiti" aria-label="Rimuovi dai preferiti">❤️</button>
            </div>

            <div class="card-content">
                <h3 title="${routeTitle}">${routeTitle}</h3>

                <div class="route-stats">
                    <span>📏 ${distanceText}</span>
                    <span>⏱️ ${durationText}</span>
                </div>

                <div class="route-quality-box">
                    <div class="quality-header">
                        <span class="quality-title">Qualità Asfalto</span>
                        <span class="quality-badge" style="background-color: ${badgeBg}; color: ${badgeColor};">${scoreText}</span>
                    </div>

                    <div class="quality-status">
                        Data salvataggio: ${route.created_at || "N/D"}
                    </div>

                    ${extraDetailsSection}
                </div>

                <div class="card-actions">
                    <button type="button" class="btn-view-route">Apri nella Dashboard</button>
                </div>
            </div>
        </article>`;

        elemGridContainer.insertAdjacentHTML("beforeend", htmlCard);
    });
}


//==========================================
//       CARICAMENTO DATI (MOCK / API)
// =========================================

// --- FINTA CHIAMATA API (MOCK) ---
function loadMockFavorites() {
    const mockData = [
        {
            route_key: "rt_001",
            starting_point: "Milano Centrale",
            destination_point: "Piazza del Duomo",
            distance: 3200,
            duration: 1200,
            quality_score: 4.5,
            coverage: 0.92,
            critical_m: 0,
            distance_by_road_type: {
                urban: 2850,
                extraurban: 350
            },
            distance_by_non_classified_segments: 0,
            distance_by_surface: {
                asphalt: 2900,
                unknown_paved: 300
            },
            created_at: "12 Nov 2026",
            polyline: "mock_poly_1"
        },
        {
            route_key: "rt_002",
            starting_point: "Roma Termini",
            destination_point: "Colosseo",
            distance: 1800,
            duration: 900,
            quality_score: 2.1,
            coverage: 0.78,
            critical_m: 620,
            distance_by_road_type: {
                urban: 1550
            },
            distance_by_non_classified_segments: 250,
            distance_by_surface: {
                asphalt: 1100,
                unknown_paved: 700
            },
            created_at: "14 Nov 2026",
            polyline: "mock_poly_2"
        },
        {
            route_key: "rt_003",
            starting_point: "Mantova",
            destination_point: "Lago di Garda",
            distance: 42500,
            duration: 2700,
            quality_score: 3.6,
            coverage: 0.85,
            critical_m: 1200,
            distance_by_road_type: {
                extraurban: 28400,
                highway: 9100,
                urban: 3800,
                rural: 1200
            },
            distance_by_non_classified_segments: 0,
            distance_by_surface: {
                asphalt: 41300,
                dirt: 1200
            },
            created_at: "10 Nov 2026",
            polyline: "mock_poly_3"
        }
    ];

    currentFavorites = mockData;
    renderFavoritesCard(currentFavorites);
}

function loadFavorites() {
    const token = localStorage.getItem("token");

    fetch("/api/favorites", {
        method: "GET",
        headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
        }
    })
    .then(response => {
        if (!response.ok) {
            window.location.href = "/index.html";
            throw new Error("Non autorizzato, fai il login: " + response.status);
        }
        return response.json();
    })
    .then(data => {
        currentFavorites = data;
        renderFavoritesCard(currentFavorites);
    })
    .catch(error => {
        console.error("Errore: ", error);
    })
    .finally(() => {
        console.log("Fetch completata!");
    });
}


//==========================================
//          FILTRI, ORDINAMENTO E EVENTI
// =========================================

function handleFilterAndSort() {
    const searchTerm = elemSearchInput.value.toLowerCase();
    const sortValue = elemSortSelect.value;

    let filteredRoutes = currentFavorites.filter(route => {
        const start = (route.starting_point || "").toLowerCase();
        const dest = (route.destination_point || "").toLowerCase();
        return start.includes(searchTerm) || dest.includes(searchTerm);
    });

    filteredRoutes.sort((a, b) => {
        switch (sortValue) {
            case "date-desc":
                return new Date(b.created_at) - new Date(a.created_at);
            case "distance-asc":
                return (a.distance ?? a.distance_m ?? 0) - (b.distance ?? b.distance_m ?? 0);
            case "score-desc":
                return (b.quality_score ?? -1) - (a.quality_score ?? -1);
            default:
                return 0;
        }
    });

    renderFavoritesCard(filteredRoutes);
}

elemGridContainer.addEventListener("click", async (e) => {
    const card = e.target.closest(".route-card");
    if (!card) return;

    const routeId = card.dataset.routeId;

    // Toggle dettagli aggiuntivi (copertura, tratti critici, tipologia stradale, superficie)
    const toggleBtn = e.target.closest(".btn-toggle-details");
    if (toggleBtn) {
        e.preventDefault();
        e.stopPropagation();

        const detailsEl = card.querySelector(".card-extra-details");
        if (!detailsEl) return;

        const isExpanded = toggleBtn.getAttribute("aria-expanded") === "true";
        const nextExpanded = !isExpanded;

        toggleBtn.setAttribute("aria-expanded", String(nextExpanded));
        toggleBtn.classList.toggle("is-open", nextExpanded);
        detailsEl.hidden = !nextExpanded;

        const labelEl = toggleBtn.querySelector(".toggle-label");
        if (labelEl) {
            labelEl.textContent = nextExpanded ? "Nascondi dettagli" : "Mostra dettagli";
        }
        return;
    }

    // Rimozione dai preferiti
    if (e.target.closest(".heart-btn")) {
        e.preventDefault();
        e.stopPropagation();

        const heartBtn = e.target.closest(".heart-btn");
        const isCurrentlyFavorite = heartBtn.classList.contains("is-favorite");

        try {
            const method = isCurrentlyFavorite ? "DELETE" : "POST";
            const response = await fetch(`/api/routes/${routeId}/favorite`, {
                method: method,
                headers: { "Content-Type": "application/json" }
            });

            if (response.ok || routeId.startsWith("rt_")) {
                heartBtn.classList.toggle("is-favorite");

                if (isCurrentlyFavorite) {
                    card.remove();
                    currentFavorites = currentFavorites.filter(r => r.route_key !== routeId);

                    if (currentFavorites.length === 0) {
                        renderFavoritesCard([]);
                    }
                }
            } else {
                console.error("Errore dal server");
            }
        } catch (error) {
            console.error("Errore di rete durante il salvataggio:", error);
        }
        return;
    }

    // Apertura percorso nella Dashboard
    if (e.target.closest(".btn-view-route")) {
        e.preventDefault();
        window.location.href = `/dashboard?route=${routeId}`;
    }
});

document.addEventListener("DOMContentLoaded", () => {
    // Sostituisci loadMockFavorites con loadFavorites() quando il backend è pronto
    loadMockFavorites();
});

elemSearchInput.addEventListener("input", handleFilterAndSort);
elemSortSelect.addEventListener("change", handleFilterAndSort);
