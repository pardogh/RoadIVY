//==========================================
//          COSTANTI E STATO
// =========================================

const ROAD_TYPE_LABELS = {
    motorway: "Autostrada",
    primary: "Statale / Primaria",
    secondary: "Provinciale / Secondaria",
    tertiary: "Locale / Terziaria",
    urban: "Urbana",
    rural: "Rurale"
};

const SURFACE_TYPE_LABELS = {
    asphalt: "Asfalto",
    unknown_paved: "Pavimentata (ruvida)",
    dirt: "Sterrato / Ghiaia",
    unknown: "Sconosciuta"
};

const FAVORITES_BASE_URL = "http://localhost:8000/api/favorites";

let currentFavorites = [];
const elemGridContainer = document.getElementById("favorites-grid");
const elemSearchInput = document.getElementById("search-favs");
const elemSortSelect = document.getElementById("sort-favs");

const svgFullStar = `
    <svg fill="#000000" fill="None" viewBox="-2 -2 24 24" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMinYMin" class="jam jam-star-full"><path d='M10 16.207l-6.173 3.246 1.179-6.874L.01 7.71l6.902-1.003L10 .453l3.087 6.254 6.902 1.003-4.995 4.869 1.18 6.874z' /></svg>
`;

const svgPen = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 20h9"></path>
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
</svg>
`;

const svgCheck = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12"></polyline>
</svg>
`;

const svgEmptyStar = `
<svg 
   xmlns:dc="http://purl.org/dc/elements/1.1/"
   xmlns:cc="http://creativecommons.org/ns#"
   xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
   xmlns:svg="http://www.w3.org/2000/svg"
   xmlns="http://www.w3.org/2000/svg"
   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"
   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"
   width="30"
   height="30"
   viewBox="0 0 30 30"
   version="1.1"
   id="svg822"
   inkscape:version="0.92.4 (f8dce91, 2019-08-02)"
   sodipodi:docname="star-empty.svg">
  <defs
     id="defs816" />
  <sodipodi:namedview
     id="base"
     pagecolor="#ffffff"
     bordercolor="#666666"
     borderopacity="1.0"
     inkscape:pageopacity="0.0"
     inkscape:pageshadow="2"
     inkscape:zoom="12.610071"
     inkscape:cx="2.4316787"
     inkscape:cy="24.093449"
     inkscape:document-units="px"
     inkscape:current-layer="layer1"
     showgrid="true"
     units="px"
     inkscape:window-width="1366"
     inkscape:window-height="713"
     inkscape:window-x="0"
     inkscape:window-y="0"
     inkscape:window-maximized="1"
     showguides="false"
     inkscape:guide-bbox="true">
    <sodipodi:guide
       position="21.126168,22.794393"
       orientation="1,0"
       id="guide1575"
       inkscape:locked="false" />
    <sodipodi:guide
       position="22.682243,23.285047"
       orientation="1,0"
       id="guide1635"
       inkscape:locked="false" />
    <sodipodi:guide
       position="22.682243,7.6455921"
       orientation="0,1"
       id="guide1639"
       inkscape:locked="false" />
    <sodipodi:guide
       position="18.859863,18.859863"
       orientation="1,0"
       id="guide1242"
       inkscape:locked="false" />
    <inkscape:grid
       type="xygrid"
       id="grid1103" />
  </sodipodi:namedview>
  <metadata
     id="metadata819">
    <rdf:RDF>
      <cc:Work
         rdf:about="">
        <dc:format>image/svg+xml</dc:format>
        <dc:type
           rdf:resource="http://purl.org/dc/dcmitype/StillImage" />
        <dc:title />
      </cc:Work>
    </rdf:RDF>
  </metadata>
  <g
     inkscape:label="Layer 1"
     inkscape:groupmode="layer"
     id="layer1"
     transform="translate(0,-289.0625)">
    <path
       sodipodi:type="star"
       style="fill:none;fill-opacity:0.54945056;stroke:#000000;stroke-width:2;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
       id="path861"
       sodipodi:sides="5"
       sodipodi:cx="15.059202"
       sodipodi:cy="305.21106"
       sodipodi:r1="10.35945"
       sodipodi:r2="5.1797247"
       sodipodi:arg1="0.92729522"
       sodipodi:arg2="1.5556137"
       inkscape:flatsided="false"
       inkscape:rounded="0"
       inkscape:randomized="0"
       d="m 21.274872,313.49862 -6.137031,-3.10843 -6.0398293,3.29332 1.0598483,-6.79722 -4.9985463,-4.72653 6.7920533,-1.09248 2.950558,-6.21448 3.137872,6.12203 6.822091,0.88577 -4.852742,4.87611 z"
       inkscape:transform-center-x="0.048601351"
       inkscape:transform-center-y="-0.94290851" />
  </g>
</svg>
`; //NON SERVE 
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
    const details = route.details || route;
    if (details.coverage == null && details.critical_m == null) return "";

    const coveragePerc = Math.round((details.coverage || 0) * 100);
    const hasCritical = (details.critical_m || 0) > 0;

    return `
        <div class="quality-extra-metrics">
            <div class="metric-item">
                <span class="metric-label">Copertura</span>
                <span class="metric-value">${coveragePerc}%</span>
            </div>
            <div class="metric-item ${hasCritical ? "is-critical" : "is-ok"}">
                <span class="metric-label">Tratti critici</span>
                <span class="metric-value">${hasCritical ? formatDistance(details.critical_m) : "Nessuno"}</span>
            </div>
        </div>
    `;
}

function buildRoadTypesHtml(route) {
    const details = route.details || route;
    const byRoadType = details.distance_by_road_type || {};
    const nonClassifiedMeters = details.distance_by_non_classified_segments || 0;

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
    const details = route.details || route;
    if (!details.distance_by_surface) return "";

    const sortedSurfaces = Object.entries(details.distance_by_surface)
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
        const customTitle = (route.title || "").trim();
        const isTitleEmpty = customTitle === "";

        const htmlCard = `
        <article class="route-card" data-route-id="${route.route_key}">
            <div class="card-image-wrapper">
                <div class="card-placeholder-map">
                    <svg fill="currentColor" viewBox="0 0 24 24" width="48" height="48">
                        <path d="M9 20.5L3 17.5V3.5L9 6.5M9 20.5L15 17.5M9 20.5V6.5M15 17.5L21 20.5V6.5L15 3.5M15 17.5V3.5M9 6.5L15 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </div>

                <div class="card-title-box ${isTitleEmpty ? "is-empty" : ""}" title="${isTitleEmpty ? "Clicca per aggiungere un titolo" : escapeHtml(customTitle)}">
                    <span class="card-title-text">${escapeHtml(customTitle)}</span>
                    <input type="text" class="card-title-input" maxlength="100" placeholder="Aggiungi titolo..." value="${escapeHtml(customTitle)}" hidden>
                    <span class="card-title-pen" aria-hidden="true">${svgPen}</span>
                    <button type="button" class="btn-confirm-title" title="Salva titolo" aria-label="Salva titolo">${svgCheck}</button>
                </div>

                <button type="button" class="heart-btn is-favorite" title="Rimuovi dai preferiti" aria-label="Rimuovi dai preferiti">${svgFullStar}</button>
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
                        Data salvataggio: ${new Date(route.created_at).toLocaleDateString("it-IT") || "N/D"}
                    </div>

                    ${extraDetailsSection}
                </div>

                <div class="card-actions">
                    <button type="button" class="btn-view-route">Apri nella Dashboard</button>
                    <button type="button" id="btn-gotogmaps-${index}" class="btn-gotogmaps" data-route-index="${index}">Vai a Maps</button>
                </div>
            </div>
        </article>`;

        elemGridContainer.insertAdjacentHTML("beforeend", htmlCard);
    });
}


//==========================================
//       CARICAMENTO DATI (MOCK / API)
// =========================================

function loadFavorites() {
    const token = localStorage.getItem("token");

    fetch(`${FAVORITES_BASE_URL}`, {
        method: "GET",
        headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
        }
    })
    .then(response => {
        if (response.status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            window.location.replace("auth.html?redirect=favorites.html");
            throw new Error("Non autorizzato, fai il login: " + response.status);
        }
        if (!response.ok) {
            throw new Error("Errore caricamento preferiti: " + response.status);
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
        const title = (route.title || "").toLowerCase();
        const start = (route.starting_point || "").toLowerCase();
        const dest = (route.destination_point || "").toLowerCase();
        return title.includes(searchTerm) || start.includes(searchTerm) || dest.includes(searchTerm);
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

function cancelOpenTitleEdits(exceptTitleBox = null) {
    document.querySelectorAll(".card-title-box.is-editing").forEach(openBox => {
        if (openBox === exceptTitleBox) return;
        const card = openBox.closest(".route-card");
        const routeObj = currentFavorites.find(r => r.route_key === card?.dataset.routeId);
        finishTitleEdit(openBox, routeObj?.title || "");
    });
}

function startTitleEdit(titleBox) {
    if (titleBox.classList.contains("is-editing")) return;

    cancelOpenTitleEdits(titleBox);

    const textEl = titleBox.querySelector(".card-title-text");
    const inputEl = titleBox.querySelector(".card-title-input");
    if (!textEl || !inputEl) return;

    inputEl.value = textEl.textContent.trim();
    textEl.hidden = true;
    inputEl.hidden = false;
    titleBox.classList.add("is-editing");
    titleBox.classList.remove("is-empty");

    inputEl.focus();
    inputEl.setSelectionRange(inputEl.value.length, inputEl.value.length);
}

function finishTitleEdit(titleBox, finalTitle) {
    const textEl = titleBox.querySelector(".card-title-text");
    const inputEl = titleBox.querySelector(".card-title-input");
    if (!textEl || !inputEl) return;

    const cleaned = (finalTitle || "").trim();
    textEl.textContent = cleaned;
    inputEl.value = cleaned;

    inputEl.hidden = true;
    textEl.hidden = false;
    titleBox.classList.remove("is-editing");
    titleBox.classList.toggle("is-empty", cleaned === "");
    titleBox.title = cleaned === "" ? "Clicca per aggiungere un titolo" : cleaned;
}

async function saveTitleEdit(card, titleBox, routeId) {
    const inputEl = titleBox.querySelector(".card-title-input");
    if (!inputEl) return;

    const newTitle = inputEl.value.trim();

    try {
        if (!routeId.startsWith("rt_")) {
            const token = localStorage.getItem("token");
            const response = await fetch(`${FAVORITES_BASE_URL}/${routeId}`, {
                method: "PATCH",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ title: newTitle || null })
            });

            if (!response.ok) {
                console.error("Errore salvataggio titolo:", response.status);
                showToast("Impossibile salvare il titolo.", "error");
                return;
            }
        }

        const routeObj = currentFavorites.find(r => r.route_key === routeId);
        if (routeObj) {
            routeObj.title = newTitle || null;
        }

        finishTitleEdit(titleBox, newTitle);
        showToast("Titolo aggiornato!", "success");
    } catch (error) {
        console.error("Errore di rete durante il salvataggio del titolo:", error);
        showToast("Errore di rete durante il salvataggio del titolo.", "error");
    }
}

elemGridContainer.addEventListener("click", async (e) => {
    const card = e.target.closest(".route-card");
    if (!card) return;

    const routeId = card.dataset.routeId;

    // Conferma salvataggio titolo (icona check)
    const confirmTitleBtn = e.target.closest(".btn-confirm-title");
    if (confirmTitleBtn) {
        e.preventDefault();
        e.stopPropagation();

        const titleBox = confirmTitleBtn.closest(".card-title-box");
        if (titleBox) {
            await saveTitleEdit(card, titleBox, routeId);
        }
        return;
    }

    // Attiva modifica titolo al click sulla barra titolo
    const titleBox = e.target.closest(".card-title-box");
    if (titleBox) {
        e.stopPropagation();
        startTitleEdit(titleBox);
        return;
    }

    // Se l'utente clicca altrove nella card, chiude eventuali titoli aperti in modifica
    cancelOpenTitleEdits();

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

        let text;
        if (confirm("Conferma eliminazione dai preferiti!") == true) {
            text = "You pressed OK!";
        } else {
            text = "You canceled!";
            return;
        }

        try {
            const token = localStorage.getItem("token");
            const method = isCurrentlyFavorite ? "DELETE" : "POST";
            const response = await fetch(`${FAVORITES_BASE_URL}/${routeId}`, {
                method: method,
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                }
            });

            if (response.ok || routeId.startsWith("rt_")) {
                heartBtn.classList.toggle("is-favorite");

                if (isCurrentlyFavorite) {
                    card.remove();
                    currentFavorites = currentFavorites.filter(r => r.route_key !== routeId);
                    showToast("Percorso rimosso dai preferiti.", "info");

                    if (currentFavorites.length === 0) {
                        renderFavoritesCard([]);
                    }
                }
            } else {
                console.error("Errore dal server");
                showToast("Impossibile rimuovere il percorso dai preferiti.", "error");
            }
        } catch (error) {
            console.error("Errore di rete durante il salvataggio:", error);
            showToast("Errore di rete durante la rimozione.", "error");
        }
        return;
    }

    // Apertura percorso nella Dashboard
    if (e.target.closest(".btn-view-route")) {
        e.preventDefault();
        window.location.href = `dashboard.html?favorite=${encodeURIComponent(routeId)}`;
        return;
    }

    // Apertura percorso su Google Maps
    const gmapsBtn = e.target.closest(".btn-gotogmaps");
    if (gmapsBtn) {
        e.preventDefault();
        const routeObj = currentFavorites.find(r => r.route_key === routeId);

        if (!routeObj) {
            showToast("Percorso non disponibile per l'apertura su Maps.", "error");
            return;
        }

        const url = buildGoogleMapsRouteUrl(routeObj, 9);
        if (url === "#") {
            showToast("Impossibile generare il link per Google Maps.", "error");
            return;
        }

        window.open(url, "_blank", "noopener,noreferrer");
        return;
    }
});

elemGridContainer.addEventListener("keydown", async (e) => {
    const inputEl = e.target.closest(".card-title-input");
    if (!inputEl) return;

    const titleBox = inputEl.closest(".card-title-box");
    const card = inputEl.closest(".route-card");
    if (!titleBox || !card) return;

    if (e.key === "Enter") {
        e.preventDefault();
        await saveTitleEdit(card, titleBox, card.dataset.routeId);
    } else if (e.key === "Escape") {
        e.preventDefault();
        const routeObj = currentFavorites.find(r => r.route_key === card.dataset.routeId);
        finishTitleEdit(titleBox, routeObj?.title || "");
    }
});

document.addEventListener("click", (e) => {
    if (!e.target.closest(".card-title-box")) {
        cancelOpenTitleEdits();
    }
});

document.addEventListener("DOMContentLoaded", () => {
    if (!requireAuth("favorites.html")) return;
    loadFavorites();
});

elemSearchInput.addEventListener("input", handleFilterAndSort);
elemSortSelect.addEventListener("change", handleFilterAndSort);


// TODO: Aggiungere creazione link per google maps 