from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, ConfigDict, Field

# dati inviati dal client per la registrazione
class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    name: Optional[str]
    surname: Optional[str]
    date_of_birth: Optional[date]
    nickname: Optional[str] = None

# dati inviati per il login
class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserPwChange(BaseModel):
    email: EmailStr
    new_password: str = Field(min_length=8)

# dati restituiti al client 
class UserResponse(BaseModel):
    user_id: str
    email: EmailStr
    name: Optional[str] = None
    surname: Optional[str] = None
    nickname: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True) # permette la conversione diretta da modelli ORM

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

