import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import admin, chat, history, score, visitor
from app.db.database import init_indexes


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Server start hote hi MongoDB ke indexes (TTL, unique) set ho jaate hain
    init_indexes()
    yield


app = FastAPI(lifespan=lifespan)

# Production me .env me FRONTEND_ORIGINS=https://tumhari-site.vercel.app daal do
frontend_origins = [
    origin.strip()
    for origin in os.getenv("FRONTEND_ORIGINS", "").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=frontend_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(score.router)
app.include_router(chat.router)
app.include_router(history.router)
app.include_router(visitor.router)
app.include_router(admin.router)


@app.get("/")
def read_root():
    return {"message": "ATS Resume Checker API is running"}