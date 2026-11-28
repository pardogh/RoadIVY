from app.utils.segments_functions_util import is_segment_expired
from app.utils.geometry import summarize

from app.models import SegmentTuple, SegmentsChunk, ClassifiedSegment, GoogleMapsRoute
from app.utils.geometry import (
    filter_segments_for_ai,
    filter_road_chunks_for_ai,
    get_sample_points_from_chunk,
)
from app.services.chunk_evaluator import evaluate_chunk

from app.db.repository import save_classified_segments
from app.db.schema import ClassifiedSegmentModel
from sqlalchemy.orm import Session

CRITICAL_DB_MISS_THRESHOLD = 0.25

def evaluate_road(route: GoogleMapsRoute, pairs: list[SegmentTuple], cache_dict: dict[str,ClassifiedSegmentModel], db: Session):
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

    for index, chunk in enumerate(chunks):
        print(f"=============== Chunk {index} ===============")
        for segment in chunk.segments:
            print(f"Source: {segment.source} | Condition score: {segment.condition_score} | Road Type: ${segment.road_type}")

    return summarize(pairs, route)