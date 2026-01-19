const API_URL = 'http://localhost:5000/api';

// Toggle between login and register forms
function toggleForms() {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  loginForm.classList.toggle('hidden');
  registerForm.classList.toggle('hidden');
}

// Show error message
function showError(elementId, message) {
  const errorDiv = document.getElementById(elementId);
  errorDiv.textContent = message;
  errorDiv.classList.add('show');
  setTimeout(() => {
    errorDiv.classList.remove('show');
  }, 5000);
}

// Login handler
document.getElementById('loginFormElement').addEventListener('submit', async (e) => {
  e.preventDefault();

  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;

  try {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      showError('loginError', data.error || 'Login failed');
      return;
    }

    // Store token in localStorage
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));

    // Redirect to dashboard
    window.location.href = 'dashboard.html';
  } catch (err) {
    console.error('Login error:', err);
    showError('loginError', 'Network error. Please try again.');
  }
});

// Register handler
document.getElementById('registerFormElement').addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = document.getElementById('registerName').value;
  const email = document.getElementById('registerEmail').value;
  const password = document.getElementById('registerPassword').value;

  try {
    const response = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      showError('registerError', data.error || 'Registration failed');
      return;
    }

    // Show success and switch to login
    alert('Account created successfully! Please log in.');
    toggleForms();
    document.getElementById('registerFormElement').reset();
  } catch (err) {
    console.error('Register error:', err);
    showError('registerError', 'Network error. Please try again.');
  }
});

// Redirect to dashboard if already logged in
window.addEventListener('load', () => {
  const token = localStorage.getItem('token');
  if (token) {
    window.location.href = 'dashboard.html';
  }
});
