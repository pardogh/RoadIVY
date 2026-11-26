from datetime import datetime, timezone
from dateutil.relativedelta import relativedelta
from app.db.schema import ClassifiedSegmentModel

from app.models import SegmentTuple

def is_segment_expired(db_seg: ClassifiedSegmentModel) -> bool:
    if not db_seg or not db_seg.updated_at:
        return True
    return db_seg.updated_at < (datetime.now(timezone.utc) - relativedelta(months=6))

def get_meters_by_road_type(pairs: list[SegmentTuple]) -> dict:
    meters_by_road_type = {}    

    for val_seg,class_seg in pairs:
        if class_seg is not None:
            meters_by_road_type[class_seg.road_type] = meters_by_road_type.get(class_seg.road_type,0) + val_seg.length

    return meters_by_road_type

def get_meters_by_non_classifier_segments(pairs: list[SegmentTuple]) -> float:
    total_non_classified_meters = 0

    for val_seg, class_seg in pairs:
        if class_seg is None:
            total_non_classified_meters += val_seg.length 

    return total_non_classified_meters