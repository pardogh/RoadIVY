from sqlalchemy.orm import Session 
from geoalchemy2.elements import WKTElement
from app.models import ClassifiedSegment
from app.db.schema import ClassifiedSegmentModel, UserModel, SavedRouteModel
from app.schemas import *
from typing import Optional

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
