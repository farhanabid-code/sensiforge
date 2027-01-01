from pydantic import BaseModel, Field
from typing import Optional

class DeviceIn(BaseModel):
    id: Optional[str] = None
    brand: str = "Custom"
    model: str = "Device"
    name: Optional[str] = None
    screen: float = 6.7
    refresh: int = 120
    tier: str = "mid"
    gyro: str = "good"
    ram: int = 8
    graphics: str = "Smooth + highest stable FPS"
    fps: int = 60

class ProfileIn(BaseModel):
    style: str = "balanced"
    claw: int = 3
    gyroMode: str = "always"
    experience: str = "intermediate"
    recoil: str = "balanced"
    scopePref: str = "balanced"
    feel: int = Field(default=0, ge=-50, le=50)
    calibration: float = 1.0
    fps: Optional[int] = None

class CalculateIn(BaseModel):
    device_id: Optional[str] = None
    device: Optional[DeviceIn] = None
    profile: ProfileIn = ProfileIn()

class SavedProfileIn(BaseModel):
    name: str
    device: dict
    profile: dict
    result: dict

class FeedbackIn(BaseModel):
    device_id: Optional[str] = None
    rating: int = Field(ge=1, le=5)
    note: str = ""

class ResearchIn(BaseModel):
    device_name: str
