import requests
from app.models import GoogleMapsRoute, Coord
import polyline
from typing import Optional
from logging import info,error

from os import getenv
from dotenv import load_dotenv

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
    
def call_compute_routes(starting_point: str, destination_point: str, avoidTolls: bool) -> dict:
    
    origin = {
        "address" : starting_point
    }

    destination = {
        "address" : destination_point
    }

    headers = {
        "X-Goog-Api-Key": API_KEY,
        "X-Goog-FieldMask":"routes.duration,routes.distanceMeters,routes.polyline"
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
    print(response.text)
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

def check_streetview_availability(coordinates: Coord) -> bool:
    """Checks wether the coords given corresponds to a existing google streetview image"""
    maps_url = (
        f"{STREETVIEW_URL}/metadata?"
        f"location={coordinates[0]},{coordinates[1]}&"
        f"radius=150&"
        f"key={API_KEY}"
    )

    response = requests.get(maps_url) 
    response.raise_for_status()

    response_json = response.json()
    api_status = response_json.get("status")

    if api_status == "OK":
        return STREETVIEW_IMAGE_FOUND
    elif api_status == "ZERO_RESULTS":
        info(f"No streetview coverage for coordinate {coordinates}")
        return STREETVIEW_IMAGE_NOT_FOUND
    elif api_status == "REQUEST_DENIED" or api_status == "OVER_QUERY_LIMIT":
        err_msg = response_json.get("error_message", "No details provided")
        error(f"Google Street View API error: {api_status} - {err_msg}")
        raise GoogleApiError(f"{api_status}: {err_msg}")
    else:
        return STREETVIEW_IMAGE_NOT_FOUND
        
        
    
def fetch_streetview_image(coordinates: Coord) -> Optional[bytes]:
    """Retrive through google streetview api road image"""

    if check_streetview_availability(coordinates):
        maps_url = (
            f"{STREETVIEW_URL}?"
            f"size=600x400&"
            f"location={coordinates[0]},{coordinates[1]}&"
            f"fov=120&"
            f"pitch=-10&"
            f"key={API_KEY}"
        )
        
        response = requests.get(maps_url)
        response.raise_for_status()

        if response.status_code == 200:
            return response.content
        else:
            return None
    else:
        #Non esiste un'immagine della strada nel raggio di 150 metri --> probabilmente non c'è proprio la mappatura di quella strada
        return None
    

