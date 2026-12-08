"""Run an in-process JalSatya V18 API, access-control and simulator smoke test.

Usage: python self_test.py
"""
from __future__ import annotations

import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
os.environ["JALSATYA_SIMULATE"] = "1"

from fastapi.testclient import TestClient  # noqa: E402
import server  # noqa: E402


def login(client, phone: str, password: str) -> dict:
    response = client.post(
        "/api/auth/login",
        json={"phone": phone, "secret": password, "method": "password"},
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['token']}"}


def main() -> int:
    assert server.app.version == "18.0.0"
    assert len(list((ROOT / "intelligence" / "models").glob("*.joblib"))) == 7
    assert (ROOT / "datasets" / "leakdb.csv").exists()

    customer_accounts = [
        ("9000000001", "M-001"),
        ("9000000002", "M-008"),
        ("9000000003", "M-014"),
        ("9000000004", "M-019"),
        ("9000000005", "M-027"),
        ("9000000006", "M-033"),
        ("9000000007", "M-041"),
        ("9000000008", "M-048"),
    ]

    with TestClient(server.app) as client:
        root_page = client.get("/")
        assert root_page.status_code == 200
        assert "case-intro" in root_page.text
        assert client.get("/api/health").json()["version"] == "18.0.0"

        admin_headers = login(client, "9999900000", "admin123")

        # Admin receives the complete illustrative network.
        dashboard = client.get("/api/dashboard", headers=admin_headers)
        assert dashboard.status_code == 200, dashboard.text
        admin_data = dashboard.json()
        assert len(admin_data["meters"]) == 50
        assert len(admin_data["zones"]) == 5

        # Signed LIVE-01 simulator must have delivered at least one packet.
        deadline = time.time() + 10
        status = {}
        while time.time() < deadline:
            response = client.get("/api/system", headers=admin_headers)
            assert response.status_code == 200, response.text
            status = response.json()
            if status.get("accepted", 0) > 0 and status.get("online"):
                break
            time.sleep(0.25)
        assert status.get("accepted", 0) > 0 and status.get("online"), status

        # Every demo customer can access one and only one meter.
        for phone, assigned_meter in customer_accounts:
            customer_headers = login(client, phone, "demo123")
            customer_response = client.get("/api/dashboard?zone=all&meter_id=", headers=customer_headers)
            assert customer_response.status_code == 200, customer_response.text
            customer_data = customer_response.json()
            visible = [row["meter_id"] for row in customer_data["meters"]]
            all_visible = [row["meter_id"] for row in customer_data["all_meters"]]
            assert visible == [assigned_meter], (phone, visible)
            assert all_visible == [assigned_meter], (phone, all_visible)
            assert customer_data["stats"]["network_meters"] == 1
            assert customer_data["stats"]["visible_meters"] == 1

            own_history = client.get(f"/api/history?meter_id={assigned_meter}&points=48", headers=customer_headers)
            assert own_history.status_code == 200, own_history.text
            other_meter = "M-002" if assigned_meter != "M-002" else "M-003"
            blocked_history = client.get(f"/api/history?meter_id={other_meter}", headers=customer_headers)
            assert blocked_history.status_code == 403, blocked_history.text
            blocked_dashboard = client.get(f"/api/dashboard?meter_id={other_meter}", headers=customer_headers)
            assert blocked_dashboard.status_code == 403, blocked_dashboard.text
            blocked_anomaly = client.get(f"/api/anomaly/{other_meter}", headers=customer_headers)
            assert blocked_anomaly.status_code == 403, blocked_anomaly.text

            bill_response = client.get("/api/billing", headers=customer_headers)
            assert bill_response.status_code == 200, bill_response.text
            bill_rows = bill_response.json()["rows"]
            assert len(bill_rows) == 1 and bill_rows[0]["Meter"] == assigned_meter, (phone, bill_rows)

            for forbidden in ("/api/security", "/api/system", "/api/intelligence/benchmark", "/api/intelligence/live-flow"):
                assert client.get(forbidden, headers=customer_headers).status_code == 403, forbidden
            assert client.post("/api/attacks/tamper", headers=customer_headers, json={}).status_code == 403
            assert client.post("/api/demo/reset", headers=customer_headers, json={}).status_code == 403
            assert client.post("/api/calibration", headers=customer_headers, json={
                "known_litres": 10, "measured_pulses": 4500
            }).status_code == 403

            session_export = client.get("/api/export/session.csv", headers=customer_headers)
            assert session_export.status_code == 200
            assert assigned_meter in session_export.text
            assert other_meter not in session_export.text

        # Legacy customer account is scoped to its authenticated ESP32 gateway only.
        live_customer = login(client, "9999911111", "demo123")
        live_customer_dash = client.get("/api/dashboard", headers=live_customer)
        assert live_customer_dash.status_code == 200, live_customer_dash.text
        live_customer_data = live_customer_dash.json()
        assert [row["meter_id"] for row in live_customer_data["meters"]] == ["LIVE-01"]
        assert live_customer_data["live_marker"]["pos"]
        live_customer_history = client.get("/api/history?meter_id=LIVE-01", headers=live_customer)
        assert live_customer_history.status_code == 200

        # Synthetic meter readings update over time, independently of the signed LIVE-01 gateway.
        c1 = login(client, "9000000001", "demo123")
        before = client.get("/api/history?meter_id=M-001&points=48", headers=c1).json()
        time.sleep(3.35)
        after = client.get("/api/history?meter_id=M-001&points=48", headers=c1).json()
        assert before["volume"][-1] < after["volume"][-1], (before["volume"][-1], after["volume"][-1])
        assert before["labels"][-1] != after["labels"][-1], (before["labels"][-1], after["labels"][-1])

        # New supervised models can all load and return LeakDB predictions.
        prediction_payload = {
            "AvgDemand_PercentDiff": 4.0,
            "AvgPressure_PercentDiff": -2.0,
            "Link1_PercentDiff": 1.5,
            "Link2_PercentDiff": -3.0,
            "Link3_PercentDiff": 0.0,
            "Link4_PercentDiff": 0.0,
        }
        benchmark = client.get("/api/intelligence/benchmark", headers=admin_headers)
        assert benchmark.status_code == 200, benchmark.text
        assert len(benchmark.json()["models"]) == 7
        for model in ("random_forest", "xgboost", "extra_trees", "hist_gradient_boosting"):
            response = client.post(
                "/api/intelligence/predict",
                headers=admin_headers,
                json={"model": model, **prediction_payload},
            )
            assert response.status_code == 200, (model, response.text)
            assert response.json()["model"] == model

        live_mon = client.get("/api/intelligence/live-flow", headers=admin_headers)
        matrix = client.get("/api/intelligence/matrix-profile", headers=admin_headers)
        assert live_mon.status_code == 200, live_mon.text
        assert matrix.status_code == 200, matrix.text
        import numpy as np
        import pandas as pd
        synthetic_monitor = server.monitor_live_flow(pd.DataFrame({
            "flow_lpm": [1.0 + 0.02 * np.sin(i / 4) for i in range(40)] + [1.8] * 12
        }))
        assert synthetic_monitor.get("ready")
        assert all(name in synthetic_monitor.get("method", "") for name in ("CUSUM", "EWMA", "Page-Hinkley", "robust Z-score"))

        # Stop the signed simulator before replay tests to avoid sequence races.
        server.SIMULATION_STOP.set()
        time.sleep(2.2)
        expected = {
            "tamper": "bad signature",
            "replay": "replayed sequence",
            "forge": "unknown meter",
        }
        for attack, reason in expected.items():
            response = client.post(f"/api/attacks/{attack}", headers=admin_headers, json={})
            assert response.status_code == 200, response.text
            result = response.json()["result"]
            assert result["status"] == "rejected" and result["reason"] == reason, (attack, result)

        security = client.get("/api/security", headers=admin_headers)
        assert security.status_code == 200 and security.json()["rejected_count"] >= 3

    terminal_menu = __import__("subprocess").run(
        [sys.executable, str(ROOT / "attack.py")],
        input="0\n", text=True, capture_output=True, timeout=10,
    )
    assert terminal_menu.returncode == 0 and "TERMINAL ATTACK LAB" in terminal_menu.stdout

    print("PASS — JalSatya V18 smoke test")
    print("  Admin dashboard: all 50 meters across five demo zones")
    print("  Customer isolation: eight synthetic accounts + LIVE-01 account are meter-scoped")
    print("  Cross-meter history/dashboard/anomaly/billing access: blocked")
    print("  Customer billing + exports: single-meter scoped")
    print("  Synthetic meter readings: updated on the 3-second simulator loop")
    print("  LeakDB: seven saved models; four supervised inference paths verified")
    print("  Live statistical monitors: CUSUM, EWMA, Page-Hinkley, Robust Z-Score")
    print("  Matrix Profile API: OK")
    print("  HMAC tamper / replay / forged-meter attacks: rejected")
    print("  Interactive python attack.py terminal menu: OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
