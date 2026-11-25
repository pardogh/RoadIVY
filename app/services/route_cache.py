from cachetools import TTLCache
from typing import Optional

from app.models import CachedRouteData

# Massimo 100 percorsi in RAM, ognuno scade dopo 15 minuti (900 secondi)
_cache = TTLCache(maxsize=100, ttl=900)

def save_classified_route(route_id: str, data: CachedRouteData) -> bool:
    """
    Salva in memoria temporanea i dati del percorso classificato così da non dover rieffettuare una richiesta
    a valhalla e db per lo stesso percorso
    """
    try:
        _cache[route_id] = data
    except Exception:
        return False 

    return True 


def get_classified_route(route_id: str) -> Optional[CachedRouteData]:
    """Ritorna i dati inerenti al route id passato come parametro"""
    return _cache.get(route_id)

