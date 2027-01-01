import json, os, sqlite3
from pathlib import Path

DB_PATH = Path(os.environ.get("SENSIFORGE_DB", Path(__file__).resolve().parent.parent / "data" / "sensiforge.db"))

def connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("""CREATE TABLE IF NOT EXISTS profiles(
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, device TEXT, profile TEXT, result TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP)""")
    conn.execute("""CREATE TABLE IF NOT EXISTS research_cache(
        device_key TEXT PRIMARY KEY, payload TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP)""")
    conn.execute("""CREATE TABLE IF NOT EXISTS feedback(
        id INTEGER PRIMARY KEY AUTOINCREMENT, device_id TEXT, rating INTEGER, note TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP)""")
    return conn

def save_profile(name, device, profile, result):
    with connect() as conn:
        cur = conn.execute("INSERT INTO profiles(name,device,profile,result) VALUES(?,?,?,?)",
                           (name, json.dumps(device), json.dumps(profile), json.dumps(result)))
        return cur.lastrowid

def list_profiles():
    with connect() as conn:
        rows = conn.execute("SELECT * FROM profiles ORDER BY id DESC").fetchall()
    return [{"id": r["id"], "name": r["name"], "device": json.loads(r["device"]),
             "profile": json.loads(r["profile"]), "result": json.loads(r["result"]),
             "created_at": r["created_at"]} for r in rows]

def delete_profile(pid):
    with connect() as conn:
        cur = conn.execute("DELETE FROM profiles WHERE id=?", (pid,))
        return cur.rowcount > 0

def save_feedback(device_id, rating, note):
    with connect() as conn:
        cur = conn.execute("INSERT INTO feedback(device_id,rating,note) VALUES(?,?,?)",
                           (device_id, rating, note))
        avg = conn.execute("SELECT AVG(rating) a, COUNT(*) c FROM feedback WHERE device_id IS ? OR device_id=?",
                           (device_id, device_id)).fetchone()
        return {"id": cur.lastrowid, "average": round(avg["a"] or rating, 2), "count": avg["c"]}


def get_cached_research(key):
    with connect() as conn:
        row = conn.execute("SELECT payload FROM research_cache WHERE device_key=?", (key,)).fetchone()
    return json.loads(row["payload"]) if row else None

def save_cached_research(key, payload):
    with connect() as conn:
        conn.execute("INSERT OR REPLACE INTO research_cache(device_key,payload) VALUES(?,?)",
                     (key, json.dumps(payload)))
