const OpenAI = require('openai');

/**
 * Handles drawing/image generation using OpenAI DALL-E
 */
class DrawingHandler {
  constructor() {
    this.openai = null;
    this.initializeOpenAI();
  }

  initializeOpenAI() {
    if (process.env.OPENAI_API_KEY) {
      try {
        this.openai = new OpenAI({
          apiKey: process.env.OPENAI_API_KEY,
        });
        console.log('DrawingHandler: OpenAI initialized for DALL-E');
      } catch (error) {
        console.error('DrawingHandler: Failed to initialize OpenAI:', error);
      }
    } else {
      console.warn('DrawingHandler: OPENAI_API_KEY not found in environment');
    }
  }

  /**
   * Generate an image from a text description using DALL-E
   * @param {string} description - The description of the image to generate
   * @param {object} options - Generation options (size, quality, etc.)
   * @returns {Promise<{imageUrl: string, description: string}>}
   */
  async generateImage(description, options = {}) {
    if (!this.openai) {
      throw new Error('OpenAI API key not configured. Set OPENAI_API_KEY in .env');
    }

    if (!description || description.trim().length === 0) {
      throw new Error('Description is required');
    }

    try {
      const {
        size = '1024x1024',
        quality = 'standard',
        style = 'natural'
      } = options;

      console.log(`Generating image with DALL-E: "${description}"`);

      const response = await this.openai.images.generate({
        model: 'dall-e-3',
        prompt: description,
        n: 1,
        size: size,
        quality: quality,
        style: style,
        response_format: 'url'
      });

      const imageUrl = response.data[0].url;

      if (!imageUrl) {
        throw new Error('No image URL returned from DALL-E');
      }

      console.log(`Image generated successfully: ${imageUrl}`);

      return {
        imageUrl,
        description,
        size,
        quality,
        style,
        revisedPrompt: response.data[0].revised_prompt || description
      };
    } catch (error) {
      console.error('DALL-E generation error:', error);
      
      if (error.message && error.message.includes('content_policy_violation')) {
        throw new Error('The description violates content policy. Please try a different description.');
      }
      
      throw new Error(`Failed to generate image: ${error.message}`);
    }
  }

  /**
   * Check if a message contains drawing trigger words
   * @param {string} message - The message to check
   * @returns {boolean} - True if message contains drawing triggers
   */
  static hasDrawingTrigger(message) {
    if (!message) return false;
    
    const triggerWords = [
      'draw',
      'sketch',
      'paint',
      'create image',
      'generate picture',
      'make a picture',
      'make an image',
      'create a drawing',
      'generate an image',
      'draw me',
      'sketch me',
      'paint me'
    ];

    const messageLower = message.toLowerCase();
    return triggerWords.some(trigger => messageLower.includes(trigger));
  }

  /**
   * Extract drawing description from a message (removes trigger words)
   * @param {string} message - The full message
   * @returns {string} - The cleaned description
   */
  static extractDrawingDescription(message) {
    if (!message) return '';

    const triggerWords = [
      'draw',
      'sketch',
      'paint',
      'create image',
      'generate picture',
      'make a picture',
      'make an image',
      'create a drawing',
      'generate an image',
      'draw me',
      'sketch me',
      'paint me'
    ];

    let description = message.trim();

    // Remove trigger words (case insensitive)
    for (const trigger of triggerWords) {
      const regex = new RegExp(`\\b${trigger.replace(/\s+/g, '\\s+')}\\b`, 'gi');
      description = description.replace(regex, '').trim();
    }

    // Clean up extra whitespace
    description = description.replace(/\s+/g, ' ').trim();

    // If description is empty or too short, return original
    if (description.length < 3) {
      return message.trim();
    }

    return description;
  }
}

module.exports = { DrawingHandler };





