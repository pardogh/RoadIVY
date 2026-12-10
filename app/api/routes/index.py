from fastapi import APIRouter, Depends, HTTPException 
from sqlalchemy.orm import Session 

from app.schemas.segment import GlobalStatsResponse

from app.db.session import get_db
from app.db.repository import get_segments_global_stats


router = APIRouter()

@router.get("", response_model=GlobalStatsResponse)
@router.get("/", response_model=GlobalStatsResponse, include_in_schema=False)
def get_global_stats(
    db: Session = Depends(get_db)
):
    return get_segments_global_stats(session=db)