# OMI App - Real-time Transcription & Analysis Dashboard

An OMI (OpenAI Messaging Interface) application that handles conversations and performs tool calling operations, with a real-time web dashboard for transcription analysis, summarization, and topic clustering.

## Features

- 🌐 **Webhook Endpoint**: Receives OMI conversation webhooks
- 💬 **Conversation Handling**: Processes natural language messages
- 🔧 **Tool Calling**: Executes tools like calendar editing based on conversation intent
- 🚀 **ngrok Integration**: Automatically creates public webhook URLs for local development
- 📅 **Calendar Tool**: Example implementation for calendar event management
- 🎙️ **Real-time Transcription Dashboard**: Web interface showing live transcriptions
- 📋 **Real-time Summarization**: Automatic conversation summaries using OpenAI
- 🏷️ **Topic Clustering**: Identifies top 10 topics with follow-up discussions
- 📡 **WebSocket Updates**: Live updates via Socket.IO

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy the example environment file and fill in your configuration:

```bash
cp .env.example .env
```

Edit `.env` and add your configuration:
```
NGROK_AUTH_TOKEN=your_ngrok_auth_token_here
ENABLE_NGROK=true
PORT=3000
OPENAI_API_KEY=your_openai_api_key_here

# Optional: Email Configuration (for contact sharing feature)
# For Gmail (recommended):
EMAIL_SERVICE=gmail
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your_app_password  # Use App Password, not regular password
EMAIL_FROM=your-email@gmail.com
EMAIL_TO=recipient@example.com

# OR for SendGrid:
# EMAIL_SERVICE=sendgrid
# SENDGRID_API_KEY=your_sendgrid_api_key
# EMAIL_TO=recipient@example.com

# OR for custom SMTP:
# EMAIL_SERVICE=smtp
# SMTP_HOST=smtp.example.com
# SMTP_PORT=587
# SMTP_SECURE=false
# EMAIL_USER=your-email@example.com
# EMAIL_PASSWORD=your_password
# EMAIL_TO=recipient@example.com
```

- Get your ngrok auth token from: https://dashboard.ngrok.com/get-started/your-authtoken
- Get your OpenAI API key from: https://platform.openai.com/api-keys
- **For Gmail App Password**:
  - Enable 2-Step Verification: https://myaccount.google.com/security
  - Generate App Password: https://myaccount.google.com/apppasswords
  - Use the 16-character password in `EMAIL_PASSWORD`

**Note**: The OpenAI API key is required for:
- Speech-to-text transcription (Whisper API)
- Real-time summarization
- Topic clustering

**Note**: Email is optional. If not configured, contact summaries will still be generated but won't be sent via email.

### 3. Start the Server

```bash
npm start
```

The server will:
- Start on `http://localhost:3000`
- Automatically create an ngrok tunnel (if enabled)
- Display your webhook URL: `https://xxxxx.ngrok.io/webhook`

### 4. Access the Web Dashboard

Open your browser and navigate to:
- **Web Dashboard**: `http://localhost:3000`

The dashboard provides:
- Real-time transcription display
- Live conversation summarization
- Top 10 topic clustering
- Follow-up discussion analysis

### 5. Configure Your OMI App

Use the ngrok webhook URL in your OMI app configuration:
- Webhook URL: `https://xxxxx.ngrok.io/webhook`

## API Endpoints

### POST `/webhook`

Main webhook endpoint for receiving OMI conversations and tool calls.

**Request Body Examples:**

**Conversation Message:**
```json
{
  "message": "Add a meeting to my calendar for tomorrow at 2pm",
  "conversation_id": "conv_123"
}
```

**Tool Call:**
```json
{
  "tool_calls": [
    {
      "tool_name": "edit_calendar",
      "parameters": {
        "action": "create",
        "title": "Team Meeting",
        "date": "2024-01-15T14:00:00Z",
        "duration": 60,
        "description": "Quarterly planning"
      },
      "tool_call_id": "call_123"
    }
  ]
}
```

**Response:**
```json
{
  "response": "Successfully created calendar event \"Team Meeting\"",
  "tool_result": {
    "tool_call_id": "call_123",
    "status": "success",
    "output": "Successfully created calendar event \"Team Meeting\" on 2024-01-15T14:00:00Z",
    "data": {
      "event": {
        "id": "event_1234567890",
        "title": "Team Meeting",
        "date": "2024-01-15T14:00:00Z",
        "duration": 60
      }
    }
  }
}
```

### GET `/health`

Health check endpoint.

### GET `/api/transcriptions`

Get recent transcriptions.

**Query Parameters:**
- `limit` (optional): Number of transcriptions to return (default: 100)

**Response:**
```json
{
  "transcriptions": [
    {
      "id": "trans_123",
      "text": "Hello, how are you?",
      "timestamp": "2024-01-15T10:00:00Z",
      "confidence": 0.95
    }
  ]
}
```

### GET `/api/summary`

Get the current conversation summary.

**Response:**
```json
{
  "summary": "The conversation covers..."
}
```

### GET `/api/topics`

Get the top 10 clustered topics.

**Response:**
```json
{
  "topics": [
    {
      "topic": "Meeting Planning",
      "discussions": ["Discussing Q4 goals", "Team alignment"],
      "followUps": ["When is the next meeting?", "Who should attend?"]
    }
  ]
}
```

### GET `/api/follow-ups/:topic`

Get follow-up discussions for a specific topic.

**Response:**
```json
{
  "discussions": [...],
  "followUps": [...],
  "error": null
}
```

### POST `/api/clear`

Clear all stored conversation data.

## Tool: Calendar

The calendar tool supports the following actions:

- **create**: Create a new calendar event
- **update**: Update an existing event (requires `event_id`)
- **delete**: Delete an event (requires `event_id`)
- **read**: List events for a date

### Example Conversations

The app can understand natural language and extract calendar intents:

- "Add a meeting tomorrow at 2pm"
- "Create a calendar event called 'Team Standup' for next Monday"
- "Schedule an appointment with John on Friday"
- "Edit my calendar event for tomorrow"
- "Delete the meeting on Tuesday"

## Development

### Running in Development Mode

```bash
npm run dev
```

This uses `nodemon` to automatically restart the server on file changes.

### Project Structure

```
.
├── server.js                      # Main Express server with WebSocket support
├── handlers/
│   ├── conversationHandler.js    # Conversation and tool call processing
│   └── summarizationHandler.js    # Real-time summarization and topic clustering
├── utils/
│   ├── audioConverter.js         # Audio format conversion utilities
│   └── conversationStore.js      # Conversation data storage
├── tools/
│   └── calendarTool.js            # Calendar tool implementation
├── public/                        # Web dashboard files
│   ├── index.html                # Main dashboard HTML
│   ├── app.js                    # Frontend JavaScript with WebSocket client
│   └── styles.css                # Dashboard styling
├── data/                          # Stored conversation data (auto-created)
├── audio/                         # Saved audio files (auto-created)
├── .env.example                   # Environment variables template
└── README.md                      # This file
```

## Customization

### Adding New Tools

1. Create a new tool class in `tools/` directory:

```javascript
class MyTool {
  async execute(parameters) {
    // Tool logic here
    return { status: 'success', output: '...' };
  }
}
```

2. Register it in `handlers/conversationHandler.js`:

```javascript
const tools = {
  'edit_calendar': CalendarTool,
  'my_tool': MyTool,  // Add your tool
};
```

### Integrating with Real Calendar APIs

To use real calendar APIs (Google Calendar, Outlook, etc.):

1. Install the appropriate SDK
2. Update `tools/calendarTool.js` methods (`createEvent`, `updateEvent`, etc.) with real API calls
3. Add authentication credentials to `.env`

Example for Google Calendar:
```javascript
const { google } = require('googleapis');

async createEvent({ title, date, duration, description }) {
  const calendar = google.calendar({ version: 'v3', auth: this.auth });
  const event = await calendar.events.insert({
    calendarId: 'primary',
    resource: {
      summary: title,
      start: { dateTime: date },
      end: { dateTime: new Date(new Date(date).getTime() + duration * 60000) },
      description: description,
    }
  });
  return { status: 'success', data: { event: event.data } };
}
```

## Troubleshooting

### ngrok Not Starting

- Verify your `NGROK_AUTH_TOKEN` is correct
- Check that `ENABLE_NGROK=true` in `.env`
- Make sure port 3000 (or your configured PORT) is not already in use

### Webhook Not Receiving Requests

- Ensure the ngrok URL is correct and active
- Check that your OMI app is configured with the correct webhook URL
- Verify the server is running and accessible

## License

MIT

