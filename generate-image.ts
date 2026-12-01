import { skill } from 'opencode';
import fs from 'fs';
import path from 'path';

/**
 * OpenCode entry: generate images from text via the qwen-image API.
 * Optional reference images enable image-to-image when the gateway supports `image`.
 */

const SUPPORTED_SUFFIXES = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.bmp',
  '.tif',
  '.tiff',
  '.webp',
  '.gif',
]);

function mimeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.bmp':
      return 'image/bmp';
    case '.tif':
    case '.tiff':
      return 'image/tiff';
    default:
      return 'image/png';
  }
}

function encodeReference(ref: string): string {
  if (
    ref.startsWith('http://') ||
    ref.startsWith('https://') ||
    ref.startsWith('data:')
  ) {
    return ref;
  }

  const resolved = path.resolve(ref);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Reference image not found: ${ref}`);
  }

  const ext = path.extname(resolved).toLowerCase();
  if (!SUPPORTED_SUFFIXES.has(ext)) {
    throw new Error(
      `Unsupported reference type ${ext} for ${ref}. Use jpg/jpeg/png/bmp/tif/tiff/webp/gif.`,
    );
  }

  const b64 = fs.readFileSync(resolved).toString('base64');
  return `data:${mimeFor(resolved)};base64,${b64}`;
}

async function generateImage(
  params: {
    prompt: string;
    style: string;
    width: number;
    height: number;
    count: number;
    references: string[];
  },
  outputPath: string,
) {
  const apiKey = process.env.API_KEY_GATEWAY || process.env.IMAGE_API_KEY;
  if (!apiKey) {
    throw new Error('Missing API_KEY_GATEWAY or IMAGE_API_KEY environment variable');
  }

  const apiUrl =
    process.env.IMAGE_API_URL || 'http://SERVER_ADDR:30000/v1/images/generations';
  const model = process.env.IMAGE_API_MODEL || 'qwen-image';
  const size = `${params.width}x${params.height}`;
  const maxRefs = Number(process.env.IMAGE_API_MAX_REFS || 3);

  if (params.references.length > maxRefs) {
    throw new Error(
      `Too many reference images (${params.references.length}); max is ${maxRefs}`,
    );
  }

  const encodedRefs = params.references.map(encodeReference);

  const requestBody: Record<string, unknown> = {
    model,
    prompt: params.prompt,
    size,
    n: params.count,
  };

  if (encodedRefs.length === 1) {
    requestBody.image = encodedRefs[0];
  } else if (encodedRefs.length > 1) {
    requestBody.image = encodedRefs;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 300000);

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(
        `API request failed with status ${response.status}: ${detail || response.statusText}`,
      );
    }

    const data = await response.json();

    if (data.data && Array.isArray(data.data) && data.data.length > 0) {
      const imageData = data.data[0];

      const outputDir = path.dirname(outputPath);
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      if (imageData.b64_json) {
        const imageBuffer = Buffer.from(imageData.b64_json, 'base64');
        fs.writeFileSync(outputPath, imageBuffer);
      } else if (imageData.url) {
        const imageResponse = await fetch(imageData.url);
        if (!imageResponse.ok) {
          throw new Error(`Failed to download image from URL: ${imageResponse.status}`);
        }
        const imageBuffer = await imageResponse.arrayBuffer();
        fs.writeFileSync(outputPath, Buffer.from(imageBuffer));
      } else {
        throw new Error('Unexpected response format from image generation API');
      }

      return {
        message: `Image saved successfully to ${outputPath}`,
        outputPath,
        referenceCount: encodedRefs.length,
      };
    }

    throw new Error('No image data received from API');
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

export default skill({
  name: 'generate-image',
  description:
    'Generate images from text (and optional reference images) using the qwen-image API',

  async execute(context) {
    const {
      prompt,
      style,
      width,
      height,
      count = 1,
      outputPath,
      references = [],
      refs = [],
    } = context;

    if (!prompt || typeof prompt !== 'string') {
      throw new Error('A valid text prompt is required for image generation');
    }

    if (!outputPath || typeof outputPath !== 'string') {
      throw new Error('An output path is required for saving the generated image');
    }

    const referenceList = [
      ...(Array.isArray(references) ? references : []),
      ...(Array.isArray(refs) ? refs : []),
    ].filter((value) => typeof value === 'string' && value.length > 0);

    const generationParams = {
      prompt,
      style: style || 'natural',
      width: width || 512,
      height: height || 512,
      count: Math.min(count, 4),
      references: referenceList,
    };

    try {
      const result = await generateImage(generationParams, outputPath);

      return {
        success: true,
        message: result.message,
        outputPath: result.outputPath,
        prompt: generationParams.prompt,
        referenceCount: result.referenceCount,
        parameters: generationParams,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        prompt: generationParams.prompt,
      };
    }
  },
});
