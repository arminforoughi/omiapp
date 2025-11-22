// Initialize Socket.IO connection
let socket;
try {
    if (typeof io !== 'undefined') {
        // Connect to Railway backend
        socket = io(API_BASE_URL, {
            transports: ['polling', 'websocket']
        });
        console.log('Socket.IO initialized');
    } else {
        console.error('Socket.IO library not loaded!');
        throw new Error('Socket.IO not available');
    }
} catch (error) {
    console.error('Failed to initialize Socket.IO:', error);
    // Create a mock socket object to prevent errors
    socket = {
        on: () => {},
        emit: () => {},
        disconnect: () => {}
    };
}

// State management
const state = {
    transcriptions: [],
    summary: '',
    topics: [],
    connectionStatus: 'connecting'
};

// DOM elements
const elements = {
    connectionStatus: document.getElementById('connectionStatus'),
    transcriptionCount: document.getElementById('transcriptionCount'),
    transcriptionsContainer: document.getElementById('transcriptionsContainer'),
    summaryContent: document.getElementById('summaryContent'),
    topicCount: document.getElementById('topicCount'),
    topicsContainer: document.getElementById('topicsContainer'),
    clearBtn: document.getElementById('clearBtn'),
    topicModal: document.getElementById('topicModal'),
    modalClose: document.getElementById('modalClose'),
    modalTopicTitle: document.getElementById('modalTopicTitle'),
    modalDiscussions: document.getElementById('modalDiscussions'),
    modalFollowUps: document.getElementById('modalFollowUps'),
    notificationContainer: document.getElementById('notificationContainer'),
    testContactBtn: document.getElementById('testContactBtn')
};

// Connection status management
socket.on('connect', () => {
    state.connectionStatus = 'connected';
    updateConnectionStatus();
    console.log('✅ Connected to server via WebSocket');
    console.log('   Server URL:', API_BASE_URL);
});

socket.on('disconnect', () => {
    state.connectionStatus = 'disconnected';
    updateConnectionStatus();
    console.log('Disconnected from server');
});

socket.on('connect_error', (error) => {
    state.connectionStatus = 'disconnected';
    updateConnectionStatus();
    console.error('Connection error:', error);
});

function updateConnectionStatus() {
    const statusDot = elements.connectionStatus.querySelector('.status-dot');
    const statusText = elements.connectionStatus.querySelector('span:last-child');
    
    if (!statusDot || !statusText) {
        console.error('Connection status elements not found');
        return;
    }
    
    statusDot.className = 'status-dot ' + state.connectionStatus;
    
    switch(state.connectionStatus) {
        case 'connected':
            statusText.textContent = 'Connected';
            break;
        case 'disconnected':
            statusText.textContent = 'Disconnected';
            break;
        default:
            statusText.textContent = 'Connecting...';
    }
}

// Receive initial data on connection
socket.on('initial-data', (data) => {
    console.log('📦 Received initial data:', data);
    console.log('   Transcriptions:', data.transcriptions?.length || 0);
    if (data.transcriptions) {
        state.transcriptions = data.transcriptions;
        renderTranscriptions();
    }
    if (data.summary) {
        state.summary = data.summary;
        renderSummary();
    }
    if (data.topics) {
        state.topics = data.topics;
        renderTopics();
    }
    // Update charts with initial data
    if (typeof updateAllCharts === 'function') {
        updateAllCharts(state.transcriptions, state.topics);
    }
});

// Listen for real-time updates
socket.on('data-updated', (update) => {
    console.log('📨 Data updated:', update.type, update.data);
    
    switch(update.type) {
        case 'transcription':
            console.log('📝 Adding transcription:', update.data);
            state.transcriptions.push(update.data);
            renderTranscriptions();
            // Update charts
            if (typeof updateAllCharts === 'function') {
                updateAllCharts(state.transcriptions, state.topics);
            }
            break;
        case 'summary':
            state.summary = update.data;
            renderSummary();
            break;
        case 'topics':
            state.topics = update.data;
            renderTopics();
            // Update charts
            if (typeof updateAllCharts === 'function') {
                updateAllCharts(state.transcriptions, state.topics);
            }
            break;
        case 'clear':
            state.transcriptions = [];
            state.summary = '';
            state.topics = [];
            renderTranscriptions();
            renderSummary();
            renderTopics();
            // Reset charts
            if (typeof resetAllCharts === 'function') {
                resetAllCharts();
            }
            break;
    }
});

// Listen for email notifications
socket.on('email-notification', (data) => {
    console.log('📧 Email notification received:', data);
    showEmailNotification(data);
});

// Debug: Log all socket events
socket.onAny((eventName, ...args) => {
    console.log('🔔 Socket event received:', eventName, args);
});

// Show email notification
function showEmailNotification(data) {
    if (!elements.notificationContainer) {
        console.error('Notification container not found');
        return;
    }
    
    const notification = document.createElement('div');
    notification.className = `notification ${data.success ? 'success' : 'error'}`;
    
    const icon = data.success ? '📧' : '❌';
    const title = data.success 
        ? `Email Sent: ${data.contactName || 'Contact'}` 
        : 'Email Failed';
    const message = data.success
        ? `Contact summary sent to ${data.to || 'recipient'}`
        : `Failed to send email: ${data.error || 'Unknown error'}`;
    
    notification.innerHTML = `
        <div class="notification-icon">${icon}</div>
        <div class="notification-content">
            <div class="notification-title">${escapeHtml(title)}</div>
            <div class="notification-message">${escapeHtml(message)}</div>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">&times;</button>
    `;
    
    elements.notificationContainer.appendChild(notification);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            notification.style.animation = 'fadeOut 0.3s ease forwards';
            setTimeout(() => {
                if (notification.parentElement) {
                    notification.remove();
                }
            }, 300);
        }
    }, 5000);
}

// Render transcriptions
function renderTranscriptions() {
    if (!elements.transcriptionCount || !elements.transcriptionsContainer) {
        console.error('Transcription elements not found');
        return;
    }
    
    elements.transcriptionCount.textContent = state.transcriptions.length;
    
    if (state.transcriptions.length === 0) {
        elements.transcriptionsContainer.innerHTML = `
            <div class="empty-state">
                <p>Waiting for transcriptions...</p>
            </div>
        `;
        return;
    }
    
    elements.transcriptionsContainer.innerHTML = state.transcriptions
        .slice(-50) // Show last 50 transcriptions
        .reverse()
        .map(transcription => `
            <div class="transcription-item">
                <div class="transcription-text">${escapeHtml(transcription.text)}</div>
                <div class="transcription-meta">
                    <span>${formatTimestamp(transcription.timestamp)}</span>
                    ${transcription.confidence ? `<span>Confidence: ${(transcription.confidence * 100).toFixed(0)}%</span>` : ''}
                </div>
            </div>
        `).join('');
    
    // Auto-scroll to top (newest at top)
    elements.transcriptionsContainer.scrollTop = 0;
}

// Render summary
function renderSummary() {
    if (!elements.summaryContent) {
        console.error('Summary element not found');
        return;
    }
    
    if (!state.summary || state.summary.trim() === '') {
        elements.summaryContent.innerHTML = `
            <div class="empty-state">
                <p>Summary will appear here as conversation progresses...</p>
            </div>
        `;
        return;
    }
    
    elements.summaryContent.innerHTML = `<p>${escapeHtml(state.summary)}</p>`;
}

// Render topics
function renderTopics() {
    if (!elements.topicCount || !elements.topicsContainer) {
        console.error('Topic elements not found');
        return;
    }
    
    elements.topicCount.textContent = state.topics.length;
    
    if (state.topics.length === 0) {
        elements.topicsContainer.innerHTML = `
            <div class="empty-state">
                <p>Topics will be clustered here...</p>
            </div>
        `;
        return;
    }
    
    elements.topicsContainer.innerHTML = state.topics.map((topic, index) => {
        const topicName = typeof topic === 'string' ? topic : topic.topic;
        const discussions = typeof topic === 'object' && topic.discussions ? topic.discussions : [];
        const followUps = typeof topic === 'object' && topic.followUps ? topic.followUps : [];
        
        return `
            <div class="topic-card" data-topic="${escapeHtml(topicName)}">
                <div class="topic-name">${escapeHtml(topicName)}</div>
                ${discussions.length > 0 ? `
                    <div class="topic-discussions">
                        ${discussions.slice(0, 2).map(d => `
                            <div class="topic-discussions-item">${escapeHtml(d)}</div>
                        `).join('')}
                    </div>
                ` : ''}
                ${followUps.length > 0 ? `
                    <div class="topic-follow-ups">
                        ${followUps.length} follow-up${followUps.length > 1 ? 's' : ''}
                    </div>
                ` : ''}
            </div>
        `;
    }).join('');
    
    // Add click handlers to topic cards
    document.querySelectorAll('.topic-card').forEach(card => {
        card.addEventListener('click', () => {
            const topicName = card.dataset.topic;
            showTopicDetails(topicName);
        });
    });
}

// Show topic details modal
async function showTopicDetails(topicName) {
    const topic = state.topics.find(t => {
        const name = typeof t === 'string' ? t : t.topic;
        return name === topicName;
    });
    
    if (!topic) return;
    
    elements.modalTopicTitle.textContent = topicName;
    
    // Show discussions
    const discussions = typeof topic === 'object' && topic.discussions ? topic.discussions : [];
    elements.modalDiscussions.innerHTML = discussions.length > 0
        ? discussions.map(d => `
            <div class="modal-section-item">${escapeHtml(d)}</div>
        `).join('')
        : '<p class="empty-state">No discussions yet</p>';
    
    // Fetch and show follow-up discussions
    try {
        const response = await fetch(`/api/follow-ups/${encodeURIComponent(topicName)}`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
            const text = await response.text();
            console.error('Expected JSON but got:', text.substring(0, 200));
            throw new Error('Response is not JSON');
        }
        
        const data = await response.json();
        
        const followUps = data.followUps || [];
        const relatedTranscriptions = data.discussions || [];
        
        if (followUps.length > 0 || relatedTranscriptions.length > 0) {
            let html = '';
            
            if (followUps.length > 0) {
                html += '<div style="margin-bottom: 16px;">';
                html += '<strong style="color: var(--primary);">AI-Generated Follow-ups:</strong>';
                html += followUps.map(f => `
                    <div class="modal-section-item">${escapeHtml(f)}</div>
                `).join('');
                html += '</div>';
            }
            
            if (relatedTranscriptions.length > 0) {
                html += '<div>';
                html += '<strong style="color: var(--primary);">Related Transcriptions:</strong>';
                html += relatedTranscriptions.map(t => `
                    <div class="modal-section-item">
                        <div style="margin-bottom: 4px;">${escapeHtml(t.text)}</div>
                        <div style="font-size: 11px; color: var(--text-muted);">${formatTimestamp(t.timestamp)}</div>
                    </div>
                `).join('');
                html += '</div>';
            }
            
            elements.modalFollowUps.innerHTML = html;
        } else {
            elements.modalFollowUps.innerHTML = '<p class="empty-state">No follow-up discussions yet</p>';
        }
    } catch (error) {
        console.error('Error fetching follow-ups:', error);
        elements.modalFollowUps.innerHTML = '<p class="empty-state">Error loading follow-ups</p>';
    }
    
    elements.topicModal.classList.add('active');
}

// Close modal
if (elements.modalClose) {
    elements.modalClose.addEventListener('click', () => {
        elements.topicModal.classList.remove('active');
    });
}

if (elements.topicModal) {
    elements.topicModal.addEventListener('click', (e) => {
        if (e.target === elements.topicModal) {
            elements.topicModal.classList.remove('active');
        }
    });
}

// Test contact trigger button
if (elements.testContactBtn) {
    elements.testContactBtn.addEventListener('click', async () => {
        const testMessages = [
            'My phone number is 415-555-1234',
            'Email me at test@example.com',
            'Hi, I am John Doe. My number is 555-123-4567'
        ];
        
        const randomMessage = testMessages[Math.floor(Math.random() * testMessages.length)];
        
        try {
            const response = await fetch(`${API_BASE_URL}/webhook`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    message: randomMessage,
                    conversation_id: `test_${Date.now()}`
                })
            });
            
            const result = await response.json();
            
            if (result.contact_shared) {
                console.log('✅ Contact trigger test successful!');
                console.log('Check notifications and your email inbox.');
            } else {
                console.log('⚠️ Contact not detected. Try a different message.');
            }
        } catch (error) {
            console.error('Error testing contact trigger:', error);
            alert('Error testing contact trigger: ' + error.message);
        }
    });
}

// Clear all data
if (elements.clearBtn) {
    elements.clearBtn.addEventListener('click', async () => {
        if (confirm('Are you sure you want to clear all data? This cannot be undone.')) {
            try {
                const response = await fetch(`${API_BASE_URL}/api/clear`, { method: 'POST' });
                
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                
                const contentType = response.headers.get('content-type');
                if (!contentType || !contentType.includes('application/json')) {
                    const text = await response.text();
                    console.error('Expected JSON but got:', text.substring(0, 200));
                    throw new Error('Response is not JSON');
                }
                
                const data = await response.json();
                if (data.status === 'cleared') {
                    state.transcriptions = [];
                    state.summary = '';
                    state.topics = [];
                    renderTranscriptions();
                    renderSummary();
                    renderTopics();
                }
            } catch (error) {
                console.error('Error clearing data:', error);
                alert('Error clearing data. Please try again.');
            }
        }
    });
}

// Utility functions
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatTimestamp(timestamp) {
    if (!timestamp) return '';
    try {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffSecs = Math.floor(diffMs / 1000);
        const diffMins = Math.floor(diffSecs / 60);
        const diffHours = Math.floor(diffMins / 60);
        
        if (diffSecs < 60) {
            return `${diffSecs}s ago`;
        } else if (diffMins < 60) {
            return `${diffMins}m ago`;
        } else if (diffHours < 24) {
            return `${diffHours}h ago`;
        } else {
            return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
        }
    } catch (error) {
        return '';
    }
}

// Wait for DOM to be ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        // Initialize charts
        if (typeof initializeCharts === 'function') {
            initializeCharts();
        }
        // Initial render
        renderTranscriptions();
        renderSummary();
        renderTopics();
    });
} else {
    // Initialize charts
    if (typeof initializeCharts === 'function') {
        initializeCharts();
    }
    // Initial render
    renderTranscriptions();
    renderSummary();
    renderTopics();
}

