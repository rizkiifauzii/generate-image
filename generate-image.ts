import { skill } from 'opencode';
import fs from 'fs';
import path from 'path';

/**
 * OpenCode entry: generate images from text via the qwen-image API.
 */

async function generateImage(params: {
  prompt: string;
  style: string;
  width: number;
  height: number;
  count: number;
}, outputPath: string) {
  // Get the API key from environment
  const apiKey = process.env.API_KEY_GATEWAY || process.env.IMAGE_API_KEY;
  if (!apiKey) {
    throw new Error('Missing API_KEY_GATEWAY or IMAGE_API_KEY environment variable');
  }

  // Define the API endpoint
  const apiUrl = process.env.IMAGE_API_URL || 'http://SERVER_ADDR:30000/v1/images/generations';
  const model = process.env.IMAGE_API_MODEL || 'qwen-image';
  const size = `${params.width}x${params.height}`;

  // Prepare the request body
  const requestBody = {
    model: model,
    prompt: params.prompt,
    size: size,
    n: params.count
  };

  // Make the API request with timeout handling
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 minute timeout
  
  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    
    // Process the response to save the image
    if (data.data && Array.isArray(data.data) && data.data.length > 0) {
      const imageData = data.data[0];
      
      // Create output directory if it doesn't exist
      const outputDir = path.dirname(outputPath);
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }
      
      // Handle different response formats
      if (imageData.b64_json) {
        // Save as base64 encoded image
        const imageBuffer = Buffer.from(imageData.b64_json, 'base64');
        fs.writeFileSync(outputPath, imageBuffer);
      } else if (imageData.url) {
        // Download image from URL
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
        outputPath: outputPath
      };
    } else {
      throw new Error('No image data received from API');
    }
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

export default skill({
  name: 'generate-image',
  description: 'Generate images from text descriptions using Qwen image generation API',

  async execute(context) {
    const { prompt, style, width, height, count = 1, outputPath } = context;

    // Validate input
    if (!prompt || typeof prompt !== 'string') {
      throw new Error('A valid text prompt is required for image generation');
    }

    if (!outputPath || typeof outputPath !== 'string') {
      throw new Error('An output path is required for saving the generated image');
    }

    // Prepare generation parameters
    const generationParams = {
      prompt,
      style: style || 'natural',
      width: width || 512,
      height: height || 512,
      count: Math.min(count, 4), // Limit to 4 images per request
    };

    try {
      // Call the image generation API
      const result = await generateImage(generationParams, outputPath);
      
      return {
        success: true,
        message: result.message,
        outputPath: result.outputPath,
        prompt: generationParams.prompt,
        parameters: generationParams
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        prompt: generationParams.prompt
      };
    }
  }
});