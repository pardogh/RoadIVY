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

        const customTitle = (routeCustomTitles[index] || "").trim();
        const isTitleEmpty = customTitle === "";
        const isFavorite = Boolean(favoriteRouteKeys[index]);

        const startLabel =
            selectedPlacePartenza?.name ||
            document.getElementById("route-start")?.value ||
            selectedPlacePartenza?.formatted_address ||
            "";
        const endLabel =
            selectedPlaceDestinazione?.name ||
            document.getElementById("route-end")?.value ||
            selectedPlaceDestinazione?.formatted_address ||
            "";

        const previewSvg = buildRoutePreviewSvg(route, routeColor, `dash-${index}`, {
            startLabel,
            endLabel,
        });

        const htmlCard = `
        <article class="route-card" data-route-index="${index}" style="--route-color: ${routeColor};">
            <div class="card-image-wrapper">
                <div class="card-placeholder-map">
                    ${previewSvg}
                </div>

                <div class="card-title-box ${isTitleEmpty ? "is-empty" : ""}" title="${isTitleEmpty ? "Clicca per aggiungere un titolo" : escapeHtml(customTitle)}">
                    <span class="card-title-text">${escapeHtml(customTitle)}</span>
                    <input type="text" class="card-title-input" maxlength="100" placeholder="Aggiungi titolo..." value="${escapeHtml(customTitle)}" hidden>
                    <span class="card-title-pen" aria-hidden="true">${svgPen}</span>
                    <button type="button" class="btn-confirm-title" title="Conferma titolo" aria-label="Conferma titolo">${svgCheck}</button>
                </div>

                <button
                    type="button"
                    class="heart-btn ${isFavorite ? "is-favorite" : ""}"
                    data-route-index="${index}"
                    title="${isFavorite ? "Rimuovi dai preferiti" : "Salva nei preferiti"}"
                    aria-label="${isFavorite ? "Rimuovi dai preferiti" : "Salva nei preferiti"}"
                >${isFavorite ? svgFullStar : svgEmptyStar}</button>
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

function updateFavoriteStarButton(card, isFavorite) {
    const heartBtn = card?.querySelector(".heart-btn");
    if (!heartBtn) return;

    heartBtn.classList.toggle("is-favorite", isFavorite);
    heartBtn.innerHTML = isFavorite ? svgFullStar : svgEmptyStar;
    const label = isFavorite ? "Rimuovi dai preferiti" : "Salva nei preferiti";
    heartBtn.title = label;
    heartBtn.setAttribute("aria-label", label);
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

function cancelOpenTitleEdits(exceptTitleBox = null) {
    document.querySelectorAll(".card-title-box.is-editing").forEach(openBox => {
        if (openBox === exceptTitleBox) return;
        const card = openBox.closest(".route-card");
        const index = Number(card?.dataset.routeIndex);
        const savedTitle = Number.isInteger(index) ? (routeCustomTitles[index] || "") : "";
        finishTitleEdit(openBox, savedTitle);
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
