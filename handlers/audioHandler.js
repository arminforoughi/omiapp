const fs = require('fs');
const path = require('path');

/**
 * Handles audio processing
 * Note: To enable full speech-to-text, you'll need to:
 * 1. Install a speech-to-text service (OpenAI Whisper API, Google Speech-to-Text, etc.)
 * 2. Add the necessary dependencies and API keys
 */
class AudioHandler {
  /**
   * Process audio file and convert to text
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
      try {
        const OpenAI = require('openai');
        const openai = new OpenAI({
          apiKey: process.env.OPENAI_API_KEY,
        });
        
        const audioFile = fs.createReadStream(audioPath);
        const transcription = await openai.audio.transcriptions.create({
          file: audioFile,
          model: 'whisper-1',
          language: 'en', // Optional: specify language
          response_format: 'verbose_json', // Get confidence if available
        });
        
        return {
          text: transcription.text,
          confidence: transcription.segments?.length > 0 ? 
            transcription.segments.reduce((sum, seg) => sum + (seg.avg_logprob || 0), 0) / transcription.segments.length :
            0.9, // Default high confidence for Whisper
          language: transcription.language,
          duration: transcription.duration
        };
      } catch (error) {
        console.error('OpenAI Whisper API error:', error.message);
        throw new Error(`OpenAI transcription failed: ${error.message}`);
      }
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

