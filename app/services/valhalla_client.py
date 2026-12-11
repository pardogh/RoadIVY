import math
import polyline, hashlib
from app.models import ValhallaSegment, Coord
import requests
from os import getenv
from dotenv import load_dotenv

load_dotenv()

MAX_TRACE_DISTANCE_M = 150_000.0  # margine di sicurezza sotto il limite 200km di Valhalla
MAX_TRACE_POINTS = 10_000         # margine di sicurezza sotto max_shape=16000 di Valhalla

def make_segment_key(way_id: int, start: Coord, end: Coord) -> str:
    a, b = sorted([start, end])
    raw = f"{way_id}|{a[0]:.6f},{a[1]:.6f}|{b[0]:.6f},{b[1]:.6f}"
    return hashlib.sha1(raw.encode()).hexdigest()

'''
curl -s http://localhost:8002/trace_attributes \
  -H "Content-Type: application/json" \
  -d '{
    "shape":[{"lat":44.8450,"lon":10.7275},{"lat":44.8448,"lon":10.7288}],
    "costing":"auto",
    "shape_match":"map_snap",
    "filters":{"attributes":["edge.way_id","edge.surface","edge.road_class","edge.length", "edge.speed", "edge.use"],"action":"include"}
  }'
'''

def call_trace_attributes(points: list[tuple[float, float]]) -> dict:
    """Manda i punti a Valhalla e restituisce il JSON grezzo."""

    if not points:
        raise ValueError

    shape=[]
    for lat,lon in points:
        shape.append({"lat": lat, "lon": lon})

    filters={}
    filters = {"attributes":[
        "edge.way_id",
        "edge.surface",
        "edge.road_class",
        "edge.length",
        "edge.begin_shape_index",
        "edge.end_shape_index",
        "edge.speed",
        "edge.use",
        "shape",
    ],
    "action": "include"}

    data_diz = {
        "shape" : shape,
        "costing" : "auto",
        "shape_match":"map_snap",
        "filters": filters
    }
    
    response = requests.post(
        url=getenv("VALHALLA_URL") + "/trace_attributes",
        json=data_diz,
        timeout=30
    )

    response.raise_for_status()

    return response.json()


def parse_edges(response: dict) -> list[ValhallaSegment]:
    """Trasforma la risposta JSON in una lista di ValhallaSegment."""
    valhalla_segment_list=[]
    
    points = polyline.decode(response["shape"], precision=6)   # lista di (lat, lon)
    for edge in response["edges"]:
        coords = points[edge["begin_shape_index"] : edge["end_shape_index"] + 1]
        if not coords:
            print(f"Coords for edge {edge} are empty!")
            continue

        start, end = coords[0], coords[-1]

        valhalla_segment_list.append(ValhallaSegment(
            segment_key=make_segment_key(edge["way_id"],start,end),
            way_id=edge["way_id"],
            length=edge["length"] * 1000,
            road_class=edge.get("road_class"),
            surface=edge.get("surface"),
            speed=edge.get("speed"),
            use=edge.get("use"),
            coords=coords
        ))

    return valhalla_segment_list    

def _haversine_m(p1: Coord, p2: Coord) -> float:          # Ritorna la distanza tra due punti su una sfera. Lo utilizzo per sapere che distanza c'è tra due coppie di coordinate adiacenti 
    r = 6_371_000.0
    lat1, lon1 = math.radians(p1[0]), math.radians(p1[1])
    lat2, lon2 = math.radians(p2[0]), math.radians(p2[1])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def _split_points_for_valhalla(
    points: list[Coord],
    max_distance_m: float = MAX_TRACE_DISTANCE_M,
    max_points: int = MAX_TRACE_POINTS,
) -> list[list[Coord]]:
    """Spezza la lista di punti in sotto-tracce compatibili con i limiti di Valhalla /trace_attributes."""
    if len(points) <= 2:
        return [points]

    batches: list[list[Coord]] = []
    current_batch: list[Coord] = [points[0]]
    current_dist = 0.0

    for pt in points[1:]:
        step_dist = _haversine_m(current_batch[-1], pt)
        if len(current_batch) >= 2 and (
            current_dist + step_dist > max_distance_m or len(current_batch) >= max_points
        ):
            batches.append(current_batch)
            # 1 punto di sovrapposizione per mantenere continuità tra sotto-tracce
            current_batch = [current_batch[-1], pt]
            current_dist = step_dist
        else:
            current_batch.append(pt)
            current_dist += step_dist

    if len(current_batch) >= 2:
        batches.append(current_batch)

    return batches


def get_segments(points: list[Coord]) -> list[ValhallaSegment]:
    """Funzione che usa il resto del programma: spezza se necessario, chiama Valhalla e traduce."""
    batches = _split_points_for_valhalla(points)
    all_segments: list[ValhallaSegment] = []

    for batch in batches:
        batch_segments = parse_edges(call_trace_attributes(batch))
        if all_segments and batch_segments and all_segments[-1].segment_key == batch_segments[0].segment_key:
            batch_segments = batch_segments[1:]
        all_segments.extend(batch_segments)

    return all_segments