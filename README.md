# Generate Image Skill

Generate images from text prompts using an OpenAI-compatible **qwen-image** API. Optional **reference images** (photos / footage stills) enable image-to-image when the gateway accepts the `image` field.

This skill supports two runtimes:

| Runtime | Entry | Use when |
| --- | --- | --- |
| Agent skill (OpenHands / OpenCode) | `SKILL.md` + `generate_image.py` | Agent loads instructions and runs the CLI |
| OpenCode package (optional) | `generate-image.ts` via `skill.json` | Programmatic `skill('generate-image', …)` callers |

Both talk to the same API and share the same auth env vars.

## Install for OpenCode

OpenCode discovers skills from several locations ([docs](https://opencode.ai/docs/skills/)). A directory with `SKILL.md` is one skill; the ID is the folder name (`generate-image`).

### Global (recommended)

```bash
mkdir -p ~/.config/opencode/skills
cp -R /path/to/generate-image ~/.config/opencode/skills/generate-image
# ln -sfn /path/to/generate-image ~/.config/opencode/skills/generate-image

ls ~/.config/opencode/skills/generate-image/SKILL.md
ls ~/.config/opencode/skills/generate-image/generate_image.py
```

### Project-level

```bash
mkdir -p .opencode/skills
cp -R /path/to/generate-image .opencode/skills/generate-image

ls .opencode/skills/generate-image/SKILL.md
```

OpenCode also reads compatibility paths: `.agents/skills/`, `~/.agents/skills/`, `.claude/skills/`, and `~/.claude/skills/`. Project `.opencode/skills` wins over those when IDs collide.

### Via skills CLI

If this skill is published on GitHub:

```bash
# Project install → .agents/skills/ (OpenCode picks it up)
npx skills add rizkiifauzii/generate-image --skill generate-image -a opencode

# Global install → ~/.config/opencode/skills/
npx skills add rizkiifauzii/generate-image --skill generate-image -a opencode -g
```

### Via `opencode.json`

Point OpenCode at this folder (or a parent catalog) without copying:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "skills": [
    "/path/to/generate-image"
  ]
}
```

### After install

1. Ensure Python deps: `pip install requests`.
2. Set `API_KEY_GATEWAY` (or `IMAGE_API_KEY`) in the environment OpenCode inherits.
3. Restart OpenCode or run `/reload` if the skill does not appear.
4. Invoke with `@generate-image` or ask to generate an image; the agent follows `SKILL.md` and runs `generate_image.py`.

Optional: `skill.json` + `generate-image.ts` are for TypeScript/programmatic OpenCode callers (see [OpenCode (TypeScript)](#opencode-typescript) below).

## Install for OpenHands

OpenHands loads Agent Skills from `.agents/skills/<name>/SKILL.md` (project) or `~/.agents/skills/<name>/SKILL.md` (user). See the [OpenHands skills docs](https://docs.openhands.dev/overview/skills/adding).

### User-level (all conversations)

```bash
mkdir -p ~/.agents/skills
# Copy this folder (or symlink it)
cp -R /path/to/generate-image ~/.agents/skills/generate-image
# ln -sfn /path/to/generate-image ~/.agents/skills/generate-image

# Verify
ls ~/.agents/skills/generate-image/SKILL.md
ls ~/.agents/skills/generate-image/generate_image.py
```

### Project-level (this workspace only)

```bash
mkdir -p .agents/skills
cp -R /path/to/generate-image .agents/skills/generate-image

ls .agents/skills/generate-image/SKILL.md
```

### From GitHub (in an OpenHands chat)

If this skill is published on GitHub:

```text
/add-skill https://github.com/rizkiifauzii/generate-image
```

That installs into the conversation workspace under `.agents/skills/`. Private repos need `GITHUB_TOKEN`.

### After install

1. Ensure Python deps: `pip install requests` (or your env’s equivalent).
2. Set `API_KEY_GATEWAY` (or `IMAGE_API_KEY`) in the OpenHands / Agent Canvas secrets or environment.
3. **Start a new conversation** so the skills catalog reloads (or use **Customize → Skills** in Agent Canvas).
4. Trigger with words like `image`, `photo`, `gambar`, or ask to generate an image.

Project skills override user skills with the same name. Prefer `.agents/skills/` over legacy `.openhands/skills/`.

## Prerequisites

- `API_KEY_GATEWAY` or `IMAGE_API_KEY` — Bearer token for the image API
- Optional overrides:
  - `IMAGE_API_URL` (default: `http://SERVER_ADDR:30000/v1/images/generations`)
  - `IMAGE_API_MODEL` (default: `qwen-image`)
  - `IMAGE_API_SIZE` — Python CLI only (default: `1024x1024`)
  - `IMAGE_API_MAX_REFS` — max `--ref` / `references` count (default: `3`)
- Python 3 + `requests` for the CLI
- Node.js 16+ for the OpenCode skill

## Agent CLI (Python)

Text-only:

```bash
python generate_image.py "<detailed English prompt>" output/name.png
```

With reference images (image-to-image):

```bash
python generate_image.py \
  "Keep the person from Image 1, use the outfit from Image 2, golden-hour street photo" \
  output/name.png \
  --ref refs/person.jpg \
  --ref refs/outfit.png
```

`--ref` accepts a local path or `http(s)` / `data:` URL. Repeat for multiple references (order = Image 1, Image 2, …).

Example:

```bash
python generate_image.py "A majestic lion in the savannah at golden hour, photorealistic" output/lion.png
```

## OpenCode (TypeScript)

```typescript
const result = await skill('generate-image', {
  prompt: 'Keep the subject from Image 1 in a rainy neon city',
  style: 'realistic',
  width: 1024,
  height: 1024,
  count: 1,
  outputPath: 'output/cityscape.png',
  references: ['refs/person.jpg'],
});

console.log(result.message);
```

### Parameters

| Name | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `prompt` | string | yes | — | Text description of the image |
| `outputPath` | string | yes | — | Where to save the PNG |
| `references` / `refs` | string[] | no | `[]` | Local paths or URLs; sent as API `image` |
| `style` | string | no | `natural` | Passed through for callers; size/model drive the API |
| `width` | number | no | `512` | Combined with height as `WIDTHxHEIGHT` |
| `height` | number | no | `512` | Combined with width as `WIDTHxHEIGHT` |
| `count` | number | no | `1` | Capped at 4 |

## Prompting tips

- Prefer detailed English prompts: subject, style, lighting, atmosphere.
- With references, be explicit about **which parts** to take from each image: e.g. “From Image 1 use ONLY face identity; do NOT copy outfit/background. From Image 2 use ONLY the jacket.” Then describe the new scene. Vague “use the user’s face” is too weak for `qwen-image`.
- If the user supplies a face/photo/footage still, `--ref` is mandatory; never claim likeness from text-only generation.
- If likeness is requested but no file path exists yet, the agent should open the **Files** tab and ask you to use composer **+ → Upload as file** (or drop `refs/face.jpg` into Files) before generating. OpenHands has an inline `request_secret` card for API keys, but **no** equivalent upload card for photos.
- If the chat model rejects image attachments (“does not support image understanding”), save the file under `refs/` and pass `--ref` anyway — the image API does not need the chat model to see the photo.
- For several images, use different output paths (CLI) or raise `count` (OpenCode, max 4).
- Report the saved path(s) when generation finishes.
- In OpenHands, after save call `canvas_ui_control` with `command="show_preview"` and `path` set to the PNG, then end with `finish({ "message": "Saved image to <path>" })` — never an empty `finish()`.
- `show_preview` opens the **right-side Files/preview panel**, not an inline chat thumbnail. Chat thumbnails only appear for uploaded/attached images; a PNG written by the CLI will not render inside the message bubble.
- Reference mode needs a gateway that accepts the Qwen-style `image` field on `/v1/images/generations`. If the model rejects `image`, fall back to text-only or switch `IMAGE_API_MODEL` to an edit-capable variant.
