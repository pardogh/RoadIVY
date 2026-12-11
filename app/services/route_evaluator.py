from app.utils.segments_functions_util import needs_ai_refresh, apply_bayesian_fusion
from app.classification.osm_classifier import OsmRulesClassifier
from app.utils.geometry import summarize

from app.models import SegmentTuple, SegmentsChunk, ClassifiedSegment, GoogleMapsRoute
from app.utils.geometry import (
    filter_segments_for_ai,
    filter_road_chunks_for_ai,
    estimate_chunk_samples,
    get_sample_points_from_chunk,
    compute_chunk_ai_priority,
)
from app.services.chunk_evaluator import evaluate_chunk

from app.db.repository import save_classified_segments
from app.db.schema import ClassifiedSegmentModel
from sqlalchemy.orm import Session

CRITICAL_DB_MISS_THRESHOLD = 0.25
MIN_AI_PRIORITY_SCORE = 0.45
HIGH_PRIORITY_THRESHOLD = 0.55
MAX_AI_SAMPLES_PER_ROUTE = 40

def evaluate_road(route: GoogleMapsRoute, pairs: list[SegmentTuple], cache_dict: dict[str,ClassifiedSegmentModel], db: Session):
    segments_for_ai = filter_segments_for_ai(pairs)
    chunks = filter_road_chunks_for_ai(segments_for_ai)

    chunks_to_analyze: list[SegmentsChunk] = []

    for chunk in chunks:
        missing_or_expired_meters = 0.0

        for class_seg in chunk.segments:
            db_seg = cache_dict.get(class_seg.segment.segment_key)
            if needs_ai_refresh(db_seg):
                missing_or_expired_meters += class_seg.segment.length

        miss_percentage = missing_or_expired_meters / chunk.length if chunk.length > 0 else 0.0

        if miss_percentage >= CRITICAL_DB_MISS_THRESHOLD:
            chunk.priority_score = compute_chunk_ai_priority(chunk, route.distance_m)
            if chunk.priority_score >= MIN_AI_PRIORITY_SCORE:
                chunks_to_analyze.append(chunk)

    chunks_to_analyze.sort(key=lambda c: c.priority_score, reverse=True)

    high_chunks = [c for c in chunks_to_analyze if c.priority_score >= HIGH_PRIORITY_THRESHOLD]
    medium_chunks = [c for c in chunks_to_analyze if c.priority_score < HIGH_PRIORITY_THRESHOLD]

    high_needed = sum(estimate_chunk_samples(c) for c in high_chunks)
    medium_needed = sum(estimate_chunk_samples(c) for c in medium_chunks)

    if high_needed >= MAX_AI_SAMPLES_PER_ROUTE:
        high_scale = high_needed / MAX_AI_SAMPLES_PER_ROUTE
        medium_scale = None
    else:
        high_scale = 1.0
        budget_for_medium = MAX_AI_SAMPLES_PER_ROUTE - high_needed
        medium_scale = (
            max(1.0, medium_needed / budget_for_medium)
            if medium_needed > budget_for_medium
            else 1.0
        )

    newly_analyzed_segments: list[ClassifiedSegment] = []
    fresh_ai_chunk_ids: set[int] = set()
    remaining_budget = MAX_AI_SAMPLES_PER_ROUTE

    for chunk in chunks_to_analyze:
        if remaining_budget <= 0:
            break

        is_high_priority = chunk.priority_score >= HIGH_PRIORITY_THRESHOLD
        scale = high_scale if is_high_priority else medium_scale
        if scale is None:
            continue

        sample_points = get_sample_points_from_chunk(
            chunk,
            interval_scale=scale,
            max_points=remaining_budget,
        )
        if not sample_points:
            continue

        evaluate_chunk(sample_points, chunk)
        fresh_ai_chunk_ids.add(id(chunk))
        remaining_budget -= len(sample_points)

        valid_segments = [seg for seg in chunk.segments if seg.confidence > 0.0]
        newly_analyzed_segments.extend(valid_segments)

    if newly_analyzed_segments:
        # Salva in DB la valutazione AI grezza (c_0, score AI, imagery_date) prima della fusione a runtime
        save_classified_segments(db, newly_analyzed_segments)

        # Applica subito decadimento su imagery_date + fusione Bayesiana col prior OSM per coerenza con le richieste successive
        osm_classifier = OsmRulesClassifier()
        for seg in newly_analyzed_segments:
            osm_prior = osm_classifier.classify(seg.segment)
            apply_bayesian_fusion(seg, osm_prior)

    fresh_ai_keys = {
        seg.segment.segment_key
        for chunk in chunks
        if id(chunk) in fresh_ai_chunk_ids
        for seg in chunk.segments
    }

    print(
        f"\n=== Percorso Completo ({route.distance_m / 1000:.1f} km | "
        f"chunk AI candidati: {len(chunks)} | budget usato: {MAX_AI_SAMPLES_PER_ROUTE - remaining_budget}/{MAX_AI_SAMPLES_PER_ROUTE}) ==="
    )

    blocks = []
    for val_seg, class_seg in pairs:
        if class_seg is None:
            origin = "UNRATED"
            road_type = "none"
            score = 0.0
            conf = 0.0
            imagery = None
        else:
            if val_seg.segment_key in fresh_ai_keys:
                origin = "FRESH_AI"
            elif val_seg.segment_key in cache_dict:
                origin = "DB_CACHE"
            else:
                origin = "OSM_ONLY"
            road_type = class_seg.road_type
            score = class_seg.condition_score
            conf = class_seg.confidence
            imagery = class_seg.imagery_date

        if blocks and blocks[-1]["origin"] == origin and blocks[-1]["road_type"] == road_type:
            b = blocks[-1]
            b["length"] += val_seg.length
            b["w_score"] += score * val_seg.length
            b["w_conf"] += conf * val_seg.length
            b["segs"] += 1
            if imagery and (b["imagery"] is None or imagery < b["imagery"]):
                b["imagery"] = imagery
        else:
            blocks.append({
                "origin": origin,
                "road_type": road_type,
                "length": val_seg.length,
                "w_score": score * val_seg.length,
                "w_conf": conf * val_seg.length,
                "imagery": imagery,
                "segs": 1,
                "start_coord": val_seg.coords[0] if val_seg.coords else None,
            })

    cum_m = 0.0
    for idx, b in enumerate(blocks):
        start_km = cum_m / 1000.0
        cum_m += b["length"]
        end_km = cum_m / 1000.0
        avg_score = b["w_score"] / b["length"] if b["length"] > 0 else 0.0
        avg_conf = b["w_conf"] / b["length"] if b["length"] > 0 else 0.0
        coord_str = (
            f"({b['start_coord'][0]:.5f},{b['start_coord'][1]:.5f})"
            if b["start_coord"]
            else "(N/A)"
        )
        print(
            f"Tratto {idx:02d} | {start_km:5.1f}->{end_km:5.1f}km ({b['length']:5.0f}m) "
            f"| {b['origin']:<8} | {b['road_type']:<9} | score={avg_score:.1f} | conf={avg_conf:.2f} "
            f"| img={str(b['imagery']):<10} | segs={b['segs']:<3} | start={coord_str}"
        )

    return summarize(pairs, route)