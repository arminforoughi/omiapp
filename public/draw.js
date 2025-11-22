// Initialize Socket.IO connection
let socket;
try {
    if (typeof io !== 'undefined') {
        // Connect to Railway backend
        socket = io(API_BASE_URL, {
            transports: ['polling', 'websocket']
        });
        console.log('Socket.IO initialized for drawing page');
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

// Drawing state
const drawingState = {
    currentImage: null,
    drawingHistory: []
};

// DOM elements
const elements = {
    canvas: document.getElementById('drawingCanvas'),
    descriptionInput: document.getElementById('descriptionInput'),
    generateBtn: document.getElementById('generateBtn'),
    clearBtn: document.getElementById('clearBtn'),
    downloadBtn: document.getElementById('downloadBtn'),
    statusMessage: document.getElementById('statusMessage'),
    drawingHistory: document.getElementById('drawingHistory')
};

// Initialize canvas
const ctx = elements.canvas.getContext('2d');
elements.canvas.width = 800;
elements.canvas.height = 600;

// Set canvas display size (responsive)
function resizeCanvas() {
    const container = elements.canvas.parentElement;
    const containerWidth = container.clientWidth - 48; // Account for padding
    const maxWidth = 800;
    const maxHeight = 600;
    
    const scale = Math.min(containerWidth / maxWidth, 1);
    elements.canvas.style.width = `${maxWidth * scale}px`;
    elements.canvas.style.height = `${maxHeight * scale}px`;
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Draw placeholder on canvas
function drawPlaceholder() {
    ctx.clearRect(0, 0, elements.canvas.width, elements.canvas.height);
    ctx.fillStyle = '#f3f4f6';
    ctx.fillRect(0, 0, elements.canvas.width, elements.canvas.height);
    
    ctx.fillStyle = '#9ca3af';
    ctx.font = '24px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Drawing will appear here', elements.canvas.width / 2, elements.canvas.height / 2);
}

// Initialize with placeholder
drawPlaceholder();

// Load drawing history from localStorage
function loadDrawingHistory() {
    try {
        const saved = localStorage.getItem('drawingHistory');
        if (saved) {
            drawingState.drawingHistory = JSON.parse(saved);
            renderDrawingHistory();
        }
    } catch (error) {
        console.error('Error loading drawing history:', error);
    }
}

// Save drawing to history
function saveToHistory(imageUrl, description) {
    const drawing = {
        id: Date.now().toString(),
        imageUrl,
        description,
        timestamp: new Date().toISOString()
    };
    
    drawingState.drawingHistory.unshift(drawing);
    // Keep only last 20 drawings
    if (drawingState.drawingHistory.length > 20) {
        drawingState.drawingHistory = drawingState.drawingHistory.slice(0, 20);
    }
    
    try {
        localStorage.setItem('drawingHistory', JSON.stringify(drawingState.drawingHistory));
    } catch (error) {
        console.error('Error saving to localStorage:', error);
    }
    
    renderDrawingHistory();
}

// Render drawing history
function renderDrawingHistory() {
    if (drawingState.drawingHistory.length === 0) {
        elements.drawingHistory.innerHTML = `
            <div class="empty-state">
                <p>No drawings yet. Generate your first drawing above!</p>
            </div>
        `;
        return;
    }
    
    elements.drawingHistory.innerHTML = drawingState.drawingHistory.map(drawing => `
        <div class="drawing-item" data-id="${drawing.id}">
            <img src="${drawing.imageUrl}" alt="${escapeHtml(drawing.description)}" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27150%27 height=%27150%27%3E%3Crect fill=%27%23f3f4f6%27 width=%27150%27 height=%27150%27/%3E%3Ctext x=%2750%25%27 y=%2750%25%27 text-anchor=%27middle%27 dy=%27.3em%27 fill=%27%239ca3af%27%3EImage%3C/text%3E%3C/svg%3E'">
            <div class="description" title="${escapeHtml(drawing.description)}">${escapeHtml(drawing.description)}</div>
        </div>
    `).join('');
    
    // Add click handlers
    elements.drawingHistory.querySelectorAll('.drawing-item').forEach(item => {
        item.addEventListener('click', () => {
            const id = item.dataset.id;
            const drawing = drawingState.drawingHistory.find(d => d.id === id);
            if (drawing) {
                loadDrawingToCanvas(drawing.imageUrl);
            }
        });
    });
}

// Load drawing to canvas
function loadDrawingToCanvas(imageUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
        ctx.clearRect(0, 0, elements.canvas.width, elements.canvas.height);
        
        // Calculate scaling to fit canvas
        const scale = Math.min(
            elements.canvas.width / img.width,
            elements.canvas.height / img.height
        );
        const x = (elements.canvas.width - img.width * scale) / 2;
        const y = (elements.canvas.height - img.height * scale) / 2;
        
        ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
        drawingState.currentImage = imageUrl;
    };
    img.onerror = () => {
        showStatus('Failed to load image', 'error');
    };
    img.src = imageUrl;
}

// Show status message
function showStatus(message, type = 'loading') {
    elements.statusMessage.textContent = message;
    elements.statusMessage.className = `status-message ${type}`;
    elements.statusMessage.style.display = 'block';
    
    if (type === 'success') {
        setTimeout(() => {
            elements.statusMessage.style.display = 'none';
        }, 3000);
    }
}

// Generate drawing
async function generateDrawing() {
    const description = elements.descriptionInput.value.trim();
    
    if (!description) {
        showStatus('Please enter a description', 'error');
        return;
    }
    
    // Check for trigger words in description
    const triggerWords = ['draw', 'sketch', 'paint', 'create image', 'generate picture'];
    const hasTriggerWord = triggerWords.some(trigger => 
        description.toLowerCase().includes(trigger.toLowerCase())
    );
    
    // Extract description (remove trigger word if present)
    let cleanDescription = description;
    if (hasTriggerWord) {
        for (const trigger of triggerWords) {
            const regex = new RegExp(`\\b${trigger}\\b`, 'gi');
            cleanDescription = cleanDescription.replace(regex, '').trim();
        }
    }
    
    if (!cleanDescription) {
        showStatus('Please provide a description of what to draw', 'error');
        return;
    }
    
    // Disable button
    elements.generateBtn.disabled = true;
    showStatus('Generating your drawing...', 'loading');
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/generate-drawing`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ description: cleanDescription })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Failed to generate drawing');
        }
        
        if (data.imageUrl) {
            loadDrawingToCanvas(data.imageUrl);
            saveToHistory(data.imageUrl, cleanDescription);
            showStatus('Drawing generated successfully!', 'success');
            elements.descriptionInput.value = '';
        } else {
            throw new Error('No image URL received');
        }
    } catch (error) {
        console.error('Error generating drawing:', error);
        showStatus(`Error: ${error.message}`, 'error');
    } finally {
        elements.generateBtn.disabled = false;
    }
}

// Listen for drawing commands from socket (for voice commands)
socket.on('draw-command', (data) => {
    if (data.description) {
        elements.descriptionInput.value = data.description;
        generateDrawing();
    }
});

// Event listeners
elements.generateBtn.addEventListener('click', generateDrawing);

elements.descriptionInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && e.ctrlKey) {
        generateDrawing();
    }
});

elements.clearBtn.addEventListener('click', () => {
    drawPlaceholder();
    drawingState.currentImage = null;
});

elements.downloadBtn.addEventListener('click', () => {
    if (!drawingState.currentImage) {
        showStatus('No drawing to download', 'error');
        return;
    }
    
    const link = document.createElement('a');
    link.download = `drawing-${Date.now()}.png`;
    link.href = drawingState.currentImage;
    link.click();
});

// Utility function
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Load history on page load
loadDrawingHistory();

// Listen for transcription updates that might contain draw commands
socket.on('data-updated', (update) => {
    if (update.type === 'transcription' && update.data && update.data.text) {
        const text = update.data.text.toLowerCase();
        const triggerWords = ['draw', 'sketch', 'paint', 'create image', 'generate picture'];
        
        const hasTrigger = triggerWords.some(trigger => text.includes(trigger));
        
        if (hasTrigger) {
            // Extract the drawing description
            let description = update.data.text;
            for (const trigger of triggerWords) {
                const regex = new RegExp(`\\b${trigger}\\b`, 'gi');
                description = description.replace(regex, '').trim();
            }
            
            if (description) {
                elements.descriptionInput.value = description;
                generateDrawing();
            }
        }
    }
});





