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
