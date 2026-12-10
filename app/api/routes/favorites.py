from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import uuid

from app.schemas.route import RouteSaveRequest, SavedRouteResponse, DeleteRouteResponse, SavedRouteConfirm, RouteUpdateRequest
from app.db.schema import UserModel
from app.db.session import get_db
from app.db.repository import save_user_route, get_user_routes, get_user_route_by_key, delete_user_route, count_user_saved_routes, update_user_saved_route
from app.api.deps import get_current_user   

router = APIRouter()

@router.get("", response_model=list[SavedRouteResponse])
@router.get("/", response_model=list[SavedRouteResponse], include_in_schema=False)
def get_user_favorite_routes(
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user)
):
    return get_user_routes(session=db, user_id=current_user.user_id)

@router.get("/{route_key}", response_model=SavedRouteResponse)
def get_user_favorite_route_by_key(
    route_key: str,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user)
):
    result = get_user_route_by_key(
        session=db, 
        user_id=current_user.user_id,
        route_key=route_key
    )

    if not result:
        raise HTTPException(status_code=404, detail="Route not found")

    return result

@router.delete("/{route_key}", response_model=DeleteRouteResponse)
def delete_user_favorite_route(
    route_key: str,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
):
    if not delete_user_route(session=db, route_key=route_key, user_id=current_user.user_id):
        raise HTTPException(status_code=404, detail="Route not found")

    return DeleteRouteResponse(route_key=route_key)
    
@router.post("", response_model=SavedRouteConfirm, status_code=201)
@router.post("/", response_model=SavedRouteConfirm, status_code=201, include_in_schema=False)
def save_user_favorite_route(
    payload: RouteSaveRequest,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
):
    if count_user_saved_routes(session=db, user_id=current_user.user_id) < 100:
        result = save_user_route(
            session=db,
            route_in=payload,
            route_key=str(uuid.uuid4()),
            user_id=current_user.user_id
        )

        return SavedRouteConfirm(
            route_key=result.route_key,
            title=result.title
        )
    else:
        raise HTTPException(status_code=400, detail="Maximum number of saved routes exceeded")

@router.patch("/{route_key}", response_model=SavedRouteConfirm, status_code=200)
def save_user_favorite_route_title(
    payload: RouteUpdateRequest,
    route_key: str,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
    
):
    result = update_user_saved_route(
        session=db,
        user_id=current_user.user_id,
        route_key=route_key,
        new_title=payload.title
    )

    if result is None:
        raise HTTPException(status_code=404, detail="Route not found")

    return SavedRouteConfirm(route_key=result.route_key, title=result.title)