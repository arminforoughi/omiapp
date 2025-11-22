const fs = require('fs');
const path = require('path');

/**
 * Handles audio processing
 * Note: To enable full speech-to-text, you'll need to:
 * 1. Install a speech-to-text service (OpenAI Whisper API, Google Speech-to-Text, etc.)
 * 2. Add the necessary dependencies and API keys
 */
class AudioHandler {
  constructor() {
    this.maxRetries = 3;
    this.retryDelay = 1000; // Initial delay in ms
    this.timeout = 30000; // 30 seconds timeout
  }

  /**
   * Sleep utility for retry delays
   * @param {number} ms - Milliseconds to sleep
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Check if error is retryable
   * @param {Error} error - The error to check
   * @returns {boolean} - Whether the error is retryable
   */
  isRetryableError(error) {
    const retryableMessages = [
      'connection',
      'timeout',
      'network',
      'econnreset',
      'etimedout',
      'eai_again',
      'rate limit',
      '429',
      '503',
      '502',
      '500'
    ];
    
    const errorMessage = error.message?.toLowerCase() || '';
    const errorCode = error.code?.toLowerCase() || '';
    const statusCode = error.status || error.response?.status;
    
    return retryableMessages.some(msg => 
      errorMessage.includes(msg) || 
      errorCode.includes(msg) ||
      (statusCode && [429, 500, 502, 503].includes(statusCode))
    );
  }

  /**
   * Process audio file and convert to text with retry logic
   * @param {string} audioPath - Path to audio file
   * @param {object} options - Processing options (sample_rate, format, etc.)
   * @returns {Promise<{text: string, confidence: number}>}
   */
  async processAudio(audioPath, options = {}) {
    console.log(`Processing audio: ${audioPath}`);
    console.log(`Options:`, options);
    
    // Check if file exists
    if (!fs.existsSync(audioPath)) {
      throw new Error(`Audio file not found: ${audioPath}`);
    }
    
    const stats = fs.statSync(audioPath);
    console.log(`Audio file size: ${(stats.size / 1024).toFixed(2)} KB`);
    
    // Try OpenAI Whisper API if configured
    if (process.env.OPENAI_API_KEY) {
      const OpenAI = require('openai');
      const openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
        timeout: this.timeout,
        maxRetries: 0, // We'll handle retries manually
      });
      
      let lastError = null;
      
      // Retry loop
      for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
        try {
          console.log(`OpenAI Whisper API attempt ${attempt}/${this.maxRetries}...`);
          
          // Create a fresh file stream for each attempt
          const audioFile = fs.createReadStream(audioPath);
          
          // Make the transcription request with timeout
          const transcription = await openai.audio.transcriptions.create({
            file: audioFile,
            model: 'whisper-1',
            language: 'en', // Optional: specify language
            response_format: 'verbose_json', // Get confidence if available
          });
          
          console.log(`OpenAI Whisper API success on attempt ${attempt}`);
          
          return {
            text: transcription.text,
            confidence: transcription.segments?.length > 0 ? 
              transcription.segments.reduce((sum, seg) => sum + (seg.avg_logprob || 0), 0) / transcription.segments.length :
              0.9, // Default high confidence for Whisper
            language: transcription.language,
            duration: transcription.duration
          };
          
        } catch (error) {
          lastError = error;
          const errorMessage = error.message || 'Unknown error';
          const errorType = error.constructor?.name || 'Error';
          
          // Extract more detailed error information
          const errorInfo = {
            message: errorMessage,
            type: errorType,
            code: error.code,
            status: error.status || error.response?.status,
            retryable: this.isRetryableError(error)
          };
          
          // Log full error details for debugging
          if (error.response) {
            errorInfo.responseStatus = error.response.status;
            errorInfo.responseData = error.response.data;
          }
          
          console.error(`OpenAI Whisper API error (attempt ${attempt}/${this.maxRetries}):`, errorInfo);
          
          // If it's the last attempt or not retryable, throw
          if (attempt === this.maxRetries || !this.isRetryableError(error)) {
            break;
          }
          
          // Calculate exponential backoff delay
          const delay = this.retryDelay * Math.pow(2, attempt - 1);
          console.log(`Retrying in ${delay}ms...`);
          await this.sleep(delay);
        }
      }
      
      // All retries failed
      const errorDetails = {
        message: lastError?.message || 'Unknown error',
        type: lastError?.constructor?.name || 'Error',
        code: lastError?.code,
        status: lastError?.status || lastError?.response?.status,
        attempts: this.maxRetries
      };
      
      console.error('OpenAI Whisper API failed after all retries:', errorDetails);
      throw new Error(`OpenAI transcription failed after ${this.maxRetries} attempts: ${lastError?.message || 'Unknown error'}`);
    }
    
    // Fallback: return placeholder if no API key
    return {
      text: '[Speech-to-text not configured. Set OPENAI_API_KEY in .env to enable transcription]',
      confidence: 0,
      note: 'Audio file saved but not transcribed. Add OPENAI_API_KEY to .env file to enable OpenAI Whisper transcription.'
    };
  }
  
  /**
   * Clean up old audio files (optional)
   */
  async cleanupOldAudio(maxAgeHours = 24) {
    const audioDir = path.join(__dirname, '..', 'audio');
    if (!fs.existsSync(audioDir)) {
      return;
    }
    
    const files = fs.readdirSync(audioDir);
    const now = Date.now();
    const maxAge = maxAgeHours * 60 * 60 * 1000;
    
    let cleaned = 0;
    for (const file of files) {
      const filePath = path.join(audioDir, file);
      const stats = fs.statSync(filePath);
      if (now - stats.mtimeMs > maxAge) {
        fs.unlinkSync(filePath);
        cleaned++;
      }
    }
    
    if (cleaned > 0) {
      console.log(`Cleaned up ${cleaned} old audio file(s)`);
    }
  }
}

module.exports = { AudioHandler };

