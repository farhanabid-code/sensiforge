import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ["SENSIFORGE_DB"] = "/tmp/sensiforge-test.db"
from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)

def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json()["status"] == "ok" and r.json()["devices"] >= 60

def test_devices_search_and_get():
    r = client.get("/api/devices", params={"q": "camon 18p"})
    assert r.status_code == 200 and r.json()["count"] >= 1
    device_id = r.json()["devices"][0]["id"]
    r2 = client.get(f"/api/devices/{device_id}")
    assert r2.status_code == 200 and "Camon 18P" in r2.json()["name"]
    assert client.get("/api/devices/nope").status_code == 404

def test_calculate_tables():
    r = client.post("/api/calculate", json={"device_id": "tecno-camon-18p",
                    "profile": {"style": "rusher", "claw": 4, "gyroMode": "always", "feel": 20}})
    assert r.status_code == 200
    data = r.json()
    for key in ("camera", "ads", "gyro", "adsGyro"):
        assert len(data["tables"][key]) == 9
        assert all(1 <= row["value"] <= 400 for row in data["tables"][key])

def test_calculate_custom_and_gyro_off():
    r = client.post("/api/calculate", json={
        "device": {"brand": "Custom", "model": "X", "screen": 6.7, "refresh": 120, "tier": "mid", "gyro": "none"},
        "profile": {"gyroMode": "off"}})
    assert r.status_code == 200
    assert r.json()["gyroEnabled"] is False
    assert all(row["value"] == 0 for row in r.json()["tables"]["gyro"])

def test_profiles_crud_and_feedback():
    payload = {"name": "Test profile", "device": {"name": "Tecno Camon 18P"},
               "profile": {"style": "balanced"}, "result": {"tables": {}}}
    r = client.post("/api/profiles", json=payload)
    assert r.status_code == 201
    pid = r.json()["id"]
    assert any(p["id"] == pid for p in client.get("/api/profiles").json()["profiles"])
    assert client.delete(f"/api/profiles/{pid}").status_code == 200
    f = client.post("/api/feedback", json={"device_id": "tecno-camon-18p", "rating": 5})
    assert f.status_code == 201 and "confidence_note" in f.json()

def test_frontend_served():
    r = client.get("/")
    assert r.status_code == 200 and "SensiForge" in r.text


FIXTURE_HTML = """
<div class="result results_links"><a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fpubg">Poco X6 Pro PUBG Mobile 90 FPS test</a>
<a class="result__snippet">The Poco X6 Pro runs PUBG Mobile at 90 fps with a 120Hz display and gyroscope support.</a></div>
<div class="result results_links"><a class="result__a" href="https://example.org/specs">Poco X6 Pro specs</a>
<a class="result__snippet">6.67 inch AMOLED, 120Hz refresh rate, gyroscope included.</a></div>
"""

def test_research_parser_fixture():
    from backend.research import parse_ddg_html, analyze_sources, extract_fps_mentions
    sources = parse_ddg_html(FIXTURE_HTML)
    assert len(sources) == 2
    assert sources[0]["url"] == "https://example.com/pubg"
    assert extract_fps_mentions(sources[0]["snippet"]) == [90]
    result = analyze_sources("Poco X6 Pro", sources)
    assert result["fps"] == 90 and result["refresh"] == 120
    assert result["screen"] == 6.67 and result["gyro_mentioned"] is True
    assert result["confidence"] > 50 and result["mode"] == "live-web"

def test_research_no_sources_honest():
    from backend.research import analyze_sources
    result = analyze_sources("Mystery Phone", [])
    assert result["mode"] == "offline-estimate" and result["confidence"] < 40

def test_research_endpoint_local_db():
    r = client.post("/api/devices/research", json={"device_name": "Tecno Camon 18P"})
    assert r.status_code == 200
    data = r.json()
    assert data["mode"] == "local-database" and data["fps"] == 60
    assert data["device"]["name"] == "Tecno Camon 18P"

def test_calculate_by_fps_differs():
    fast = client.post("/api/calculate", json={"device_id": "tecno-camon-18p", "profile": {"fps": 120}}).json()
    slow = client.post("/api/calculate", json={"device_id": "tecno-camon-18p", "profile": {"fps": 40}}).json()
    assert fast["tables"]["camera"][0]["value"] > slow["tables"]["camera"][0]["value"]
    assert fast["pubgFps"] == 120


def test_calculate_camper():
    rusher = client.post("/api/calculate", json={"device_id": "tecno-camon-18p",
                         "profile": {"style": "rusher"}}).json()
    camper = client.post("/api/calculate", json={"device_id": "tecno-camon-18p",
                         "profile": {"style": "camper"}}).json()
    assert camper["profile"]["style"] == "camper"
    assert camper["tables"]["camera"][0]["value"] < rusher["tables"]["camera"][0]["value"]
    assert camper["tables"]["ads"][0]["value"] < rusher["tables"]["ads"][0]["value"]
    assert camper["tables"]["adsGyro"][0]["value"] > rusher["tables"]["adsGyro"][0]["value"]
    assert any("holding your breath in a bush" in r for r in camper["reasons"])
    assert any("bush is doing the rushing" in t for t in camper["tips"])
