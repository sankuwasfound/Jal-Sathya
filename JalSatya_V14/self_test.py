"""Run a local smoke test of the JalSatya API and signed-device demo flow.

Usage: python self_test.py
This uses an in-process test client; it does not start a listening web server.
"""
from __future__ import annotations

import os
import time

os.environ["JALSATYA_SIMULATE"] = "1"

from fastapi.testclient import TestClient  # noqa: E402
import server  # noqa: E402


def main() -> int:
    server.gateway.reset_logs()
    with TestClient(server.app) as client:
        root = client.get("/")
        assert root.status_code == 200 and 'id="language-toggle"' in root.text
        assert '/static/theme-v14.css' in root.text and '/static/ui-v14.js' in root.text
        assert 'workspace-nav-inner' in root.text and 'Water, <em>seen</em>' in root.text
        assert client.get("/static/portal.js").status_code == 200
        assert client.get("/static/portal.css").status_code == 200
        assert client.get("/static/theme-v14.css").status_code == 200
        assert client.get("/static/ui-v14.js").status_code == 200
        assert client.get("/assets/karnataka_logo.png").status_code == 200
        health = client.get("/api/health")
        assert health.status_code == 200 and health.json()["version"] == "14.0.0"

        login = client.post(
            "/api/auth/login",
            json={"phone": "9999900000", "secret": "admin123", "method": "password"},
        )
        assert login.status_code == 200, login.text
        headers = {"Authorization": f"Bearer {login.json()['token']}"}

        # Wait for the signed simulator packet instead of treating server startup as device health.
        deadline = time.time() + 10
        status = {}
        while time.time() < deadline:
            response = client.get("/api/system", headers=headers)
            assert response.status_code == 200, response.text
            status = response.json()
            if status["accepted"] > 0 and status["online"]:
                break
            time.sleep(0.25)
        assert status.get("accepted", 0) > 0 and status.get("online"), status

        dashboard = client.get("/api/dashboard", headers=headers)
        assert dashboard.status_code == 200, dashboard.text
        data = dashboard.json()
        assert len(data["meters"]) == 50, f"Expected 50 synthetic meters, got {len(data['meters'])}"
        assert len(data["zones"]) == 5, f"Expected five zones, got {len(data['zones'])}"
        assert data["live"]["online"], data["live"]

        history = client.get("/api/history?meter_id=M-001&points=48", headers=headers)
        assert history.status_code == 200 and len(history.json()["labels"]) == 48
        billing = client.get("/api/billing", headers=headers)
        assert billing.status_code == 200 and len(billing.json()["rows"]) >= 50

        benchmark = client.get("/api/intelligence/benchmark", headers=headers)
        assert benchmark.status_code == 200, benchmark.text
        assert len(benchmark.json()["models"]) == 5
        prediction = client.post("/api/intelligence/predict", headers=headers, json={
            "model": "xgboost",
            "AvgDemand_PercentDiff": 4.0,
            "AvgPressure_PercentDiff": -2.0,
            "Link1_PercentDiff": 1.5,
            "Link2_PercentDiff": -3.0,
            "Link3_PercentDiff": 0.0,
            "Link4_PercentDiff": 0.0,
        })
        assert prediction.status_code == 200, prediction.text
        assert prediction.json()["model"] == "xgboost"
        live_intelligence = client.get("/api/intelligence/live-flow", headers=headers)
        assert live_intelligence.status_code == 200, live_intelligence.text
        matrix_intelligence = client.get("/api/intelligence/matrix-profile", headers=headers)
        assert matrix_intelligence.status_code == 200, matrix_intelligence.text

        expected = {
            "tamper": "bad signature",
            "replay": "replayed sequence",
            "forge": "unknown meter",
        }
        for attack, reason in expected.items():
            response = client.post(f"/api/attacks/{attack}", headers=headers, json={})
            assert response.status_code == 200, response.text
            result = response.json()["result"]
            assert result["status"] == "rejected" and result["reason"] == reason, result

        security = client.get("/api/security", headers=headers)
        assert security.status_code == 200 and security.json()["rejected_count"] >= 3
        exported = client.get("/api/export/session.csv", headers=headers)
        assert exported.status_code == 200 and "record_type" in exported.text
        reset = client.post("/api/demo/reset", headers=headers, json={})
        assert reset.status_code == 200

        print("PASS — JalSatya V14 smoke test")
        print("  Website + V14 theme/navigation assets: OK")
        print(f"  Synthetic meter network: {len(data['meters'])} meters across {len(data['zones'])} zones")
        print(f"  Signed simulator: online ({status['accepted']} accepted packets)")
        print("  History + billing + CSV export: OK")
        print("  LeakDB benchmark + XGBoost inference + CUSUM/EWMA + Matrix Profile API: OK")
        print("  Tamper / replay / forge: all rejected with expected reasons")
        print("  Forensics + reset: OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
