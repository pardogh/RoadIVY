from app.utils.segments_functions_util import is_segment_expired

from app.models import GoogleMapsRoute,ClassifiedSegment,SegmentTuple, ValhallaSegment
from app.services.valhalla_client import get_segments
from app.classification.osm_classifier import OsmRulesClassifier

from app.db.repository import get_cached_segments
from app.db.schema import ClassifiedSegmentModel
from sqlalchemy.orm import Session



def build_classified_segment_from_db(val_seg, db_seg: ClassifiedSegmentModel) -> ClassifiedSegment:
    """Ricostruisce l'oggetto del dominio partendo dal record salvato a DB"""
    return ClassifiedSegment(
        segment=val_seg,
        road_type=db_seg.road_type,
        surface_type=db_seg.surface_type,
        condition_score=db_seg.condition_score,
        confidence=db_seg.confidence,
        source=db_seg.source,
        issues=db_seg.issues or []
    )


def classify_road_segments(segments: list[ValhallaSegment], db: Session) -> tuple[list[SegmentTuple],dict[str,ClassifiedSegmentModel]]:
    all_keys = [seg.segment_key for seg in segments]

    cache_dict: dict[str, ClassifiedSegmentModel] = get_cached_segments(db, segment_keys=all_keys)
    
    classifier = OsmRulesClassifier()
    pairs = []

    for seg in segments:
        db_seg = cache_dict.get(seg.segment_key)
        
        if db_seg and not is_segment_expired(db_seg):                         # se il segmento è presente nel db e non è scaduto(ultima modifica < 6 mesi) 
            class_seg = build_classified_segment_from_db(seg, db_seg)
        else:                                                                   
            class_seg = classifier.classify(seg)
            
        pairs.append((seg, class_seg))

    return pairs, cache_dict
    