from datetime import datetime, timedelta, timezone
from typing import Optional
from app.db.schema import ClassifiedSegmentModel
import math

from app.models import SegmentTuple, ClassifiedSegment

MIN_FRESH_CONFIDENCE = 0.45
MIN_DECAY_FACTOR = 0.25
MIN_REFETCH_COOLDOWN_DAYS = 60

HALF_LIFE_MONTHS_PER_ROAD_TYPE = {
    "motorway": 24,
    "primary": 18,
    "secondary": 12,
    "tertiary": 9,
    "rural": 6, 
    "urban": 12
}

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

def get_reference_datetime(db_seg: ClassifiedSegmentModel) -> Optional[datetime]:
    """Restituisce la data di riferimento per il decadimento: data scatto Street View se nota, altrimenti updated_at."""
    if db_seg.imagery_date:
        return datetime(
            year=db_seg.imagery_date.year,
            month=db_seg.imagery_date.month,
            day=db_seg.imagery_date.day,
            tzinfo=timezone.utc,
        )
    return db_seg.updated_at


def compute_effective_confidence(confidence: float, reference_date: datetime | None, road_type: str) -> float:
    if not reference_date:
        return 0.0

    if reference_date.tzinfo is None:
        reference_date = reference_date.replace(tzinfo=timezone.utc)

    half_life = HALF_LIFE_MONTHS_PER_ROAD_TYPE.get(road_type, 12.0)
    decay_lambda = math.log(2) / half_life
    age_months = max(0.0, (datetime.now(timezone.utc) - reference_date).total_seconds() / (30.4375 * 86400))

    decay = max(MIN_DECAY_FACTOR, math.exp(-decay_lambda * age_months))
    return confidence * decay


def combine_osm_and_db_estimate(osm_seg: ClassifiedSegment, db_seg: ClassifiedSegmentModel) -> float:
    omega_prior = 0.5 * osm_seg.confidence
    ref_dt = get_reference_datetime(db_seg)
    c_eff = compute_effective_confidence(confidence=db_seg.confidence, reference_date=ref_dt, road_type=db_seg.road_type)
    total_weight = omega_prior + c_eff
    if total_weight == 0:
        return osm_seg.condition_score

    return (omega_prior * osm_seg.condition_score + c_eff * db_seg.condition_score) / total_weight


def apply_bayesian_fusion(ai_seg: ClassifiedSegment, osm_seg: Optional[ClassifiedSegment]) -> None:
    """Applica decadimento su imagery_date e fusione Bayesiana col prior OSM in-place (per coerenza tra Richiesta 1 e 2)."""
    if ai_seg.imagery_date:
        ref_dt = datetime(
            year=ai_seg.imagery_date.year,
            month=ai_seg.imagery_date.month,
            day=ai_seg.imagery_date.day,
            tzinfo=timezone.utc,
        )
    else:
        ref_dt = datetime.now(timezone.utc)

    c_eff = compute_effective_confidence(
        confidence=ai_seg.confidence,
        reference_date=ref_dt,
        road_type=ai_seg.road_type,
    )

    if osm_seg is not None:
        omega_prior = 0.5 * osm_seg.confidence
        total_weight = omega_prior + c_eff
        score = (
            osm_seg.condition_score
            if total_weight == 0
            else (omega_prior * osm_seg.condition_score + c_eff * ai_seg.condition_score) / total_weight
        )
        effective_confidence = max(c_eff, osm_seg.confidence)
    else:
        score = ai_seg.condition_score
        effective_confidence = c_eff

    ai_seg.condition_score = round(score, 1)
    ai_seg.confidence = round(effective_confidence, 2)


def needs_ai_refresh(
    db_seg: Optional[ClassifiedSegmentModel],
    min_fresh_confidence: float = MIN_FRESH_CONFIDENCE,
    cooldown_days: int = MIN_REFETCH_COOLDOWN_DAYS,
) -> bool:
    """Restituisce True se il segmento manca dal DB o se la sua confidenza effettiva è decaduta sotto soglia,
    rispettando comunque un cooldown minimo su updated_at per evitare re-fetch inutili su foto Street View vecchie."""
    if not db_seg or not db_seg.updated_at:
        return True

    updated_at = db_seg.updated_at
    if updated_at.tzinfo is None:
        updated_at = updated_at.replace(tzinfo=timezone.utc)

    if (datetime.now(timezone.utc) - updated_at) < timedelta(days=cooldown_days):
        return False

    ref_dt = get_reference_datetime(db_seg)
    c_eff = compute_effective_confidence(
        confidence=db_seg.confidence,
        reference_date=ref_dt,
        road_type=db_seg.road_type,
    )
    return c_eff < min_fresh_confidence