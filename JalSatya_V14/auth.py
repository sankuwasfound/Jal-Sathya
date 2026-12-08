"""Small demo authentication helpers independent of any UI framework."""
from __future__ import annotations
import base64, hashlib, hmac, json, os, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
AUDIT = HERE / "live" / "audit.csv"
SALT = b"jalsatya-demo-salt-change-before-production"
DEMO_OTP = "123456"
ACCOUNTS = {
    "9999900000": {"name": "Utility admin", "role": "admin", "password_hash": hashlib.pbkdf2_hmac("sha256", b"admin123", SALT, 50000).hex()},
    "9999911111": {"name": "Demo customer", "role": "customer", "meter": "LIVE-01", "password_hash": hashlib.pbkdf2_hmac("sha256", b"demo123", SALT, 50000).hex()},
}


def _secret() -> bytes:
    return os.getenv("JALSATYA_SECRET", "local-demo-secret-change-before-hosting").encode()


def audit(event: str, phone: str, role: str = "") -> None:
    AUDIT.parent.mkdir(parents=True, exist_ok=True)
    new = not AUDIT.exists()
    with AUDIT.open("a", encoding="utf-8") as f:
        if new:
            f.write("time,event,phone,role\n")
        f.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')},{event},{phone[:2]}******{phone[-2:]},{role}\n")


def verify(phone: str, secret: str, method: str) -> dict | None:
    account = ACCOUNTS.get(phone)
    if not account:
        return None
    if method == "otp":
        ok = hmac.compare_digest(secret, DEMO_OTP)
    else:
        candidate = hashlib.pbkdf2_hmac("sha256", secret.encode(), SALT, 50000).hex()
        ok = hmac.compare_digest(candidate, account["password_hash"])
    if not ok:
        audit("login_failed", phone)
        return None
    audit("login_ok", phone, account["role"])
    return {k: v for k, v in account.items() if k != "password_hash"} | {"phone": phone}


def create_token(user: dict) -> str:
    payload = {"sub": user["phone"], "role": user["role"], "exp": int(time.time()) + 8 * 3600}
    data = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode()).rstrip(b"=")
    sig = hmac.new(_secret(), data, hashlib.sha256).digest()
    return data.decode() + "." + base64.urlsafe_b64encode(sig).rstrip(b"=").decode()


def read_token(token: str | None) -> dict | None:
    if not token or "." not in token:
        return None
    try:
        body, signature = token.split(".", 1)
        expected = base64.urlsafe_b64encode(hmac.new(_secret(), body.encode(), hashlib.sha256).digest()).rstrip(b"=").decode()
        if not hmac.compare_digest(signature, expected):
            return None
        payload = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        if int(payload.get("exp", 0)) < time.time():
            return None
        phone = payload["sub"]
        account = ACCOUNTS[phone]
        return {k: v for k, v in account.items() if k != "password_hash"} | {"phone": phone}
    except Exception:
        return None
