from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import polyline as poly_lib

from app.db.session import get_db
from app.models import GoogleMapsRoute
# TODO: Importa i nuovi schema per il batch e la classificazione da app.schemas.route
from app.schemas.route import RouteRequest, RouteSummaryResponse
# TODO: Importa le due nuove funzioni spezzate da app.services.route_pipeline

router = APIRouter()


@router.post("/classify-batch")  # TODO: aggiungi response_model=list[RouteClassificationResponse]
def classify_routes_batch(payload: list[RouteRequest]):
    """
    Fase 1: Riceve i 3 percorsi da Google e interroga Valhalla
    per ottenere subito la ripartizione per tipologia di strada.
    """
    # TODO 1: Valida che la lista non sia vuota (es. HTTPException 400)

    # TODO 2: Per ogni percorso in payload:
    #   - decodifica la polyline (precision=5)
    #   - costruisci GoogleMapsRoute
    #   - chiama la funzione veloce di classificazione Valhalla
    #   (Bonus: se vuoi renderlo più veloce, puoi eseguire le 3 chiamate in parallelo)

    # TODO 3: Ritorna la lista delle classificazioni mappate nel DTO leggero
    pass


@router.post("/evaluate-surface", response_model=RouteSummaryResponse)
def evaluate_route_surface(payload: RouteRequest, db: Session = Depends(get_db)):
    """
    Fase 2: Scatenata al click dell'utente su un percorso specifico.
    Calcola la qualità della superficie e restituisce i segmenti valutati.
    """
    # TODO 1: Decodifica la polyline (o recupera i segmenti dalla cache se decidi di usarla)

    # TODO 2: Chiama la funzione di valutazione qualità passando db

    # TODO 3: Mappa il risultato in RouteSummaryResponse e ritornalo
    pass