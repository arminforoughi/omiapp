/**
 * Handles real-time summarization and topic clustering
 */
class SummarizationHandler {
  constructor() {
    this.openai = null;
    this.initializeOpenAI();
  }

  initializeOpenAI() {
    if (process.env.OPENAI_API_KEY) {
      const OpenAI = require('openai');
      this.openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });
    }
  }

  /**
   * Generate or update a summary of the conversation
   */
  async summarizeConversation(conversationText, existingSummary = '') {
    if (!this.openai) {
      return {
        summary: existingSummary || 'Summarization requires OPENAI_API_KEY in .env',
        error: 'OpenAI not configured'
      };
    }

    try {
      const prompt = existingSummary 
        ? `Update this conversation summary with the new content. Be concise and maintain key points.

Existing Summary:
${existingSummary}

New Conversation Content:
${conversationText}

Provide an updated summary that incorporates both the existing summary and new content:`
        : `Summarize this conversation. Be concise but capture all key points and main ideas:

${conversationText}

Summary:`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant that creates concise, informative summaries of conversations.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.3
      });

      const summary = response.choices[0].message.content.trim();
      return { summary, error: null };
    } catch (error) {
      console.error('Summarization error:', error);
      return {
        summary: existingSummary || 'Error generating summary',
        error: error.message
      };
    }
  }

  /**
   * Cluster topics from conversation
   */
  async clusterTopics(conversationText, currentTopics = []) {
    if (!this.openai) {
      return {
        topics: currentTopics || [],
        error: 'OpenAI not configured'
      };
    }

    try {
      const prompt = `Analyze this conversation and identify the top 10 most important topics being discussed. For each topic:
1. Provide a clear, concise topic name
2. Identify key discussions/points related to that topic
3. List any follow-up discussions or questions about the topic

Conversation:
${conversationText}

${currentTopics.length > 0 ? `\nCurrent Topics:\n${JSON.stringify(currentTopics, null, 2)}\n\nUpdate this list based on the new conversation content.` : ''}

Return a JSON array with this structure:
[
  {
    "topic": "Topic Name",
    "discussions": ["Discussion point 1", "Discussion point 2"],
    "followUps": ["Follow-up question 1", "Follow-up question 2"]
  }
]

Return ONLY valid JSON, no markdown formatting or extra text:`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are an expert at analyzing conversations and identifying topics. Always return valid JSON only.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        response_format: { type: 'json_object' },
        max_tokens: 2000,
        temperature: 0.4
      });

      let topics = [];
      try {
        const content = response.choices[0].message.content.trim();
        
        // Remove markdown code blocks if present
        let jsonContent = content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
        
        // Handle both wrapped and unwrapped JSON
        let parsed = JSON.parse(jsonContent);
        if (parsed.topics && Array.isArray(parsed.topics)) {
          topics = parsed.topics;
        } else if (Array.isArray(parsed)) {
          topics = parsed;
        } else {
          // Try to extract array from content
          const arrayMatch = jsonContent.match(/\[[\s\S]*\]/);
          if (arrayMatch) {
            topics = JSON.parse(arrayMatch[0]);
          } else {
            // Last resort: try fallback
            return await this.clusterTopicsFallback(conversationText, currentTopics);
          }
        }
      } catch (parseError) {
        // Fallback: try to extract topics with a simpler prompt
        console.error('JSON parse error, trying fallback:', parseError);
        return await this.clusterTopicsFallback(conversationText, currentTopics);
      }

      // Validate and clean topics
      topics = topics
        .filter(t => t && t.topic)
        .slice(0, 10)
        .map(t => ({
          topic: String(t.topic || ''),
          discussions: Array.isArray(t.discussions) ? t.discussions : [],
          followUps: Array.isArray(t.followUps) ? t.followUps : []
        }));

      return { topics, error: null };
    } catch (error) {
      console.error('Topic clustering error:', error);
      return {
        topics: currentTopics || [],
        error: error.message
      };
    }
  }

  /**
   * Fallback method for topic clustering
   */
  async clusterTopicsFallback(conversationText, currentTopics = []) {
    try {
      const prompt = `List the top 10 topics from this conversation, one per line:

${conversationText}

Topics (one per line):`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 300,
        temperature: 0.4
      });

      const topicsText = response.choices[0].message.content.trim();
      const topics = topicsText
        .split('\n')
        .filter(line => line.trim())
        .slice(0, 10)
        .map((line, index) => ({
          topic: line.replace(/^\d+\.\s*/, '').trim(),
          discussions: [],
          followUps: []
        }));

      return { topics, error: null };
    } catch (error) {
      return {
        topics: currentTopics || [],
        error: error.message
      };
    }
  }

  /**
   * Get follow-up discussions for a specific topic
   */
  async getFollowUpDiscussions(topicKeyword, allTranscriptions) {
    const related = allTranscriptions.filter(t => 
      t.text.toLowerCase().includes(topicKeyword.toLowerCase())
    );

    if (!this.openai || related.length === 0) {
      return {
        discussions: related.map(t => ({
          text: t.text,
          timestamp: t.timestamp
        })),
        error: null
      };
    }

    try {
      const discussionText = related.map(t => t.text).join('\n');
      const prompt = `Based on these transcriptions about "${topicKeyword}", identify follow-up discussions, questions, or points that were raised:

${discussionText}

List the key follow-up discussions or questions:`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.4
      });

      const followUps = response.choices[0].message.content
        .split('\n')
        .filter(line => line.trim())
        .map(line => line.replace(/^\d+\.\s*[-*]?\s*/, '').trim());

      return {
        discussions: related.map(t => ({
          text: t.text,
          timestamp: t.timestamp
        })),
        followUps,
        error: null
      };
    } catch (error) {
      return {
        discussions: related.map(t => ({
          text: t.text,
          timestamp: t.timestamp
        })),
        error: error.message
      };
    }
  }
}

module.exports = { SummarizationHandler };

