const fs = require('fs');

/**
 * Convert raw PCM audio data to WAV format
 * @param {Buffer} pcmData - Raw PCM audio data
 * @param {number} sampleRate - Sample rate in Hz (default: 16000)
 * @param {number} channels - Number of audio channels (default: 1 for mono)
 * @param {number} bitsPerSample - Bits per sample (default: 16)
 * @returns {Buffer} - WAV file buffer with proper headers
 */
function pcmToWav(pcmData, sampleRate = 16000, channels = 1, bitsPerSample = 16) {
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);
  const dataSize = pcmData.length;
  const fileSize = 36 + dataSize;

  // Create WAV header
  const header = Buffer.alloc(44);
  
  // RIFF chunk descriptor
  header.write('RIFF', 0);
  header.writeUInt32LE(fileSize, 4); // File size - 8
  header.write('WAVE', 8);
  
  // fmt sub-chunk
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // Sub-chunk size
  header.writeUInt16LE(1, 20); // Audio format (1 = PCM)
  header.writeUInt16LE(channels, 22); // Number of channels
  header.writeUInt32LE(sampleRate, 24); // Sample rate
  header.writeUInt32LE(byteRate, 28); // Byte rate
  header.writeUInt16LE(blockAlign, 32); // Block align
  header.writeUInt16LE(bitsPerSample, 34); // Bits per sample
  
  // data sub-chunk
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40); // Sub-chunk size
  
  // Combine header and PCM data
  return Buffer.concat([header, pcmData]);
}

/**
 * Save raw PCM data as WAV file
 * @param {Buffer} pcmData - Raw PCM audio data
 * @param {string} outputPath - Output file path
 * @param {object} options - Audio options (sampleRate, channels, bitsPerSample)
 */
function savePcmAsWav(pcmData, outputPath, options = {}) {
  const {
    sampleRate = 16000,
    channels = 1,
    bitsPerSample = 16
  } = options;
  
  const wavData = pcmToWav(pcmData, sampleRate, channels, bitsPerSample);
  fs.writeFileSync(outputPath, wavData);
  return wavData.length;
}

module.exports = {
  pcmToWav,
  savePcmAsWav
};





