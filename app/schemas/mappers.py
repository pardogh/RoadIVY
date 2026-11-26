from app.models import RouteSummary, SegmentTuple
from app.schemas.route import RouteSummaryResponse
from app.schemas.segment import ClassifiedSegmentResponse, BasicSegmentResponse
from app.schemas.segment import CoordSchema

def map_summary_to_routeSummaryResponse(summary: RouteSummary) -> RouteSummaryResponse:
    classified_responses = []

    for val_seg, class_seg in summary.pairs:
        if class_seg is not None:
            classified_responses.append(
                ClassifiedSegmentResponse(
                    segment_key=val_seg.segment_key,
                    road_type=class_seg.road_type,
                    surface_type=class_seg.surface_type,
                    condition_score=class_seg.condition_score,
                    confidence=class_seg.confidence,
                    source=class_seg.source, 
                    issues=class_seg.issues or [],
                    length_m=val_seg.length,
                    way_id=class_seg.segment.way_id,
                    coords=[CoordSchema(lat=lat, lng=lng) for lat, lng in val_seg.coords]
                )
            )

    return RouteSummaryResponse(
        polyline=summary.polyline,
        distance_m=summary.distance_m,
        duration_s=summary.duration_s,
        quality_score=summary.quality_score,
        coverage=summary.coverage,
        distance_by_road_type=summary.distance_by_road_type,
        distance_by_surface=summary.distance_by_surface,
        critical_m=summary.critical_m,
        unrated_m=summary.unrated_m,
        classified_segments=classified_responses
    )

def map_segment_initial_classification_to_basicSegmentResponse(pairs: list[SegmentTuple]) -> list[BasicSegmentResponse]:
    list_basic_responses = []

    for val_seg, class_seg in pairs:
        if class_seg is not None:
            list_basic_responses.append(
                BasicSegmentResponse(
                    segment_key=val_seg.segment_key,
                    road_type=class_seg.road_type,
                    length_m=val_seg.length,
                    coords = [CoordSchema(lat=lat, lng=lng) for lat, lng in val_seg.coords]
                )
            )

    return list_basic_responses