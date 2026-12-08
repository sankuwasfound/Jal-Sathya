"""Integrated signed-device gateway for the JalSatya web server.

The website/API and ESP32 receiver now share one HTTP service on port 8000.
The ESP32 POSTs to /reading; the same process validates signatures and sequence numbers.
"""
from __future__ import annotations

import csv
import hashlib
import hmac
import json
import os
import random
import threading
import time
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
LIVE = HERE / "live"
VALID = LIVE / "valid.csv"
REJECTED = LIVE / "rejected.csv"
META = LIVE / "bridge_status.json"
KEYS = {"LIVE-01": b"jalsatya-demo-key-change-me"}  # demo key; replace with device-secure key storage in production
VALID_COLS = ["received", "meter_id", "seq", "ts", "flow_lpm", "total_l", "sig"]


def packet_body(m: dict[str, Any]) -> str:
    return f"{m['meter_id']}|{int(m['seq'])}|{int(m['ts'])}|{float(m['flow_lpm']):.2f}|{float(m['total_l']):.2f}"


def sign_packet(m: dict[str, Any], key: bytes) -> str:
    return hmac.new(key, packet_body(m).encode(), hashlib.sha256).hexdigest()


class DeviceGateway:
    def __init__(self) -> None:
        self.last_sequence: dict[str, int] = {}
        self.lock = threading.RLock()
        LIVE.mkdir(parents=True, exist_ok=True)
        self.write_status(mode="HTTP integrated", port=int(os.getenv("PORT", "8000")), last_packet=None)

    def write_status(self, **updates: Any) -> None:
        LIVE.mkdir(parents=True, exist_ok=True)
        previous = {}
        try:
            previous = json.loads(META.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            pass
        state = {"mode": "HTTP integrated", "port": int(os.getenv("PORT", "8000")), **previous, **updates}
        state["updated"] = time.time()
        tmp = META.with_suffix(".tmp")
        tmp.write_text(json.dumps(state), encoding="utf-8")
        os.replace(tmp, META)

    @staticmethod
    def _append(path: Path, columns: list[str], values: list[Any]) -> None:
        LIVE.mkdir(parents=True, exist_ok=True)
        with path.open("a", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            if path.stat().st_size == 0:
                w.writerow(columns)
            w.writerow(values)

    def process(self, message: dict[str, Any] | str) -> dict[str, Any]:
        received = time.strftime("%Y-%m-%d %H:%M:%S")
        raw = message if isinstance(message, str) else json.dumps(message, separators=(",", ":"))
        try:
            m = json.loads(raw) if isinstance(raw, str) else message
            for key in VALID_COLS[1:]:
                if key not in m:
                    raise ValueError("missing " + key)
            if not isinstance(m["meter_id"], str) or not m["meter_id"]:
                raise ValueError("invalid meter id")
            int(m["seq"]); int(m["ts"]); float(m["flow_lpm"]); float(m["total_l"])
        except Exception as exc:
            m, reason = {}, f"malformed message ({exc})"
        else:
            with self.lock:
                key = KEYS.get(m["meter_id"])
                if key is None:
                    reason = "unknown meter"
                else:
                    try:
                        valid_signature = hmac.compare_digest(sign_packet(m, key), str(m["sig"]))
                    except Exception:
                        valid_signature = False
                    if not valid_signature:
                        reason = "bad signature"
                    elif int(m["seq"]) <= self.last_sequence.get(m["meter_id"], -1):
                        reason = "replayed sequence"
                    else:
                        self.last_sequence[m["meter_id"]] = int(m["seq"])
                        reason = ""
        with self.lock:
            if reason:
                self._append(REJECTED, ["received", "reason", "raw"], [received, reason, raw[:2000]])
                self.write_status(last_packet=time.time(), last_result="rejected", last_reason=reason)
                return {"status": "rejected", "reason": reason, "meter_id": m.get("meter_id", "—")}
            self._append(VALID, VALID_COLS, [received] + [m[k] for k in VALID_COLS[1:]])
            self.write_status(last_packet=time.time(), last_result="accepted", last_reason=None)
            return {"status": "accepted", "meter_id": m["meter_id"], "seq": int(m["seq"])}

    def make_attack(self, kind: str) -> dict[str, Any]:
        """Generate a demo tamper/replay/forge packet and pass it through the same gate.

        Hold the gateway lock while reading the last accepted packet and submitting
        the test packet. This prevents the live simulator from advancing the
        anti-replay sequence between fixture creation and validation.
        """
        if kind not in {"tamper", "replay", "forge"}:
            raise ValueError("Attack type must be tamper, replay, or forge")
        with self.lock:
            rows = []
            if VALID.exists():
                with VALID.open(newline="", encoding="utf-8") as f:
                    rows = list(csv.DictReader(f))
            if not rows:
                raise RuntimeError("No accepted LIVE-01 packet yet. Start simulation or connect the ESP32 first.")
            last = rows[-1]
            packet = {k: last[k] for k in ("meter_id", "seq", "ts", "flow_lpm", "total_l", "sig")}
            if kind == "tamper":
                packet["total_l"] = f"{float(packet['total_l']) + 50:.2f}"
                packet["seq"] = str(int(packet["seq"]) + 1)
            elif kind == "forge":
                packet.update(meter_id="LIVE-99", sig="0" * 64)
            # Replay deliberately reuses the exact previous signed packet and sequence.
            return self.process(packet)

    def reset_logs(self) -> None:
        """Clear the demo's CSV session logs while retaining the anti-replay sequence guard."""
        with self.lock:
            for path in (VALID, REJECTED):
                try:
                    path.unlink(missing_ok=True)
                except OSError:
                    pass
            self.write_status(last_packet=None, last_result="reset", last_reason=None)


gateway = DeviceGateway()


def simulated_device(stop_event: threading.Event) -> None:
    """Generate signed local readings for a demo when --simulate is supplied."""
    seq, total, phase = 0, 0.0, 0
    while not stop_event.is_set():
        time.sleep(2)
        seq += 1
        phase = (phase + 2) % 20
        flow = round(max(0.0, random.gauss(6.0, 0.4)), 2) if phase < 8 else 0.0
        total += flow * 2 / 60
        packet = {
            "meter_id": "LIVE-01", "seq": seq, "ts": int(time.time()),
            "flow_lpm": flow, "total_l": round(total, 2),
        }
        packet["sig"] = sign_packet(packet, KEYS["LIVE-01"])
        gateway.process(packet)
