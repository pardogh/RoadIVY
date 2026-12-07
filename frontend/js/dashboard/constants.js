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
const FAVORITES_BASE_URL = "http://localhost:8000/api/favorites";

const svgFullStar = `
<svg fill="#000000" fill="None" viewBox="-2 -2 24 24" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMinYMin" class="jam jam-star-full"><path d='M10 16.207l-6.173 3.246 1.179-6.874L.01 7.71l6.902-1.003L10 .453l3.087 6.254 6.902 1.003-4.995 4.869 1.18 6.874z' /></svg>
`;

const svgEmptyStar = `
<svg viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path style="fill:none;stroke:#000000;stroke-width:2;" d="m 21.275,24.436 -6.137,-3.108 -6.040,3.293 1.060,-6.797 -4.999,-4.727 6.792,-1.092 2.951,-6.214 3.138,6.122 6.822,0.886 -4.853,4.876 z" />
</svg>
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

const ROAD_TYPE_LABELS = {
    motorway: "Autostrada",
    primary: "Statale / Primaria",
    secondary: "Provinciale / Secondaria",
    tertiary: "Locale / Terziaria",
    urban: "Urbana",
    rural: "Rurale"
};

const BASIC_ROUTES_COLOR = [
    "#0000FF",
    "#c53be0",
    "#2ea31e",
];

const ROAD_TYPE_COLORS = {
    motorway: "#7c3aed",
    primary: "#1359ee",
    secondary: "#84c9eb",
    tertiary: "#16a34a",
    urban: "#25534f",
    rural: "#693c09"
};

const DEFAULT_ROAD_TYPE_COLOR = "#64748b";

const SURFACE_TYPE_LABELS = {
    asphalt: "Asfalto",
    unknown_paved: "Pavimentata (ruvida)",
    dirt: "Sterrato / Ghiaia",
    unknown: "Sconosciuta"
};

const POI_CATEGORY_CONFIG = {
    gas: {
        label: "Benzinaio",
        color: "#ea580c",
        iconSvg: `<path d="M5 19V7a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 13 7v12M13 10h1.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 0 3 0V9.5L16.5 7M7.5 8h3v3h-3zM4 19h10" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
    },
    food: {
        label: "Ristorazione",
        color: "#d97706",
        iconSvg: `<path d="M7 5v5a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V5M9 5v14M16 5v14M16 5a3 3 0 0 0-2.5 3v4h2.5" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
    },
    mechanic: {
        label: "Officina",
        color: "#475569",
        iconSvg: `<path d="M14.2 6.8a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l2.3-2.3a4.5 4.5 0 0 1-5.9 5.9l-5.2 5.2a1.7 1.7 0 0 1-2.4-2.4l5.2-5.2a4.5 4.5 0 0 1 5.9-5.9z" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`
    },
    culture: {
        label: "Cultura & Storia",
        color: "#7c3aed",
        iconSvg: `<path d="M5 18h14M6.5 18v-7M10 18v-7M14 18v-7M17.5 18v-7M12 5 4.5 11h15z" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`
    },
    nature: {
        label: "Natura & Outdoor",
        color: "#16a34a",
        iconSvg: `<path d="m8.5 6 3.5 6.5 3.5-3.5 4 9H4.5z" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
    }
};

let map;
let markerPartenza;
let markerDestinazione;
let basicPolylines = [];
let detailedSegments = [];
let poiMarkers = [];
let poiInfoWindow = null;

// Array paralleli indicizzati per opzione di percorso (0, 1, 2...)
let savedGoogleRoutes = [];
let classifiedRoutesData = [];
let evaluatedRoutesData = [];
let favoriteRouteKeys = [];
let routeCustomTitles = [];

// Stato selezione e modalità mappa
let selectedRouteIndex = null;
let evaluatingRouteIndex = null;
let currentMapViewMode = "basic"; // "basic" | "road_type" | "quality"

const elemRouteResultsGrid = document.getElementById("route-results-grid");
const elemMapViewControls = document.getElementById("map-view-controls");
const elemBtnViewBasic = document.getElementById("btn-view-basic");
const elemBtnViewRoadType = document.getElementById("btn-view-road-type");
const elemBtnViewQuality = document.getElementById("btn-view-quality");
const elemMapLegend = document.getElementById("map-legend");
const elemMapLegendTitle = document.getElementById("map-legend-title");
const elemMapLegendList = document.getElementById("map-legend-list");
const elemBtnShowAllRoutes = document.getElementById("btn-show-all-routes");
const elemBtnClearInputs = document.getElementById("btn-clear-inputs");
const elemChkIncludeHighways = document.getElementById("chk-include-highways");
const elemPoiBlock = document.getElementById("poi-block");
const elemPoiCategoriesWrapper = document.getElementById("poi-categories-wrapper");
const elemPoiTrigger = document.getElementById("poi-trigger");
const elemPoiSelectedSummary = document.getElementById("poi-selected-summary");
const elemPoiRadiusSlider = document.getElementById("poi-radius-slider");
const elemPoiRadiusValue = document.getElementById("poi-radius-value");
const elemPoiActiveCount = document.getElementById("poi-active-count");
const elemPoiStatusText = document.getElementById("poi-status-text");
const elemBtnClearPois = document.getElementById("btn-clear-pois");

let selectedPlacePartenza = null;
let selectedPlaceDestinazione = null;
