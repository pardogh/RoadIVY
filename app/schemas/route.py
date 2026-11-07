from datetime import datetime
from typing import Optional, List, Dict
from pydantic import BaseModel, ConfigDict, Field
from app.schemas.segment import ClassifiedSegmentResponse

# input per richiedere il calcolo di una rotta (es. da coordinate GPS)
class RouteRequest(BaseModel):
    start_lat: float
    start_lon: float
    end_lat: float
    end_lon: float

# input per salvare una rotta nei preferiti
class RouteSaveRequest(BaseModel):
    title: str
    starting_point: str
    destination_point: str
    duration: int
    distance: float
    polyline: str
    quality_score: Optional[float] = None

# risposta inviata al frontend per le rotte salvate
class SavedRouteResponse(BaseModel):
    route_key: str
    user_id: str
    starting_point: Optional[str]
    destination_point: Optional[str]
    duration: Optional[int]
    distance: Optional[float]
    polyline: str
    quality_score: Optional[float]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CoordSchema(BaseModel):
    """Rappresentazione geografica di un punto."""
    lat: float = Field(..., description="Latitudine in gradi decimali", example=45.4642)
    lng: float = Field(..., description="Longitudine in gradi decimali", example=9.1900)

    model_config = ConfigDict(from_attributes=True)


class RouteRequest(BaseModel):
    """Payload di richiesta per l'analisi e arricchimento di una rotta"""
    origin: CoordSchema = Field(..., description="Coordinate del punto di partenza")
    destination: CoordSchema = Field(..., description="Coordinate del punto di arrivo")
    waypoints: Optional[List[CoordSchema]] = Field(
        default=[], description="Eventuali punti intermedi di passaggio"
    )
    polyline: Optional[str] = Field(
        default=None, description="Polyline Google Maps se già calcolata lato client"
    )
    distance_m: Optional[float] = Field(
        default=None, description="Distanza totale stimata in metri"
    )
    duration_s: Optional[float] = Field(
        default=None, description="Durata totale stimata in secondi"
    )


class RouteSummaryResponse(BaseModel):
    """DTO di risposta finale completo con metriche di sintesi e segmenti arricchiti"""
    polyline: str = Field(..., description="Polyline codificata dell'intero percorso")
    distance_m: float = Field(..., description="Distanza totale della rotta in metri")
    duration_s: float = Field(..., description="Durata stimata della rotta in secondi")
    quality_score: Optional[float] = Field(
        None, description="Media ponderata dell'indice di qualità dell'asfalto"
    )
    coverage: float = Field(
        ..., description="Percentuale di copertura dei segmenti classificati (0.0 - 1.0)"
    )
    distance_by_road_type: Dict[str, float] = Field(
        ..., description="Ripartizione della distanza in metri per tipologia stradale"
    )
    distance_by_surface: Dict[str, float] = Field(
        ..., description="Ripartizione della distanza in metri per tipo di superficie"
    )
    critical_m: float = Field(
        ..., description="Metri complessivi con stato stradale critico (score <= 2)"
    )
    unrated_m: float = Field(
        ..., description="Metri complessivi non ancora classificati o valutati"
    )
    classified_segments: List[ClassifiedSegmentResponse] = Field(
        ..., description="Lista dettagliata di tutti i segmenti che compongono la rotta"
    )

    model_config = ConfigDict(from_attributes=True)