#!/usr/bin/env python3
"""Classroom QA only: send a simulated event to the local MQTT broker."""
import argparse
import json
import re
import socket
import struct
import time
import uuid
from pathlib import Path

def utf8(s):
    b = s.encode("utf-8")
    return struct.pack(">H", len(b)) + b

def packet(header, payload):
    n = len(payload)
    head = bytearray([header])
    while n >= 128:
        head.append((n % 128) | 128)
        n //= 128
    head.append(n)
    return bytes(head) + payload

def receive(sock, n):
    out = bytearray()
    while len(out) < n:
        chunk = sock.recv(n - len(out))
        if not chunk:
            raise ConnectionError("Broker closed the socket")
        out.extend(chunk)
    return bytes(out)

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("host", help="Classroom broker hostname or IPv4 (no scheme)")
    ap.add_argument("--port", type=int, default=1883)
    ap.add_argument("--room", default="mcu10")
    ap.add_argument("--group", default="g01")
    ap.add_argument("--photo", action="store_true")
    args = ap.parse_args()
    for tag in (args.room, args.group):
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,20}", tag):
            ap.error("Room and group must use 1–20 letters, digits, underscores or hyphens")
    root = f"iot10/{args.room}/{args.group}/alarm"
    uid = "qa-" + uuid.uuid4().hex[:12]
    photo = Path(__file__).with_name("test-card.jpg").read_bytes() if args.photo else b""
    data = json.dumps({"id": uid, "cm": 8.0, "photo": bool(photo)}).encode()
    with socket.create_connection((args.host, args.port), timeout=5) as sock:
        payload = utf8("MQTT") + b"\x04\x02\x00\x1e" + utf8(uid)
        sock.sendall(packet(0x10, payload))
        reply = receive(sock, 4)
        if reply != b"\x20\x02\x00\x00":
            raise ConnectionError("MQTT CONNACK rejected: " + reply.hex())
        sock.sendall(packet(0x30, utf8(root + "/event") + data))
        if photo:
            time.sleep(0.35)
            sock.sendall(packet(0x30, utf8(root + "/photo/" + uid) + photo))
        sock.sendall(b"\xe0\x00")
    print("Sent test event:", uid, root, f"{len(photo)} JPEG bytes")

if __name__ == "__main__":
    main()
