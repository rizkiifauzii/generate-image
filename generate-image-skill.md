# Generate Image Skill

Create images from text descriptions through the qwen-image API.

## Capabilities

- Text-to-image generation (illustrations, photos, concepts)
- Image-to-image with one or more user reference photos / footage stills (`--ref` / `references`)
- Shared auth and endpoint with the Python CLI and OpenCode entry points
- Base64 or URL response handling when saving files

## When to use

- "Create an illustration of a futuristic cityscape at sunset"
- "Generate a realistic portrait of a medieval knight"
- "Produce an abstract piece with blue and orange tones"

## Input

Provide a clear prompt covering subject, style, mood, and important details.

## Output

A saved image file plus a short success message (and structured metadata from the OpenCode skill).

See [README.md](./README.md) for OpenCode and OpenHands install steps, CLI usage, and TypeScript usage.
