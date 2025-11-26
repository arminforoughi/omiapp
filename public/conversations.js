/**
 * Conversation Visualizations
 * Fetches conversation data and displays various charts and statistics
 */

const chartColors = {
    primary: '#6366f1',
    secondary: '#8b5cf6',
    accent: '#ec4899',
    success: '#10b981',
    warning: '#f59e0b',
    info: '#3b82f6',
    colors: ['#6366f1', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#14b8a6']
};

let charts = {};

/**
 * Initialize all charts
 */
function initializeCharts() {
    charts.volume = createVolumeChart();
    charts.length = createLengthChart();
    charts.userActivity = createUserActivityChart();
    charts.hourly = createHourlyChart();
    charts.daily = createDailyChart();
    charts.duration = createDurationChart();
    charts.confidence = createConfidenceChart();
}

/**
 * Create volume over time chart
 */
function createVolumeChart() {
    const ctx = document.getElementById('volumeChart');
    if (!ctx) return null;

    return new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Conversations',
                data: [],
                borderColor: chartColors.primary,
                backgroundColor: chartColors.primary + '20',
                tension: 0.4,
                fill: true,
                pointRadius: 3,
                pointHoverRadius: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    mode: 'index',
                    intersect: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                },
                x: {
                    ticks: {
                        maxRotation: 45,
                        minRotation: 45
                    }
                }
            }
        }
    });
}

/**
 * Create conversation length distribution chart
 */
function createLengthChart() {
    const ctx = document.getElementById('lengthChart');
    if (!ctx) return null;

    return new Chart(ctx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Count',
                data: [],
                backgroundColor: chartColors.secondary,
                borderColor: chartColors.secondary,
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

/**
 * Create user activity chart
 */
function createUserActivityChart() {
    const ctx = document.getElementById('userActivityChart');
    if (!ctx) return null;

    return new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: [],
            datasets: [{
                data: [],
                backgroundColor: chartColors.colors,
                borderWidth: 2,
                borderColor: '#ffffff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        boxWidth: 12,
                        padding: 8,
                        font: {
                            size: 11
                        }
                    }
                }
            }
        }
    });
}

/**
 * Create hourly activity pattern chart
 */
function createHourlyChart() {
    const ctx = document.getElementById('hourlyChart');
    if (!ctx) return null;

    return new Chart(ctx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Conversations',
                data: [],
                backgroundColor: chartColors.accent,
                borderColor: chartColors.accent,
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

/**
 * Create daily activity timeline chart
 */
function createDailyChart() {
    const ctx = document.getElementById('dailyChart');
    if (!ctx) return null;

    return new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Daily Conversations',
                data: [],
                borderColor: chartColors.success,
                backgroundColor: chartColors.success + '20',
                tension: 0.4,
                fill: true,
                pointRadius: 4,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    mode: 'index',
                    intersect: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                },
                x: {
                    ticks: {
                        maxRotation: 45,
                        minRotation: 45
                    }
                }
            }
        }
    });
}

/**
 * Create duration over time chart
 */
function createDurationChart() {
    const ctx = document.getElementById('durationChart');
    if (!ctx) return null;

    return new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Avg Duration (s)',
                data: [],
                borderColor: chartColors.warning,
                backgroundColor: chartColors.warning + '20',
                tension: 0.4,
                fill: true,
                pointRadius: 3,
                pointHoverRadius: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true
                },
                x: {
                    ticks: {
                        maxRotation: 45,
                        minRotation: 45
                    }
                }
            }
        }
    });
}

/**
 * Create confidence distribution chart
 */
function createConfidenceChart() {
    const ctx = document.getElementById('confidenceChart');
    if (!ctx) return null;

    return new Chart(ctx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Count',
                data: [],
                backgroundColor: chartColors.info,
                borderColor: chartColors.info,
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

/**
 * Update statistics cards
 */
function updateStatistics(transcriptions) {
    const totalConversations = transcriptions.length;
    const totalWords = transcriptions.reduce((sum, t) => {
        return sum + (t.text ? t.text.split(/\s+/).length : 0);
    }, 0);
    const avgLength = totalConversations > 0 ? Math.round(totalWords / totalConversations) : 0;
    
    const uniqueUsers = new Set(transcriptions.filter(t => t.uid).map(t => t.uid)).size;
    
    const durations = transcriptions.filter(t => t.duration && t.duration > 0).map(t => t.duration);
    const avgDuration = durations.length > 0 
        ? (durations.reduce((a, b) => a + b, 0) / durations.length 
        : 0;
    const totalDuration = durations.reduce((a, b) => a + b, 0);

    document.getElementById('totalConversations').textContent = totalConversations.toLocaleString();
    document.getElementById('totalWords').textContent = totalWords.toLocaleString();
    document.getElementById('avgLength').textContent = avgLength.toLocaleString();
    document.getElementById('uniqueUsers').textContent = uniqueUsers.toLocaleString();
    document.getElementById('avgDuration').textContent = avgDuration > 0 ? avgDuration.toFixed(1) + 's' : '0s';
    document.getElementById('totalDuration').textContent = totalDuration > 3600 
        ? (totalDuration / 3600).toFixed(1) + 'h' 
        : (totalDuration / 60).toFixed(1) + 'm';
}

/**
 * Update volume chart
 */
function updateVolumeChart(transcriptions) {
    if (!charts.volume) return;

    // Group by time buckets (last 30 time slots)
    const now = new Date();
    const timeSlots = 30;
    const intervalMs = 60 * 60 * 1000; // 1 hour intervals
    const labels = [];
    const data = new Array(timeSlots).fill(0);

    for (let i = timeSlots - 1; i >= 0; i--) {
        const time = new Date(now.getTime() - i * intervalMs);
        labels.push(time.toLocaleString('en-US', { 
            month: 'short', 
            day: 'numeric', 
            hour: '2-digit' 
        }));
    }

    transcriptions.forEach(trans => {
        const transTime = new Date(trans.timestamp);
        const diffMs = now.getTime() - transTime.getTime();
        const slotIndex = Math.floor(diffMs / intervalMs);
        
        if (slotIndex >= 0 && slotIndex < timeSlots) {
            data[slotIndex]++;
        }
    });

    charts.volume.data.labels = labels;
    charts.volume.data.datasets[0].data = data;
    charts.volume.update('none');
}

/**
 * Update length distribution chart
 */
function updateLengthChart(transcriptions) {
    if (!charts.length) return;

    const lengths = transcriptions.map(t => t.text ? t.text.split(/\s+/).length : 0);
    const bins = [0, 10, 20, 30, 50, 100, 200, 500, Infinity];
    const binLabels = ['0-10', '10-20', '20-30', '30-50', '50-100', '100-200', '200-500', '500+'];
    const binCounts = new Array(bins.length - 1).fill(0);

    lengths.forEach(length => {
        for (let i = 0; i < bins.length - 1; i++) {
            if (length >= bins[i] && length < bins[i + 1]) {
                binCounts[i]++;
                break;
            }
        }
    });

    charts.length.data.labels = binLabels;
    charts.length.data.datasets[0].data = binCounts;
    charts.length.update('none');
}

/**
 * Update user activity chart
 */
function updateUserActivityChart(transcriptions) {
    if (!charts.userActivity) return;

    const userCounts = {};
    transcriptions.forEach(t => {
        const uid = t.uid || 'Unknown';
        userCounts[uid] = (userCounts[uid] || 0) + 1;
    });

    const sortedUsers = Object.entries(userCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8); // Top 8 users

    const labels = sortedUsers.map(([uid]) => uid.substring(0, 12) + (uid.length > 12 ? '...' : ''));
    const data = sortedUsers.map(([, count]) => count);

    // Ensure enough colors
    const colors = [...chartColors.colors];
    while (colors.length < sortedUsers.length) {
        colors.push(...chartColors.colors);
    }

    charts.userActivity.data.labels = labels;
    charts.userActivity.data.datasets[0].data = data;
    charts.userActivity.data.datasets[0].backgroundColor = colors.slice(0, sortedUsers.length);
    charts.userActivity.update('none');
}

/**
 * Update hourly activity chart
 */
function updateHourlyChart(transcriptions) {
    if (!charts.hourly) return;

    const hourlyCounts = new Array(24).fill(0);
    const labels = Array.from({ length: 24 }, (_, i) => {
        const hour = i % 12 || 12;
        const period = i < 12 ? 'AM' : 'PM';
        return `${hour}${period}`;
    });

    transcriptions.forEach(t => {
        const date = new Date(t.timestamp);
        const hour = date.getHours();
        hourlyCounts[hour]++;
    });

    charts.hourly.data.labels = labels;
    charts.hourly.data.datasets[0].data = hourlyCounts;
    charts.hourly.update('none');
}

/**
 * Update daily activity chart
 */
function updateDailyChart(transcriptions) {
    if (!charts.daily) return;

    const dailyCounts = {};
    transcriptions.forEach(t => {
        const date = new Date(t.timestamp);
        const dateKey = date.toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric' 
        });
        dailyCounts[dateKey] = (dailyCounts[dateKey] || 0) + 1;
    });

    const sortedDates = Object.keys(dailyCounts).sort((a, b) => {
        return new Date(a) - new Date(b);
    });

    const labels = sortedDates;
    const data = sortedDates.map(date => dailyCounts[date]);

    charts.daily.data.labels = labels;
    charts.daily.data.datasets[0].data = data;
    charts.daily.update('none');
}

/**
 * Update duration chart
 */
function updateDurationChart(transcriptions) {
    if (!charts.duration) return;

    // Group by time buckets and calculate average duration
    const now = new Date();
    const timeSlots = 20;
    const intervalMs = 60 * 60 * 1000; // 1 hour intervals
    const labels = [];
    const durationSums = new Array(timeSlots).fill(0);
    const durationCounts = new Array(timeSlots).fill(0);

    for (let i = timeSlots - 1; i >= 0; i--) {
        const time = new Date(now.getTime() - i * intervalMs);
        labels.push(time.toLocaleString('en-US', { 
            month: 'short', 
            day: 'numeric', 
            hour: '2-digit' 
        }));
    }

    transcriptions.forEach(trans => {
        if (trans.duration && trans.duration > 0) {
            const transTime = new Date(trans.timestamp);
            const diffMs = now.getTime() - transTime.getTime();
            const slotIndex = Math.floor(diffMs / intervalMs);
            
            if (slotIndex >= 0 && slotIndex < timeSlots) {
                durationSums[slotIndex] += trans.duration;
                durationCounts[slotIndex]++;
            }
        }
    });

    const avgDurations = durationSums.map((sum, i) => 
        durationCounts[i] > 0 ? sum / durationCounts[i] : 0
    );

    charts.duration.data.labels = labels;
    charts.duration.data.datasets[0].data = avgDurations;
    charts.duration.update('none');
}

/**
 * Update confidence chart
 */
function updateConfidenceChart(transcriptions) {
    if (!charts.confidence) return;

    const confidences = transcriptions
        .filter(t => t.confidence !== undefined && t.confidence !== null)
        .map(t => t.confidence);

    if (confidences.length === 0) {
        charts.confidence.data.labels = [];
        charts.confidence.data.datasets[0].data = [];
        charts.confidence.update('none');
        return;
    }

    // Create bins for confidence values (typically negative log probabilities)
    const minConf = Math.min(...confidences);
    const maxConf = Math.max(...confidences);
    const binCount = 10;
    const binSize = (maxConf - minConf) / binCount;
    const bins = new Array(binCount).fill(0);
    const binLabels = [];

    for (let i = 0; i < binCount; i++) {
        const binStart = minConf + i * binSize;
        const binEnd = binStart + binSize;
        binLabels.push(`${binStart.toFixed(2)} to ${binEnd.toFixed(2)}`);
    }

    confidences.forEach(conf => {
        const binIndex = Math.min(
            Math.floor((conf - minConf) / binSize),
            binCount - 1
        );
        bins[binIndex]++;
    });

    charts.confidence.data.labels = binLabels;
    charts.confidence.data.datasets[0].data = bins;
    charts.confidence.update('none');
}

/**
 * Fetch and update all visualizations
 */
async function loadConversations() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/transcriptions?limit=10000`);
        const data = await response.json();
        const transcriptions = data.transcriptions || [];

        updateStatistics(transcriptions);
        updateVolumeChart(transcriptions);
        updateLengthChart(transcriptions);
        updateUserActivityChart(transcriptions);
        updateHourlyChart(transcriptions);
        updateDailyChart(transcriptions);
        updateDurationChart(transcriptions);
        updateConfidenceChart(transcriptions);
    } catch (error) {
        console.error('Error loading conversations:', error);
    }
}

/**
 * Initialize page
 */
document.addEventListener('DOMContentLoaded', () => {
    initializeCharts();
    loadConversations();

    // Refresh button
    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
            loadConversations();
        });
    }
});



