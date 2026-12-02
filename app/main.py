from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import dashboard, auth, favorites

from app.db.session import engine, Base 

Base.metadata.create_all(bind=engine)

app = FastAPI(title="RoadQualityAI API")

# Fondamentale finché servite il frontend da un'altra porta (es. Live Server :5500)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In produzione restringere al dominio del frontend
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Registrazione dei router modulari
app.include_router(dashboard.router, prefix="/api/routes", tags=["Dashboard"])
app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
app.include_router(favorites.router, prefix="/api/favorites", tags=["Favorites"])