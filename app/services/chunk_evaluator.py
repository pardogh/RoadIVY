from concurrent.futures import ThreadPoolExecutor
from logging import warning

from app.models import Coord, SegmentsChunk
from app.services.google_client import GoogleApiError, fetch_streetview_image
from app.services.vision_ai_client import RoadConditionResult, analyze_road_image

MAX_EVALUATION_WORKERS = 3
FALLBACK_ISSUE = "evaluation_fallback_api_unavailable"


def evaluate_coord(coordinate: Coord) -> RoadConditionResult:
    """Recupera l'immagine Street View per la coordinata e la classifica tramite Vision AI"""
    try:
        image = fetch_streetview_image(coordinates=coordinate)
    except GoogleApiError as e:
        warning(f"Street View API error for coordinate {coordinate}: {e}")
        image = None

    if image is None:
        return RoadConditionResult(
            condition_score=3,
            confidence=0.0,
            issues=[FALLBACK_ISSUE],
        )

    return analyze_road_image(image)


def evaluate_chunk(coordinates: list[Coord], chunk: SegmentsChunk) -> None:
    """Valuta in parallelo tramite multithreading le coordinate campionate del chunk e aggiorna i ClassifiedSegments"""
    if not coordinates:
        return

    workers = min(len(coordinates), MAX_EVALUATION_WORKERS)
    with ThreadPoolExecutor(max_workers=workers) as executor:
        evaluations = list(executor.map(evaluate_coord, coordinates))

    valid_evaluations = [ev for ev in evaluations if ev.confidence > 0.0]
    target_evaluations = valid_evaluations if valid_evaluations else evaluations

    sample_count = len(target_evaluations)
    avg_score = round(sum(ev.condition_score for ev in target_evaluations) / sample_count)
    avg_confidence = round(sum(ev.confidence for ev in target_evaluations) / sample_count, 2)

    merged_issues: set[str] = set()
    for ev in target_evaluations:
        merged_issues.update(ev.issues)

    for class_seg in chunk.segments:
        class_seg.condition_score = avg_score
        class_seg.confidence = avg_confidence
        class_seg.source = "ai"
        class_seg.issues = list(merged_issues)