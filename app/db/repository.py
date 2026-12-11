from sqlalchemy.orm import Session 
from geoalchemy2.elements import WKTElement
from app.models import ClassifiedSegment, Coord
from app.db.schema import ClassifiedSegmentModel, UserModel, SavedRouteModel
from app.schemas import *
from typing import Optional
from sqlalchemy import text

# ==================== GESTIONE CACHE SEGMENTI ====================

def save_classified_segments(session: Session, classifiedSegments: list[ClassifiedSegment]):
    for class_seg in classifiedSegments:
        val_seg = class_seg.segment

        wkt_coords = ", ".join([f"{lon} {lat}" for lat, lon in val_seg.coords])

        new_db_segment = ClassifiedSegmentModel(
            segment_key = val_seg.segment_key,
            way_id = val_seg.way_id,
            geom = WKTElement(f"LINESTRING({wkt_coords})", srid=4326),
            road_type = class_seg.road_type,
            surface_type = class_seg.surface_type,
            confidence = class_seg.confidence,
            condition_score = class_seg.condition_score,
            source = class_seg.source,
            imagery_date = class_seg.imagery_date,
            issues=class_seg.issues or []
        )

        session.merge(new_db_segment)
    session.commit()


def get_cached_segments(session: Session, segment_keys: list[str]) -> dict[str,ClassifiedSegmentModel]:

    if not segment_keys:
        return {}

    result = session.query(ClassifiedSegmentModel).filter(ClassifiedSegmentModel.segment_key.in_(segment_keys)).all() # Corrisponde a scrivere: SELECT * FROM classified_segments WHERE segment_key IN ('hash_strada_1', 'hash_strada_2', ...);

    return {seg.segment_key: seg for seg in result}


# ==================== GESTIONE USER ====================

def create_user(session: Session, user_in: UserCreate, user_id: str, hashed_password: str):
    new_db_user = UserModel(
        user_id = user_id,
        name = user_in.name,
        surname = user_in.surname,
        date_of_birth = user_in.date_of_birth,
        email = user_in.email,
        hashed_password = hashed_password,
        nickname = user_in.nickname
    )

    session.add(new_db_user)
    session.commit()
    session.refresh(new_db_user)

    return new_db_user

def change_user_password(session: Session, user_id: str, new_hashed_password: str) -> Optional[UserModel]:
    user = session.get(UserModel, user_id)
    if not user:
        return None

    user.hashed_password = new_hashed_password
    session.commit()
    session.refresh(user)
    return user

def get_user_by_email(session: Session, email: str) -> Optional[UserModel]:
    return session.query(UserModel).filter(UserModel.email == email).first()


def get_user_by_id(session: Session, user_id: str) -> Optional[UserModel]:
    return session.get(UserModel, user_id)
    
    
# ==================== GESTIONE SAVED ROUTES ====================

def save_user_route(session: Session, route_in: RouteSaveRequest, route_key: str, user_id: str) -> SavedRouteModel:
    new_db_saved_route = SavedRouteModel(
        route_key = route_key,
        user_id = user_id,
        starting_point = route_in.starting_point,
        destination_point = route_in.destination_point,
        title = route_in.title,
        duration = route_in.duration,
        distance = route_in.distance,
        polyline = route_in.polyline,
        quality_score = route_in.quality_score,
        details = route_in.details.model_dump() if route_in.details else None
    )

    session.add(new_db_saved_route)
    session.commit()
    session.refresh(new_db_saved_route)

    return new_db_saved_route


def get_user_routes(session: Session, user_id: str) -> Optional[list[SavedRouteModel]]:
    return(
        session.query(SavedRouteModel)
        .filter(SavedRouteModel.user_id == user_id)
        .order_by(SavedRouteModel.created_at.desc())
        .all()
    )

def get_user_route_by_key(session: Session, user_id: str, route_key: str) -> Optional[SavedRouteModel]:
    return(
        session.query(SavedRouteModel)
        .filter(SavedRouteModel.user_id == user_id and SavedRouteModel.route_key == route_key)
        .first()
    )


def delete_user_route(session: Session, route_key: str, user_id: str):
    result = session.query(SavedRouteModel).filter(
            SavedRouteModel.user_id == user_id, 
            SavedRouteModel.route_key == route_key
        ).first()

    if not result:
        return False 

    session.delete(result)
    session.commit() 

    return True

def count_user_saved_routes(session: Session, user_id: str) -> int:
    return(
        session.query(SavedRouteModel)
        .filter(SavedRouteModel.user_id == user_id)
        .count()
    )

def update_user_saved_route(session: Session, user_id: str, route_key: str, new_title: str) -> Optional[SavedRouteModel]:
    route = session.query(SavedRouteModel).filter(
            SavedRouteModel.user_id == user_id, 
            SavedRouteModel.route_key == route_key
        ).first()

    if not route:
        return None

    route.title = new_title
    session.commit()
    session.refresh(route)
    return route

# ==================== GESTIONE POIS ====================

def get_pois_along_route(
    session: Session,
    points_list: list[Coord],
    categories: list[str],
    radius_m: float = 500.0,
    limit: int = 100,
) -> list[dict]:
    if len(points_list) < 2 or not categories:
        return []

    wkt_coords = ", ".join(f"{lon} {lat}" for lat, lon in points_list) # lat, lon => lon lat 
    route_wkt = f"SRID=4326;LINESTRING({wkt_coords})"

    per_category_limit = max(1, (limit + len(categories) - 1) // len(categories))         #definisce un limite massimo di poi(diviso per categoria) nel caso vengano selezionate più categorie contemporaneamente

    query = text("""
        WITH route_line AS (
            SELECT ST_Simplify(ST_GeomFromEWKT(:route_wkt), 0.0002)::geography AS geog
        ),
        ranked_pois AS (
            SELECT
                p.poi_key,
                p.name,
                p.category,
                p.subcategory,
                p.brand,
                p.opening_hours,
                ST_Y(p.geom::geometry) AS lat,
                ST_X(p.geom::geometry) AS lng,
                ROUND(ST_Distance(p.geom, r.geog)::numeric, 1) AS distance_m,
                ROW_NUMBER() OVER (
                    PARTITION BY p.category
                    ORDER BY ST_Distance(p.geom, r.geog) ASC
                ) AS cat_rank
            FROM pois p
            CROSS JOIN route_line r
            WHERE p.category = ANY(:categories)
              AND ST_DWithin(p.geom, r.geog, :radius_m)
        )
        SELECT
            poi_key,
            name,
            category,
            subcategory,
            brand,
            opening_hours,
            lat,
            lng,
            distance_m
        FROM ranked_pois
        WHERE cat_rank <= :per_category_limit
        ORDER BY distance_m ASC
        LIMIT :limit
    """)


    rows = session.execute(
        query,
        {
            "route_wkt": route_wkt,
            "categories": categories,
            "radius_m": radius_m,
            "per_category_limit": per_category_limit,
            "limit": limit,
        },
    ).mappings().all()

    return [dict(row) for row in rows]


"""
    La query è composta nel seguente modo:

    Route line rappresenta l'intero percorso su cui viene eseguita la query, la teniamo come variabile temporanea
    in quanto ricalcolarla ogni volta richiederebbe tempo. Viene costruita come un oggetto geometry:
    - route_wkt è la stringa che arriva da python con all'interno SRID=4326;LINESTRING(10.7912 45.1564, 10.7930 45.1580, 10.7955 45.1601,
        lo srid rappresenta un codice identificativo che permette a postGIS di riconoscere i valori della LINESTRING 
        come gradi GPS. In particolare quel codice è inerente allo standard WGS84(lo stesso del GPS)
    - ST_GeomFromEWKT(:route_wkt) converte la stringa in un oggetto geometry
    - ST_Simplify(..., 0.00002) semplifica la linea eliminando i vertici superflui tramite algoritmo Douglas-Peucker
        , in pratica serve per diminuire il numero di punti che rappresentano la linea, così non vengono eseguite query su due punti 
        molto vicini che darebbero pressochè lo stesso risultato
    - ::geography trasforma la linea da geometry a geography, in sostanza invece di essere intesa come una serie di 
        coordinate sul piano cartesiano(Poiché 1 grado di longitudine cambia lunghezza man mano che ti sposti dall'Equatore ai Poli, 
        misurare aree o distanze con GEOMETRY su scala globale o nazionale produce errori enormi 
        a meno di non riproiettare prima i dati in un sistema metrico locale, come l'UTM) viene rappresentato su un ellissoide,
        cosa che rende i calcoli più complicati(trigonometrici), ma restituisce risultati ottimali e precisi

    Viene selezionati ogni singolo POI che ha coordinate rientranti in un raggio di x metri attorno a uno dei 
    punti che compongono route_line. Infine viene incrociato alla lista di categorie richieste e messo in ordine per distanza.

    OVER (...) trasforma ROW_NUMBER() in una window function (funzione finestra): a differenza di GROUP BY, non accorpa le righe ma calcola un numero per ogni riga guardando il "gruppo" definito tra parentesi.

    ROW_NUMBER() OVER (
        PARTITION BY p.category
        ORDER BY ST_Distance(p.geom, r.geog) ASC
    ) AS cat_rank
    
    PARTITION BY p.category: divide i POI per categoria (food, fuel, nature, ecc.) e fa ripartire la numerazione da 1 per ciascuna categoria.

    
    ORDER BY ST_Distance(...) ASC: dentro ogni categoria ordina i POI dal più vicino alla strada al più lontano.
    
"""


# ====================  QUERY INFORMATIVE INDEX ====================

def get_segments_global_stats(session: Session) -> dict:
    query1 = text("SELECT COALESCE(ROUND(AVG(condition_score)::numeric, 2), 0.0) AS avg_score FROM classified_segments;")
    query2 = text("SELECT COALESCE(ROUND((SUM(ST_Length(geom::geography)) / 1000.0)::numeric, 1), 0.0) AS km_totali FROM classified_segments;")

    avg_condition_score = session.execute(query1).scalar()
    total_ai_analyzed_kms = session.execute(query2).scalar()

    return {
        "avg_condition_score": float(avg_condition_score),
        "total_ai_analyzed_kms": float(total_ai_analyzed_kms),
    }