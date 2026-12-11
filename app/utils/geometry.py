from app.models import *
from math import inf, atan2, sin, cos, radians, degrees

CRITICAL_SCORE_THRESHOLD = 2.2
MAX_CONFIDENCE_FOR_AI = 0.4

ROAD_TYPE_AI_POLICY = {
    "secondary": {
        "min_len_m": 1500,
        "sample_interval_m": 1200,
        "max_confidence": 0.70,     # su percorsi corti (<=20km) analizza anche secondary taggate paved; su percorsi lunghi priority < 0.45 le salta
        "risk_weight": 0.60,
        "max_ai_score": 4.3,
        "allowed_surfaces": None,   # tutte le superfici
    },
    "tertiary": {
        "min_len_m": 1000,
        "sample_interval_m": 700,
        "max_confidence": 0.65,
        "risk_weight": 0.80,
        "max_ai_score": 3.8,
        "allowed_surfaces": None,
    },
    "rural": {
        "min_len_m": 600,
        "sample_interval_m": 600,
        "max_confidence": 0.70,
        "risk_weight": 1.00,
        "max_ai_score": 3.5,
        "allowed_surfaces": None,
    },
    "urban": {
        "min_len_m": 500,
        "sample_interval_m": 500,
        "max_confidence": 0.90,
        "risk_weight": 0.65,
        "max_ai_score": 4.0,
        "allowed_surfaces": {"unknown_paved", "dirt"},  # solo ciottolato / sterrato
    },
}

def are_adjacent(seg1: ClassifiedSegment, seg2: ClassifiedSegment) -> bool:
    """Verifica se il punto finale del primo segmento è il punto iniziale del secondo."""
    last_coord_seg1 = seg1.segment.coords[-1]
    first_coord_seg2 = seg2.segment.coords[0]
    return last_coord_seg1 == first_coord_seg2

def calculate_bearing(c1: Coord, c2: Coord) -> float:
    lat1, lon1 = radians(c1[0]), radians(c1[1])
    lat2, lon2 = radians(c2[0]), radians(c2[1])
    dlon = lon2 - lon1

    y = sin(dlon) * cos(lat2)
    x = cos(lat1) * sin(lat2) - sin(lat1) * cos(lat2) * cos(dlon)
    return (degrees(atan2(y, x)) + 360.0) % 360.0


def _build_sample_point(coords: list[Coord], ratio: float = 0.5) -> SamplePoint:
    n = len(coords)
    clamped_ratio = min(1.0, max(0.0, ratio))
    idx = min(n - 1, max(0, int(round(clamped_ratio * (n - 1))))) if n > 1 else 0
    coord = coords[idx]

    if n < 2:
        heading = None
    elif idx < n - 1:
        heading = calculate_bearing(coords[idx], coords[idx + 1])
    else:
        heading = calculate_bearing(coords[idx - 1], coords[idx])

    return SamplePoint(coord=coord, heading=heading)

def summarize(
    pairs: list[SegmentTuple],
    route: GoogleMapsRoute,
) -> RouteSummary:
    """Summarize route"""

    total_classified_meters = 0.0
    total_non_classified_meters = 0.0
    total_classified_score = 0.0
    total_critical_meters = 0.0
    total_meters = 0.0

    meters_by_road_type = {}
    meters_by_road_surface = {}

    for val_seg,class_seg in pairs:            
        if class_seg is not None:
            total_classified_meters += val_seg.length
            total_classified_score += class_seg.condition_score * val_seg.length
            if class_seg.condition_score <= CRITICAL_SCORE_THRESHOLD :
                total_critical_meters += val_seg.length

            meters_by_road_type[class_seg.road_type] = meters_by_road_type.get(class_seg.road_type,0) + val_seg.length 
            meters_by_road_surface[class_seg.surface_type] = meters_by_road_surface.get(class_seg.surface_type,0) + val_seg.length      
        else: 
            total_non_classified_meters += val_seg.length

        total_meters += val_seg.length

    quality_score = None
    coverage = 0.0

    if total_classified_meters != 0 : 
        quality_score = total_classified_score / total_classified_meters 

    if total_meters != 0: 
        coverage = total_classified_meters / total_meters

    return RouteSummary(polyline=route.polyline, distance_m=route.distance_m, duration_s=route.duration_s, quality_score=quality_score, coverage=coverage, distance_by_road_type=meters_by_road_type, distance_by_surface=meters_by_road_surface, critical_m=total_critical_meters, unrated_m=total_non_classified_meters, pairs=pairs)
        
def filter_segments_for_ai(pairs: list[SegmentTuple]) -> list[ClassifiedSegment]:
    """This function will select betweeen all road segments those that will need to be analyzed by AI.
    Valid pairs are represented by those whome have both Valhalla and Classifed Segment, moreover
    it's required that classified segments at least show condition_score or confidence under a certain
    threshold"""
    segments_to_analyze = []

    for val_seg, class_seg in pairs:
        if class_seg is None:
            continue

        policy = ROAD_TYPE_AI_POLICY.get(class_seg.road_type)
        if policy is None:
            continue

        if policy["allowed_surfaces"] and class_seg.surface_type not in policy["allowed_surfaces"]:
            continue

        if (
            class_seg.condition_score <= CRITICAL_SCORE_THRESHOLD
            or class_seg.confidence <= policy["max_confidence"]
            or class_seg.surface_type in {"unknown", "unknown_paved", "dirt"}
        ):
            segments_to_analyze.append(class_seg)

    return segments_to_analyze 

def filter_road_chunks_for_ai(classified_segments: list[ClassifiedSegment]) -> list[SegmentsChunk]:
    """Defines which series of route segments needs to be analyzed with AI. They are defined as "chunks" and 
    they require to have a minimum length which is defined by their general road type"""

    current_road_type = ""
    current_cumulative_distance = 0.0
    current_weighted_score = 0.0
    current_weighted_confidence = 0.0
    current_segments_list = []

    chunks = []

    def flush_current_chunk():
        nonlocal current_cumulative_distance, current_weighted_score, current_segments_list, current_road_type, current_weighted_confidence
        if current_cumulative_distance > 0 and current_road_type:
            weighted_average = current_weighted_score / current_cumulative_distance
            weighted_confidence = current_weighted_confidence / current_cumulative_distance
            policy = ROAD_TYPE_AI_POLICY.get(current_road_type)

            if policy and current_cumulative_distance >= policy["min_len_m"]:
                chunk = SegmentsChunk(
                    road_type=current_road_type,
                    length=current_cumulative_distance,
                    avg_score=weighted_average,
                    avg_confidence=weighted_confidence,
                    segments=current_segments_list.copy()
                )
                chunks.append(chunk)

        current_road_type = ""
        current_cumulative_distance = 0.0
        current_weighted_score = 0.0
        current_weighted_confidence = 0.0
        current_segments_list = []

    chunks = []

    for seg in classified_segments:

        if current_segments_list and not are_adjacent(current_segments_list[-1], seg):
            flush_current_chunk()

        elif current_cumulative_distance >= 2000:
            flush_current_chunk()

        elif current_road_type and current_road_type != seg.road_type:
            flush_current_chunk()

        # Accumulo del segmento corrente
        current_road_type = seg.road_type
        current_cumulative_distance += seg.segment.length
        current_segments_list.append(seg)

        score = seg.condition_score if seg.condition_score is not None else 0.0
        confidence = seg.confidence if seg.confidence is not None else 0.0
        current_weighted_score += score * seg.segment.length
        current_weighted_confidence += confidence * seg.segment.length

    flush_current_chunk()
            
    return chunks

def compute_chunk_ai_priority(chunk: SegmentsChunk, route_length: float = 0.0) -> float:
    policy = ROAD_TYPE_AI_POLICY.get(chunk.road_type)
    if policy is None:
        return 0.0

    uncertainty = 1.0 - chunk.avg_confidence
    risk_weight = policy["risk_weight"]
    length_impact = min(1.0, chunk.length / 2000.0)
    severity_factor = max(0.0, (3.5 - chunk.avg_score) / 2.5)

    return 0.35 * uncertainty + 0.25 * risk_weight + 0.20 * length_impact + 0.20 * severity_factor

MIN_LENGTH_FOR_TWO_SAMPLES_M = 1500.0


def estimate_chunk_samples(chunk: SegmentsChunk, interval_scale: float = 1.0) -> int:
    """Stima il numero di foto da campionare per un chunk dato uno scale factor sull'intervallo."""
    policy = ROAD_TYPE_AI_POLICY.get(chunk.road_type)
    base_interval = policy["sample_interval_m"] if policy else 1000
    interval = base_interval * max(1.0, interval_scale)
    min_samples = 2 if chunk.length >= MIN_LENGTH_FOR_TWO_SAMPLES_M else 1
    return max(round(chunk.length / interval), min_samples)


def get_sample_points_from_chunk(
    chunk: SegmentsChunk,
    interval_scale: float = 1.0,
    max_points: Optional[int] = None,
) -> list[SamplePoint]:
    """Estrae SamplePoint distribuiti uniformemente lungo tutto il chunk."""
    if not chunk.segments or chunk.length <= 0:
        return []

    points_number = estimate_chunk_samples(chunk, interval_scale=interval_scale)
    if max_points is not None:
        if max_points <= 0:
            return []
        points_number = min(points_number, max_points)

    target_distances = [
        chunk.length * (i + 1) / (points_number + 1)
        for i in range(points_number)
    ]

    sample_points_list: list[SamplePoint] = []
    target_idx = 0
    cumulative_start = 0.0

    for seg in chunk.segments:
        seg_len = seg.segment.length
        cumulative_end = cumulative_start + seg_len

        while target_idx < points_number and cumulative_end >= target_distances[target_idx]:
            ratio = (target_distances[target_idx] - cumulative_start) / seg_len if seg_len > 0 else 0.5
            sample_points_list.append(_build_sample_point(seg.segment.coords, ratio=ratio))
            target_idx += 1

        cumulative_start = cumulative_end
        if target_idx >= points_number:
            break

    return sample_points_list

