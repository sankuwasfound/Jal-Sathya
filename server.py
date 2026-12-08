"""JalSatya conventional web application: FastAPI JSON API + static JavaScript frontend.

Run locally with `python server.py` (or `python server.py --simulate`).
The same HTTP service serves the website and receives ESP32 POSTs at /reading.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import os
import threading
import time
import math
from collections import deque
from functools import lru_cache
from pathlib import Path
from typing import Optional

import numpy as np
import pandas as pd
from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import auth
import billing
import live_data
from intelligence.predict import model_catalog as intelligence_model_catalog, predict as intelligence_predict
from intelligence.streaming import monitor_live_flow
from intelligence.matrix_profile import matrix_profile
from data_gen import (
    N_METERS, N_ZONES, PER_ZONE, STEPS_PER_DAY, T, SCENARIOS,
    generate, meter_name, time_of,
)
from detect import anomaly_breakdown, run_detection
from device_gateway import gateway, simulated_device
from geo import CENTER, meter_points, zone_polygons, zone_label_point
from zone_map import build_zones

ROOT = Path(__file__).resolve().parent
FRONTEND = ROOT / "frontend"
ASSETS = ROOT / "assets"
PULSES_PER_LITRE = 450.0
LIVE_GATEWAY_POSITION = [CENTER[0] - 0.0025, CENTER[1] + 0.0015]
SIMULATION_STOP = threading.Event()
SIMULATION_THREADS: list[threading.Thread] = []
DEMO_SAMPLE_LOCK = threading.RLock()
DEMO_SAMPLES: dict[str, deque] = {}
DEMO_NETWORK_THREAD: Optional[threading.Thread] = None

app = FastAPI(
    title="JalSatya Karnataka Water Intelligence API",
    version="18.0.0",
    description="JalSatya V18: customer-scoped water analytics, LeakDB models and verified ESP32 telemetry.",
)
app.mount("/assets", StaticFiles(directory=str(ASSETS)), name="assets")
app.mount("/static", StaticFiles(directory=str(FRONTEND)), name="static")


class LoginRequest(BaseModel):
    phone: str = Field(min_length=10, max_length=10)
    secret: str = Field(min_length=4, max_length=128)
    method: str = Field(default="password", pattern="^(password|otp)$")


class CalibrationRequest(BaseModel):
    known_litres: float = Field(gt=0, le=1000)
    measured_pulses: int = Field(gt=0, le=10000000)


class LeakPredictionRequest(BaseModel):
    model: str = Field(default="xgboost", min_length=1, max_length=40)
    AvgDemand_PercentDiff: float
    AvgPressure_PercentDiff: float
    Link1_PercentDiff: float
    Link2_PercentDiff: float
    Link3_PercentDiff: float
    Link4_PercentDiff: float


def get_user(authorization: str | None = Header(default=None)) -> dict:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Sign in to continue")
    user = auth.read_token(authorization.split(" ", 1)[1].strip())
    if not user:
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    return user


def require_admin(user: dict = Depends(get_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")
    return user


@lru_cache(maxsize=6)
def model_for(scenario: str = "Normal"):
    if scenario not in SCENARIOS:
        scenario = "Normal"
    data = generate(scenario)
    detected = run_detection(data)
    return data, detected


def _status_lookup(detected: dict) -> dict[int, str]:
    status: dict[int, str] = {}
    for alert in detected["alerts"]:
        for meter in alert["meters"]:
            level = "red" if alert["severity"] == "High" else "amber"
            if status.get(meter) != "red":
                status[meter] = level
    return status


def _live_frames():
    valid = live_data.read("valid.csv")
    rejected = live_data.read("rejected.csv")
    return valid, rejected


def _live_status(valid: pd.DataFrame, rejected: pd.DataFrame) -> dict:
    latest = None
    age = None
    if not valid.empty:
        row = valid.iloc[-1]
        age = max(0.0, (pd.Timestamp.now() - pd.to_datetime(row.received)).total_seconds())
        latest = {
            "meter_id": str(row.get("meter_id", "LIVE-01")),
            "seq": int(float(row.get("seq", 0))),
            "flow_lpm": float(row.get("flow_lpm", 0)),
            "total_l": float(row.get("total_l", 0)),
            "received": pd.to_datetime(row.received).isoformat(),
            "online": age < 12,
            "security": "Verified",
        }
    bridge = {}
    try:
        bridge = json.loads((ROOT / "live" / "bridge_status.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        pass
    heartbeat_age = None
    if bridge.get("last_packet"):
        heartbeat_age = max(0.0, time.time() - float(bridge["last_packet"]))
    return {
        "latest": latest,
        "age_seconds": age,
        "online": bool(latest and latest["online"]),
        "accepted": len(valid),
        "rejected": len(rejected),
        "bridge": bridge,
        "heartbeat_age": heartbeat_age,
        "mode": bridge.get("mode", "Waiting for device"),
    }


@lru_cache(maxsize=6)
def _meter_rows(scenario: str = "Normal") -> tuple[list[dict], dict, dict, dict, int]:
    data, detected = model_for(scenario)
    t = T - 1
    status_map = _status_lookup(detected)
    all_rows: list[dict] = []
    details: dict[str, dict] = {}
    for m in range(N_METERS):
        z = m // PER_ZONE
        value = float(data["reported"][t, m])
        expected = float(detected["E"][t, m])
        usage = float(data["reported"][:t + 1, m].sum())
        level = status_map.get(m, "green")
        status = "Anomaly Flagged" if level == "red" else "Review" if level == "amber" else "Verified"
        bill, _ = billing.compute_bill(usage / 1000 * 30 / ((t + 1) / STEPS_PER_DAY))
        row = {
            "meter_id": meter_name(m), "zone": f"Zone {z + 1}",
            "ward": f"Ward {z + 1}-{(m % PER_ZONE) // 5 + 1}",
            "street": f"Street {chr(65 + (m % 5))}",
            "flow_lpm": round(max(0.0, value / 15.0), 2),
            "volume_l": round(usage, 2), "seq": t + 1,
            "security": "Verified", "status": status,
            "status_level": level, "bill_inr": round(bill, 2),
            "expected_lph": round(expected * 4, 2),
            "pressure_bar": round(float(data["pressure"][t, m]), 2),
            "lat": meter_points(z, PER_ZONE)[m % PER_ZONE][0],
            "lng": meter_points(z, PER_ZONE)[m % PER_ZONE][1],
            "source": "Synthetic demo telemetry",
        }
        all_rows.append(row)
        details[row["meter_id"]] = {
            "flow": row["flow_lpm"], "volume": row["volume_l"], "seq": row["seq"],
            "security": row["security"], "bill": row["bill_inr"],
        }
    return all_rows, data, detected, details, t


def _serialize_alerts(data: dict, detected: dict) -> list[dict]:
    out = []
    for index, a in enumerate(detected["alerts"]):
        when = time_of(a["t"])
        out.append({
            "id": f"model-{index}", "timestamp": when.isoformat(),
            "time_label": when.strftime("%d %b %H:%M"), "type": a["type"],
            "severity": a["severity"], "meter_ids": [meter_name(m) for m in a["meters"]],
            "zone": f"Zone {a['zone'] + 1}" if a.get("zone") is not None else "Network",
            "reason": a["reason"], "source": "Synthetic anomaly model",
        })
    valid, rejected = _live_frames()
    for index, row in live_data.rejected_forensics(rejected).iterrows():
        out.append({
            "id": f"rejected-{index}", "timestamp": pd.to_datetime(row["Timestamp"]).isoformat() if pd.notna(row["Timestamp"]) else "",
            "time_label": str(row["Timestamp"]), "type": f"{row['Attack type']} blocked",
            "severity": "High", "meter_ids": [str(row["Meter ID"])],
            "zone": "Live gateway", "reason": str(row["Rejection reason"]),
            "source": "Live security gateway",
        })
    out.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
    return out




def _seed_demo_samples() -> None:
    """Seed a short, visibly changing local simulation history for all 50 demo meters."""
    now = pd.Timestamp.now()
    with DEMO_SAMPLE_LOCK:
        DEMO_SAMPLES.clear()
        for index in range(N_METERS):
            meter = meter_name(index)
            history = deque(maxlen=240)
            baseline = 0.65 + (index % 9) * 0.19
            cumulative = 18.0 + index * 3.1
            for step in range(47, -1, -1):
                stamp = now - pd.Timedelta(seconds=step * 3)
                phase = (index * 0.61) + (48 - step) * 0.19
                flow = max(0.12, baseline + 0.16 * math.sin(phase) + 0.05 * math.cos(phase * 0.43))
                if index in (6, 22, 37) and (48 - step) % 19 in (0, 1, 2):
                    flow *= 1.55
                cumulative += flow * 3.0 / 60.0
                history.append({
                    "timestamp": stamp.isoformat(),
                    "flow_lpm": round(flow, 3),
                    "volume_l": round(cumulative, 3),
                    "seq": 1000 + (48 - step),
                })
            DEMO_SAMPLES[meter] = history


def _synthetic_network_simulator(stop_event: threading.Event) -> None:
    """Update each synthetic demo meter every three seconds; separate from signed LIVE-01 packets."""
    tick = 0
    while not stop_event.wait(3.0):
        now = pd.Timestamp.now()
        with DEMO_SAMPLE_LOCK:
            for index in range(N_METERS):
                meter = meter_name(index)
                history = DEMO_SAMPLES.setdefault(meter, deque(maxlen=240))
                previous = history[-1] if history else {
                    "volume_l": 0.0, "seq": 0, "flow_lpm": 1.0,
                }
                baseline = 0.65 + (index % 9) * 0.19
                phase = (index * 0.61) + tick * 0.19
                flow = baseline + 0.16 * math.sin(phase) + 0.05 * math.cos(phase * 0.43)
                # Small, bounded variation ensures the display moves without pretending to be field data.
                flow += 0.025 * math.sin(tick * 0.73 + index)
                flow = max(0.08, flow)
                if index in (6, 22, 37) and tick % 45 in (0, 1, 2):
                    flow *= 1.55
                volume = float(previous.get("volume_l", 0.0)) + flow * 3.0 / 60.0
                history.append({
                    "timestamp": now.isoformat(),
                    "flow_lpm": round(flow, 3),
                    "volume_l": round(volume, 3),
                    "seq": int(previous.get("seq", 0)) + 1,
                })
        tick += 1


def _latest_demo_sample(meter_id: str) -> dict | None:
    with DEMO_SAMPLE_LOCK:
        history = DEMO_SAMPLES.get(str(meter_id))
        return dict(history[-1]) if history else None


def _demo_history(meter_id: str, points: int = 48) -> list[dict]:
    with DEMO_SAMPLE_LOCK:
        history = DEMO_SAMPLES.get(str(meter_id))
        return [dict(row) for row in list(history)[-max(1, points):]] if history else []


def _overlay_demo_samples(rows: list[dict], details: dict[str, dict]) -> None:
    """Overlay the latest simulator sample on the 50 synthetic meter rows."""
    if os.getenv("JALSATYA_SIMULATE", "0").lower() not in {"1", "true", "yes"}:
        return
    for row in rows:
        sample = _latest_demo_sample(row["meter_id"])
        if not sample:
            continue
        usage_l = float(sample["volume_l"])
        bill, _ = billing.compute_bill(usage_l / 1000.0 * 6.0)
        row.update({
            "flow_lpm": float(sample["flow_lpm"]),
            "volume_l": usage_l,
            "seq": int(sample["seq"]),
            "bill_inr": round(float(bill), 2),
            "source": "Synthetic live demo feed · not utility telemetry",
            "sample_timestamp": sample["timestamp"],
        })
        details[row["meter_id"]] = {
            "flow": row["flow_lpm"], "volume": row["volume_l"],
            "seq": row["seq"], "security": "Demo simulation",
            "bill": row["bill_inr"],
        }


def _customer_meter_payload(payload: dict, user: dict, scenario: str) -> dict:
    """Return a strict single-meter projection; no cross-customer meter or network aggregates."""
    assigned = str(user.get("meter") or "")
    if not assigned:
        raise HTTPException(status_code=403, detail="This customer account has no assigned meter.")
    all_rows = payload.get("all_meters", [])
    own = next((dict(row) for row in all_rows if str(row.get("meter_id")) == assigned), None)
    if assigned == "LIVE-01":
        valid, _ = _live_frames()
        latest = valid.iloc[-1] if not valid.empty else None
        if latest is not None:
            usage_l = float(latest.total_l)
            flow = float(latest.flow_lpm)
            stamp = str(latest.received)
            sequence = int(latest.seq)
        else:
            usage_l, flow, stamp, sequence = 0.0, 0.0, "", 0
        bill, _ = billing.compute_bill(usage_l / 1000.0)
        own = {
            "meter_id": "LIVE-01", "zone": "Live gateway", "ward": "Live gateway",
            "street": "Assigned connection", "flow_lpm": round(flow, 3),
            "volume_l": round(usage_l, 3), "seq": sequence,
            "security": "Verified" if latest is not None else "Waiting for device",
            "status": "Verified", "status_level": "green", "bill_inr": round(bill, 2),
            "expected_lph": None, "pressure_bar": None,
            "lat": LIVE_GATEWAY_POSITION[0], "lng": LIVE_GATEWAY_POSITION[1],
            "pos": LIVE_GATEWAY_POSITION, "name": "LIVE-01 · your gateway",
            "state": "healthy" if latest is not None else "offline", "blocked": 0,
            "source": "Authenticated ESP32 gateway", "sample_timestamp": stamp,
        }
        map_zones = []
    else:
        if own is None:
            raise HTTPException(status_code=404, detail="The assigned meter is not available.")
        zone_number = int(str(own["zone"]).split()[-1])
        map_zones = [z for z in payload.get("zones", []) if z.get("name") == own["zone"]]
        if map_zones:
            z = dict(map_zones[0])
            z["meters"] = [m for m in z.get("meters", []) if m.get("name") == assigned]
            # Never expose a customer's zone-wide counts or unaccounted-water gap.
            z["line2"] = "Your assigned meter"
            z["popup"] = f"<b>{assigned}</b><br>Assigned customer meter"
            map_zones = [z]
    own_usage = float(own.get("volume_l", 0.0))
    own_alerts = [
        dict(alert) for alert in payload.get("alerts", [])
        if assigned in [str(x) for x in alert.get("meter_ids", [])]
    ]
    result = dict(payload)
    result.update({
        "meters": [own],
        "all_meters": [own],
        "zones": map_zones,
        "alerts": own_alerts,
        "live_marker": own if assigned == "LIVE-01" else None,
        "filters": {
            "zones": [own.get("zone", "Live gateway")],
            "wards": [own.get("ward", "Live gateway")],
            "streets": [own.get("street", "Assigned connection")],
            "statuses": ["all", "green", "amber", "red"],
            "scenarios": [scenario],
        },
        "stats": {
            "network_meters": 1, "visible_meters": 1,
            "anomaly_meters": 1 if own.get("status_level") in ("amber", "red") else 0,
            "zones": 1, "rejected": 0, "accepted": 0,
            "network_usage_l": round(own_usage, 2), "nrw_pct": 0.0,
        },
        "nrw": {"supplied_l": round(own_usage, 2), "metered_l": round(own_usage, 2), "gap_l": 0.0, "gap_pct": 0.0},
        "live": {
            "online": bool(own.get("sample_timestamp")),
            "latest": {
                "meter_id": assigned, "flow_lpm": own.get("flow_lpm", 0),
                "total_l": own.get("volume_l", 0), "seq": own.get("seq", 0),
                "security": own.get("security", "Demo simulation"),
            },
            "accepted": 0, "rejected": 0, "mode": "Customer meter view",
        },
        "disclaimer": "Customer view contains only the meter assigned to this account. Synthetic demo values are illustrative, not official utility telemetry or billing.",
        "model": {"scenario": scenario, "timestamp": own.get("sample_timestamp", payload.get("generated_at")), "source": own.get("source", "Assigned meter")},
    })
    return result



def _dashboard_payload(
    zone: str = "all", ward: str = "all", street: str = "all",
    meter_id: str = "", status: str = "all", scenario: str = "Normal",
) -> dict:
    rows, data, detected, details, t = _meter_rows(scenario)
    valid, rejected = _live_frames()
    live = _live_status(valid, rejected)
    _overlay_demo_samples(rows, details)

    filtered = rows
    if zone != "all":
        filtered = [x for x in filtered if x["zone"] == zone]
    if ward != "all":
        filtered = [x for x in filtered if x["ward"] == ward]
    if street != "all":
        filtered = [x for x in filtered if x["street"] == street]
    if meter_id:
        filtered = [x for x in filtered if meter_id.lower() in x["meter_id"].lower()]
    if status != "all":
        filtered = [x for x in filtered if x["status_level"] == status]

    visible_names = [x["meter_id"] for x in filtered]
    visible_zones = list(range(N_ZONES)) if zone == "all" else [int(zone.split()[-1]) - 1]
    status_map = _status_lookup(detected)
    map_zones = build_zones(
        status_map, detected["gap8"][t], N_ZONES, PER_ZONE,
        meter_details=details, visible_meter_names=visible_names, visible_zones=visible_zones,
    )
    ll = live.get("latest") or {}
    total_l = float(ll.get("total_l", 0.0))
    bill, _ = billing.compute_bill(total_l / 1000)
    live_marker = {
        "name": "LIVE-01 · ESP32 gateway", "pos": LIVE_GATEWAY_POSITION,
        "flow": float(ll.get("flow_lpm", 0.0)), "volume": total_l, "seq": ll.get("seq", "—"),
        "security": ll.get("security", "Waiting for device"), "bill": bill,
        "blocked": live["rejected"] + len(data["rejected"]),
        "state": "healthy" if live["online"] else "offline",
    }

    anomaly_count = sum(1 for x in rows if x["status_level"] != "green")
    alerts = _serialize_alerts(data, detected)
    active_rejections = len(rejected)
    latest_rejection = None
    if not rejected.empty:
        latest_rejection = str(rejected.iloc[-1].get("reason", ""))
    hourly_supply = float(data["supply"][-STEPS_PER_DAY:].sum())
    hourly_metered = float(data["reported"][-STEPS_PER_DAY:].sum())
    nrw = billing.compute_nrw(hourly_supply, hourly_metered)

    return {
        "generated_at": pd.Timestamp.now().isoformat(),
        "disclaimer": "Demo / prototype. Synthetic zone and meter telemetry is illustrative, not official utility GIS or billing data.",
        "center": {"lat": CENTER[0], "lng": CENTER[1]},
        "filters": {
            "zones": ["all"] + [f"Zone {z + 1}" for z in range(N_ZONES)],
            "wards": ["all"] + sorted({x["ward"] for x in rows}),
            "streets": ["all"] + sorted({x["street"] for x in rows}),
            "statuses": ["all", "green", "amber", "red"],
            "scenarios": SCENARIOS,
        },
        "stats": {
            "network_meters": N_METERS, "visible_meters": len(filtered),
            "anomaly_meters": anomaly_count, "zones": N_ZONES,
            "rejected": active_rejections + len(data["rejected"]), "accepted": len(valid),
            "network_usage_l": round(sum(float(row["volume_l"]) for row in rows), 1)
                if os.getenv("JALSATYA_SIMULATE", "0").lower() in {"1", "true", "yes"}
                else round(float(data["reported"].sum()), 1),
            "nrw_pct": round(nrw["gap_pct"] * 100, 1),
        },
        "meters": filtered,
        "all_meters": rows,
        "zones": map_zones,
        "live_marker": live_marker,
        "live": live,
        "alerts": alerts,
        "nrw": {k: round(v, 2) if isinstance(v, (float, int)) else v for k, v in nrw.items()},
        "model": {"scenario": scenario, "timestamp": time_of(t).isoformat(), "source": "Synthetic five-zone model"},
    }


@app.on_event("startup")
def start_simulator_if_requested() -> None:
    use_simulation = os.getenv("JALSATYA_SIMULATE", "0").lower() in {"1", "true", "yes"}
    gateway.write_status(mode="Simulated" if use_simulation else "HTTP Live", port=int(os.getenv("PORT", "8000")), last_packet=None)
    if use_simulation:
        SIMULATION_STOP.clear()
        _seed_demo_samples()
        network_thread = threading.Thread(target=_synthetic_network_simulator, args=(SIMULATION_STOP,), daemon=True, name="jalsatya-network-simulator")
        live_thread = threading.Thread(target=simulated_device, args=(SIMULATION_STOP,), daemon=True, name="jalsatya-live-gateway-simulator")
        SIMULATION_THREADS[:] = [network_thread, live_thread]
        for worker in SIMULATION_THREADS:
            worker.start()


@app.on_event("shutdown")
def stop_simulator() -> None:
    SIMULATION_STOP.set()


@app.get("/", include_in_schema=False)
def home():
    return FileResponse(FRONTEND / "index.html")


@app.get("/api/health")
def health():
    return {"ok": True, "service": "JalSatya Web Portal", "version": app.version, "server_time": time.time()}


@app.get("/api/config")
def config():
    return {
        "title": "JalSatya Karnataka Water Operations",
        "demo": True,
        "map_provider": "google" if os.getenv("GOOGLE_MAPS_API_KEY") else "leaflet",
        "google_maps_api_key": os.getenv("GOOGLE_MAPS_API_KEY", ""),
        "bridge_port": int(os.getenv("PORT", "8000")),
        "pulses_per_litre": PULSES_PER_LITRE,
    }


@app.post("/api/auth/login")
def login(body: LoginRequest):
    user = auth.verify(body.phone, body.secret, body.method)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid demo phone number or credential")
    return {"token": auth.create_token(user), "user": user}


@app.get("/api/auth/me")
def me(user: dict = Depends(get_user)):
    return {"user": user}


@app.post("/api/auth/logout")
def logout(user: dict = Depends(get_user)):
    auth.audit("logout", user["phone"], user["role"])
    return {"ok": True}


@app.get("/api/dashboard")
def dashboard(
    zone: str = Query("all"), ward: str = Query("all"), street: str = Query("all"),
    meter_id: str = Query(""), status: str = Query("all"), scenario: str = Query("Normal"),
    user: dict = Depends(get_user),
):
    try:
        if user.get("role") == "customer":
            assigned = str(user.get("meter") or "")
            if meter_id and meter_id != assigned:
                raise HTTPException(status_code=403, detail="Customers may view only their assigned meter.")
            # Ignore network-wide filters for a customer and return only their assigned meter.
            payload = _dashboard_payload(scenario=scenario)
            return _customer_meter_payload(payload, user, scenario)
        payload = _dashboard_payload(zone, ward, street, meter_id, status, scenario)
        return payload
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Dashboard data error: {exc}")


@app.get("/api/history")
def history(meter_id: str = "M-001", points: int = 48, scenario: str = "Normal", user: dict = Depends(get_user)):
    points = max(8, min(points, 200))
    if user.get("role") == "customer" and meter_id != str(user.get("meter") or ""):
        raise HTTPException(status_code=403, detail="Customers may view only their assigned meter history.")
    if meter_id != "LIVE-01" and os.getenv("JALSATYA_SIMULATE", "0").lower() in {"1", "true", "yes"}:
        samples = _demo_history(meter_id, points)
        if samples:
            return {
                "labels": [pd.to_datetime(x["timestamp"]).strftime("%H:%M:%S") for x in samples],
                "flow": [float(x["flow_lpm"]) for x in samples],
                "volume": [float(x["volume_l"]) for x in samples],
                "source": "Synthetic live demo feed · refreshes every 3 seconds",
            }
    if meter_id == "LIVE-01":
        valid, _ = _live_frames()
        if valid.empty:
            return {"labels": [], "flow": [], "volume": [], "source": "Waiting for the live ESP32 feed"}
        v = valid.tail(points)
        return {
            "labels": pd.to_datetime(v.received).dt.strftime("%H:%M:%S").tolist(),
            "flow": [round(float(x), 2) for x in v.flow_lpm],
            "volume": [round(float(x), 2) for x in v.total_l],
            "source": "Live ESP32 telemetry",
        }
    try:
        index = int(meter_id.split("-")[-1]) - 1
        if not (0 <= index < N_METERS):
            raise ValueError
    except Exception:
        raise HTTPException(status_code=404, detail="Unknown meter ID")
    data, _ = model_for(scenario)
    start = max(0, T - points)
    values = data["reported"][start:T, index]
    labels = [time_of(i).strftime("%d %b %H:%M") for i in range(start, T)]
    flow = [round(float(x / 15), 2) for x in values]
    volume = np.cumsum(values).astype(float).tolist()
    return {"labels": labels, "flow": flow, "volume": [round(x, 2) for x in volume], "source": "Synthetic replay telemetry"}


@app.get("/api/security")
def security(scenario: str = "Normal", user: dict = Depends(require_admin)):
    valid, rejected = _live_frames()
    model_data, model_detected = model_for(scenario)
    dashboard_data = _dashboard_payload(scenario=scenario)
    frames = live_data.rejected_forensics(rejected)
    forensic_rows = []
    for row in frames.to_dict("records"):
        forensic_rows.append({
            "timestamp": str(row.get("Timestamp", "")),
            "attack_type": str(row.get("Attack type", "Unknown")),
            "meter_id": str(row.get("Meter ID", "—")),
            "sequence": str(row.get("Sequence", "—")),
            "reason": str(row.get("Rejection reason", "—")),
            "status": "Rejected · blocked",
        })
    if not model_data["rejected"].empty:
        for idx, row in model_data["rejected"].iterrows():
            forensic_rows.append({
                "timestamp": time_of(int(row["t"])).isoformat(),
                "attack_type": "Tamper" if row["kind"] == "bad signature" else "Replay",
                "meter_id": meter_name(int(row["meter"])), "sequence": "Synthetic replay",
                "reason": str(row["kind"]), "status": "Rejected · blocked",
            })
    forensic_rows.sort(key=lambda item: item.get("timestamp", ""), reverse=True)
    return {
        "rejected_count": len(rejected) + len(model_data["rejected"]), "accepted_count": len(valid),
        "forensics": forensic_rows, "alerts": dashboard_data["alerts"],
        "latest_rejection": forensic_rows[0] if forensic_rows else None,
    }


@app.get("/api/anomaly/{meter_id}")
def anomaly(meter_id: str, scenario: str = "Normal", user: dict = Depends(get_user)):
    if user.get("role") == "customer" and meter_id != str(user.get("meter") or ""):
        raise HTTPException(status_code=403, detail="Customers may inspect only their assigned meter.")
    if meter_id == "LIVE-01":
        valid, rejected = _live_frames()
        latest = valid.iloc[-1] if not valid.empty else None
        return {
            "meter_id": meter_id,
            "rules": ["Signature and sequence validation is enforced at the gateway."],
            "ml_score": None,
            "physics": ["Live packet feed is isolated from the synthetic Isolation Forest model."],
            "security": "Verified" if latest is not None else "Waiting for first packet",
            "recent_rejections": len(rejected),
        }
    try:
        index = int(meter_id.split("-")[-1]) - 1
        if not (0 <= index < N_METERS):
            raise ValueError
    except Exception:
        raise HTTPException(status_code=404, detail="Unknown meter ID")
    data, detected = model_for(scenario)
    rules, score, physics = anomaly_breakdown(data, detected, T - 1, index)
    sample = _latest_demo_sample(meter_id) if os.getenv("JALSATYA_SIMULATE", "0").lower() in {"1", "true", "yes"} else None
    return {
        "meter_id": meter_id,
        "rules": [{"type": a["type"], "severity": a["severity"], "reason": a["reason"]} for a in rules],
        "ml_score": round(float(score), 4), "physics": physics,
        "security": "Verified (synthetic model)",
        "latest_demo_reading": sample,
        "reading_source": "Synthetic demo meter simulator" if sample else "Synthetic replay telemetry",
    }


@app.get("/api/billing")
def billing_data(scenario: str = "Normal", user: dict = Depends(get_user)):
    data, detected = model_for(scenario)
    t = T - 1
    valid, _ = _live_frames()
    live_kl = float(valid.total_l.iloc[-1]) / 1000 if not valid.empty else 0.0
    table, held = billing.bills_table(data, detected, t, detected["alerts"], live_kl, False)
    rows = table.to_dict("records")
    supplied = float(data["supply"][-STEPS_PER_DAY:].sum())
    metered = float(data["reported"][-STEPS_PER_DAY:].sum())
    nrw = billing.compute_nrw(supplied, metered)
    bill, slabs = billing.compute_bill(live_kl)
    if user.get("role") == "customer":
        assigned = str(user.get("meter") or "")
        if assigned == "LIVE-01":
            valid, _ = _live_frames()
            usage_l = float(valid.total_l.iloc[-1]) if not valid.empty else 0.0
            own_bill, own_slabs = billing.compute_bill(usage_l / 1000.0)
            rows = [{
                "Meter": "LIVE-01", "Zone": "Live gateway",
                "30-day usage (kL)": round(usage_l / 1000.0, 3),
                "Bill (Rs)": f"{own_bill:.2f}", "Provisional (Rs)": "—",
                "Status": "Current customer meter",
            }]
            bill, slabs, live_kl = own_bill, own_slabs, usage_l / 1000.0
            held = []
            nrw = {"supplied_l": usage_l, "metered_l": usage_l, "gap_l": 0.0, "gap_pct": 0.0}
        else:
            rows = [dict(row) for row in rows if str(row.get("Meter", "")) == assigned]
            if not rows:
                raise HTTPException(status_code=404, detail="No billing record exists for the assigned meter.")
            held = {meter_number for meter_number in held if meter_name(meter_number) == assigned}
            if os.getenv("JALSATYA_SIMULATE", "0").lower() in {"1", "true", "yes"}:
                sample = _latest_demo_sample(assigned)
                if sample:
                    rows[0]["30-day usage (kL)"] = round(float(sample["volume_l"]) / 1000.0 * 6.0, 3)
            own_usage = float(rows[0].get("30-day usage (kL)", 0.0) or 0.0)
            bill, own_slabs = billing.compute_bill(own_usage)
            rows[0]["Bill (Rs)"] = f"{bill:.2f}" if not rows[0].get("Provisional (Rs)") else "On hold"
            if rows[0].get("Provisional (Rs)"):
                rows[0]["Provisional (Rs)"] = f"{billing.compute_bill(own_usage)[0]:.2f}"
            slabs, live_kl = own_slabs, own_usage
            nrw = {"supplied_l": own_usage * 1000, "metered_l": own_usage * 1000, "gap_l": 0.0, "gap_pct": 0.0}
    return {
        "slabs": [{"label": x["Slab"], "usage_kl": x["Usage (kL)"], "rate": x["Rate (Rs/kL)"], "amount": x["Amount (Rs)"]} for x in slabs],
        "fixed_charge": billing.FIXED, "live_usage_kl": round(live_kl, 3),
        "live_bill_inr": bill, "nrw": nrw,
        "held_count": len(held), "rows": rows,
        "note": "Illustrative tariff and synthetic zone supply. Not an actual utility tariff or audited NRW figure.",
    }


@app.get("/api/intelligence/benchmark")
def intelligence_benchmark(user: dict = Depends(require_admin)):
    catalog = intelligence_model_catalog()
    if not catalog.get("ready"):
        raise HTTPException(status_code=503, detail=catalog.get("message", "LeakDB benchmark models are not available."))
    return catalog


@app.post("/api/intelligence/predict")
def intelligence_prediction(body: LeakPredictionRequest, user: dict = Depends(require_admin)):
    try:
        return intelligence_predict(body.model_dump())
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@app.get("/api/intelligence/live-flow")
def intelligence_live_flow(user: dict = Depends(require_admin)):
    valid, _ = _live_frames()
    return monitor_live_flow(valid)


@app.get("/api/intelligence/matrix-profile")
def intelligence_matrix_profile(window: int = Query(12, ge=4, le=48), user: dict = Depends(require_admin)):
    valid, _ = _live_frames()
    return matrix_profile(valid, window=window)


@app.get("/api/system")
def system_status(user: dict = Depends(require_admin)):
    valid, rejected = _live_frames()
    live = _live_status(valid, rejected)
    bridge = live["bridge"]
    return {
        "bridge": bridge, "online": live["online"],
        "last_packet_age_seconds": live["heartbeat_age"],
        "accepted": live["accepted"], "rejected": live["rejected"],
        "mode": live["mode"], "port": int(os.getenv("PORT", "8000")),
        "pulses_per_litre": PULSES_PER_LITRE,
        "hotspot_checklist": [
            "Connect the laptop and ESP32 to the same 2.4 GHz hotspot.",
            "Set SERVER_IP to this laptop's hotspot IP in the ESP32 firmware.",
            "Allow inbound TCP port 8000 in Windows Firewall.",
            "Keep the laptop awake and the phone hotspot powered during the demo.",
        ],
    }


@app.post("/api/calibration")
def calibration(body: CalibrationRequest, user: dict = Depends(require_admin)):
    suggested = body.measured_pulses / body.known_litres
    return {
        "known_litres": body.known_litres, "measured_pulses": body.measured_pulses,
        "current_pulses_per_litre": PULSES_PER_LITRE,
        "suggested_pulses_per_litre": round(suggested, 2),
        "difference_pct": round((suggested / PULSES_PER_LITRE - 1) * 100, 2),
        "note": "This is a suggestion only. Update PULSES_PER_LITRE in firmware and re-upload manually.",
    }


@app.post("/api/attacks/{kind}")
def trigger_attack(kind: str, user: dict = Depends(require_admin)):
    try:
        result = gateway.make_attack(kind)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    return {"attack": kind, "result": result, "rejected_count": len(live_data.read("rejected.csv"))}


@app.post("/api/demo/reset")
def reset_demo(user: dict = Depends(require_admin)):
    gateway.reset_logs()
    return {"ok": True, "message": "Session logs cleared. Anti-replay sequence guard remains active."}


@app.get("/api/export/bills.csv")
def export_bills(scenario: str = "Normal", user: dict = Depends(get_user)):
    data = billing_data(scenario=scenario, user=user)
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["Meter", "Zone", "30-day usage (kL)", "Bill (Rs)", "Provisional (Rs)", "Status"])
    for row in data["rows"]:
        writer.writerow([row.get("Meter"), row.get("Zone"), row.get("30-day usage (kL)"), row.get("Bill (Rs)"), row.get("Provisional (Rs)"), row.get("Status")])
    return StreamingResponse(iter([out.getvalue()]), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=jalsatya_bills.csv"})


@app.get("/api/export/session.csv")
def export_session(user: dict = Depends(get_user)):
    valid, rejected = _live_frames()
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["record_type", "received", "meter_id", "seq", "flow_lpm", "total_l", "reason"])
    accepted_rows = valid.to_dict("records")
    rejected_rows = rejected.to_dict("records")
    if user.get("role") == "customer":
        assigned = str(user.get("meter") or "")
        accepted_rows = [row for row in accepted_rows if str(row.get("meter_id")) == assigned]
        rejected_rows = []
        if assigned != "LIVE-01" and os.getenv("JALSATYA_SIMULATE", "0").lower() in {"1", "true", "yes"}:
            accepted_rows = [
                {
                    "received": sample.get("timestamp"),
                    "meter_id": assigned,
                    "seq": sample.get("seq"),
                    "flow_lpm": sample.get("flow_lpm"),
                    "total_l": sample.get("volume_l"),
                    "reason": "",
                }
                for sample in _demo_history(assigned, 100)
            ]
    for row in accepted_rows:
        writer.writerow(["accepted", row.get("received"), row.get("meter_id"), row.get("seq"), row.get("flow_lpm"), row.get("total_l"), ""])
    for row in rejected_rows:
        writer.writerow(["rejected", row.get("received"), "", "", "", "", row.get("reason")])
    return StreamingResponse(iter([out.getvalue()]), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=jalsatya_session_logs.csv"})


@app.post("/reading")
async def receive_device_packet(payload: dict, x_jalsatya_feed: str | None = Header(default=None)):
    """ESP32 endpoint. Keeps the existing firmware path /reading and port 8000."""
    result = gateway.process(payload)
    if x_jalsatya_feed:
        gateway.write_status(mode="Test Feed", last_result=result["status"])
    elif os.getenv("JALSATYA_SIMULATE", "0").lower() not in {"1", "true", "yes"}:
        gateway.write_status(mode="HTTP Live", last_result=result["status"])
    # Keep HTTP 200 for rejected payloads so the ESP32 doesn't mistake a security rejection
    # for a network outage; the response body reports whether it was accepted.
    return JSONResponse(result, status_code=200)


@app.get("/reading")
def gateway_health():
    return {"ok": True, "service": "JalSatya signed device gateway"}


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the JalSatya web portal and ESP32 gateway")
    parser.add_argument("--simulate", action="store_true", help="Generate signed LIVE-01 packets without an ESP32")
    parser.add_argument("--host", default="0.0.0.0", help="Bind host (default: all network interfaces)")
    parser.add_argument("--port", type=int, default=int(os.getenv("PORT", "8000")), help="Web and ESP32 receiver port")
    args = parser.parse_args()
    if args.simulate:
        os.environ["JALSATYA_SIMULATE"] = "1"
    os.environ["PORT"] = str(args.port)
    gateway.write_status(mode="Simulated" if args.simulate else "HTTP Live", port=args.port, last_packet=None)
    import uvicorn
    uvicorn.run(app, host=args.host, port=args.port, log_level="info")


if __name__ == "__main__":
    main()
