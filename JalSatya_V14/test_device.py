"""Send signed test packets to the integrated JalSatya HTTP receiver.
Usage: python test_device.py [laptop-hotspot-ip]
"""
import json, sys, time, urllib.request
from device_gateway import KEYS, sign_packet

ip = sys.argv[1] if len(sys.argv) > 1 else "127.0.0.1"
seq, total = 0, 0.0
while True:
    seq += 1
    flow = 6.0 if seq % 10 < 4 else 0.0
    total += flow * 2 / 60
    packet = {"meter_id": "LIVE-01", "seq": seq, "ts": int(time.time()), "flow_lpm": flow, "total_l": round(total, 2)}
    packet["sig"] = sign_packet(packet, KEYS["LIVE-01"])
    try:
        request = urllib.request.Request(f"http://{ip}:8000/reading", json.dumps(packet).encode(), headers={"Content-Type": "application/json", "X-JalSatya-Feed": "Test Feed"})
        print(urllib.request.urlopen(request, timeout=3).read().decode())
    except Exception as exc:
        print("cannot reach JalSatya receiver:", exc)
    time.sleep(2)
