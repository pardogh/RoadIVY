from fastapi import APIRouter, Depends, HTTPException 
from sqlalchemy.orm import Session
import uuid

from app.schemas.user import *
from app.db.session import get_db
from app.db.repository import get_user_by_email, create_user, change_user_password
from app.utils.hash import *
from app.utils.jwt import create_access_token
from app.utils.validators import validate_registration_data, validate_password

router = APIRouter()

@router.post("/login", response_model=TokenResponse)
def login_user(
    payload: UserLogin,
    db: Session = Depends(get_db)
):
    email = payload.email.lower().strip()

    user = get_user_by_email(session=db, email=email)

    if user is None or not verify_password(payload.password,user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    access_token = create_access_token(user.user_id)

    return TokenResponse(
        access_token=access_token,
        user=user
    )

@router.post("/register", response_model=UserResponse)
def register_user(
    payload: UserCreate,
    db: Session = Depends(get_db)
):
    email = payload.email.lower().strip()

    user = get_user_by_email(session=db, email=email)

    if user:
        raise HTTPException(status_code=409, detail="Already existing user")

    try:
        validate_registration_data(
            password=payload.password,
            name=payload.name,
            surname=payload.surname,
            date_of_birth=payload.date_of_birth,
            nickname=payload.nickname
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    
    payload.email = email

    new_user = create_user(
        session=db,
        user_in=payload,
        user_id=str(uuid.uuid4()),
        hashed_password=hash_password(payload.password)
    )

    return new_user

"""@router.post("/change_password", response_model=UserResponse)"""
def change_password(
    payload: UserPwChange,
    db: Session = Depends(get_db)
):
    email = payload.email.lower().strip()

    user = get_user_by_email(session=db, email=email)

    if not user:
        raise HTTPException(status_code=404, detail="This user email does not exist.")

    try:
        validate_password(payload.new_password)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    new_hashed_password = hash_password(payload.new_password)

    if verify_password(new_hashed_password, user.hashed_password):
        raise HTTPException(status_code=409, detail="This password was already used")

    modified_user = change_user_password(session=db, user_id= user.user_id, new_hashed_password=new_hashed_password)

    return modified_user
