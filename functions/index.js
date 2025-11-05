const functions = require('firebase-functions');
const { defineSecret } = require('firebase-functions/params');
const express = require('express');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

// Define secrets
const openaiApiKey = defineSecret('OPENAI_API_KEY');
const twilioAccountSid = defineSecret('TWILIO_ACCOUNT_SID');
const twilioAuthToken = defineSecret('TWILIO_AUTH_TOKEN');
const twilioPhoneNumber = defineSecret('TWILIO_PHONE_NUMBER');
const googleCalendarClientId = defineSecret('GOOGLE_CALENDAR_CLIENT_ID');
const googleCalendarClientSecret = defineSecret('GOOGLE_CALENDAR_CLIENT_SECRET');
const emailUser = defineSecret('EMAIL_USER');
const emailPassword = defineSecret('EMAIL_PASSWORD');

// Load environment variables
dotenv.config();

const { handleConversation, processToolCall } = require('./handlers/conversationHandler');
const { ConversationStore } = require('./utils/conversationStore');
const { SummarizationHandler } = require('./handlers/summarizationHandler');
const { DrawingHandler } = require('./handlers/drawingHandler');

const app = express();
const server = http.createServer(app);

// Configure CORS
const corsOptions = {
  origin: [
    'https://omi-app-1762210204.web.app',
    'https://omi-app-1762210204.firebaseapp.com',
    'http://localhost:3000',
    'http://localhost:5000'
  ],
  credentials: true
};

app.use(cors(corsOptions));

// Initialize Socket.IO with CORS
const io = new Server(server, {
  cors: corsOptions,
  path: '/socket.io'
});

// Make io available globally
global.io = io;

// Initialize conversation store and handlers
const conversationStore = new ConversationStore();
const summarizationHandler = new SummarizationHandler();
const drawingHandler = new DrawingHandler();

// Middleware for raw body handling (for audio/binary data)
app.use((req, res, next) => {
  if (req.method === 'POST' && req.path === '/webhook') {
    const contentType = req.headers['content-type'] || '';

    if (contentType.includes('application/octet-stream') ||
        contentType.includes('audio/') ||
        contentType.includes('multipart/')) {
      const chunks = [];
      req.on('data', chunk => {
        chunks.push(chunk);
      });
      req.on('end', () => {
        req.rawBody = Buffer.concat(chunks);
        next();
      });
      return;
    }
  }
  next();
});

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API endpoints for web app
app.get('/api/transcriptions', (req, res) => {
  const limit = parseInt(req.query.limit) || 100;
  const transcriptions = conversationStore.getRecentTranscriptions(limit);
  res.json({ transcriptions });
});

app.get('/api/summary', (req, res) => {
  const summary = conversationStore.getSummary();
  res.json({ summary });
});

app.get('/api/topics', (req, res) => {
  const topics = conversationStore.getTopics();
  res.json({ topics });
});

app.get('/api/word-frequency', (req, res) => {
  const limit = parseInt(req.query.limit) || 20;
  const transcriptions = conversationStore.getAllTranscriptions();

  const wordCount = {};
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should', 'could', 'may', 'might', 'must', 'can', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them']);

  transcriptions.forEach(transcription => {
    const words = transcription.text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopWords.has(word));

    words.forEach(word => {
      wordCount[word] = (wordCount[word] || 0) + 1;
    });
  });

  const sortedWords = Object.entries(wordCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word, count]) => ({ word, count }));

  res.json({ wordFrequency: sortedWords });
});

app.get('/api/follow-ups/:topic', async (req, res) => {
  try {
    const topic = decodeURIComponent(req.params.topic);
    const transcriptions = conversationStore.getAllTranscriptions();
    const result = await summarizationHandler.getFollowUpDiscussions(topic, transcriptions);
    res.json(result);
  } catch (error) {
    console.error('Error in /api/follow-ups:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

app.get('/api/contacts', (req, res) => {
  const contacts = conversationStore.getAllContacts();
  res.json({ contacts });
});

app.post('/api/contacts/clear', (req, res) => {
  conversationStore.conversations.contacts = [];
  conversationStore.saveConversations();
  broadcastUpdate('contact', { cleared: true });
  res.json({ status: 'cleared' });
});

app.post('/api/clear', (req, res) => {
  conversationStore.clear();
  io.emit('data-updated', {
    type: 'clear',
    timestamp: new Date().toISOString()
  });
  res.json({ status: 'cleared' });
});

// WebSocket connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  // Send current state on connect
  socket.emit('initial-data', {
    transcriptions: conversationStore.getRecentTranscriptions(50),
    summary: conversationStore.getSummary(),
    topics: conversationStore.getTopics()
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Helper function to broadcast updates
function broadcastUpdate(type, data) {
  io.emit('data-updated', {
    type,
    data,
    timestamp: new Date().toISOString()
  });
}

// Drawing generation endpoint
app.post('/api/generate-drawing', async (req, res) => {
  try {
    const { description, size, quality, style } = req.body;

    if (!description || description.trim().length === 0) {
      return res.status(400).json({ error: 'Description is required' });
    }

    const result = await drawingHandler.generateImage(description, {
      size: size || '1024x1024',
      quality: quality || 'standard',
      style: style || 'natural'
    });

    res.json({
      success: true,
      imageUrl: result.imageUrl,
      description: result.description,
      revisedPrompt: result.revisedPrompt
    });
  } catch (error) {
    console.error('Error generating drawing:', error);
    res.status(500).json({
      error: error.message || 'Failed to generate drawing',
      details: error.message
    });
  }
});

// Webhook endpoint for OMI conversations
app.post('/webhook', async (req, res) => {
  const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const timestamp = new Date().toISOString();

  try {
    console.log(`[${timestamp}] Webhook Request ID: ${requestId}`);

    const contentType = req.headers['content-type'] || '';
    const isAudio = contentType.includes('application/octet-stream') ||
                    contentType.includes('audio/') ||
                    req.rawBody;

    // Handle audio data
    if (isAudio && req.rawBody) {
      const audioSize = req.rawBody.length;
      const { uid, sample_rate } = req.query;

      console.log(`Audio data received: ${audioSize} bytes`);

      const fs = require('fs');
      const os = require('os');
      const { savePcmAsWav } = require('./utils/audioConverter');

      const audioDir = path.join(os.tmpdir(), 'audio');
      if (!fs.existsSync(audioDir)) {
        fs.mkdirSync(audioDir, { recursive: true });
      }

      const audioFileName = `audio_${uid || requestId}_${Date.now()}.wav`;
      const audioPath = path.join(audioDir, audioFileName);

      const sampleRateNum = parseInt(sample_rate) || 16000;
      savePcmAsWav(req.rawBody, audioPath, {
        sampleRate: sampleRateNum,
        channels: 1,
        bitsPerSample: 16
      });

      const { AudioHandler } = require('./handlers/audioHandler');
      const audioHandler = new AudioHandler();

      let transcription = null;
      try {
        transcription = await audioHandler.processAudio(audioPath, {
          sample_rate: sample_rate,
          uid: uid
        });

        if (transcription.text &&
            !transcription.text.includes('[Speech-to-text not configured') &&
            transcription.text.length > 3) {
          const storedTranscription = conversationStore.addTranscription(transcription, {
            uid,
            sample_rate
          });

          setTimeout(async () => {
            try {
              const fullText = conversationStore.getFullConversation();
              const currentSummary = conversationStore.getSummary();
              const summaryResult = await summarizationHandler.summarizeConversation(
                fullText,
                currentSummary
              );

              if (summaryResult.summary && !summaryResult.error) {
                conversationStore.updateSummary(summaryResult.summary);
              }

              const topicsResult = await summarizationHandler.clusterTopics(
                fullText,
                conversationStore.getTopics()
              );

              if (topicsResult.topics && !topicsResult.error) {
                conversationStore.updateTopics(topicsResult.topics);
              }
            } catch (error) {
              console.error('Error processing summary/topics:', error);
            }
          }, 500);

          const { handleConversation } = require('./handlers/conversationHandler');
          const conversationResponse = await handleConversation(transcription.text, uid, conversationStore);

          const response = {
            status: 'success',
            type: 'audio',
            audio_received: true,
            transcription: transcription.text,
            conversation_response: conversationResponse,
            request_id: requestId,
            timestamp: timestamp
          };

          return res.json(response);
        }
      } catch (error) {
        console.error(`[${requestId}] Error processing audio:`, error.message);
      }

      const response = {
        status: 'received',
        type: 'audio',
        audio_received: true,
        audio_size: audioSize,
        audio_file: audioFileName,
        uid: uid,
        sample_rate: sample_rate,
        transcription: transcription,
        request_id: requestId,
        timestamp: timestamp,
        message: transcription?.note || 'Audio received. Speech-to-text processing needed for full conversation support.'
      };

      return res.json(response);
    }

    // Handle JSON/text data
    const { message, conversation_id, tool_calls, type, event, data } = req.body || {};

    // Handle conversation message
    if (message) {
      const storedTranscription = conversationStore.addTranscription(message, {
        uid: conversation_id,
        type: 'message'
      });

      setTimeout(async () => {
        try {
          const fullText = conversationStore.getFullConversation();
          const currentSummary = conversationStore.getSummary();
          const summaryResult = await summarizationHandler.summarizeConversation(
            fullText,
            currentSummary
          );

          if (summaryResult.summary && !summaryResult.error) {
            conversationStore.updateSummary(summaryResult.summary);
          }

          const topicsResult = await summarizationHandler.clusterTopics(
            fullText,
            conversationStore.getTopics()
          );

          if (topicsResult.topics && !topicsResult.error) {
            conversationStore.updateTopics(topicsResult.topics);
          }
        } catch (error) {
          console.error('Error processing summary/topics:', error);
        }
      }, 500);

      const response = await handleConversation(message, conversation_id, conversationStore);
      return res.json(response);
    }

    // Handle tool calling
    if (tool_calls && Array.isArray(tool_calls)) {
      const results = await Promise.all(
        tool_calls.map(async (toolCall) => {
          return await processToolCall(toolCall);
        })
      );
      return res.json({ tool_results: results });
    }

    // Handle event-based webhooks
    if (event || type) {
      const response = {
        status: 'received',
        event: event || type,
        data: data || req.body,
        request_id: requestId,
        timestamp: timestamp
      };
      return res.json(response);
    }

    // Default response
    res.json({
      status: 'received',
      message: 'Webhook received but no action specified',
      request_id: requestId,
      timestamp: timestamp,
      received_data: req.body
    });

  } catch (error) {
    console.error(`[${requestId}] ERROR:`, error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message,
      request_id: requestId,
      timestamp: timestamp
    });
  }
});

// Export the Express app as a Firebase Function
exports.api = functions
  .runWith({
    secrets: [
      'OPENAI_API_KEY',
      'TWILIO_ACCOUNT_SID',
      'TWILIO_AUTH_TOKEN',
      'TWILIO_PHONE_NUMBER',
      'GOOGLE_CALENDAR_CLIENT_ID',
      'GOOGLE_CALENDAR_CLIENT_SECRET',
      'EMAIL_USER',
      'EMAIL_PASSWORD'
    ],
    timeoutSeconds: 300,
    memory: '512MB'
  })
  .https.onRequest((req, res) => {
    // Set environment variables from secrets
    process.env.OPENAI_API_KEY = openaiApiKey.value();
    process.env.TWILIO_ACCOUNT_SID = twilioAccountSid.value();
    process.env.TWILIO_AUTH_TOKEN = twilioAuthToken.value();
    process.env.TWILIO_PHONE_NUMBER = twilioPhoneNumber.value();
    process.env.GOOGLE_CALENDAR_CLIENT_ID = googleCalendarClientId.value();
    process.env.GOOGLE_CALENDAR_CLIENT_SECRET = googleCalendarClientSecret.value();
    process.env.GOOGLE_CLIENT_ID = googleCalendarClientId.value(); // Alias
    process.env.GOOGLE_CLIENT_SECRET = googleCalendarClientSecret.value(); // Alias
    process.env.EMAIL_USER = emailUser.value();
    process.env.EMAIL_PASSWORD = emailPassword.value();

    // Set non-secret config
    process.env.TWILIO_TO_PHONE = '+14153093638';
    process.env.EMAIL_TO = 'armin.foroughi@aparavi.com';
    process.env.EMAIL_FROM = 'arforoug@gmail.com';
    process.env.EMAIL_SERVICE = 'gmail';

    // Use the Express app (Socket.IO attached to server)
    return app(req, res);
  });
