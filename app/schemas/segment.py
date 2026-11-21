from typing import List
from pydantic import BaseModel, ConfigDict

class ClassifiedSegmentResponse(BaseModel):
    segment_key: str
    way_id: int
    road_type: str
    surface_type: str
    condition_score: int
    confidence: float
    source: str
    issues: List[str]
    length_m: int

    model_config = ConfigDict(from_attributes=True)