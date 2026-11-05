from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict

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
    user_key: str
    starting_point: Optional[str]
    destination_point: Optional[str]
    duration: Optional[int]
    distance: Optional[float]
    polyline: str
    quality_score: Optional[float]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)