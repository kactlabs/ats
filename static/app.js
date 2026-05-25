/* ===== STATE ===== */
let currentToken = null;
let currentUsername = null;
let selectedFile = null;

/* ===== INIT ===== */
window.addEventListener("DOMContentLoaded", () => {
  // Restore session
  const savedToken = sessionStorage.getItem("ats_token");
  const savedUser  = sessionStorage.getItem("ats_username");
  if (savedToken && savedUser) {
    currentToken    = savedToken;
    currentUsername = savedUser;
    showApp();
  }

  // Restore theme preference
  const savedTheme = localStorage.getItem("ats_theme") || "light";
  applyTheme(savedTheme);
});

/* ===== THEME ===== */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("ats_theme", theme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
}

/* ===== AUTH TABS ===== */
function switchTab(tab) {
  document.getElementById("login-form").classList.toggle("hidden", tab !== "login");
  document.getElementById("register-form").classList.toggle("hidden", tab !== "register");
  document.getElementById("tab-login").classList.toggle("active", tab === "login");
  document.getElementById("tab-register").classList.toggle("active", tab === "register");
  document.getElementById("login-error").textContent = "";
  document.getElementById("register-error").textContent = "";
}

/* ===== LOGIN ===== */
async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value;
  const errEl    = document.getElementById("login-error");
  errEl.textContent = "";

  const form = new FormData();
  form.append("username", username);
  form.append("password", password);

  try {
    const res  = await fetch("/api/login", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) { errEl.textContent = data.detail || "Login failed"; return; }
    currentToken    = data.token;
    currentUsername = data.username;
    sessionStorage.setItem("ats_token",    currentToken);
    sessionStorage.setItem("ats_username", currentUsername);
    showApp();
    showToast("Welcome back, " + currentUsername, "success");
  } catch {
    errEl.textContent = "Network error. Please try again.";
  }
}

/* ===== REGISTER ===== */
async function handleRegister(e) {
  e.preventDefault();
  const username = document.getElementById("reg-username").value.trim();
  const password = document.getElementById("reg-password").value;
  const errEl    = document.getElementById("register-error");
  errEl.textContent = "";

  const form = new FormData();
  form.append("username", username);
  form.append("password", password);

  try {
    const res  = await fetch("/api/register", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) { errEl.textContent = data.detail || "Registration failed"; return; }
    currentToken    = data.token;
    currentUsername = data.username;
    sessionStorage.setItem("ats_token",    currentToken);
    sessionStorage.setItem("ats_username", currentUsername);
    showApp();
    showToast("Account created. Welcome, " + currentUsername, "success");
  } catch {
    errEl.textContent = "Network error. Please try again.";
  }
}

/* ===== LOGOUT ===== */
function logout() {
  currentToken    = null;
  currentUsername = null;
  selectedFile    = null;
  sessionStorage.removeItem("ats_token");
  sessionStorage.removeItem("ats_username");
  document.getElementById("jd-textarea").value = "";
  resetFileUI();
  resetScore();
  document.getElementById("main-app").classList.add("hidden");
  document.getElementById("auth-screen").classList.remove("hidden");
  showToast("Logged out", "info");
}

/* ===== SHOW APP ===== */
function showApp() {
  document.getElementById("auth-screen").classList.add("hidden");
  document.getElementById("main-app").classList.remove("hidden");
  document.getElementById("topbar-username").textContent = currentUsername;
}

/* ===== DRAG & DROP ===== */
function onDragOver(e) {
  e.preventDefault();
  document.getElementById("drop-zone").classList.add("drag-over");
}

function onDragLeave() {
  document.getElementById("drop-zone").classList.remove("drag-over");
}

function onDrop(e) {
  e.preventDefault();
  document.getElementById("drop-zone").classList.remove("drag-over");
  const file = e.dataTransfer.files[0];
  if (file) loadFile(file);
}

function onFileSelect(e) {
  const file = e.target.files[0];
  if (file) loadFile(file);
}

function loadFile(file) {
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    showToast("Only PDF files are accepted", "error");
    return;
  }
  selectedFile = file;
  document.getElementById("file-name").textContent = file.name;
  document.getElementById("drop-zone").classList.add("hidden");
  document.getElementById("file-preview").classList.remove("hidden");
  document.getElementById("pdf-preview-box").textContent = "Extracting text from PDF...";
  resetScore();

  // Preview: send to server for text extraction
  const form = new FormData();
  form.append("resume", file);
  fetch("/api/preview-pdf", { method: "POST", body: form })
    .then(r => r.json())
    .then(data => {
      if (data.text) {
        document.getElementById("pdf-preview-box").textContent = data.text;
      } else {
        document.getElementById("pdf-preview-box").textContent = data.detail || "Could not extract text.";
      }
    })
    .catch(() => {
      document.getElementById("pdf-preview-box").textContent = "Preview unavailable.";
    });
}

function removeFile() {
  selectedFile = null;
  document.getElementById("file-input").value = "";
  resetFileUI();
  resetScore();
}

function resetFileUI() {
  document.getElementById("drop-zone").classList.remove("hidden");
  document.getElementById("file-preview").classList.add("hidden");
  document.getElementById("pdf-preview-box").textContent = "";
  document.getElementById("file-name").textContent = "";
}

/* ===== COMPARE ===== */
async function runCompare() {
  const jd = document.getElementById("jd-textarea").value.trim();
  if (!jd)           { showToast("Please enter a job description", "error"); return; }
  if (!selectedFile) { showToast("Please upload a PDF resume", "error"); return; }

  const btn = document.getElementById("compare-btn");
  btn.disabled    = true;
  btn.textContent = "Comparing...";

  const form = new FormData();
  form.append("job_description", jd);
  form.append("resume", selectedFile);

  try {
    const res  = await fetch("/api/compare", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) { showToast(data.detail || "Comparison failed", "error"); return; }
    displayScore(data.score);
  } catch {
    showToast("Network error during comparison", "error");
  } finally {
    btn.disabled    = false;
    btn.textContent = "Compare";
  }
}

function displayScore(score) {
  const section  = document.getElementById("score-section");
  const valueEl  = document.getElementById("score-value");
  const fillEl   = document.getElementById("score-bar-fill");
  const remarkEl = document.getElementById("score-remark");

  section.classList.remove("hidden");
  valueEl.textContent = score + "%";

  setTimeout(() => { fillEl.style.width = score + "%"; }, 50);

  if (score >= 70) {
    fillEl.style.background = "linear-gradient(90deg, #2e9e63, #4caf7d)";
    remarkEl.textContent    = "Strong match — your resume aligns well with this job.";
  } else if (score >= 40) {
    fillEl.style.background = "linear-gradient(90deg, #d97706, #f5c842)";
    remarkEl.textContent    = "Moderate match — consider tailoring your resume further.";
  } else {
    fillEl.style.background = "linear-gradient(90deg, #d94f4f, #e07c5c)";
    remarkEl.textContent    = "Low match — significant gaps between resume and job requirements.";
  }
}

function resetScore() {
  document.getElementById("score-section").classList.add("hidden");
  document.getElementById("score-bar-fill").style.width = "0%";
  document.getElementById("score-value").textContent    = "0%";
}

/* ===== TOAST ===== */
function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  const toast     = document.createElement("div");
  toast.className = "toast " + type;
  toast.innerHTML = `
    <span class="toast-msg">${message}</span>
    <button class="toast-close" onclick="this.parentElement.remove()">✕</button>
  `;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = "fadeOut 0.3s ease forwards";
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
