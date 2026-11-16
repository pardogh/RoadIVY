let currentFavorites = [];
const elemGridContainer = document.getElementById("favorites-grid");
const elemSearchInput = document.getElementById('search-favs');
const elemSortSelect = document.getElementById('sort-favs');

function fromSecondsToHours(duration){
    const hours = Math.floor(duration/3600);
    const mins = Math.floor((duration - hours*3600)/60);
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

function fromMetersToKms(distance){
    const kms = (distance/1000).toFixed(2);
    return `${kms} km`;
}

function getScoreClass(score) {
    if (score >= 4) return 'good';
    if (score >= 2.5) return 'medium';
    return 'bad';
}

function renderFavoritesCard(routes){
    elemGridContainer.innerHTML = "";

    if (routes.length === 0) {
        elemGridContainer.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--color-asphalt-medium);">Nessun percorso trovato.</p>';
        return;
    }

    routes.forEach(route => {
        const scoreClass = getScoreClass(route.quality_score);
        
        // CORREZIONE 1: Aggiunto data-route-id="${route.route_key}" per far funzionare dataset.routeId
        const htmlCard = 
        `<article class="route-card" data-route-id="${route.route_key}">
            <div class="card-image-wrapper">
                <img src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSeTPgCPF116YCpM3gCidXp2QTH8I65Gkjx2vyeUz-hTw&s=10" alt="Mappa del percorso" class="route-minimap">
                <!-- Aggiunta classe is-favorite perché siamo nella pagina dei preferiti -->
                <button class="heart-btn is-favorite" title="Rimuovi dai preferiti">❤️</button>
            </div>

            <div class="card-content">
                <h3>${route.starting_point} ➔ ${route.destination_point}</h3>
                
                <div class="route-stats">
                    <span>📏 ${fromMetersToKms(route.distance)}</span>
                    <span>⏱️ ${fromSecondsToHours(route.duration)}</span>
                </div>

                <div style="margin-bottom: 1rem; padding: 0.75rem; background: var(--color-road-bg); border-radius: var(--radius-sm); border: 1px solid var(--color-asphalt-light);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                        <span style="font-size: 0.85rem; font-weight: 600;">Qualità Asfalto</span>
                        <span class="status-indicator ${scoreClass}" style="margin-bottom: 0; padding: 0.2rem 0.6rem; font-size: 0.75rem;">${route.quality_score} / 5</span>
                    </div>
                    
                    <div style="font-size: 0.75rem; color: var(--color-asphalt-medium);">
                        Data salvataggio: ${route.created_at}
                    </div>
                </div>

                <!-- CORREZIONE 2: Ripristinata la tua classe CSS originale btn-view-route -->
                <button class="btn-view-route">Apri nella Dashboard</button>
            </div>
        </article>`;

        elemGridContainer.insertAdjacentHTML('beforeend', htmlCard);
    });
}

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
            created_at: "14 Nov 2026",
            polyline: "mock_poly_2"
        },
        {
            route_key: "rt_003",
            starting_point: "Napoli Centrale",
            destination_point: "Piazza Plebiscito",
            distance: 4500,
            duration: 2100, 
            quality_score: 3.2,
            created_at: "10 Nov 2026",
            polyline: "mock_poly_3"
        }
    ];

    currentFavorites = mockData;
    renderFavoritesCard(currentFavorites);
}

function loadFavorites() {
    const token = localStorage.getItem('token');

    fetch('/api/favorites', {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type' : 'application/json'
        }
    })
    .then(response => {
        if (!response.ok) {
            window.location.href = '/index.html';
            throw new Error('Non autorizzato, fai il login: ' + response.status);
        }
        return response.json();
    })
    .then(data => {
        currentFavorites = data;
        renderFavoritesCard(currentFavorites); // Aggiunto il render anche per i dati reali
    })
    .catch(error => {
        console.error("Errore: ", error);
    })
    .finally(() => {
        console.log("Fetch completata!");
    });
}

function handleFilterAndSort() {
    const searchTerm = elemSearchInput.value.toLowerCase();
    const sortValue = elemSortSelect.value;

    let filteredRoutes = currentFavorites.filter(route => {
        const start = route.starting_point.toLowerCase();
        const dest = route.destination_point.toLowerCase();
        return start.includes(searchTerm) || dest.includes(searchTerm);
    });

    filteredRoutes.sort((a, b) => {
        switch (sortValue) {
            case 'date-desc':
                return new Date(b.created_at) - new Date(a.created_at);
            case 'distance-asc':
                return a.distance - b.distance; 
            case 'score-desc':
                return b.quality_score - a.quality_score; 
            default:
                return 0;
        }
    });

    renderFavoritesCard(filteredRoutes);
}

// CORREZIONE 3: Event Delegation sul contenitore padre invece che querySelectorAll
elemGridContainer.addEventListener('click', async (e) => {
    
    // Controlla se il click è avvenuto dentro una route-card
    const card = e.target.closest('.route-card');
    if (!card) return;

    const routeId = card.dataset.routeId;

    if (e.target.closest('.heart-btn')) {
        e.preventDefault();
        e.stopPropagation();

        const heartBtn = e.target.closest('.heart-btn');
        const isCurrentlyFavorite = heartBtn.classList.contains('is-favorite');

        try {
            const method = isCurrentlyFavorite ? 'DELETE' : 'POST';
            const response = await fetch(`/api/routes/${routeId}/favorite`, {
                method: method,
                headers: { 'Content-Type': 'application/json' }
            });

            if (response.ok || routeId.startsWith("rt_")) {
                heartBtn.classList.toggle('is-favorite');
                
                // Essendo la pagina preferiti, rimuoviamo la card dal DOM se l'utente la disattiva
                if (isCurrentlyFavorite) {
                    card.remove(); 
                    currentFavorites = currentFavorites.filter(r => r.route_key !== routeId);

                    if(currentFavorites.length === 0){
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

    if (e.target.closest('.btn-view-route')) {
        e.preventDefault();
        window.location.href = `/dashboard?route=${routeId}`;
    }
});

document.addEventListener("DOMContentLoaded", () => {
    // Sostituisci loadMockFavorites con loadFavorites() quando il backend è pronto
    loadMockFavorites();
});

elemSearchInput.addEventListener('input', handleFilterAndSort);
elemSortSelect.addEventListener('change', handleFilterAndSort);