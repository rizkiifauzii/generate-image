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

This skill is **not** a native tool. Do **not** call a tool named `generate-image` (that fails with "Tool not found"). Load this skill via `invoke_skill` / triggers, then run the CLI with `terminal`.

Run from the **workspace** directory (do not `cd` into the skill folder). Always use the absolute script path and a workspace-relative output path:

```bash
mkdir -p output
python ~/.agents/skills/generate-image/generate_image.py "<detailed English prompt>" output/name.png
```

Prerequisites:
- `API_KEY_GATEWAY` (or `IMAGE_API_KEY`) must be set as a Bearer token for the qwen-image endpoint.
- Optional: `IMAGE_API_URL`, `IMAGE_API_MODEL`, `IMAGE_API_SIZE`.

Rules:
- Write a descriptive prompt: subject, style, lighting, mood.
- For multiple images, run the command again with different output filenames.
- After success, report the saved filename.
- In OpenHands Agent Canvas, after the file is saved, open the image in the **right-side preview panel** (not inside the chat bubble):
  1. Call `canvas_ui_control` with `command="show_preview"` and `path` set to the saved PNG (workspace-relative), e.g. `output/barn_owl_dusk.png`.
  2. Optionally also `canvas_ui_control` with `command="open_tab"` and `tab="files"` if the panel is hidden.
  3. Then call `finish` with a non-empty `message` that names the saved file and tells the user to look at the **Files / preview panel on the right** (Agent Canvas does not embed terminal-generated PNGs as chat thumbnails).
- Never call `finish` with `{}` or omit `message` (that fails validation).
  Example: `finish({ "message": "Saved image to output/barn_owl_dusk.png — open the right-side preview panel to view it." })`
- Do not claim the image appears inline in chat; thumbnails in chat are only for uploaded/attached images.

Install paths (see `README.md` for full steps):
- OpenCode: `~/.config/opencode/skills/generate-image/` or `.opencode/skills/generate-image/`
- OpenHands: `~/.agents/skills/generate-image/` or `.agents/skills/generate-image/`

Programmatic OpenCode callers can use `generate-image.ts` via `skill.json` instead of this CLI.
