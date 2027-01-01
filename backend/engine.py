from __future__ import annotations

SCOPES = ["TPP/FPP No Scope", "Red Dot / Holo", "2x Scope", "3x Scope", "4x Scope",
          "6x Scope", "8x Scope", "Vehicle", "Free Look"]
FALL = {
    "camera": [1, .94, .84, .74, .64, .52, .44, .88, 1.08],
    "ads": [1, .92, .8, .7, .6, .48, .4, .72, .9],
    "gyro": [1, .99, .94, .88, .8, .68, .57, .62, .92],
    "adsGyro": [1, .98, .92, .85, .77, .65, .54, .6, .9],
}

def clamp(v, lo, hi): return max(lo, min(hi, v))
def round5(v): return int(clamp(round(v / 5) * 5, 1, 400))

def calculate(device: dict, profile: dict) -> dict:
    p = {"style": "balanced", "claw": 3, "gyroMode": "always", "experience": "intermediate",
         "recoil": "balanced", "scopePref": "balanced", "feel": 0, "calibration": 1, "fps": None, **(profile or {})}
    reasons: list[str] = []
    cam = ads = gyro = 1.0
    screen_adj = clamp((6.7 - float(device.get("screen", 6.7))) * 0.055, -0.22, 0.08)
    cam += screen_adj; ads += screen_adj * .7; gyro += screen_adj * .4
    reasons.append("Screen-size adjustment applied")
    refresh = int(device.get("refresh", 60))
    refresh_adj = .07 if refresh >= 144 else .045 if refresh >= 120 else .02 if refresh >= 90 else 0
    cam += refresh_adj; gyro += refresh_adj
    reasons.append(f"{refresh}Hz display factor")
    pubg_fps = int(p.get("fps") or device.get("fps") or 60)
    fps_adj = ((.1, .04, .09) if pubg_fps >= 120 else (.06, .02, .06) if pubg_fps >= 90 else
               (0, 0, 0) if pubg_fps >= 60 else (-.09, -.04, -.07) if pubg_fps >= 40 else
               (-.14, -.06, -.1) if pubg_fps >= 30 else (-.18, -.08, -.13))
    cam += fps_adj[0]; ads += fps_adj[1]; gyro += fps_adj[2]
    reasons.append(f"PUBG Mobile {pubg_fps} FPS factor applied")
    tier_adj = {"low": -.05, "mid": 0, "high": .03, "flagship": .05}.get(device.get("tier"), 0)
    cam += tier_adj; ads += tier_adj * .6; gyro += tier_adj
    reasons.append(f"{device.get('tier')} performance tier adjustment")
    style_adj = {"rusher": (.13, .05, .08), "balanced": (0, 0, 0),
                 "sniper": (-.1, -.09, -.05), "igl": (-.03, -.02, 0),
                 "camper": (-.12, -.04, -.02)}.get(p["style"], (0, 0, 0))
    cam += style_adj[0]; ads += style_adj[1]; gyro += style_adj[2]
    # Camper: calm camera/gyro, stable ADS, extra ADS Gyro for holding angles.
    ads_gyro_boost = .14 if p["style"] == "camper" else 0
    reasons.append("Camper mode: sensitivity tuned for holding angles... and holding your breath in a bush"
                   if p["style"] == "camper" else f"{p['style']} play style profile")
    claw_adj = {2: -.05, 3: 0, 4: .05, 5: .08}.get(int(p["claw"]), 0)
    cam += claw_adj; ads += claw_adj * .6
    reasons.append(f"{p['claw']}-finger claw control factor")
    exp_adj = {"beginner": -.12, "intermediate": 0, "advanced": .06, "pro": .1}.get(p["experience"], 0)
    cam += exp_adj; ads += exp_adj * .7; gyro += exp_adj * .6
    reasons.append(f"{p['experience']} experience safety margin")
    if p["recoil"] == "stable":
        ads -= .09; gyro -= .07; reasons.append("Zero-recoil preference lowers ADS/gyro")
    if p["recoil"] == "flick":
        ads += .07; gyro += .06; reasons.append("Flick preference raises ADS/gyro response")
    if p["scopePref"] == "close":
        cam += .05; reasons.append("Close-range scope preference boosts camera")
    if p["scopePref"] == "long":
        ads -= .05; gyro -= .03; reasons.append("Long-range preference calms scoped aim")
    feel_adj = clamp(float(p["feel"]), -50, 50) / 260
    cam += feel_adj; ads += feel_adj * .7; gyro += feel_adj * .8
    reasons.append(f"Feel slider {p['feel']}")
    cal = clamp(float(p["calibration"]), .85, 1.18)
    gyro += {"none": 0, "basic": -.16, "good": 0, "excellent": .05}.get(device.get("gyro"), 0)
    reasons.append(f"Gyro quality: {device.get('gyro')}")
    gyro_enabled = p["gyroMode"] != "off" and device.get("gyro") != "none"

    def table(base, mult, falls, enabled=True):
        return [{"scope": s, "value": round5(base * mult * cal * f) if enabled else 0}
                for s, f in zip(SCOPES, falls)]

    gyro_table = table(288, gyro, FALL["gyro"], gyro_enabled)
    ads_gyro_table = table(262, gyro + ads_gyro_boost, FALL["adsGyro"], gyro_enabled)
    if gyro_enabled and p["gyroMode"] == "scope":
        gyro_table[0]["value"] = round5(gyro_table[0]["value"] * .45)
        gyro_table[7]["value"] = round5(gyro_table[7]["value"] * .6)
        reasons.append("Scope-On gyro: hip-fire gyro reduced")
    if not gyro_enabled:
        reasons.append("Gyro disabled: use ADS/camera tables only")
    confidence = int(clamp(round(72 + (10 if device.get("id") else 2) +
        (8 if device.get("gyro") == "excellent" else 5 if device.get("gyro") == "good" else 0) +
        (5 if device.get("tier") in ("flagship", "high") else 0) + (4 if cal != 1 else 0)), 55, 96))
    return {
        "device": device, "profile": p, "confidence": confidence, "reasons": reasons,
        "gyroEnabled": gyro_enabled, "pubgFps": pubg_fps, "graphics": device.get("graphics", "Smooth + highest stable FPS"),
        "tables": {"camera": table(122, cam, FALL["camera"]), "ads": table(64, ads, FALL["ads"]),
                   "gyro": gyro_table, "adsGyro": ads_gyro_table},
        "tips": (["Camper check: hold one angle for 10 seconds. If your crosshair drifts, "
                  "lower ADS slightly — the bush is doing the rushing for you."]
                 if p["style"] == "camper" else []) +
                ["Test 3x/4x spray on a wall; if crosshair rises, raise ADS Gyro by 10-15.",
                 "If flicks overshoot, lower Camera No Scope by 5-10 first.",
                 "Change one scope at a time and play 3 TDM matches before judging."],
    }
