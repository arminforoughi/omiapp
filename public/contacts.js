// Initialize Socket.IO connection
let socket;
try {
    if (typeof io !== 'undefined') {
        // Connect to Railway backend
        socket = io(API_BASE_URL, {
            transports: ['polling', 'websocket']
        });
        console.log('Socket.IO initialized for contacts page');
    } else {
        console.error('Socket.IO library not loaded!');
        socket = {
            on: () => {},
            emit: () => {},
            disconnect: () => {}
        };
    }
} catch (error) {
    console.error('Failed to initialize Socket.IO:', error);
    socket = {
        on: () => {},
        emit: () => {},
        disconnect: () => {}
    };
}

// State management
const state = {
    contacts: [],
    filteredContacts: [],
    connectionStatus: 'connecting'
};

// DOM elements
const elements = {
    connectionStatus: document.getElementById('connectionStatus'),
    totalContacts: document.getElementById('totalContacts'),
    withEmail: document.getElementById('withEmail'),
    withPhone: document.getElementById('withPhone'),
    recentContacts: document.getElementById('recentContacts'),
    searchInput: document.getElementById('searchInput'),
    filterSelect: document.getElementById('filterSelect'),
    contactsContainer: document.getElementById('contactsContainer'),
    clearContactsBtn: document.getElementById('clearContactsBtn'),
    contactModal: document.getElementById('contactModal'),
    modalClose: document.getElementById('modalClose'),
    modalContactName: document.getElementById('modalContactName'),
    modalContactInfo: document.getElementById('modalContactInfo'),
    modalConversationSummary: document.getElementById('modalConversationSummary'),
    modalContactDetails: document.getElementById('modalContactDetails')
};

// Connection status management
socket.on('connect', () => {
    state.connectionStatus = 'connected';
    updateConnectionStatus();
    console.log('Connected to server');
    loadContacts();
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
    
    if (statusDot && statusText) {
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
}

// Load contacts from API
async function loadContacts() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/contacts`);
        if (!response.ok) {
            throw new Error('Failed to load contacts');
        }
        const data = await response.json();
        state.contacts = data.contacts || [];
        applyFilters();
        renderContacts();
        updateStats();
    } catch (error) {
        console.error('Error loading contacts:', error);
    }
}

// Listen for new contact events
socket.on('contact-shared', (data) => {
    console.log('New contact shared:', data);
    // Add new contact to state
    if (data.contact) {
        state.contacts.unshift(data.contact); // Add to beginning
        applyFilters();
        renderContacts();
        updateStats();
        
        // Show notification
        showNewContactNotification(data.contact);
    }
});

// Listen for data updates
socket.on('data-updated', (update) => {
    if (update.type === 'contact') {
        // Reload contacts when contact is added
        loadContacts();
    }
});

// Search and filter
if (elements.searchInput) {
    elements.searchInput.addEventListener('input', () => {
        applyFilters();
        renderContacts();
    });
}

if (elements.filterSelect) {
    elements.filterSelect.addEventListener('change', () => {
        applyFilters();
        renderContacts();
    });
}

function applyFilters() {
    const searchTerm = (elements.searchInput?.value || '').toLowerCase();
    const filterType = elements.filterSelect?.value || 'all';
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    state.filteredContacts = state.contacts.filter(contact => {
        // Search filter
        if (searchTerm) {
            const searchableText = [
                contact.name,
                contact.phone,
                contact.email,
                contact.rawText
            ].filter(Boolean).join(' ').toLowerCase();
            
            if (!searchableText.includes(searchTerm)) {
                return false;
            }
        }
        
        // Type filter
        switch(filterType) {
            case 'phone':
                return !!contact.phone;
            case 'email':
                return !!contact.email;
            case 'name':
                return !!contact.name;
            case 'recent':
                const contactDate = new Date(contact.timestamp);
                return contactDate >= dayAgo;
            default:
                return true;
        }
    });
}

function renderContacts() {
    if (!elements.contactsContainer) return;
    
    if (state.filteredContacts.length === 0) {
        elements.contactsContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📇</div>
                <p>No contacts found.</p>
                <p class="empty-hint">Try adjusting your search or filter.</p>
            </div>
        `;
        return;
    }
    
    elements.contactsContainer.innerHTML = state.filteredContacts.map((contact, index) => {
        const contactDate = new Date(contact.timestamp);
        const isRecent = contactDate >= new Date(Date.now() - 24 * 60 * 60 * 1000);
        
        return `
            <div class="contact-card ${isRecent ? 'new' : ''}" data-contact-id="${contact.id}">
                <div class="contact-header">
                    <div>
                        <div class="contact-name">${escapeHtml(contact.name || 'Unknown Contact')}</div>
                        <div class="contact-timestamp">${formatTimestamp(contact.timestamp)}</div>
                    </div>
                </div>
                <div class="contact-info">
                    ${contact.phone ? `
                        <div class="contact-info-item">
                            <span class="contact-info-icon">📱</span>
                            <span class="contact-info-label">Phone:</span>
                            <span class="contact-info-value">${escapeHtml(formatPhone(contact.phone))}</span>
                        </div>
                    ` : ''}
                    ${contact.email ? `
                        <div class="contact-info-item">
                            <span class="contact-info-icon">📧</span>
                            <span class="contact-info-label">Email:</span>
                            <span class="contact-info-value">${escapeHtml(contact.email)}</span>
                        </div>
                    ` : ''}
                    ${!contact.phone && !contact.email && contact.rawText ? `
                        <div class="contact-info-item">
                            <span class="contact-info-icon">📝</span>
                            <span class="contact-info-label">Info:</span>
                            <span class="contact-info-value">${escapeHtml(contact.rawText.substring(0, 100))}${contact.rawText.length > 100 ? '...' : ''}</span>
                        </div>
                    ` : ''}
                </div>
                <div class="contact-actions">
                    <button class="contact-action-btn" onclick="viewContactDetails('${contact.id}')">View Details</button>
                    ${contact.phone ? `<button class="contact-action-btn primary" onclick="copyToClipboard('${contact.phone}', this)">Copy Phone</button>` : ''}
                    ${contact.email ? `<button class="contact-action-btn primary" onclick="copyToClipboard('${contact.email}', this)">Copy Email</button>` : ''}
                </div>
            </div>
        `;
    }).join('');
    
    // Remove 'new' class after animation
    setTimeout(() => {
        document.querySelectorAll('.contact-card.new').forEach(card => {
            card.classList.remove('new');
        });
    }, 3000);
}

function updateStats() {
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    elements.totalContacts.textContent = state.contacts.length;
    elements.withEmail.textContent = state.contacts.filter(c => c.email).length;
    elements.withPhone.textContent = state.contacts.filter(c => c.phone).length;
    elements.recentContacts.textContent = state.contacts.filter(c => 
        new Date(c.timestamp) >= dayAgo
    ).length;
}

function viewContactDetails(contactId) {
    const contact = state.contacts.find(c => c.id === contactId);
    if (!contact) return;
    
    elements.modalContactName.textContent = contact.name || 'Contact Details';
    elements.modalContactInfo.innerHTML = `
        ${contact.name ? `
            <div class="contact-detail-item">
                <span class="contact-detail-label">Name:</span>
                <span class="contact-detail-value">${escapeHtml(contact.name)}</span>
            </div>
        ` : ''}
        ${contact.phone ? `
            <div class="contact-detail-item">
                <span class="contact-detail-label">Phone:</span>
                <span class="contact-detail-value">${escapeHtml(formatPhone(contact.phone))}</span>
                <button class="copy-btn" onclick="copyToClipboard('${contact.phone}', this)">Copy</button>
            </div>
        ` : ''}
        ${contact.email ? `
            <div class="contact-detail-item">
                <span class="contact-detail-label">Email:</span>
                <span class="contact-detail-value">${escapeHtml(contact.email)}</span>
                <button class="copy-btn" onclick="copyToClipboard('${contact.email}', this)">Copy</button>
            </div>
        ` : ''}
        ${contact.rawText ? `
            <div class="contact-detail-item">
                <span class="contact-detail-label">Original Text:</span>
                <span class="contact-detail-value">${escapeHtml(contact.rawText)}</span>
            </div>
        ` : ''}
    `;
    
    // Load conversation summary if available
    if (contact.source_message) {
        elements.modalConversationSummary.innerHTML = `
            <div style="background: var(--bg-lighter); padding: 16px; border-radius: 8px; white-space: pre-wrap;">${escapeHtml(contact.source_message)}</div>
        `;
    } else {
        elements.modalConversationSummary.innerHTML = '<p style="color: var(--text-muted);">No conversation summary available.</p>';
    }
    
    elements.modalContactDetails.innerHTML = `
        <div class="contact-detail-item">
            <span class="contact-detail-label">Date:</span>
            <span class="contact-detail-value">${formatTimestamp(contact.timestamp)}</span>
        </div>
        ${contact.conversation_id ? `
            <div class="contact-detail-item">
                <span class="contact-detail-label">Conversation ID:</span>
                <span class="contact-detail-value">${escapeHtml(contact.conversation_id)}</span>
            </div>
        ` : ''}
    `;
    
    elements.contactModal.classList.add('active');
}

function copyToClipboard(text, button) {
    navigator.clipboard.writeText(text).then(() => {
        const originalText = button.textContent;
        button.textContent = 'Copied!';
        button.classList.add('copied');
        setTimeout(() => {
            button.textContent = originalText;
            button.classList.remove('copied');
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy:', err);
    });
}

function showNewContactNotification(contact) {
    // Create a temporary notification
    const notification = document.createElement('div');
    notification.className = 'notification success';
    notification.innerHTML = `
        <div class="notification-icon">📇</div>
        <div class="notification-content">
            <div class="notification-title">New Contact Shared</div>
            <div class="notification-message">${escapeHtml(contact.name || 'New contact')} shared their information</div>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">&times;</button>
    `;
    
    // Add to page if notification container exists
    let container = document.getElementById('notificationContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'notificationContainer';
        container.className = 'notification-container';
        document.body.appendChild(container);
    }
    
    container.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentElement) {
            notification.style.animation = 'fadeOut 0.3s ease forwards';
            setTimeout(() => notification.remove(), 300);
        }
    }, 5000);
}

// Close modal
if (elements.modalClose) {
    elements.modalClose.addEventListener('click', () => {
        elements.contactModal.classList.remove('active');
    });
}

if (elements.contactModal) {
    elements.contactModal.addEventListener('click', (e) => {
        if (e.target === elements.contactModal) {
            elements.contactModal.classList.remove('active');
        }
    });
}

// Clear contacts
if (elements.clearContactsBtn) {
    elements.clearContactsBtn.addEventListener('click', async () => {
        if (confirm('Are you sure you want to clear all contacts? This cannot be undone.')) {
            try {
                const response = await fetch(`${API_BASE_URL}/api/contacts/clear`, { method: 'POST' });
                if (response.ok) {
                    state.contacts = [];
                    applyFilters();
                    renderContacts();
                    updateStats();
                }
            } catch (error) {
                console.error('Error clearing contacts:', error);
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
        const diffDays = Math.floor(diffHours / 24);
        
        if (diffSecs < 60) {
            return `${diffSecs}s ago`;
        } else if (diffMins < 60) {
            return `${diffMins}m ago`;
        } else if (diffHours < 24) {
            return `${diffHours}h ago`;
        } else if (diffDays < 7) {
            return `${diffDays}d ago`;
        } else {
            return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
        }
    } catch (error) {
        return '';
    }
}

function formatPhone(phone) {
    if (!phone) return '';
    // Format +12345678901 to +1 (234) 567-8901
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 11 && cleaned.startsWith('1')) {
        const digits = cleaned.substring(1);
        return `+1 (${digits.substring(0, 3)}) ${digits.substring(3, 6)}-${digits.substring(6)}`;
    } else if (cleaned.length === 10) {
        return `(${cleaned.substring(0, 3)}) ${cleaned.substring(3, 6)}-${cleaned.substring(6)}`;
    }
    return phone;
}

// Make functions globally available
window.viewContactDetails = viewContactDetails;
window.copyToClipboard = copyToClipboard;


