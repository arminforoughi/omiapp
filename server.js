const express = require('express');
const bodyParser = require('body-parser');
const { spawn } = require('child_process');
const dotenv = require('dotenv');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
// Load environment variables FIRST before requiring handlers
dotenv.config();

const { handleConversation, processToolCall } = require('./handlers/conversationHandler');
const { CalendarTool } = require('./tools/calendarTool');
const { ConversationStore } = require('./utils/conversationStore');
const { SummarizationHandler } = require('./handlers/summarizationHandler');
const { DrawingHandler } = require('./handlers/drawingHandler');

// Make io available globally for handlers
global.io = null;

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});
const PORT = process.env.PORT || 3000;

// Initialize conversation store and summarization handler
const conversationStore = new ConversationStore();
const summarizationHandler = new SummarizationHandler();
const drawingHandler = new DrawingHandler();

// Make io available to handlers
global.io = io;

// Middleware for raw body handling (for audio/binary data)
app.use((req, res, next) => {
  if (req.method === 'POST' && req.path === '/webhook') {
    const contentType = req.headers['content-type'] || '';
    
    // For audio/binary data, collect raw buffer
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

// Add CORS middleware for all routes
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API endpoints for web app - MUST be defined BEFORE static middleware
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
  
  // Extract and count words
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
  
  // Sort by frequency and take top N
  const sortedWords = Object.entries(wordCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word, count]) => ({ word, count }));
  
  res.json({ wordFrequency: sortedWords });
});

// Simple endpoint to receive live transcriptions from external apps
app.post('/api/transcription', async (req, res) => {
  try {
    const { text, uid, confidence, language, duration, metadata } = req.body;

    console.log('\n📝 Live transcription received:');
    console.log(`   Text: "${text}"`);
    console.log(`   UID: ${uid || 'auto-generated'}`);
    console.log(`   Source: external API`);

    // Validate required field
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({ 
        error: 'Invalid request',
        message: 'Text field is required and must be a non-empty string'
      });
    }

    // Store transcription
    const storedTranscription = conversationStore.addTranscription(
      {
        text: text.trim(),
        confidence: confidence || 1.0,
        language: language || 'en',
        duration: duration
      },
      {
        uid: uid || `ext_${Date.now()}`,
        source: 'external',
        ...metadata
      }
    );

    console.log(`   ✅ Stored with ID: ${storedTranscription.id}`);
    console.log(`   📡 Broadcasting to ${io.sockets.sockets.size} connected client(s)`);

    // Broadcast new transcription via WebSocket (NO conversation handling, NO responses)
    broadcastUpdate('transcription', storedTranscription);

    // Return simple success response - NO conversation processing
    const response = {
      success: true,
      transcription: {
        id: storedTranscription.id,
        text: storedTranscription.text,
        timestamp: storedTranscription.timestamp
      }
    };

    console.log(`   ✅ Response sent successfully\n`);
    res.json(response);

  } catch (error) {
    console.error('❌ Error processing transcription:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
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
  // Clear contacts from conversation store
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

    // Broadcast drawing update via socket
    io.emit('draw-command', {
      description: result.description,
      imageUrl: result.imageUrl,
      timestamp: new Date().toISOString()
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
  const update = {
    type,
    data,
    timestamp: new Date().toISOString()
  };
  console.log(`📡 Broadcasting ${type} update to ${io.sockets.sockets.size} connected client(s)`);
  console.log(`   Data:`, JSON.stringify(data, null, 2).substring(0, 200) + '...');
  io.emit('data-updated', update);
}

// Webhook endpoint for OMI conversations
app.post('/webhook', async (req, res) => {
  const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const timestamp = new Date().toISOString();
  
  try {
    // Log incoming request details
    console.log('\n' + '='.repeat(80));
    console.log(`[${timestamp}] Webhook Request ID: ${requestId}`);
    console.log('='.repeat(80));
    console.log('Request Method:', req.method);
    console.log('Request URL:', req.url);
    console.log('Content-Type:', req.headers['content-type']);
    console.log('Content-Length:', req.headers['content-length']);
    console.log('Request Query:', JSON.stringify(req.query, null, 2));
    
    const contentType = req.headers['content-type'] || '';
    const isAudio = contentType.includes('application/octet-stream') || 
                    contentType.includes('audio/') ||
                    req.rawBody;
    
    // Handle audio data
    if (isAudio && req.rawBody) {
      const audioSize = req.rawBody.length;
      const { uid, sample_rate } = req.query;
      
      console.log(`\n🎤 Audio data received:`);
      console.log(`   Size: ${audioSize} bytes (${(audioSize / 1024).toFixed(2)} KB)`);
      console.log(`   UID: ${uid}`);
      console.log(`   Sample Rate: ${sample_rate || 'unknown'} Hz`);
      
      // Save audio to file for processing
      const fs = require('fs');
      const path = require('path');
      const { savePcmAsWav } = require('./utils/audioConverter');
      
      const audioDir = path.join(__dirname, 'audio');
      if (!fs.existsSync(audioDir)) {
        fs.mkdirSync(audioDir, { recursive: true });
      }
      
      const audioFileName = `audio_${uid || requestId}_${Date.now()}.wav`;
      const audioPath = path.join(audioDir, audioFileName);
      
      // Convert raw PCM to proper WAV format with headers
      const sampleRateNum = parseInt(sample_rate) || 16000;
      const wavSize = savePcmAsWav(req.rawBody, audioPath, {
        sampleRate: sampleRateNum,
        channels: 1, // Assuming mono audio
        bitsPerSample: 16 // Assuming 16-bit PCM
      });
      console.log(`   Saved to: ${audioPath} (${(wavSize / 1024).toFixed(2)} KB with WAV headers)`);
      
      // Process audio (speech-to-text)
      const { AudioHandler } = require('./handlers/audioHandler');
      const audioHandler = new AudioHandler();
      
      let transcription = null;
      try {
        transcription = await audioHandler.processAudio(audioPath, {
          sample_rate: sample_rate,
          uid: uid
        });
        console.log(`   Transcription: ${transcription.text}`);
        
        // If we got valid text, process it as a conversation
        // Note: OpenAI Whisper confidence is a log probability (can be negative)
        // So we check if text exists and is not just a placeholder message
        if (transcription.text && 
            !transcription.text.includes('[Speech-to-text not configured') &&
            transcription.text.length > 3) {
          // Store transcription
          const storedTranscription = conversationStore.addTranscription(transcription, {
            uid,
            sample_rate
          });

          // Broadcast new transcription
          broadcastUpdate('transcription', storedTranscription);

          // Generate/update summary asynchronously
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
                broadcastUpdate('summary', summaryResult.summary);
              }

              // Cluster topics asynchronously
              const topicsResult = await summarizationHandler.clusterTopics(
                fullText,
                conversationStore.getTopics()
              );
              
              if (topicsResult.topics && !topicsResult.error) {
                conversationStore.updateTopics(topicsResult.topics);
                broadcastUpdate('topics', topicsResult.topics);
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
          
          console.log(`[${requestId}] Audio + conversation response:`, JSON.stringify(response, null, 2));
          return res.json(response);
        }
      } catch (error) {
        console.error(`[${requestId}] Error processing audio:`, error.message);
      }
      
      // Return acknowledgment if transcription failed or not configured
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
      
      console.log(`[${requestId}] Audio response:`, JSON.stringify(response, null, 2));
      return res.json(response);
    }
    
    // Handle JSON/text data
    console.log('Request Headers:', JSON.stringify(req.headers, null, 2));
    console.log('Request Body:', JSON.stringify(req.body, null, 2));
    
    const { message, conversation_id, tool_calls, type, event, data } = req.body || {};
    
    console.log('\n--- Parsed Request Fields ---');
    console.log('message:', message);
    console.log('conversation_id:', conversation_id);
    console.log('tool_calls:', tool_calls);
    console.log('type:', type);
    console.log('event:', event);
    console.log('data:', data);
    console.log('Full body keys:', Object.keys(req.body || {}));

    // Handle conversation message
    if (message) {
      console.log(`\n[${requestId}] Processing conversation message...`);
      
      // Store message as transcription
      const storedTranscription = conversationStore.addTranscription(message, {
        uid: conversation_id,
        type: 'message'
      });

      // Broadcast new transcription
      broadcastUpdate('transcription', storedTranscription);

      // Generate/update summary asynchronously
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
            broadcastUpdate('summary', summaryResult.summary);
          }

          // Cluster topics asynchronously
          const topicsResult = await summarizationHandler.clusterTopics(
            fullText,
            conversationStore.getTopics()
          );
          
          if (topicsResult.topics && !topicsResult.error) {
            conversationStore.updateTopics(topicsResult.topics);
            broadcastUpdate('topics', topicsResult.topics);
          }
        } catch (error) {
          console.error('Error processing summary/topics:', error);
        }
      }, 500);

      const response = await handleConversation(message, conversation_id, conversationStore);
      console.log(`[${requestId}] Response:`, JSON.stringify(response, null, 2));
      
      // If response contains a drawing, broadcast it to drawing page
      if (response.drawing && response.drawing.imageUrl) {
        io.emit('draw-command', {
          description: response.drawing.description,
          imageUrl: response.drawing.imageUrl,
          timestamp: new Date().toISOString()
        });
      }
      
      return res.json(response);
    }

    // Handle tool calling
    if (tool_calls && Array.isArray(tool_calls)) {
      console.log(`\n[${requestId}] Processing ${tool_calls.length} tool call(s)...`);
      const results = await Promise.all(
        tool_calls.map(async (toolCall, index) => {
          console.log(`[${requestId}] Processing tool call ${index + 1}:`, JSON.stringify(toolCall, null, 2));
          const result = await processToolCall(toolCall);
          console.log(`[${requestId}] Tool call ${index + 1} result:`, JSON.stringify(result, null, 2));
          return result;
        })
      );
      const response = { tool_results: results };
      console.log(`[${requestId}] Final response:`, JSON.stringify(response, null, 2));
      return res.json(response);
    }

    // Handle event-based webhooks
    if (event || type) {
      console.log(`\n[${requestId}] Processing event/webhook:`, event || type);
      const response = {
        status: 'received',
        event: event || type,
        data: data || req.body,
        request_id: requestId,
        timestamp: timestamp
      };
      console.log(`[${requestId}] Event response:`, JSON.stringify(response, null, 2));
      return res.json(response);
    }

    // Default response for empty or unrecognized requests
    console.log(`\n[${requestId}] No recognized action, sending default response`);
    const defaultResponse = { 
      status: 'received',
      message: 'Webhook received but no action specified',
      request_id: requestId,
      timestamp: timestamp,
      received_data: req.body
    };
    console.log(`[${requestId}] Default response:`, JSON.stringify(defaultResponse, null, 2));
    res.json(defaultResponse);
    
  } catch (error) {
    console.error(`\n[${requestId}] ERROR processing webhook:`, error);
    console.error(`[${requestId}] Error stack:`, error.stack);
    const errorResponse = {
      error: 'Internal server error',
      message: error.message,
      request_id: requestId,
      timestamp: timestamp
    };
    console.error(`[${requestId}] Error response:`, JSON.stringify(errorResponse, null, 2));
    res.status(500).json(errorResponse);
  } finally {
    console.log(`[${requestId}] Request completed`);
    console.log('='.repeat(80) + '\n');
  }
});

// Serve static files from public directory - AFTER all API routes
app.use(express.static(path.join(__dirname, 'public')));

// Root route - serve the web app (catch-all for SPA)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
server.listen(PORT, async () => {
  console.log(`Server running on http://localhost:${PORT}`);
  
  // Try to detect existing ngrok tunnel or start new one
  if (process.env.ENABLE_NGROK === 'true') {
    // First, try to get URL from existing ngrok session
    try {
      const http = require('http');
      const req = http.get('http://127.0.0.1:4040/api/tunnels', { timeout: 1000 }, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            const tunnels = JSON.parse(data);
            if (tunnels.tunnels && tunnels.tunnels.length > 0) {
              const tunnel = tunnels.tunnels.find(t => t.proto === 'https' || t.proto === 'http');
              if (tunnel && tunnel.public_url) {
                console.log(`\n✅ Found existing ngrok tunnel: ${tunnel.public_url}`);
                console.log(`📡 Webhook URL: ${tunnel.public_url}/webhook`);
                console.log('\nUsing existing ngrok tunnel (no need to start a new one)\n');
                return;
              }
            }
          } catch (e) {
            // Not JSON or invalid response
          }
          // No existing tunnel found, try to start one
          console.log('No existing ngrok tunnel found, attempting to start one...');
          startNgrokTunnel(PORT);
        });
      });
      req.on('error', () => {
        // ngrok API not available, try to start ngrok
        console.log('ngrok API not available, attempting to start ngrok...');
        startNgrokTunnel(PORT);
      });
      req.on('timeout', () => {
        req.destroy();
        console.log('ngrok API timeout, attempting to start ngrok...');
        startNgrokTunnel(PORT);
      });
    } catch (error) {
      console.log('Could not check for existing ngrok, attempting to start...');
      startNgrokTunnel(PORT);
    }
  } else {
    console.log('\n💡 If you want to use ngrok:');
    console.log('   Option 1: Run ngrok manually: ngrok http 3000');
    console.log('   Option 2: Set ENABLE_NGROK=true in .env to auto-start\n');
  }
});

// ngrok process reference
let ngrokProcess = null;

// Start ngrok tunnel using CLI
function startNgrokTunnel(port) {
  try {
    // Spawn ngrok process
    ngrokProcess = spawn('ngrok', ['http', port.toString(), '--log=stdout'], {
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let ngrokUrl = null;
    let outputBuffer = '';

    // Capture ngrok output to extract URL
    ngrokProcess.stdout.on('data', (data) => {
      const output = data.toString();
      outputBuffer += output;
      
      // Look for the forwarding URL in ngrok output
      // ngrok v3 output format: "Forwarding https://xxxx.ngrok.io -> http://localhost:3000"
      // Try multiple URL patterns to match different ngrok domain formats
      if (!ngrokUrl) {
        const urlPatterns = [
          /https:\/\/[a-zA-Z0-9-]+\.ngrok(?:-free)?\.app/g,
          /https:\/\/[a-zA-Z0-9-]+\.ngrok\.io/g,
          /https:\/\/[a-zA-Z0-9-]+\.ngrok-free\.app/g,
        ];
        
        for (const pattern of urlPatterns) {
          const matches = output.match(pattern);
          if (matches && matches.length > 0) {
            ngrokUrl = matches[0];
            break;
          }
        }
      }
      
      // Ensure URL has proper scheme if found
      if (ngrokUrl && !ngrokUrl.startsWith('http://') && !ngrokUrl.startsWith('https://')) {
        ngrokUrl = `https://${ngrokUrl}`;
      }
      
      // Display URL once found
      if (ngrokUrl && !ngrokUrl.includes('localhost') && !ngrokUrl.includes('127.0.0.1')) {
        // Ensure we have a full URL with scheme
        const fullWebhookUrl = ngrokUrl.startsWith('http://') || ngrokUrl.startsWith('https://') 
          ? `${ngrokUrl}/webhook` 
          : `https://${ngrokUrl}/webhook`;
        
        console.log(`\n🌐 ngrok tunnel active: ${ngrokUrl}`);
        console.log(`📡 Webhook URL: ${fullWebhookUrl}`);
        console.log('\n⚠️  IMPORTANT: Use the FULL URL above (including https://) in your OMI app configuration');
        console.log('   Do NOT use just "/webhook" or "webhook" - it must be the complete URL!\n');
      }
    });

    ngrokProcess.stderr.on('data', (data) => {
      const error = data.toString();
      if (error.includes('ERROR') || error.includes('error')) {
        console.error('ngrok error:', error);
      }
    });

    ngrokProcess.on('error', (error) => {
      if (error.code === 'ENOENT') {
        console.error('\n❌ ngrok CLI not found. Please install ngrok:');
        console.log('   brew install ngrok/ngrok/ngrok  (macOS)');
        console.log('   or download from https://ngrok.com/download\n');
      } else {
        console.error('Failed to start ngrok:', error.message);
      }
    });

    ngrokProcess.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        if (code === 1) {
          console.error(`\n⚠️  ngrok process exited (likely already running elsewhere)`);
          console.log('💡 Solution: If you already have ngrok running, just use that URL!');
          console.log('   Or stop the existing ngrok session and restart this server\n');
        } else {
          console.error(`\n⚠️  ngrok process exited with code ${code}`);
          console.log('Make sure ngrok is configured: ngrok config add-authtoken YOUR_TOKEN\n');
        }
      }
    });

    // Give ngrok a moment to start and parse URL from API if needed
    setTimeout(async () => {
      if (!ngrokUrl) {
        try {
          // Try to get URL from ngrok API
          const http = require('http');
          const req = http.get('http://127.0.0.1:4040/api/tunnels', (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
              try {
                const tunnels = JSON.parse(data);
                if (tunnels.tunnels && tunnels.tunnels.length > 0) {
                  ngrokUrl = tunnels.tunnels[0].public_url;
                  console.log(`\n🌐 ngrok tunnel active: ${ngrokUrl}`);
                  console.log(`📡 Webhook URL: ${ngrokUrl}/webhook`);
                  console.log('\nUse this URL to configure your OMI app webhook endpoint\n');
                }
              } catch (e) {
                // API parsing failed, will use stdout output
              }
            });
          });
          req.on('error', () => {
            // API not available yet, that's OK
          });
          req.setTimeout(2000, () => req.destroy());
        } catch (e) {
          // Fallback: use stdout output which should have the URL
        }
      }
    }, 2000);

  } catch (error) {
    console.error('Failed to start ngrok:', error.message);
    console.log('\n⚠️  Make sure ngrok CLI is installed and configured:');
    console.log('   1. Install: brew install ngrok/ngrok/ngrok');
    console.log('   2. Configure: ngrok config add-authtoken YOUR_TOKEN\n');
  }
}

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  if (ngrokProcess) {
    ngrokProcess.kill();
  }
  io.close();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('\nSIGINT received, shutting down gracefully...');
  if (ngrokProcess) {
    ngrokProcess.kill();
  }
  io.close();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

module.exports = app;

