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
    highway: "Autostrada",
    extraurban: "Extraurbana",
    urban: "Urbana",
    rural: "Rurale"
};

const BASIC_ROUTES_COLOR = [
    "#0000FF",
    "#c53be0",
    "#3699db",
];

const ROAD_TYPE_COLORS = {
    highway: "#7c3aed",
    extraurban: "#2563eb",
    urban: "#0d9488",
    rural: "#d97706",
};

const DEFAULT_ROAD_TYPE_COLOR = "#64748b";

const SURFACE_TYPE_LABELS = {
    asphalt: "Asfalto",
    unknown_paved: "Pavimentata (ruvida)",
    dirt: "Sterrato / Ghiaia"
};

let map;
let markerPartenza;
let markerDestinazione;
let basicPolylines = [];
let detailedSegments = [];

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
const elemBtnViewRoadType = document.getElementById("btn-view-road-type");
const elemBtnViewQuality = document.getElementById("btn-view-quality");
const elemMapLegend = document.getElementById("map-legend");
const elemMapLegendTitle = document.getElementById("map-legend-title");
const elemMapLegendList = document.getElementById("map-legend-list");
const elemBtnShowAllRoutes = document.getElementById("btn-show-all-routes");
const elemBtnClearInputs = document.getElementById("btn-clear-inputs");

let selectedPlacePartenza = null;
let selectedPlaceDestinazione = null;
