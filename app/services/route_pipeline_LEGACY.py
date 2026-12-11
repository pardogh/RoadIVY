from datetime import datetime
from dateutil.relativedelta import relativedelta
from sqlalchemy.orm import Session

from app.models import GoogleMapsRoute, RouteSummary, ClassifiedSegment, SegmentsChunk
from app.services.valhalla_client import get_segments
from app.classification.osm_classifier import OsmRulesClassifier
from app.utils.geometry import (
    filter_segments_for_ai,
    filter_road_chunks_for_ai,
    get_sample_points_from_chunk,
    summarize,
)
from app.db.repository import get_cached_segments, save_classified_segments
from app.db.schema import ClassifiedSegmentModel
from app.services.chunk_evaluator import evaluate_chunk

CRITICAL_DB_MISS_THRESHOLD = 0.25

def is_segment_expired(db_seg: ClassifiedSegmentModel) -> bool:
    if not db_seg or not db_seg.updated_at:
        return True
    return db_seg.updated_at < (datetime.now() - relativedelta(months=6))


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


def process_and_enrich_route(route: GoogleMapsRoute, db: Session) -> RouteSummary:
   
    segments = get_segments(route.points_list)
    all_keys = [seg.segment_key for seg in segments]

    # Retrieval dei segmenti già presenti nel db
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

    segments_for_ai = filter_segments_for_ai(pairs)
    chunks = filter_road_chunks_for_ai(segments_for_ai)

    chunks_to_analyze: list[SegmentsChunk] = []

    for chunk in chunks:
        missing_or_expired_meters = 0.0

        for class_seg in chunk.segments:
            db_seg = cache_dict.get(class_seg.segment.segment_key)
            if not db_seg or is_segment_expired(db_seg):
                missing_or_expired_meters += class_seg.segment.length

        miss_percentage = missing_or_expired_meters / chunk.length if chunk.length > 0 else 0.0

        if miss_percentage >= CRITICAL_DB_MISS_THRESHOLD:
            chunks_to_analyze.append(chunk)

    newly_analyzed_segments: list[ClassifiedSegment] = []

    for chunk in chunks_to_analyze:
        sample_points = get_sample_points_from_chunk(chunk)
        evaluate_chunk(sample_points, chunk)
        newly_analyzed_segments.extend(chunk.segments)

    if newly_analyzed_segments:
        save_classified_segments(db, newly_analyzed_segments)

    return summarize(pairs, route)