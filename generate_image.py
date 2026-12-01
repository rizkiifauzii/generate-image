#!/usr/bin/env python3
"""CLI entry: generate an image via the OpenAI-compatible qwen-image API.

Supports text-to-image and optional reference images (image-to-image) by
passing one or more --ref paths/URLs. References are sent as the `image`
field (URL string or data URI; multiple refs as an array).
"""

from __future__ import annotations

import argparse
import base64
import mimetypes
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
DEFAULT_MAX_REFS = int(os.environ.get("IMAGE_API_MAX_REFS", "3"))

SUPPORTED_SUFFIXES = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff", ".webp", ".gif"}


def encode_reference(ref: str) -> str:
    """Return a public URL or a data URI for a local image file."""
    if ref.startswith(("http://", "https://", "data:")):
        return ref

    path = Path(ref).expanduser().resolve()
    if not path.is_file():
        raise FileNotFoundError(f"Reference image not found: {ref}")
    if path.suffix.lower() not in SUPPORTED_SUFFIXES:
        raise ValueError(
            f"Unsupported reference type {path.suffix!r} for {ref}. "
            f"Use one of: {', '.join(sorted(SUPPORTED_SUFFIXES))}"
        )

    mime, _ = mimetypes.guess_type(path.name)
    if not mime or not mime.startswith("image/"):
        mime = "image/png"

    encoded = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{encoded}"


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Generate an image with the qwen-image API (optional reference images).",
    )
    parser.add_argument("prompt", help="Detailed English text prompt")
    parser.add_argument("output", help="Output image path, e.g. output/name.png")
    parser.add_argument(
        "--ref",
        action="append",
        default=[],
        metavar="IMAGE",
        help="Reference image path or URL (repeatable). Order = Image 1, Image 2, …",
    )
    parser.add_argument(
        "--max-refs",
        type=int,
        default=DEFAULT_MAX_REFS,
        help=f"Maximum reference images (default: {DEFAULT_MAX_REFS})",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv if argv is not None else sys.argv[1:])

    api_key = os.environ.get("API_KEY_GATEWAY") or os.environ.get("IMAGE_API_KEY")
    if not api_key:
        print(
            "Missing API_KEY_GATEWAY (or IMAGE_API_KEY) environment variable.",
            file=sys.stderr,
        )
        return 1

    refs = args.ref or []
    if len(refs) > args.max_refs:
        print(
            f"Too many --ref values ({len(refs)}); max is {args.max_refs}.",
            file=sys.stderr,
        )
        return 2

    try:
        encoded_refs = [encode_reference(ref) for ref in refs]
    except (FileNotFoundError, ValueError) as exc:
        print(str(exc), file=sys.stderr)
        return 2

    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)

    body: dict = {
        "model": DEFAULT_MODEL,
        "prompt": args.prompt,
        "size": DEFAULT_SIZE,
    }
    if encoded_refs:
        # Single string for one ref; array for multiple (Qwen I2I convention).
        body["image"] = encoded_refs[0] if len(encoded_refs) == 1 else encoded_refs

    response = requests.post(
        DEFAULT_URL,
        headers={"Authorization": f"Bearer {api_key}"},
        json=body,
        timeout=300,
    )
    try:
        response.raise_for_status()
    except requests.HTTPError:
        detail = response.text[:1000] if response.text else response.reason
        print(f"API request failed ({response.status_code}): {detail}", file=sys.stderr)
        return 1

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

    if encoded_refs:
        print(f"Saved: {out} (with {len(encoded_refs)} reference image(s))")
    else:
        print(f"Saved: {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
