const STATS_API_URL = "http://localhost:8000/api/stats/";

const elemStatsAvgScore = document.getElementById("stats-avg-score");
const elemStatsTotalKms = document.getElementById("stats-total-kms");

function renderGlobalStats(data) {
    if (elemStatsAvgScore && data.avg_condition_score != null) {
        elemStatsAvgScore.textContent = `Qualità Media: ${Number(data.avg_condition_score).toFixed(1)} / 5`;
    }

    if (elemStatsTotalKms && data.total_ai_analyzed_kms != null) {
        const formattedKms = Number(data.total_ai_analyzed_kms).toLocaleString("it-IT", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
        });
        elemStatsTotalKms.textContent = `${formattedKms} km`;
    }
}

function loadGlobalStats() {
    // TODO: fai qui la fetch GET verso STATS_API_URL e passa il JSON a renderGlobalStats(data)
    fetch(`${STATS_API_URL}`, {
        method: "GET",
    })
    .then(response => {
        if (!response.ok) {
            throw new Error("Errore caricamento global stats: " + response.status);
        }
        return response.json();
    })
    .then(data => {
        renderGlobalStats(data)
    })
    .catch(error => {
        console.error("Errore: ", error);
    })
    .finally(() => {
        console.log("Fetch completata!");
    });
}

document.addEventListener("DOMContentLoaded", loadGlobalStats);
