// ExpenseTracker Frontend Configuration
window.CONFIG = {
  // If running locally, default to the local Spring Boot backend port.
  // In production (Netlify), replace the URL below with your deployed Render backend URL.
  API_URL: window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:8081'
    : 'https://tracker-backend.onrender.com' // <-- REPLACE WITH YOUR RENDER BACKEND URL
};
