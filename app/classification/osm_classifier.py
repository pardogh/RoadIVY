from app.models import ValhallaSegment, ClassifiedSegment
from app.classification.base import BaseClassifier
from typing import Optional

# road_class di Valhalla -> categorie interne tipologia strada
ROAD_TYPE_MAP: dict[str, str] = {
    "motorway": "motorway",
    "trunk": "primary",
    "primary": "primary",
    "secondary": "secondary",
    "tertiary": "tertiary",
    "unclassified": "rural",
    "service_other": "rural",
    "residential": "urban"
}

# surface di Valhalla -> categoria interna superficie stradale
SURFACE_MAP: dict[str, str] = {
    "paved_smooth": "asphalt",
    "paved": "asphalt",
    "paved_rough": "unknown_paved",
    "compacted": "dirt",
    "gravel": "dirt",
    "dirt": "dirt",
}

# Strade dove, senza tag surface, puoi assumere asfalto senza troppi dubbi
ASSUME_PAVED_ROAD_CLASSES = {"motorway", "primary", "secondary", "tertiary", "urban"}
LOW_QUALITY_USES = {"track", "driveway", "alley"}

def map_road_type(road_class: str | None) -> Optional[str]:
    """Traduce road_class di Valhalla nella tua categoria."""
    return ROAD_TYPE_MAP.get(road_class)

def map_surface(surface: str | None) -> Optional[str]:
    """Traduce surface di Valhalla nella tua categoria di materiale."""
    return SURFACE_MAP.get(surface)

def calculate_score_and_confidence(valhalla_surface: str | None, surface_type: str, road_type: str) -> tuple[float, float]:
    """Incrocia il materiale e il tipo di strada per dedurre voto e confidenza."""
    
    if surface_type in ["dirt", "unknown_paved"]:
        # Se OSM specifica che è sterrata, la confidenza è buona
        if valhalla_surface == "dirt": 
            return 1, 0.8
        return 2, 0.8

    # Caso 2: Superficie sconosciuta (es. rural senza tag surface su OSM)
    if surface_type == "unknown":
        return 2, 0.2

    # Caso 3: Superficie asfaltata esplicitamente dichiarata da OSM
    if valhalla_surface in ["paved_smooth", "paved"]:
        match road_type:
            case "motorway":
                return 5, 0.9
            case "primary":
                return 4.6, 0.8
            case "secondary":
                return 3.8, 0.6
            case "tertiary":
                return 3.2, 0.6
            case "urban":
                return 3, 0.6
            case "rural":
                return 2.4, 0.5

    # Caso 4: Superficie non dichiarata, ma assunta (es. autostrada senza tag surface)
    if valhalla_surface is None:
        match road_type:
            case "motorway":
                return 5, 0.9
            case "primary":
                return 4.2, 0.7
            case "secondary":
                return 3.2, 0.5
            case "tertiary":
                return 2.8, 0.5
            case "urban":
                return 3, 0.45

    return 2, 0.3

def apply_speed_adjustment(
    score: float,
    confidence: float,
    road_type: str,
    surface_type: str,
    speed: Optional[int],
) -> tuple[float, float]:
    """Se la strada è tertiary o rural applica correzioni allo score e confidence in base a tag speed."""
    if speed is None or surface_type == "dirt":
        return score, confidence

    if road_type in {"tertiary", "rural"}:
        if speed <= 30:
            score = max(1.0, round(score - 0.3, 1))
            confidence = max(0.1, round(confidence - 0.1, 2))
        elif speed >= 50 and road_type == "rural" and surface_type == "asphalt":
            score = min(5.0, round(score + 0.4, 1))
            confidence = min(1.0, round(confidence + 0.1, 2))

    return score, confidence

# --- 3. IL CLASSIFICATORE ---

class OsmRulesClassifier(BaseClassifier):

    def classify(self, segment: ValhallaSegment) -> Optional[ClassifiedSegment]:
        # 1. Ricava il tipo di strada
        road_type = map_road_type(segment.road_class)
        if road_type is None:
            return None

        # Se il tag use è incluso in questa lista posso presupporre strada rurale
        if segment.use in LOW_QUALITY_USES:      
            road_type = "rural"

        # 2. Ricava o assumi la superficie
        valhalla_surface = segment.surface
        if valhalla_surface is not None:
            surface_type = map_surface(valhalla_surface)
            if surface_type is None:
                return None
        elif road_type in ASSUME_PAVED_ROAD_CLASSES:
            surface_type = "asphalt"
        else:
            surface_type = "unknown"

        # 3. Calcola punteggio e confidenza con la matrice incrociata
        score, confidence = calculate_score_and_confidence(valhalla_surface, surface_type, road_type)
        score, confidence = apply_speed_adjustment(score=score, confidence=confidence, road_type=road_type, surface_type=surface_type, speed=segment.speed)

        return ClassifiedSegment(
            segment=segment,
            road_type=road_type, 
            surface_type=surface_type,
            confidence=confidence,
            condition_score=score,
            source="osm"
        )