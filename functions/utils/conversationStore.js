const fs = require('fs');
const path = require('path');

/**
 * Manages conversation storage for transcriptions, summaries, and topic clustering
 */
class ConversationStore {
  constructor() {
    this.storePath = path.join(__dirname, '..', 'data', 'conversations.json');
    this.ensureDataDirectory();
    this.conversations = this.loadConversations();
  }

  ensureDataDirectory() {
    const dataDir = path.dirname(this.storePath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }

  loadConversations() {
    try {
      if (fs.existsSync(this.storePath)) {
        const data = fs.readFileSync(this.storePath, 'utf8');
        return JSON.parse(data);
      }
    } catch (error) {
      console.error('Error loading conversations:', error);
    }
    return {
      sessions: [],
      allTranscriptions: [],
      currentSummary: '',
      topics: [],
      contacts: [],
      lastUpdated: null
    };
  }

  saveConversations() {
    try {
      this.conversations.lastUpdated = new Date().toISOString();
      fs.writeFileSync(this.storePath, JSON.stringify(this.conversations, null, 2));
    } catch (error) {
      console.error('Error saving conversations:', error);
    }
  }

  /**
   * Add a new transcription
   */
  addTranscription(transcription, metadata = {}) {
    const entry = {
      id: `trans_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      text: transcription.text || transcription,
      timestamp: new Date().toISOString(),
      uid: metadata.uid,
      confidence: transcription.confidence,
      duration: transcription.duration,
      language: transcription.language,
      ...metadata
    };

    // Handle both string and object inputs
    if (typeof transcription === 'string') {
      entry.text = transcription;
    }

    this.conversations.allTranscriptions.push(entry);
    this.saveConversations();
    return entry;
  }

  /**
   * Get all transcriptions
   */
  getAllTranscriptions(limit = null) {
    const transcriptions = this.conversations.allTranscriptions;
    return limit ? transcriptions.slice(-limit) : transcriptions;
  }

  /**
   * Get recent transcriptions (last N)
   */
  getRecentTranscriptions(count = 50) {
    return this.conversations.allTranscriptions.slice(-count);
  }

  /**
   * Get full conversation text
   */
  getFullConversation() {
    return this.conversations.allTranscriptions
      .map(t => t.text)
      .join(' ');
  }

  /**
   * Update summary
   */
  updateSummary(summary) {
    this.conversations.currentSummary = summary;
    this.saveConversations();
    return summary;
  }

  /**
   * Get current summary
   */
  getSummary() {
    return this.conversations.currentSummary;
  }

  /**
   * Update topics
   */
  updateTopics(topics) {
    this.conversations.topics = topics;
    this.saveConversations();
    return topics;
  }

  /**
   * Get topics
   */
  getTopics() {
    return this.conversations.topics;
  }

  /**
   * Get transcriptions by topic keyword
   */
  getTranscriptionsByTopic(topicKeyword) {
    const keyword = topicKeyword.toLowerCase();
    return this.conversations.allTranscriptions.filter(t => 
      t.text.toLowerCase().includes(keyword)
    );
  }

  /**
   * Add contact information
   */
  addContact(contactInfo, metadata = {}) {
    const contact = {
      id: `contact_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ...contactInfo,
      timestamp: new Date().toISOString(),
      ...metadata
    };

    this.conversations.contacts.push(contact);
    this.saveConversations();
    return contact;
  }

  /**
   * Get all contacts
   */
  getAllContacts() {
    return this.conversations.contacts || [];
  }

  /**
   * Get the most recent contact
   */
  getLatestContact() {
    const contacts = this.conversations.contacts || [];
    return contacts.length > 0 ? contacts[contacts.length - 1] : null;
  }

  /**
   * Clear all data
   */
  clear() {
    this.conversations = {
      sessions: [],
      allTranscriptions: [],
      currentSummary: '',
      topics: [],
      contacts: [],
      lastUpdated: new Date().toISOString()
    };
    this.saveConversations();
  }
}

module.exports = { ConversationStore };

