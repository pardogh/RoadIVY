import uuid
import polyline as poly_lib
from typing import Optional
from requests import RequestException

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.route import RouteSummaryResponse, RouteClassificationResponse, RouteClassifyRequest, PoisRequest, PoisResponse, RouteComputeRequest, RouteComputeResponse
from app.models import GoogleMapsRoute, CachedRouteData
from app.db.repository import get_pois_along_route

from app.services import route_cache
from app.services.route_classifier import classify_road_segments
from app.services.route_evaluator import evaluate_road
from app.services.valhalla_client import get_segments
from app.services.google_client import call_compute_routes
from app.utils.segments_functions_util import get_meters_by_road_type, get_meters_by_non_classifier_segments
from app.schemas.mappers import map_segment_initial_classification_to_basicSegmentResponse, map_summary_to_routeSummaryResponse

from concurrent.futures import ThreadPoolExecutor

router = APIRouter()

@router.post("/compute", response_model=RouteComputeResponse)
def compute_route(
    payload: RouteComputeRequest
):
    if not payload:
        raise HTTPException(status_code=404, detail="Empty Payload")

    try:
        data = call_compute_routes(
            origin_place_id=payload.origin_place_id, 
            destination_place_id=payload.destination_place_id,
            avoidTolls=payload.avoid_tolls
        )

        return {
            "routes": data.get("routes", [])
        }
    except RequestException as e:
        detail = e.response.text if e.response is not None else str(e)
        raise HTTPException(status_code=502, detail=detail)
    

@router.post("/classify-batch", response_model=list[RouteClassificationResponse])
def classify_routes_batch(
    payload: list[RouteClassifyRequest],
    db: Session = Depends(get_db)
):
    """
    Fase 1: Valhalla (parallelo) -> osm_classifier (con db) -> salvataggio in cache.
    """
    if not payload:
        raise HTTPException(status_code=400, detail="Empty paylaod")

    gmaps_routes = []

    for req in payload:
        try:
            points_list = poly_lib.decode(req.polyline, precision=5)
        except (IndexError, ValueError):
            raise HTTPException(status_code=400, detail="Invalid polyline format")
        gmaps_routes.append(GoogleMapsRoute(req.polyline, points_list, req.duration_s, req.distance_m))

    with ThreadPoolExecutor(max_workers=3) as executor:
        all_routes_segments = list(executor.map(lambda r: get_segments(r.points_list), gmaps_routes))

    risposte = []
    for route, segments in zip(gmaps_routes, all_routes_segments):
        pairs, cache_dict = classify_road_segments(segments,db)
        route_id = str(uuid.uuid4())

        route_cache.save_classified_route(route_id, CachedRouteData(pairs=pairs, cache_dict=cache_dict, route=route))

        response_dto = RouteClassificationResponse(
            route_id = route_id,
            classified_segments = map_segment_initial_classification_to_basicSegmentResponse(pairs),
            distance_by_road_type = get_meters_by_road_type(pairs),
            distance_by_non_classified_segments= get_meters_by_non_classifier_segments(pairs)
        )

        risposte.append(response_dto)

    return risposte



@router.post("/evaluate-surface/{route_id}", response_model=RouteSummaryResponse)
def evaluate_route_surface(
    route_id: str,
    fallback_data: Optional[RouteClassifyRequest] = None,
    db: Session = Depends(get_db),
):
    cached = route_cache.get_classified_route(route_id)

    if cached is None:
        if fallback_data is None:
            raise HTTPException(status_code=404, detail="Route not found")
        
        try:
            points_list = poly_lib.decode(fallback_data.polyline, precision=5)
        except (IndexError, ValueError):
            raise HTTPException(status_code=400, detail="Invalid polyline format")
        
        gmaps_route = GoogleMapsRoute(fallback_data.polyline, points_list, fallback_data.duration_s, fallback_data.distance_m)
        segments = get_segments(gmaps_route.points_list)

        pairs, cache_dict = classify_road_segments(segments,db)

        cached = CachedRouteData(pairs=pairs, cache_dict=cache_dict, route=gmaps_route)
        route_cache.save_classified_route(route_id, cached)
        

    summary = evaluate_road(route=cached.route,pairs=cached.pairs, cache_dict=cached.cache_dict, db=db)

    return map_summary_to_routeSummaryResponse(summary)

@router.post('/pois', response_model=list[PoisResponse])
def get_pois(
    payload: PoisRequest,
    db: Session = Depends(get_db)
):  
    points_list = []

    try:
        points_list = poly_lib.decode(payload.polyline, precision=5)
    except (IndexError, ValueError):
        raise HTTPException(status_code=400, detail="Invalid polyline format")

    return get_pois_along_route(
        session=db,
        points_list=points_list,
        categories=payload.categories,
        radius_m=payload.radius_m,
        limit=payload.limit
    )
