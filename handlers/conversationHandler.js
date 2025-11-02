const { CalendarTool } = require('../tools/calendarTool');
const { DrawingHandler } = require('./drawingHandler');
const { ContactHandler } = require('./contactHandler');
const { SummarizationHandler } = require('./summarizationHandler');
const { EmailHandler } = require('./emailHandler');

// Available tools registry
const tools = {
  'edit_calendar': CalendarTool,
  'calendar_edit': CalendarTool, // alias
};

// Initialize drawing handler
const drawingHandler = new DrawingHandler();
const summarizationHandler = new SummarizationHandler();
const emailHandler = new EmailHandler();

/**
 * Handles incoming conversation messages and determines if tool calling is needed
 */
async function handleConversation(message, conversationId, conversationStore = null) {
  console.log(`Handling conversation ${conversationId}: ${message}`);

  // Simple intent detection - in production, use a proper NLP service
  const messageLower = message.toLowerCase();
  
  // Check if message contains contact sharing
  if (ContactHandler.hasContactTrigger(message)) {
    try {
      const contactInfo = ContactHandler.extractContactInfo(message);
      
      // Only proceed if we actually extracted some contact information
      if (contactInfo.phone || contactInfo.email || contactInfo.name || contactInfo.rawText) {
        // Store contact if conversationStore is provided
        if (conversationStore) {
          conversationStore.addContact(contactInfo, {
            conversation_id: conversationId,
            source_message: message
          });
        }

        // Generate summary message
        const summaryMessage = await generateContactSummary(conversationStore, contactInfo);
        
        // Send email with the summary if email is configured
        let emailResult = null;
        if (emailHandler.isReady()) {
          try {
            const emailSubject = `📋 Contact Shared: ${contactInfo.name || 'New Contact'}`;
            emailResult = await emailHandler.sendEmail(emailSubject, summaryMessage);
            console.log('Email sending result:', emailResult);
          } catch (error) {
            console.error('Error sending email:', error);
            emailResult = { success: false, error: error.message };
          }
        } else {
          console.log('Email not configured - summary message generated but not sent');
        }
        
        return {
          response: summaryMessage,
          contact_shared: true,
          contact_info: contactInfo,
          email_sent: emailResult?.success || false,
          email_result: emailResult,
          conversation_id: conversationId,
        };
      } else {
        return {
          response: 'I detected you might be sharing contact information, but I couldn\'t extract it. Please share your phone number or email address.',
          conversation_id: conversationId,
        };
      }
    } catch (error) {
      console.error('Contact handling error:', error);
      return {
        response: `I tried to process your contact information, but encountered an error: ${error.message}`,
        conversation_id: conversationId,
      };
    }
  }
  
  // Check if message requires drawing (has drawing trigger words)
  if (DrawingHandler.hasDrawingTrigger(message)) {
    try {
      const description = DrawingHandler.extractDrawingDescription(message);
      
      if (description && description.length > 3) {
        // Generate the drawing
        const result = await drawingHandler.generateImage(description);
        
        return {
          response: `I've generated a drawing for you: "${description}". The image is ready on the drawing page!`,
          drawing: {
            imageUrl: result.imageUrl,
            description: result.description,
            revisedPrompt: result.revisedPrompt
          },
          conversation_id: conversationId,
        };
      } else {
        return {
          response: 'I detected a drawing request, but please provide a description of what you\'d like me to draw.',
          conversation_id: conversationId,
        };
      }
    } catch (error) {
      console.error('Drawing generation error:', error);
      return {
        response: `I tried to generate a drawing, but encountered an error: ${error.message}. Please try again with a different description.`,
        conversation_id: conversationId,
      };
    }
  }
  
  // Check if message requires calendar tool
  const calendarKeywords = ['calendar', 'schedule', 'meeting', 'event', 'appointment', 'book', 'add', 'create', 'edit'];
  const requiresCalendar = calendarKeywords.some(keyword => messageLower.includes(keyword));

  if (requiresCalendar) {
    // Extract intent and parameters (simplified - use proper NLP in production)
    const toolCall = extractCalendarIntent(message);
    
    if (toolCall) {
      const result = await processToolCall(toolCall);
      return {
        response: result.output || result.message || 'Calendar operation completed',
        tool_call: toolCall,
        tool_result: result,
      };
    }
  }

  // Default response for regular conversation
  return {
    response: `I received your message: "${message}". How can I help you?`,
    conversation_id: conversationId,
  };
}

/**
 * Processes a tool call request
 */
async function processToolCall(toolCall) {
  const { tool_name, parameters, tool_call_id } = toolCall;

  console.log(`Processing tool call: ${tool_name}`, parameters);

  const ToolClass = tools[tool_name];
  
  if (!ToolClass) {
    return {
      tool_call_id,
      status: 'error',
      error: `Unknown tool: ${tool_name}`,
      available_tools: Object.keys(tools),
    };
  }

  try {
    const tool = new ToolClass();
    const result = await tool.execute(parameters);
    
    return {
      tool_call_id,
      tool_name,
      status: 'success',
      output: result.output || result.message || 'Operation completed',
      data: result.data,
    };
  } catch (error) {
    console.error(`Error executing tool ${tool_name}:`, error);
    return {
      tool_call_id,
      tool_name,
      status: 'error',
      error: error.message,
    };
  }
}

/**
 * Extracts calendar intent from natural language message
 * This is a simplified implementation - use proper NLP in production
 */
function extractCalendarIntent(message) {
  const messageLower = message.toLowerCase();
  
  // Extract action
  let action = 'create';
  if (messageLower.includes('edit') || messageLower.includes('update') || messageLower.includes('modify')) {
    action = 'update';
  } else if (messageLower.includes('delete') || messageLower.includes('remove') || messageLower.includes('cancel')) {
    action = 'delete';
  } else if (messageLower.includes('get') || messageLower.includes('show') || messageLower.includes('list')) {
    action = 'read';
  }

  // Extract title (simplified - look for patterns)
  let title = 'New Event';
  const titleMatch1 = message.match(/(?:title|name|event|meeting|appointment):\s*([^,]+)/i);
  const titleMatch2 = message.match(/["']([^"']+)["']/);
  
  if (titleMatch1 && titleMatch1[1]) {
    title = titleMatch1[1].trim();
  } else if (titleMatch2 && titleMatch2[1]) {
    title = titleMatch2[1].trim();
  } else {
    // Try to extract a simple title from the message
    // Look for phrases like "schedule a meeting", "book an appointment", etc.
    // Stop at date/time indicators
    const createMatch = message.match(/(?:schedule|book|create|add|make)\s+(?:a\s+|an\s+)?([^,]+?)(?:\s+(?:for|on|at|tomorrow|today|next|monday|tuesday|wednesday|thursday|friday|saturday|sunday))/i);
    if (createMatch && createMatch[1]) {
      title = createMatch[1].trim();
      // Remove trailing date/time words if they got captured
      title = title.replace(/\s+(tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday).*$/i, '').trim();
      // If title is too short or just "meeting"/"appointment", use a better default
      if (title.length < 3 || /^(meeting|appointment|event)$/i.test(title)) {
        title = 'Meeting';
      }
    } else {
      // Default title based on action
      title = action === 'create' ? 'Meeting' : 'Event';
    }
  }
  
  // Extract date/time (simplified)
  let dateStr = new Date().toISOString();
  const dateMatch = message.match(/(?:on|at|for)\s+([^,\.]+)/i);
  if (dateMatch && dateMatch[1]) {
    const dateText = dateMatch[1].trim().toLowerCase();
    // Simple date parsing
    if (dateText.includes('tomorrow')) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      // Try to extract time
      const timeMatch = message.match(/(\d{1,2})\s*(?:am|pm|:)?\s*(\d{2})?\s*(am|pm)?/i);
      if (timeMatch) {
        let hours = parseInt(timeMatch[1]);
        const isPM = timeMatch[3]?.toLowerCase() === 'pm' || (!timeMatch[3] && hours < 8);
        if (isPM && hours !== 12) hours += 12;
        if (!isPM && hours === 12) hours = 0;
        tomorrow.setHours(hours, timeMatch[2] ? parseInt(timeMatch[2]) : 0, 0);
      } else {
        tomorrow.setHours(14, 0, 0); // Default to 2pm
      }
      dateStr = tomorrow.toISOString();
    } else {
      dateStr = dateMatch[1].trim();
    }
  }
  
  // Extract duration
  let duration = 60; // Default 60 minutes
  const durationMatch = message.match(/(\d+)\s*(?:hour|hr|minute|min)/i);
  if (durationMatch && durationMatch[1]) {
    const durationValue = parseInt(durationMatch[1]);
    if (message.toLowerCase().includes('hour') || message.toLowerCase().includes('hr')) {
      duration = durationValue * 60;
    } else {
      duration = durationValue;
    }
  }

  return {
    tool_name: 'edit_calendar',
    parameters: {
      action,
      title: title,
      date: dateStr,
      duration: duration,
      description: message,
    },
    tool_call_id: `cal_${Date.now()}`,
  };
}

/**
 * Generate a summary message when contact is shared
 * @param {ConversationStore} conversationStore - The conversation store instance
 * @param {object} contactInfo - Extracted contact information
 * @returns {Promise<string>} - Summary message
 */
async function generateContactSummary(conversationStore, contactInfo) {
  if (!conversationStore) {
    return `Contact received: ${ContactHandler.formatContactInfo(contactInfo)}`;
  }

  try {
    // Get conversation summary
    const conversationSummary = conversationStore.getSummary();
    const fullConversation = conversationStore.getFullConversation();
    
    // Get all transcriptions to understand who was talked to
    const transcriptions = conversationStore.getAllTranscriptions();
    
    // Format contact info
    const formattedContact = ContactHandler.formatContactInfo(contactInfo);
    
    // Use OpenAI to generate a comprehensive summary if available
    if (summarizationHandler.openai && fullConversation.length > 10) {
      try {
        const prompt = `Generate a concise summary message about a conversation where contact information was shared. Include:
1. A brief summary of the conversation
2. Who was talked to (extract names or identifiers from the conversation)
3. The contact information shared

Conversation:
${fullConversation}

Contact Information:
${formattedContact}

${conversationSummary ? `Current Summary:\n${conversationSummary}\n` : ''}

Generate a friendly, professional summary message that would be sent to share this information. Format it as a complete message.`;

        const response = await summarizationHandler.openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'You are a helpful assistant that creates concise, professional summary messages about conversations and contact information.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          max_tokens: 500,
          temperature: 0.5
        });

        return response.choices[0].message.content.trim();
      } catch (error) {
        console.error('Error generating AI summary:', error);
        // Fall through to manual generation
      }
    }
    
    // Manual fallback summary generation
    let summary = '📋 Conversation Summary with Contact Information\n\n';
    
    if (conversationSummary) {
      summary += `Conversation Summary:\n${conversationSummary}\n\n`;
    } else if (transcriptions.length > 0) {
      const recentTranscriptions = transcriptions.slice(-5).map(t => t.text).join(' ');
      summary += `Recent conversation:\n${recentTranscriptions.substring(0, 200)}${recentTranscriptions.length > 200 ? '...' : ''}\n\n`;
    }
    
    // Try to extract who was talked to
    const names = transcriptions
      .map(t => {
        const nameMatch = t.text.match(/\b(?:I|we|you) (?:talked to|spoke with|met|called|contacted) ([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/i);
        return nameMatch ? nameMatch[1] : null;
      })
      .filter(Boolean);
    
    if (names.length > 0) {
      const uniqueNames = [...new Set(names)];
      summary += `People talked to: ${uniqueNames.join(', ')}\n\n`;
    }
    
    summary += `Contact Information:\n${formattedContact}`;
    
    return summary;
  } catch (error) {
    console.error('Error generating contact summary:', error);
    return `Contact received: ${ContactHandler.formatContactInfo(contactInfo)}`;
  }
}

module.exports = {
  handleConversation,
  processToolCall,
};

