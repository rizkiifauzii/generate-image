---
name: generate-image
description: Generate images via the qwen-image API from text and optional user reference photos/footage stills. Use whenever the user asks for an image, photo, illustration, or wants a new image based on attached/reference images.
triggers:
  - image
  - photo
  - illustration
  - generate image
  - reference image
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

## Reference images (image-to-image) — REQUIRED when the user supplies photos

If the user wants their face, person, product, outfit, or footage still used as the subject, you **MUST** pass `--ref`. A text prompt like “use the user’s face” without `--ref` does **not** use their photo.

**Hard rules**
- If the user attached or named reference image(s), do **not** run text-only generation.
- Never claim the result matches the user’s face/photo unless every intended reference was passed with `--ref` and the command succeeded.
- Do **not** rely on the chat model “seeing” the attachment (many OpenHands models reject multimodal input). Treat references as **files on disk**.
- If OpenHands says the model does not support image understanding: still proceed via file path — find the uploaded file in the workspace (often listed as a new file), or ask the user for a workspace path like `refs/face.jpg`, then use `--ref`.

**Ask the user first (same idea as asking for an API key)**
If the user wants a face/person/product likeness (or says “pakai fotoku / footage saya”) but there is **no** usable file path yet:
1. **Stop** — do not generate yet.
2. Open the upload surface: call `canvas_ui_control` with `command="open_tab"` and `tab="files"` (OpenHands has **no** `request_file` card like `request_secret`).
3. Ask with concrete UI steps in your `finish` message — not only “please upload”:
   - “Add your face photo now: click **+** on the chat composer → pick the image → turn on **Upload as file** (so it lands in the workspace) → send `uploaded`. Or drag it into the **Files** panel on the right as `refs/face.jpg`.”
   - If several shots are needed, ask for each (face, outfit, product) the same way.
4. Prefer **Upload as file** / Files-panel path over vision image-attach when the model is not multimodal.
5. After they reply, search the workspace for new images, copy into `refs/` if needed, then run with `--ref`.
6. Only if they explicitly say “no reference / text only” may you generate without `--ref` — and you must state that likeness is not guaranteed.

Missing `API_KEY_GATEWAY` → `request_secret` (inline credential card).  
Missing face footage → open Files tab + guide composer **Upload as file** / path (no native upload-request tool).

**Workflow**
1. Confirm references are on disk (ask/upload if missing).
2. `mkdir -p output refs`
3. Copy/move each user image into `refs/` (keep original extension).
4. Run the CLI with one `--ref` per file. Order = **Image 1**, **Image 2**, …
5. Build an **identity-first** English prompt (critical on `qwen-image`, which is weak at face lock).
6. **Spell out which parts of each ref to use** (and what to ignore). Do not leave this implied.

   Use explicit keep / change language, for example:
   - From Image 1 **USE**: face identity, skin tone, facial structure, eyes, nose, mouth.
   - From Image 1 **KEEP if desired**: hair length/style, facial hair, glasses.
   - From Image 1 **DO NOT copy**: outfit, background, pose, camera angle (unless the user asked for those).
   - Then state the new outfit / pose / scene clearly.

   Bad (too vague): `Use the user's face as the main subject…`  
   Good: `From Image 1 use ONLY the face identity (same person). Do not copy Image 1 clothing or background. New scene: …`

```bash
mkdir -p output refs
# Example after saving the user's photo to refs/face.jpg:
python ~/.agents/skills/generate-image/generate_image.py \
  "From Image 1 use ONLY the exact facial identity: same face, same person, same skin tone; do not invent a different person. Keep short dark hair matching Image 1. Do NOT copy Image 1 outfit, pose, or white background. New look: slim build, tailored black blazer, warm orange-red studio gradient, dramatic side light, confident editorial pose with one hand near head, 85mm look" \
  output/name.png \
  --ref refs/face.jpg
```

Multiple refs:

```bash
python ~/.agents/skills/generate-image/generate_image.py \
  "From Image 1 use ONLY face identity (same person). From Image 2 use ONLY the jacket. Do not copy backgrounds from either image. New scene: golden-hour street photo" \
  output/name.png \
  --ref refs/person.jpg \
  --ref refs/jacket.png
```

Default max references: 3 (`IMAGE_API_MAX_REFS` or `--max-refs`). Requires a gateway/model that accepts the OpenAI-compatible `image` field on `/v1/images/generations`. If the API rejects `image`, tell the user clearly — do not silently fall back to text-only and pretend the photo was used. On this gateway, `qwen-image` is the image model; identity may still be imperfect — say so if the user expected perfect likeness.

Prerequisites:
- `API_KEY_GATEWAY` (or `IMAGE_API_KEY`) must be set as a Bearer token for the qwen-image endpoint.
- Optional: `IMAGE_API_URL`, `IMAGE_API_MODEL`, `IMAGE_API_SIZE`, `IMAGE_API_MAX_REFS`.

Rules:
- Write a descriptive prompt: subject, style, lighting, mood.
- Strip Midjourney-only flags like `--ar`, `--style raw`, `--q` from the API prompt (or map aspect into size if needed); they are not qwen-image parameters.
- For multiple outputs, run the command again with different output filenames.
- After success, report the saved filename **and** whether `--ref` was used (list the ref paths).
- In OpenHands Agent Canvas, after the file is saved, open the image in the **right-side preview panel** (not inside the chat bubble):
  1. Call `canvas_ui_control` with `command="show_preview"` and `path` set to the saved PNG (workspace-relative), e.g. `output/barn_owl_dusk.png`.
  2. Optionally also `canvas_ui_control` with `command="open_tab"` and `tab="files"` if the panel is hidden.
  3. Then call `finish` with a non-empty `message` that names the saved file, the `--ref` files used (if any), and tells the user to look at the **Files / preview panel on the right**.
- Never call `finish` with `{}` or omit `message` (that fails validation).
  Example: `finish({ "message": "Saved output/name.png using --ref refs/face.jpg — open the right-side preview panel." })`
- Do not claim the image appears inline in chat; thumbnails in chat are only for uploaded/attached images.

Install paths (see `README.md` for full steps):
- OpenCode: `~/.config/opencode/skills/generate-image/` or `.opencode/skills/generate-image/`
- OpenHands: `~/.agents/skills/generate-image/` or `.agents/skills/generate-image/`

Programmatic OpenCode callers can use `generate-image.ts` via `skill.json` instead of this CLI.
