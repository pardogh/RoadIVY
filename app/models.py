from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from typing import Optional

from app.db.schema import ClassifiedSegmentModel

Coord = tuple[float, float]
SegmentTuple = tuple["ValhallaSegment",Optional["ClassifiedSegment"]]

@dataclass
class SamplePoint:
    coord: Coord 
    heading: Optional[float] = None

@dataclass
class ValhallaSegment:
    segment_key: str          # identificatore del pezzo di strada
    way_id: int
    length: float             # metri
    road_class: str | None
    surface: str | None
    coords: list[Coord]
    speed: Optional[int] = None 
    use: Optional[str] = None  #indica l'utilizzo che viene fatto di quel segmento
    
    
@dataclass 
class ClassifiedSegment:
    segment: ValhallaSegment  # il pezzo di strada a cui si riferisce il giudizio
    source: str               # "osm", "ai"
    road_type: str
    surface_type: str
    condition_score: float
    confidence: float
    issues: list[str] = field(default_factory=list)
    imagery_date: Optional[date] = None

@dataclass 
class GoogleMapsRoute:
    polyline: str            # codificata a precisione 5(valhalla è a 6)
    points_list: list[Coord] 
    duration_s: int 
    distance_m: float

@dataclass
class RouteSummary:
    polyline: str
    duration_s: int
    distance_m: int
    quality_score: float | None          # None se nessun tratto valutato
    coverage: float                  # 0.0-1.0: metri valutati / metri totali
    distance_by_road_type: dict[str, float]
    distance_by_surface: dict[str, float]
    critical_m: float                # metri con voto <= soglia
    unrated_m: float                 # metri senza giudizio
    pairs: list[SegmentTuple]  # per la mappa, più avanti

@dataclass 
class SegmentsChunk:
    road_type: str 
    length: float 
    avg_score: float 
    segments: list[ClassifiedSegment]
    avg_confidence: float = 0.0
    priority_score: float = 0.0

@dataclass 
class CachedRouteData:
    pairs: list[SegmentTuple]
    cache_dict: dict[str,ClassifiedSegmentModel]
    route: GoogleMapsRoute