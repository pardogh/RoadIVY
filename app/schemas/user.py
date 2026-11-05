from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, ConfigDict

# dati inviati dal client per la registrazione
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: Optional[str] = None
    surname: Optional[str] = None
    date_of_birth: Optional[date] = None
    nickname: Optional[str] = None

# dati inviati per il login
class UserLogin(BaseModel):
    email: EmailStr
    password: str

# dati restituiti al client 
class UserResponse(BaseModel):
    id: str
    email: EmailStr
    name: Optional[str] = None
    surname: Optional[str] = None
    nickname: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True) # permette la conversione diretta da modelli ORM