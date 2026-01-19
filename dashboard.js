const API_URL = 'http://localhost:5000/api';

// Motivational quotes
const quotes = [
  "Success is the sum of small efforts repeated day in and day out. - Robert Collier",
  "The secret of getting ahead is getting started. - Mark Twain",
  "Don't watch the clock; do what it does. Keep going. - Sam Levenson",
  "Excellence is not a destination; it is a continuous journey that never ends. - Brian Tracy",
  "You don't have to be great to start, but you have to start to be great. - Zig Ziglar",
  "Motivation is what gets you started. Habit is what keeps you going. - Jim Ryun",
  "The only way to do great work is to love what you do. - Steve Jobs",
  "Believe you can and you're halfway there. - Theodore Roosevelt",
  "It does not matter how slowly you go as long as you do not stop. - Confucius",
  "The future depends on what you do today. - Mahatma Gandhi"
];

let currentEditingHabitId = null;

// Check authentication
function checkAuth() {
  const token = localStorage.getItem('token');
  if (!token) {
    window.location.href = 'index.html';
  }
}

// Get authorization header
function getAuthHeader() {
  const token = localStorage.getItem('token');
  return { 'Authorization': `Bearer ${token}` };
}

// Display current date
function displayDate() {
  const options = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
  const date = new Date().toLocaleDateString('en-US', options);
  document.getElementById('dateDisplay').textContent = date;
}

// Display random quote
function displayQuote() {
  const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
  document.getElementById('quote').textContent = `"${randomQuote}"`;
}

// Fetch and display habits
async function loadHabits() {
  try {
    const response = await fetch(`${API_URL}/habits`, {
      headers: getAuthHeader()
    });

    if (!response.ok) {
      if (response.status === 401) {
        localStorage.clear();
        window.location.href = 'index.html';
      }
      throw new Error('Failed to fetch habits');
    }

    const habits = await response.json();
    displayHabits(habits);
    updateStats(habits);
  } catch (err) {
    console.error('Error loading habits:', err);
  }
}

// Display habits in grid
function displayHabits(habits) {
  const habitsList = document.getElementById('habitsList');

  if (habits.length === 0) {
    habitsList.innerHTML = '<p class="empty-state">No habits yet. Add one to get started!</p>';
    return;
  }

  habitsList.innerHTML = habits.map(habit => `
    <div class="habit-card ${habit.completed_today ? 'completed' : ''}">
      <div class="habit-header">
        <h3 class="habit-title">${escapeHtml(habit.habit_name)}</h3>
        <div style="position: relative;">
          <button class="habit-menu" onclick="toggleMenu(event, ${habit.id})">⋮</button>
          <div class="dropdown-menu" id="menu-${habit.id}">
            <button onclick="openEditModal(${habit.id}, '${escapeHtml(habit.habit_name)}', '${escapeHtml(habit.daily_goal)}')">Edit</button>
            <button class="btn-delete" onclick="deleteHabit(${habit.id})">Delete</button>
          </div>
        </div>
      </div>
      <p class="habit-goal">Goal: ${escapeHtml(habit.daily_goal)}</p>
      
      <div class="streak-info">
        <span class="streak-icon">🔥</span>
        <span>${habit.streak} day streak</span>
      </div>

      <div class="progress-bar">
        <div class="progress-fill" style="width: ${habit.completed_today ? '100' : '0'}%"></div>
      </div>

      <button 
        class="btn-complete" 
        onclick="toggleHabitCompletion(${habit.id}, ${habit.completed_today ? 1 : 0})"
      >
        ${habit.completed_today ? '✓ Completed Today' : 'Mark as Complete'}
      </button>
    </div>
  `).join('');
}

// Toggle habit completion
async function toggleHabitCompletion(habitId, isCompleted) {
  try {
    const endpoint = isCompleted ? 'uncomplete' : 'complete';
    const response = await fetch(`${API_URL}/habits/${habitId}/${endpoint}`, {
      method: 'POST',
      headers: getAuthHeader()
    });

    if (response.ok) {
      loadHabits();
    }
  } catch (err) {
    console.error('Error toggling completion:', err);
  }
}

// Delete habit
async function deleteHabit(habitId) {
  if (!confirm('Are you sure you want to delete this habit?')) {
    return;
  }

  try {
    const response = await fetch(`${API_URL}/habits/${habitId}`, {
      method: 'DELETE',
      headers: getAuthHeader()
    });

    if (response.ok) {
      loadHabits();
    }
  } catch (err) {
    console.error('Error deleting habit:', err);
  }
}

// Toggle dropdown menu
function toggleMenu(event, habitId) {
  event.stopPropagation();
  const menu = document.getElementById(`menu-${habitId}`);
  
  // Close all other menus
  document.querySelectorAll('.dropdown-menu').forEach(m => {
    if (m !== menu) m.classList.remove('show');
  });

  menu.classList.toggle('show');
}

// Close menus when clicking outside
document.addEventListener('click', () => {
  document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('show'));
});

// Open edit modal
function openEditModal(habitId, habitName, dailyGoal) {
  currentEditingHabitId = habitId;
  document.getElementById('editHabitName').value = habitName;
  document.getElementById('editDailyGoal').value = dailyGoal;
  document.getElementById('editModal').classList.remove('hidden');
}

// Close edit modal
function closeEditModal() {
  document.getElementById('editModal').classList.add('hidden');
  currentEditingHabitId = null;
}

// Update stats
function updateStats(habits) {
  const total = habits.length;
  const completed = habits.filter(h => h.completed_today).length;
  const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

  document.getElementById('totalHabits').textContent = total;
  document.getElementById('todayComplete').textContent = completed;
  document.getElementById('completionRate').textContent = `${rate}%`;
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Add new habit
document.getElementById('newHabitForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const habitName = document.getElementById('habitName').value;
  const dailyGoal = document.getElementById('dailyGoal').value;

  try {
    const response = await fetch(`${API_URL}/habits`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify({ habit_name: habitName, daily_goal: dailyGoal })
    });

    if (response.ok) {
      document.getElementById('newHabitForm').reset();
      loadHabits();
    }
  } catch (err) {
    console.error('Error adding habit:', err);
  }
});

// Edit habit form
document.getElementById('editHabitForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const habitName = document.getElementById('editHabitName').value;
  const dailyGoal = document.getElementById('editDailyGoal').value;

  try {
    const response = await fetch(`${API_URL}/habits/${currentEditingHabitId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify({ habit_name: habitName, daily_goal: dailyGoal })
    });

    if (response.ok) {
      closeEditModal();
      loadHabits();
    }
  } catch (err) {
    console.error('Error editing habit:', err);
  }
});

// Close modal buttons
document.getElementById('closeModal').addEventListener('click', closeEditModal);
document.getElementById('cancelEdit').addEventListener('click', closeEditModal);

// Close modal when clicking outside
document.getElementById('editModal').addEventListener('click', (e) => {
  if (e.target.id === 'editModal') {
    closeEditModal();
  }
});

// Logout
document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.clear();
  window.location.href = 'index.html';
});

// Initialize on page load
window.addEventListener('load', () => {
  checkAuth();
  displayDate();
  displayQuote();
  loadHabits();
});
