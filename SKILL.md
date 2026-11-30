---
name: generate-image
description: Generate images via the qwen-image API. Use whenever the user asks for an image, photo, illustration, or similar visual.
triggers:
  - image
  - photo
  - illustration
  - generate image
  - gambar
  - foto
  - ilustrasi
---

# Generate Image

Do not draw images with PIL, matplotlib, or hand-written graphics code.

Run:

```bash
python ~/.agents/skills/generate-image/generate_image.py "<detailed English prompt>" output/name.png
```

Prerequisites:
- `API_KEY_GATEWAY` (or `IMAGE_API_KEY`) must be set as a Bearer token for the qwen-image endpoint.
- Optional: `IMAGE_API_URL`, `IMAGE_API_MODEL`, `IMAGE_API_SIZE`.

Rules:
- Write a descriptive prompt: subject, style, lighting, mood.
- For multiple images, run the command again with different output filenames.
- After success, report the saved filename.

Install paths (see `README.md` for full steps):
- OpenCode: `~/.config/opencode/skills/generate-image/` or `.opencode/skills/generate-image/`
- OpenHands: `~/.agents/skills/generate-image/` or `.agents/skills/generate-image/`

Programmatic OpenCode callers can use `generate-image.ts` via `skill.json` instead of this CLI.
