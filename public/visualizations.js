/**
 * Handles live dynamic visualizations for summarization, topics, and word frequency
 */

let wordFrequencyChart = null;
let topicDistributionChart = null;
let activityTimelineChart = null;

const chartColors = {
  primary: '#6366f1',
  secondary: '#8b5cf6',
  accent: '#ec4899',
  success: '#10b981',
  warning: '#f59e0b',
  info: '#3b82f6',
  colors: ['#6366f1', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#14b8a6']
};

/**
 * Initialize all charts
 */
function initializeCharts() {
  initializeWordFrequencyChart();
  initializeTopicDistributionChart();
  initializeActivityTimelineChart();
}

/**
 * Initialize word frequency chart (bar chart)
 */
function initializeWordFrequencyChart() {
  const ctx = document.getElementById('wordFrequencyChart');
  if (!ctx) return;

  wordFrequencyChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: [],
      datasets: [{
        label: 'Word Frequency',
        data: [],
        backgroundColor: chartColors.primary,
        borderColor: chartColors.primary,
        borderWidth: 1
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
          callbacks: {
            label: function(context) {
              return `${context.parsed.y} occurrence${context.parsed.y !== 1 ? 's' : ''}`;
            }
          }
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
 * Initialize topic distribution chart (doughnut chart)
 */
function initializeTopicDistributionChart() {
  const ctx = document.getElementById('topicDistributionChart');
  if (!ctx) return;

  topicDistributionChart = new Chart(ctx, {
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
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              const label = context.label || '';
              const value = context.parsed || 0;
              return `${label}: ${value} discussion${value !== 1 ? 's' : ''}`;
            }
          }
        }
      }
    }
  });
}

/**
 * Initialize activity timeline chart (line chart)
 */
function initializeActivityTimelineChart() {
  const ctx = document.getElementById('activityTimelineChart');
  if (!ctx) return;

  activityTimelineChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: 'Transcriptions',
        data: [],
        borderColor: chartColors.accent,
        backgroundColor: chartColors.accent + '20',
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
            minRotation: 45,
            maxTicksLimit: 12
          }
        }
      },
      interaction: {
        mode: 'nearest',
        axis: 'x',
        intersect: false
      }
    }
  });
}

/**
 * Update word frequency chart
 */
async function updateWordFrequencyChart() {
  if (!wordFrequencyChart) return;

  try {
    const response = await fetch(`${API_BASE_URL}/api/word-frequency?limit=15`);
    const data = await response.json();
    
    if (data.wordFrequency && data.wordFrequency.length > 0) {
      const labels = data.wordFrequency.map(item => item.word);
      const counts = data.wordFrequency.map(item => item.count);
      
      wordFrequencyChart.data.labels = labels;
      wordFrequencyChart.data.datasets[0].data = counts;
      wordFrequencyChart.update('none'); // 'none' for smooth animation
    } else {
      wordFrequencyChart.data.labels = [];
      wordFrequencyChart.data.datasets[0].data = [];
      wordFrequencyChart.update('none');
    }
  } catch (error) {
    console.error('Error updating word frequency chart:', error);
  }
}

/**
 * Update topic distribution chart
 */
function updateTopicDistributionChart(topics) {
  if (!topicDistributionChart) return;

  if (!topics || topics.length === 0) {
    topicDistributionChart.data.labels = [];
    topicDistributionChart.data.datasets[0].data = [];
    topicDistributionChart.update('none');
    return;
  }

  const labels = topics.map(topic => {
    return typeof topic === 'string' ? topic : topic.topic || 'Unknown';
  });

  // Count discussions per topic
  const data = topics.map(topic => {
    if (typeof topic === 'string') return 1;
    const discussions = topic.discussions || [];
    return Math.max(discussions.length, 1); // At least 1 for visibility
  });

  topicDistributionChart.data.labels = labels;
  topicDistributionChart.data.datasets[0].data = data;
  
  // Ensure we have enough colors
  const colors = [...chartColors.colors];
  while (colors.length < topics.length) {
    colors.push(...chartColors.colors);
  }
  topicDistributionChart.data.datasets[0].backgroundColor = colors.slice(0, topics.length);
  
  topicDistributionChart.update('none');
}

/**
 * Update activity timeline chart
 */
function updateActivityTimelineChart(transcriptions) {
  if (!activityTimelineChart) return;

  if (!transcriptions || transcriptions.length === 0) {
    activityTimelineChart.data.labels = [];
    activityTimelineChart.data.datasets[0].data = [];
    activityTimelineChart.update('none');
    return;
  }

  // Group transcriptions by time buckets (last 30 time slots)
  const now = new Date();
  const timeSlots = 30;
  const intervalMs = 60 * 1000; // 1 minute intervals
  const labels = [];
  const data = new Array(timeSlots).fill(0);

  // Create time labels (going backwards from now)
  for (let i = timeSlots - 1; i >= 0; i--) {
    const time = new Date(now.getTime() - i * intervalMs);
    labels.push(time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));
  }

  // Count transcriptions in each time bucket
  transcriptions.forEach(transcription => {
    const transTime = new Date(transcription.timestamp);
    const diffMs = now.getTime() - transTime.getTime();
    const slotIndex = Math.floor(diffMs / intervalMs);
    
    if (slotIndex >= 0 && slotIndex < timeSlots) {
      data[slotIndex]++;
    }
  });

  activityTimelineChart.data.labels = labels;
  activityTimelineChart.data.datasets[0].data = data;
  activityTimelineChart.update('none');
}

/**
 * Update all charts
 */
async function updateAllCharts(transcriptions, topics) {
  await updateWordFrequencyChart();
  updateTopicDistributionChart(topics);
  updateActivityTimelineChart(transcriptions);
}

/**
 * Reset all charts
 */
function resetAllCharts() {
  if (wordFrequencyChart) {
    wordFrequencyChart.data.labels = [];
    wordFrequencyChart.data.datasets[0].data = [];
    wordFrequencyChart.update('none');
  }
  
  if (topicDistributionChart) {
    topicDistributionChart.data.labels = [];
    topicDistributionChart.data.datasets[0].data = [];
    topicDistributionChart.update('none');
  }
  
  if (activityTimelineChart) {
    activityTimelineChart.data.labels = [];
    activityTimelineChart.data.datasets[0].data = [];
    activityTimelineChart.update('none');
  }
}

// Export functions for use in app.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    initializeCharts,
    updateAllCharts,
    resetAllCharts
  };
}






