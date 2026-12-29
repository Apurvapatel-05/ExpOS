"""Read-only synthetic intelligence feeds for Vercel and localhost."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.main import analytics, trade

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET"],
)
app.get("/api/trade")(trade)
app.get("/api/analytics")(analytics)
