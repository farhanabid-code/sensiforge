from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from .models import CalculateIn, SavedProfileIn, FeedbackIn, ResearchIn
from . import services

ROOT = Path(__file__).resolve().parent.parent
app = FastAPI(title="SensiForge — PUBG Mobile Sensitivity Lab", version="1.0.0")

@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "sensiforge", "database": "sqlite", "devices": len(services.search_devices())}

@app.get("/api/devices")
async def devices(q: str = "", brand: str = ""):
    items = services.search_devices(q, brand)
    return {"count": len(items), "devices": items}

@app.get("/api/devices/{device_id}")
async def device(device_id: str):
    found = services.get_device(device_id)
    if not found:
        raise HTTPException(404, "Device not found")
    return found

@app.post("/api/devices/research")
async def research(payload: ResearchIn):
    if not payload.device_name.strip():
        raise HTTPException(422, "device_name is required")
    return await services.research(payload.device_name)

@app.post("/api/calculate")
async def calculate(payload: CalculateIn):
    return services.calculate(payload)

@app.post("/api/profiles", status_code=201)
async def create_profile(payload: SavedProfileIn):
    return services.save_profile(payload)

@app.get("/api/profiles")
async def profiles():
    return {"profiles": services.list_profiles()}

@app.delete("/api/profiles/{profile_id}")
async def remove_profile(profile_id: int):
    if not services.delete_profile(profile_id):
        raise HTTPException(404, "Profile not found")
    return {"deleted": True, "id": profile_id}

@app.post("/api/feedback", status_code=201)
async def feedback(payload: FeedbackIn):
    result = services.feedback(payload)
    result["confidence_note"] = ("Community feedback is positive; confidence boosted." if result["average"] >= 4
                                 else "Mixed feedback; treat values as a starting point and tune carefully.")
    return result

@app.get("/")
async def home():
    return FileResponse(ROOT / "index.html")

@app.get("/styles.css")
async def styles(): return FileResponse(ROOT / "styles.css")
@app.get("/app.js")
async def app_js(): return FileResponse(ROOT / "app.js")
@app.get("/core.js")
async def core_js(): return FileResponse(ROOT / "core.js")
