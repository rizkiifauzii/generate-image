#!/usr/bin/env python3
"""CLI entry: generate an image via the OpenAI-compatible qwen-image API."""

import base64
import os
import sys
from pathlib import Path

import requests

DEFAULT_URL = os.environ.get(
    "IMAGE_API_URL",
    "http://SERVER_ADDR:30000/v1/images/generations",
)
DEFAULT_MODEL = os.environ.get("IMAGE_API_MODEL", "qwen-image")
DEFAULT_SIZE = os.environ.get("IMAGE_API_SIZE", "1024x1024")


def main() -> int:
    if len(sys.argv) != 3:
        print(
            'Usage: python generate_image.py "<prompt>" output/name.png',
            file=sys.stderr,
        )
        return 2

    prompt, out_path = sys.argv[1], sys.argv[2]
    api_key = os.environ.get("API_KEY_GATEWAY") or os.environ.get("IMAGE_API_KEY")
    if not api_key:
        print(
            "Missing API_KEY_GATEWAY (or IMAGE_API_KEY) environment variable.",
            file=sys.stderr,
        )
        return 1

    out = Path(out_path)
    out.parent.mkdir(parents=True, exist_ok=True)

    response = requests.post(
        DEFAULT_URL,
        headers={"Authorization": f"Bearer {api_key}"},
        json={
            "model": DEFAULT_MODEL,
            "prompt": prompt,
            "size": DEFAULT_SIZE,
        },
        timeout=300,
    )
    response.raise_for_status()
    payload = response.json()["data"][0]

    if "b64_json" in payload:
        out.write_bytes(base64.b64decode(payload["b64_json"]))
    elif "url" in payload:
        image = requests.get(payload["url"], timeout=120)
        image.raise_for_status()
        out.write_bytes(image.content)
    else:
        print(f"Unexpected response keys: {payload.keys()}", file=sys.stderr)
        return 1

    print(f"Saved: {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
