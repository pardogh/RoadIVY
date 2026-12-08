from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field

class CoordSchema(BaseModel):
    """Rappresentazione geografica di un punto."""
    lat: float = Field(..., description="Latitudine in gradi decimali", example=45.4642)
    lng: float = Field(..., description="Longitudine in gradi decimali", example=9.1900)

    model_config = ConfigDict(from_attributes=True)

class ClassifiedSegmentResponse(BaseModel):
    segment_key: str
    way_id: int
    road_type: str
    surface_type: str
    condition_score: float
    confidence: float
    source: str
    issues: List[str]
    length_m: float
    coords: List[CoordSchema]

    model_config = ConfigDict(from_attributes=True)

class BasicSegmentResponse(BaseModel):
    segment_key: str
    road_type: Optional[str] = None
    length_m: float
    coords: List[CoordSchema]

class GlobalStatsResponse(BaseModel):
    avg_condition_score: float
    total_ai_analyzed_kms: float