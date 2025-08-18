const loginForm = document.getElementById('loginForm');
const reportForm = document.getElementById('reportForm');
const filters = document.getElementById('filters');
const reportOutput = document.getElementById('reportOutput');

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value;
  const password = document.getElementById('password').value;

  const res = await fetch('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });

  if (res.ok) {
    loginForm.style.display = 'none';
    filters.style.display = 'block';
  } else {
    alert('Login failed');
  }
});

reportForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = {
    startDate: document.getElementById('startDate').value,
    endDate: document.getElementById('endDate').value,
    status: document.getElementById('status').value
  };

  const res = await fetch('/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });

  if (res.ok) {
    const json = await res.json();
    reportOutput.textContent = JSON.stringify(json, null, 2);
  } else {
    reportOutput.textContent = 'Failed to generate report';
  }
});
