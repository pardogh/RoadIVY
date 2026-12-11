from app.models import GoogleMapsRoute, Coord, SamplePoint

import polyline
from typing import Optional
from logging import info,error
from datetime import datetime, date


from os import getenv
from dotenv import load_dotenv

import requests

load_dotenv()

ROUTES_URL="https://routes.googleapis.com/directions/v2:computeRoutes"
STREETVIEW_URL="https://maps.googleapis.com/maps/api/streetview"
API_KEY=getenv("GOOGLE_MAPS_API_KEY")

STREETVIEW_IMAGE_FOUND = True 
STREETVIEW_IMAGE_NOT_FOUND = False

class GoogleApiError(Exception):
    pass

def parse_durationString(duration: str):
    return duration.removesuffix("s")
    
def call_compute_routes(origin_place_id: str, destination_place_id: str, avoidTolls: bool) -> dict:
    
    origin = {
        
        "placeId": origin_place_id
        
    }

    destination = {
        
        "placeId": destination_place_id
        
    }

    headers = {
        "X-Goog-Api-Key": API_KEY,
        "X-Goog-FieldMask":"routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline",
        "Content-Type": "application/json"
    }

    payload = {
        "origin": origin,
        "destination": destination,
        "travelMode": "DRIVE",
        "computeAlternativeRoutes": True,
        "routeModifiers": {
            "avoidTolls": avoidTolls
        },
        "units": "METRIC"
    }

    response = requests.post(
        url=ROUTES_URL,
        headers=headers,
        json=payload,
        timeout=30
    )

    response.raise_for_status()

    return response.json()

def parse_routes(routes_json: dict) -> list[GoogleMapsRoute]:
    gmaps_routes = []

    for route in routes_json.get("routes",[]):
        distance = route["distanceMeters"]
        duration = int(float(parse_durationString(route["duration"])))
        poly = route["polyline"]["encodedPolyline"]
        points_list = polyline.decode(poly,precision=5)

        gmaps_routes.append(GoogleMapsRoute(polyline=poly,points_list=points_list,duration_s=duration,distance_m=distance))

    return gmaps_routes

def parse_streetview_date(raw_date: Optional[str]) -> Optional[date]:
    """Converte la data Street View (es. '2023-07' o '2023-07-15') in un oggetto date."""
    if not raw_date or not isinstance(raw_date, str):
        return None

    parts = raw_date.strip().split("-")
    try:
        year = int(parts[0])
        month = int(parts[1]) if len(parts) >= 2 else 1
        day = int(parts[2]) if len(parts) >= 3 else 1
        return date(year, month, day)
    except (ValueError, IndexError):
        return None


def check_streetview_metadata(coordinates: Coord) -> tuple[bool, Optional[date]]:
    """Checks whether the coords given corresponds to a existing google streetview image"""
    maps_url = (
        f"{STREETVIEW_URL}/metadata?"
        f"location={coordinates[0]},{coordinates[1]}&"
        f"radius=50&"
        f"source=outdoor&"
        f"key={API_KEY}"
    )

    response = requests.get(maps_url, timeout=15) 
    response.raise_for_status()

    response_json = response.json()
    api_status = response_json.get("status")

    if api_status == "OK":
        shot_date = parse_streetview_date(response_json.get("date"))
        return STREETVIEW_IMAGE_FOUND, shot_date
    elif api_status == "ZERO_RESULTS":
        info(f"No streetview coverage for coordinate {coordinates}")
        return STREETVIEW_IMAGE_NOT_FOUND, None
    elif api_status == "REQUEST_DENIED" or api_status == "OVER_QUERY_LIMIT":
        err_msg = response_json.get("error_message", "No details provided")
        error(f"Google Street View API error: {api_status} - {err_msg}")
        raise GoogleApiError(f"{api_status}: {err_msg}")
    else:
        return STREETVIEW_IMAGE_NOT_FOUND, None
        
        
    
def fetch_streetview_image(sample_point: SamplePoint) -> tuple[Optional[bytes], Optional[date]]:
    """Retrieve through google streetview api road image"""
    found, image_date =  check_streetview_metadata(sample_point.coord)
    if found:
        maps_url = (
            f"{STREETVIEW_URL}?"
            f"size=600x400&"
            f"location={sample_point.coord[0]},{sample_point.coord[1]}&"
            f"fov=120&"
            f"pitch=-10&"
            f"source=outdoor&"
            f"key={API_KEY}"
        )

        maps_url += f"&heading={sample_point.heading:.1f}" if sample_point.heading is not None else ""
        
        response = requests.get(maps_url, timeout=15)
        response.raise_for_status()

        if response.status_code == 200:
            return response.content, image_date
        else:
            return None, None
    else:
        #Non esiste un'immagine della strada nel raggio di 50 metri --> probabilmente non c'è proprio la mappatura live di quella strada
        return None, None
    

