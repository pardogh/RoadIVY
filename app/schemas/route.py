from datetime import datetime
from typing import Optional, List, Dict
from pydantic import BaseModel, ConfigDict, Field
from app.schemas.segment import ClassifiedSegmentResponse, BasicSegmentResponse, CoordSchema

class SavedRouteDetails(BaseModel):
    coverage: Optional[float] = None
    critical_m: Optional[float] = None
    unrated_m: Optional[float] = None
    distance_by_road_type: Optional[Dict[str, float]] = None
    distance_by_non_classified_segments: Optional[float] = None
    distance_by_surface: Optional[Dict[str, float]] = None
    classified_segments: Optional[List[ClassifiedSegmentResponse | BasicSegmentResponse]] = None

# input per salvare una rotta nei preferiti
class RouteSaveRequest(BaseModel):
    title: Optional[str] = None
    starting_point: str
    destination_point: str
    duration: int
    distance: float
    polyline: str
    quality_score: Optional[float] = None
    details: Optional[SavedRouteDetails] = None

class RouteUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=100)

# risposta inviata al frontend per le rotte salvate
class SavedRouteResponse(BaseModel):
    route_key: str
    user_id: str
    title: Optional[str] = None
    starting_point: Optional[str]
    destination_point: Optional[str]
    duration: Optional[int]
    distance: Optional[float]
    polyline: str
    quality_score: Optional[float]
    details: Optional[SavedRouteDetails] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class DeleteRouteResponse(BaseModel):
    route_key: str

class SavedRouteConfirm(BaseModel):
    route_key: str
    title: Optional[str]

class RouteRequest(BaseModel):
    """Payload di richiesta per l'analisi di un percorso"""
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
    """DTO di risposta finale completo con metriche di sintesi e segmenti analizzati"""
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

    model_config = ConfigDict(from_attributes=True)   # serve nel caso in cui nella definizione dell'oggetto non passi un formato json ma magari uno schema sqlalchemy


class RouteClassifyRequest(BaseModel):
    """Payload di richiesta per la classificazione iniziale di 2/3 percorsi google"""
    polyline: str = Field(..., description="Polyline codificata dell'intero percorso")
    distance_m: Optional[float] = Field(default=None, description="Distanza totale stimata in metri")
    duration_s: Optional[float] = Field(default=None, description="Durata totale stimata in secondi")


class RouteClassificationResponse(BaseModel):
    route_id: str = Field(..., description="Identificatore univoco del percoro")
    classified_segments: List[BasicSegmentResponse] = Field(
        ..., description="Lista dettagliata di tutti i segmenti che compongono la rotta"
    )
    distance_by_road_type: Dict[str, float] = Field(
        ..., description="Ripartizione della distanza in metri per tipologia stradale"
    )
    distance_by_non_classified_segments: float = Field(
        ..., description="Distanza totale in metri dei segmenti non classificati(da valhalla)"
    )

class PoisRequest(BaseModel):
    polyline: str
    categories: list[str]
    radius_m: float = Field(default=500.0, ge=50, le=5000)
    limit: int = Field(default=100, ge=1, le=300)

class PoisResponse(BaseModel):
    poi_key: str
    name: Optional[str] = None
    category: str
    subcategory: Optional[str] = None
    brand: Optional[str] = None
    opening_hours: Optional[str] = None
    lat: float
    lng: float
    distance_m: float


class RouteComputeRequest(BaseModel):
    """Payload di richiesta per il calcolo percorsi tramite proxy backend Google Routes API."""
    origin_place_id: str = Field(..., min_length=1)
    destination_place_id: str = Field(..., min_length=1)
    avoid_tolls: bool = True


class ComputedRoutePolyline(BaseModel):
    encodedPolyline: str


class ComputedRouteItem(BaseModel):
    distanceMeters: int
    duration: str
    polyline: ComputedRoutePolyline


class RouteComputeResponse(BaseModel):
    routes: List[ComputedRouteItem] = Field(default_factory=list)