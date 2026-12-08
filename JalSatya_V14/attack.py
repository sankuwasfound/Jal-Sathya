"""Run an attack against the integrated JalSatya gateway.
Usage: python attack.py tamper|replay|forge [--url http://127.0.0.1:8000]
"""
import argparse
import json
import os
import urllib.error
import urllib.request


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["tamper", "replay", "forge"])
    parser.add_argument("--url", default=os.getenv("JALSATYA_URL", "http://127.0.0.1:8000"))
    parser.add_argument("--phone", default=os.getenv("JALSATYA_ADMIN_PHONE", "9999900000"))
    parser.add_argument("--password", default=os.getenv("JALSATYA_ADMIN_PASSWORD", "admin123"))
    args = parser.parse_args()
    base = args.url.rstrip("/")
    login = json.dumps({"phone": args.phone, "secret": args.password, "method": "password"}).encode()
    try:
        req = urllib.request.Request(base + "/api/auth/login", data=login, headers={"Content-Type": "application/json"})
        session = json.loads(urllib.request.urlopen(req, timeout=5).read().decode())
        token = session["token"]
        req = urllib.request.Request(base + f"/api/attacks/{args.mode}", data=b"{}", method="POST", headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
        result = json.loads(urllib.request.urlopen(req, timeout=5).read().decode())
        print(f"Sent {args.mode} attack. Gateway decision: {result['result']['status']} ({result['result'].get('reason', 'no rejection reason')}).")
    except urllib.error.HTTPError as exc:
        print(exc.read().decode(errors="ignore"))
        raise SystemExit(1)
    except Exception as exc:
        raise SystemExit(f"Could not reach JalSatya server at {base}: {exc}")


if __name__ == "__main__":
    main()
