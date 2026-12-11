from concurrent.futures import ThreadPoolExecutor
from logging import warning
from datetime import date
from pathlib import Path
from typing import Optional
import requests

from app.models import Coord, SegmentsChunk, SamplePoint
from app.services.google_client import GoogleApiError, fetch_streetview_image
from app.services.vision_ai_client import RoadConditionResult, analyze_road_image
from app.utils.geometry import ROAD_TYPE_AI_POLICY, MIN_LENGTH_FOR_TWO_SAMPLES_M

MAX_EVALUATION_WORKERS = 5
FALLBACK_ISSUE = "evaluation_fallback_api_unavailable"
SINGLE_SAMPLE_LONG_CHUNK_CONF_PENALTY = 0.70

SAVE_DEBUG_STREETVIEW_IMAGES = False
DEBUG_STREETVIEW_DIR = Path("debug_streetview")
    
def _save_debug_streetview_image(
    image: bytes,
    sample_point: SamplePoint,
    image_date: Optional[date],
) -> None:
    DEBUG_STREETVIEW_DIR.mkdir(parents=True, exist_ok=True)
    lat, lng = sample_point.coord
    hdg = f"{sample_point.heading:.0f}" if sample_point.heading is not None else "none"
    date_str = image_date.isoformat() if image_date else "nodate"
    filename = f"{lat:.5f}_{lng:.5f}_hdg{hdg}_{date_str}.jpg"
    (DEBUG_STREETVIEW_DIR / filename).write_bytes(image)


def evaluate_coord(samplePoint: SamplePoint) -> tuple[RoadConditionResult, Optional[date]]:
    """Recupera l'immagine Street View per la coordinata e la classifica tramite Vision AI"""
    image = None
    image_date = None
    try:
        image, image_date = fetch_streetview_image(sample_point=samplePoint)
    except (GoogleApiError, requests.RequestException) as e:
        warning(f"Street View error for coordinate {samplePoint.coord}: {e}")

    if image is None:
        return (
            RoadConditionResult(
                condition_score=3,
                confidence=0.0,
                issues=[FALLBACK_ISSUE],
            ),
            None,
        )

    if SAVE_DEBUG_STREETVIEW_IMAGES:
        _save_debug_streetview_image(image, samplePoint, image_date)

    return analyze_road_image(image), image_date


def evaluate_chunk(sample_points: list[SamplePoint], chunk: SegmentsChunk) -> None:
    """Valuta in parallelo tramite multithreading le coordinate campionate del chunk e aggiorna i ClassifiedSegments"""
    if not sample_points:
        return

    workers = min(len(sample_points), MAX_EVALUATION_WORKERS)
    with ThreadPoolExecutor(max_workers=workers) as executor:
        evaluations = list(executor.map(evaluate_coord, sample_points))

    valid_evaluations = [(ev, img_date) for ev, img_date in evaluations if ev.confidence > 0.0]
    target_evaluations = valid_evaluations if valid_evaluations else evaluations

    sample_count = len(target_evaluations)
    raw_avg_score = round(sum(ev.condition_score for ev, _ in target_evaluations) / sample_count, 1)
    max_ai_score = ROAD_TYPE_AI_POLICY.get(chunk.road_type, {}).get("max_ai_score", 5.0)
    avg_score = min(raw_avg_score, max_ai_score)
    avg_confidence = sum(ev.confidence for ev, _ in target_evaluations) / sample_count
    
    if len(valid_evaluations) == 1 and chunk.length >= MIN_LENGTH_FOR_TWO_SAMPLES_M:
        avg_confidence *= SINGLE_SAMPLE_LONG_CHUNK_CONF_PENALTY
    avg_confidence = round(avg_confidence, 2)

    valid_dates = [img_date for _, img_date in valid_evaluations if img_date is not None]
    representative_date = min(valid_dates) if valid_dates else None

    merged_issues: set[str] = set()
    for ev, _ in target_evaluations:
        merged_issues.update(ev.issues)

    print(
        f"[AI Chunk] road_type={chunk.road_type} len={chunk.length:.0f}m prio={chunk.priority_score:.2f} "
        f"| raw_avg={raw_avg_score} -> capped={avg_score} "
        f"| conf={avg_confidence} | imagery_date={representative_date} | issues={sorted(merged_issues)}"
    )
    for sp, (ev, img_date) in zip(sample_points, evaluations):
        hdg = f"{sp.heading:.1f}" if sp.heading is not None else "None"
        print(
            f"   sample ({sp.coord[0]:.5f}, {sp.coord[1]:.5f}) hdg={hdg} date={img_date} "
            f"-> score={ev.condition_score} conf={ev.confidence} issues={ev.issues}"
        )

    for class_seg in chunk.segments:
        class_seg.condition_score = avg_score
        class_seg.confidence = avg_confidence
        class_seg.source = "ai"
        class_seg.issues = list(merged_issues)
        class_seg.imagery_date = representative_date