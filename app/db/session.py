from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from os import getenv 
from dotenv import load_dotenv

load_dotenv()

DB_URL = getenv("DATABASE_URL")

class Base(DeclarativeBase):
    pass
 
engine = create_engine(DB_URL, echo=False)

SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()