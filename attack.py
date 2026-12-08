"""Terminal attack lab for JalSatya's authenticated ESP32 gateway.

Interactive:
    python attack.py

Direct commands:
    python attack.py tamper
    python attack.py replay
    python attack.py forge
"""
from __future__ import annotations

import argparse
import getpass
import json
import os
import urllib.error
import urllib.request


MODES = {
    "1": ("tamper", "Modify a signed packet after its HMAC is created"),
    "2": ("replay", "Resend a packet with an already accepted sequence number"),
    "3": ("forge", "Submit a packet using an unregistered meter identity"),
}


def run_attack(mode: str, base: str, phone: str, password: str) -> dict:
    base = base.rstrip("/")
    login = json.dumps({"phone": phone, "secret": password, "method": "password"}).encode()
    login_req = urllib.request.Request(
        base + "/api/auth/login",
        data=login,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(login_req, timeout=8) as response:
        session = json.loads(response.read().decode("utf-8"))
    token = session["token"]

    attack_req = urllib.request.Request(
        base + f"/api/attacks/{mode}",
        data=b"{}",
        method="POST",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(attack_req, timeout=8) as response:
        return json.loads(response.read().decode("utf-8"))


def print_result(mode: str, result: dict) -> None:
    decision = result.get("result", {})
    status = str(decision.get("status", "unknown")).upper()
    reason = decision.get("reason", "No rejection reason returned")
    print()
    print("=" * 58)
    print(f"Attack type : {mode.upper()}")
    print(f"Gateway     : {status}")
    print(f"Reason      : {reason}")
    print(f"Rejected    : {result.get('rejected_count', 'unknown')} packet(s) in this session")
    print("=" * 58)
    if status == "REJECTED":
        print("PASS — invalid packet was blocked before entering accepted meter records.")
    else:
        print("CHECK — the gateway did not report a rejection; inspect the server log.")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Send a controlled demo attack through JalSatya's real packet gateway."
    )
    parser.add_argument("mode", nargs="?", choices=["tamper", "replay", "forge"])
    parser.add_argument("--url", default=os.getenv("JALSATYA_URL", "http://127.0.0.1:8000"))
    parser.add_argument("--phone", default=os.getenv("JALSATYA_ADMIN_PHONE", "9999900000"))
    parser.add_argument("--password", default=os.getenv("JALSATYA_ADMIN_PASSWORD"))
    args = parser.parse_args()

    mode = args.mode
    if mode is None:
        print()
        print("JALSATYA · TERMINAL ATTACK LAB")
        print("-" * 36)
        print("1. Tamper packet   — change the payload without updating its signature")
        print("2. Replay packet   — resend an already accepted sequence")
        print("3. Forge meter     — use an unknown device identity")
        print("0. Exit")
        choice = input("\nSelect attack [1/2/3/0]: ").strip()
        if choice == "0":
            print("Attack lab closed.")
            return
        if choice not in MODES:
            raise SystemExit("Invalid choice. Run python attack.py and select 1, 2, or 3.")
        mode = MODES[choice][0]
        print(f"Selected: {mode.upper()} — {MODES[choice][1]}")

    phone = args.phone.strip()
    password = args.password
    if password is None:
        password = getpass.getpass("Admin password (demo default is admin123): ")
        if not password:
            password = "admin123"

    try:
        result = run_attack(mode, args.url, phone, password)
        print_result(mode, result)
    except urllib.error.HTTPError as exc:
        body = exc.read().decode(errors="replace")
        raise SystemExit(f"Server returned HTTP {exc.code}: {body}")
    except Exception as exc:
        raise SystemExit(
            f"Could not reach JalSatya at {args.url}. Start `python server.py --simulate` first. Details: {exc}"
        )


if __name__ == "__main__":
    main()
