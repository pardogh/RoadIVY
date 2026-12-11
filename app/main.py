from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from app.api.routes import dashboard, auth, favorites, index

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
app.add_middleware(GZipMiddleware, minimum_size=500)


@app.middleware("http")
async def add_static_cache_headers(request: Request, call_next):
    response = await call_next(request)
    path = request.url.path
    if path.startswith("/assets/"):
        response.headers.setdefault("Cache-Control", "public, max-age=86400")
    elif path.startswith(("/css/", "/js/")):
        response.headers.setdefault("Cache-Control", "no-cache")
    return response

# Registrazione dei router modulari
app.include_router(dashboard.router, prefix="/api/routes", tags=["Dashboard"])
app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
app.include_router(favorites.router, prefix="/api/favorites", tags=["Favorites"])
app.include_router(index.router, prefix="/api/stats", tags=["Stats"])

FRONTEND_DIR = Path(__file__).resolve().parents[1] / "frontend"
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")