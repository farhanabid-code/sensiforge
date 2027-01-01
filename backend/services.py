from .devices import DEVICES
from .engine import calculate as engine_calculate
from . import database
from .research import research_device

def search_devices(q="", brand=""):
    q = (q or "").lower().strip()
    return [d for d in DEVICES
            if (not brand or brand == "All" or d["brand"] == brand)
            and (not q or q in d["name"].lower() or q in d["brand"].lower())]

def get_device(device_id):
    return next((d for d in DEVICES if d["id"] == device_id), None)

def calculate(payload):
    device = None
    if payload.device_id:
        device = get_device(payload.device_id)
    if device is None and payload.device:
        device = payload.device.model_dump()
        device["name"] = device.get("name") or f"{device['brand']} {device['model']}"
    if device is None:
        device = DEVICES[0]
    return engine_calculate(device, payload.profile.model_dump())

def save_profile(payload):
    pid = database.save_profile(payload.name, payload.device, payload.profile, payload.result)
    return {"id": pid, "name": payload.name}

def list_profiles(): return database.list_profiles()
def delete_profile(pid): return database.delete_profile(pid)
def feedback(payload): return database.save_feedback(payload.device_id, payload.rating, payload.note)


async def research(device_name):
    name = (device_name or "").strip()
    local = next((d for d in DEVICES if d["name"].lower() == name.lower()), None) or \
        (search_devices(name)[0] if name and search_devices(name) else None)
    if local:
        return {"device_name": local["name"], "device": local, "fps": local.get("fps", 60),
                "confidence": 84, "mode": "local-database", "refresh": local["refresh"],
                "screen": local["screen"], "gyro_mentioned": local["gyro"] != "none",
                "evidence": f"Matched {local['name']} in the SensiForge device database; "
                            f"estimated PUBG Mobile support is {local.get('fps', 60)} FPS.",
                "sources": []}
    key = name.lower()
    cached = database.get_cached_research(key)
    if cached:
        cached["cached"] = True
        return cached
    result = await research_device(name)
    result["device"] = None
    if result["mode"] == "live-web":
        database.save_cached_research(key, result)
    return result
