from typing import Optional 

from app.models import ClassifiedSegment,SegmentTuple, ValhallaSegment
from app.classification.osm_classifier import OsmRulesClassifier
from app.utils.segments_functions_util import (
    compute_effective_confidence,
    combine_osm_and_db_estimate,
    get_reference_datetime,
)

from app.db.repository import get_cached_segments
from app.db.schema import ClassifiedSegmentModel
from sqlalchemy.orm import Session



def build_classified_segment_from_db(
    val_seg: ValhallaSegment,
    db_seg: ClassifiedSegmentModel,
    osm_seg: Optional[ClassifiedSegment],
) -> ClassifiedSegment:
    """Ricostruisce l'oggetto del dominio partendo dal record salvato a DB"""
    ref_dt = get_reference_datetime(db_seg)
    c_eff = compute_effective_confidence(confidence=db_seg.confidence, reference_date=ref_dt, road_type=db_seg.road_type)

    if osm_seg is not None:
        score = combine_osm_and_db_estimate(osm_seg=osm_seg, db_seg=db_seg)
        effective_confidence = max(c_eff, osm_seg.confidence)
    else:
        score = db_seg.condition_score
        effective_confidence = c_eff
    
    return ClassifiedSegment(
        segment=val_seg,
        road_type=db_seg.road_type,
        surface_type=db_seg.surface_type,
        condition_score=round(score, 1),
        confidence=round(effective_confidence, 2),
        source=db_seg.source,
        issues=db_seg.issues or [],
        imagery_date=db_seg.imagery_date,
    )


def classify_road_segments(segments: list[ValhallaSegment], db: Session) -> tuple[list[SegmentTuple],dict[str,ClassifiedSegmentModel]]:
    all_keys = [seg.segment_key for seg in segments]

    cache_dict: dict[str, ClassifiedSegmentModel] = get_cached_segments(db, segment_keys=all_keys)
    
    classifier = OsmRulesClassifier()
    pairs = []

    for seg in segments:
        db_seg = cache_dict.get(seg.segment_key)
        osm_seg = classifier.classify(seg)

        if db_seg:
            class_seg = build_classified_segment_from_db(seg, db_seg, osm_seg)
        else:
            class_seg = osm_seg

        pairs.append((seg, class_seg))

    return pairs, cache_dict
    