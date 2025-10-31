// ================= FIREBASE =================
import { 
  auth, 
  rtdb as db, 
  db as firestore, 
  onAuthStateChanged, 
  signOut,
  ref, 
  get, 
  onValue, 
  update, 
  set,
  doc, 
  getDoc, 
  setDoc,
  getToken, 
  messaging
} from "./firebase.js";
import { onMessage } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-messaging.js";

// ================= GLOBALS =================
let currentUserId = null;
let userProfile = { username: "Anonymous", image: "avatar.jpg" };
let currentProfilePicUrl = "avatar.jpg";
let inboxListener = null;
let insightsListener = null;
let notificationsListener = null;
let fcmToken = null;
const messageSound = new Audio("/notify.mp3"); // Uses your preloaded notify.mp3

// ================= DOM =================
const content = document.getElementById("content");
const dashboard = document.getElementById("dashboard");
const themeToggle = document.querySelector(".theme-toggle");
const profileBtn = document.getElementById("profileBtn");
const profileEditor = document.getElementById("profileEditor");
const saveProfile = document.getElementById("saveProfile");
const editDisplay = document.getElementById("editDisplay");
const editPic = document.getElementById("editPic");
const profilePic = document.getElementById("profilePic");
const profileName = document.getElementById("profileName");
const loadingOverlay = document.getElementById("loadingOverlay");
const modalOverlay = document.getElementById("modalOverlay");
const modalBody = document.getElementById("modalBody");
const modalClose = document.getElementById("modalClose");

// ================= THEME =================
if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    document.body.classList.toggle("light-mode");
    const isLight = document.body.classList.contains("light-mode");
    localStorage.setItem("theme", isLight ? "light" : "dark");
    themeToggle.querySelector("i").className = isLight ? "fas fa-moon" : "fas fa-sun";
  });

  const saved = localStorage.getItem("theme");
  if (saved === "light" || (!saved && window.matchMedia("(prefers-color-scheme: light)").matches)) {
    document.body.classList.add("light-mode");
    themeToggle.querySelector("i").className = "fas fa-moon";
  }
}

// ================= STATUS LIGHT =================
const statusLight = document.createElement("div");
statusLight.id = "authStatusLight";
statusLight.innerHTML = `<div class="light yellow"></div><div class="status-text">Initializing...</div><div class="spinner"></div>`;
document.body.appendChild(statusLight);

const setStatus = (color, text, spinner = false) => {
  statusLight.querySelector(".light").className = `light ${color}`;
  statusLight.querySelector(".status-text").textContent = text;
  statusLight.querySelector(".spinner").style.display = spinner ? "inline-block" : "none";
  statusLight.style.opacity = "1";
  statusLight.style.display = "flex";
};
const hideStatus = () => {
  statusLight.style.opacity = "0";
  setTimeout(() => statusLight.style.display = "none", 300);
};

// ================= TOAST =================
let toastContainer = document.getElementById("toastContainer");
if (!toastContainer) {
  toastContainer = document.createElement("div");
  toastContainer.id = "toastContainer";
  toastContainer.style.cssText = "position:fixed;top:20px;right:20px;z-index:99999;display:flex;flex-direction:column;gap:10px;pointer-events:none;";
  document.body.appendChild(toastContainer);
}

function showToast(msg, type = "info") {
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.style.cssText = `
    background:rgba(30,30,30,0.95);color:#fff;padding:12px 16px;border-radius:12px;
    box-shadow:0 4px 15px rgba(0,0,0,0.4);min-width:260px;display:flex;
    justify-content:space-between;align-items:center;backdrop-filter:blur(10px);
    pointer-events:auto;font-size:15px;opacity:0;transform:translateX(120%);
    transition:all .4s ease;border-left:4px solid #a855ff;
  `;
  if (type === "success") t.style.borderLeftColor = "#28a745";
  if (type === "error") t.style.borderLeftColor = "#dc3545";

  t.innerHTML = `<span>${msg}</span><button class="toast-close">×</button>`;
  toastContainer.appendChild(t);

  requestAnimationFrame(() => {
    t.style.opacity = "1";
    t.style.transform = "translateX(0)";
  });

  const close = () => {
    t.style.opacity = "0";
    t.style.transform = "translateX(120%)";
    setTimeout(() => t.remove(), 400);
  };
  t.querySelector(".toast-close").onclick = close;
  setTimeout(close, 4000);
}

// ================= PROFILE =================
async function fetchUserProfile(uid) {
  try {
    const snap = await getDoc(doc(firestore, "users", uid));
    const data = snap.data() || {};
    const username = data.username || "Anonymous";
    const pic = data.profilePicUrl || "avatar.jpg";

    profileName.textContent = username;
    profilePic.src = pic;
    editDisplay.value = username;
    currentProfilePicUrl = pic;
    userProfile = { username, pic };
  } catch (err) {
    console.error("Profile load error:", err);
    profileName.textContent = "Error";
  }
}

editPic.addEventListener("change", () => {
  const file = editPic.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = e => profilePic.src = e.target.result;
    reader.readAsDataURL(file);
  }
});

async function uploadImageToCloudinary(file) {
  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", "anonconnect");
  const res = await fetch("https://api.cloudinary.com/v1_1/dgv2mud8m/image/upload", { method: "POST", body: form });
  const data = await res.json();
  if (!data.secure_url) throw new Error(data.error?.message || "Upload failed");
  return data.secure_url;
}

saveProfile.addEventListener("click", async () => {
  const username = editDisplay.value.trim();
  const file = editPic.files[0];
  if (!username) return alert("Enter a username");

  const user = auth.currentUser;
  if (!user) return alert("Not signed in");

  try {
    let picUrl = currentProfilePicUrl;
    if (file) {
      loadingOverlay.style.display = "flex";
      picUrl = await uploadImageToCloudinary(file);
    }

    await setDoc(doc(firestore, "users", user.uid), { username, profilePicUrl: picUrl }, { merge: true });

    profileName.textContent = username;
    profilePic.src = picUrl;
    currentProfilePicUrl = picUrl;
    profileEditor.classList.remove("show");
    showToast("Profile saved!", "success");
  } catch (err) {
    showToast("Save failed: " + err.message, "error");
  } finally {
    loadingOverlay.style.display = "none";
  }
});

profileBtn.addEventListener("click", () => profileEditor.classList.toggle("show"));

async function initFCM() {
  if (!('serviceWorker' in navigator)) {
    showToast('Service Worker not supported', 'info');
    return false;
  }
  if (!messaging) {
    showToast('FCM not loaded', 'info');
    return false;
  }
  
  try {
    const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    console.log('SW registered:', reg);
    
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return false;
    
    const token = await getToken(messaging, {
      vapidKey: 'BObwq8ELxtYcddbxqtdCca5f09HzPE6LDUay1P7w4ESE7GR2n3_1srQDXwbWWQ90gIM555qEq_Ft4_8rws5E_4k',
      serviceWorkerRegistration: reg
    });
    
    if (token) {
      await setDoc(doc(firestore, 'users', currentUserId), { fcmToken: token }, { merge: true });
      showToast('Push notifications enabled!', 'success');
      setupFCMForeground();
      return true;
    }
  } catch (err) {
    if (err.code === 'messaging/unsupported-browser') {
      showToast('Push not supported in this browser', 'info');
    } else {
      console.error('FCM error:', err);
    }
  }
  return false;
}

function setupFCMForeground() {
  if (!messaging) return;
  onMessage(messaging, (payload) => {
    const title = payload.notification?.title || 'New Alert';
    const body = payload.notification?.body || '';
    showToast(`${title}: ${body}`, 'success');
    messageSound.currentTime = 0;
    messageSound.play().catch(() => {});
  });
}
// ================= DASHBOARD CARDS =================
function attachDashCards(uid) {
  const inboxBadge = document.querySelector('.dash-card[data-panel="inbox"] .unread-badge') || createBadge('.dash-card[data-panel="inbox"]');
  const notifBadge = document.querySelector('.dash-card[data-panel="notifications"] .unread-badge') || createBadge('.dash-card[data-panel="notifications"]');

  document.querySelectorAll(".dash-card").forEach(card => {
    const panel = card.dataset.panel;
    card.onclick = async () => {
      const title = card.querySelector("h3").textContent;
      const icon = card.querySelector("i").outerHTML;

      modalBody.innerHTML = `
        <div class="card-modal-header">
          <div>${icon}<h2>${title}</h2></div>
        </div>
        <div class="modal-loading">Loading…</div>
      `;

      modalOverlay.classList.remove("hidden");
      modalOverlay.classList.add("show");
      document.body.style.overflow = "hidden";

      try {
        switch (panel) {
          case "inbox":
            await loadInbox(modalBody, uid, inboxBadge);
            break;
          case "notifications":
            await loadNotifications(modalBody, uid);
            break;
          case "insights":
            await loadInsights(modalBody, uid);
            break;
          case "settings":
            loadSettings(modalBody);
            break;
          default:
            modalBody.innerHTML += `<p class="empty">Coming soon.</p>`;
        }
      } catch (e) {
        modalBody.innerHTML += `<p class="error">Error: ${e.message}</p>`;
        showToast("Load failed", "error");
      }
    };
  });

  const closeModal = () => {
    modalOverlay.classList.add("hidden");
    modalOverlay.classList.remove("show");
    modalBody.innerHTML = "";
    document.body.style.overflow = "auto";
  };
  modalClose?.addEventListener("click", closeModal);
  modalOverlay?.addEventListener("click", e => e.target === modalOverlay && closeModal());
}

function createBadge(selector) {
  const card = document.querySelector(selector);
  const badge = document.createElement("span");
  badge.className = "unread-badge";
  badge.textContent = "0";
  card.style.position = "relative";
  card.appendChild(badge);
  return badge;
}

// ================= REALTIME INBOX =================
function startRealtimeInbox(uid, badge) {
  if (inboxListener) return;

  const inboxRef = ref(db, `users/${uid}/inbox`);
  inboxListener = onValue(inboxRef, snap => {
    const msgs = snap.val() || {};
    const unread = Object.values(msgs).filter(m => !m.read).length;

    badge.textContent = unread || "0";
    badge.style.display = unread ? "flex" : "none";

    Object.entries(msgs).forEach(([id, m]) => {
      if (!m.read && !m.notified) {
        showToast(`New message: "${m.text.substring(0, 30)}..."`, "success");
        messageSound.currentTime = 0;
        messageSound.play().catch(() => {});
        update(ref(db, `users/${uid}/inbox/${id}`), { notified: true });
      }
    });
  });
}

// ================= REALTIME INSIGHTS =================
function startRealtimeInsights(uid) {
  if (insightsListener) return;

  const clicksRef = ref(db, `users/${uid}/insights/clicks`);
  let previousClickCount = 0;

  insightsListener = onValue(clicksRef, snap => {
    const clicks = snap.val() || {};
    const currentCount = Object.keys(clicks).length;

    if (currentCount > previousClickCount) {
      const newClicks = currentCount - previousClickCount;
      showToast(`${newClicks} new visitor${newClicks > 1 ? 's' : ''} clicked your link!`, "info");
      messageSound.currentTime = 0;
      messageSound.play().catch(() => {});
    }
    previousClickCount = currentCount;
  });
}

// ================= PANEL LOADERS =================
async function loadInbox(container, uid, badge) {
  const inboxRef = ref(db, `users/${uid}/inbox`);
  const snap = await get(inboxRef);
  const msgs = snap.val() || {};

  if (!Object.keys(msgs).length) {
    container.innerHTML = `<p class="empty">Inbox empty</p>`;
    badge.style.display = "none";
    return;
  }

  let html = `<div class="inbox-list">`;
  const unreadIds = [];

  Object.entries(msgs).reverse().forEach(([id, m]) => {
    if (!m.read) unreadIds.push(id);
    const sender = m.senderUsername || "Anon";
    html += `
      <div class="inbox-item ${m.read ? "" : "unread"}">
        <p><strong>${sender}</strong>: ${m.text}</p>
        <small>${new Date(m.timestamp).toLocaleString()}</small>
      </div>
    `;
  });
  html += `</div>`;
  container.innerHTML = html;

  if (unreadIds.length) {
    const updates = {};
    unreadIds.forEach(id => updates[`${id}/read`] = true);
    await update(inboxRef, updates);
    badge.textContent = "0";
    badge.style.display = "none";
    showToast(`${unreadIds.length} message(s) marked as read`, "success");
  }
}

async function loadNotifications(container, uid) {
  const snap = await get(ref(db, `users/${uid}/notifications`));
  const notifs = snap.val() || {};
  const entries = Object.entries(notifs);

  if (!entries.length) {
    container.innerHTML = `<p class="empty">No notifications</p>`;
    return;
  }

  let html = `<div class="notif-list">`;
  const unread = [];

  entries.reverse().forEach(([id, n]) => {
    if (!n.read && !n.permanent) unread.push(id);
    html += `
      <div class="notif-item ${n.read || n.permanent ? "" : "unread"}">
        <p><strong>${n.type || "Update"}</strong>: ${n.message}</p>
        <small>${new Date(n.time).toLocaleString()}</small>
      </div>
    `;
  });
  html += `</div>`;
  container.innerHTML = html;

  if (unread.length) {
    const updates = {};
    unread.forEach(id => updates[`${id}/read`] = true);
    await update(ref(db, `users/${uid}/notifications`), updates);
    showToast(`${unread.length} notification(s) read`, "success");
  }
}

async function loadInsights(container, uid) {
  try {
    const [clicksSnap, inboxSnap] = await Promise.all([
      get(ref(db, `users/${uid}/insights/clicks`)),
      get(ref(db, `users/${uid}/inbox`))
    ]);

    const clicks = clicksSnap.val() || {};
    const inboxMsgs = inboxSnap.val() || {};

    const totalClicks = Object.keys(clicks).length;
    const totalMessages = Object.keys(inboxMsgs).length;
    const sent = Object.values(clicks).filter(c => c.sentMessage).length;
    const usersNotSent = totalClicks - sent;

    container.innerHTML = `
      <div style="padding:20px;background:rgba(255,255,255,.1);border-radius:12px;margin:10px 0;">
        <h3 style="text-align:center;margin-bottom:20px;color:#a855ff;">Anonymous Link Insights</h3>
        <table style="width:100%;border-collapse:collapse;font-size:14px;color:#fff;">
          <thead><tr style="background:rgba(168,85,255,.3);">
            <th style="padding:10px;text-align:left;">Metric</th>
            <th style="padding:10px;text-align:right;">Count</th>
          </tr></thead>
          <tbody>
            <tr><td style="padding:10px;"><strong>Total Clicks</strong></td><td style="padding:10px;text-align:right;font-weight:bold;">${totalClicks}</td></tr>
            <tr><td style="padding:10px;"><strong>Sent Message</strong></td><td style="padding:10px;text-align:right;color:#28a745;">${sent}</td></tr>
            <tr><td style="padding:10px;"><strong>No Message</strong></td><td style="padding:10px;text-align:right;color:#ffc107;">${usersNotSent}</td></tr>
            <tr style="background:rgba(255,255,255,.05);"><td style="padding:10px;"><strong>Total Messages</strong></td><td style="padding:10px;text-align:right;color:#dc3545;">${totalMessages}</td></tr>
          </tbody>
        </table>
      </div>
    `;
  } catch (e) {
    container.innerHTML = `<p class="error">Insights failed: ${e.message}</p>`;
  }
}

function loadSettings(container) {
  const username = auth.currentUser?.displayName || userProfile.username;
  container.innerHTML = `
    <div style="padding:20px; text-align:center;">
      <p style="margin-bottom:15px; font-size:16px;">
        Signed in as <strong>${username}</strong>
      </p>
      <a id="signOutBtn" href="#" style="
        padding:12px 24px; background:blueviolet; color:#fff; border:none;
        border-radius:8px; font-size:16px; cursor:pointer; text-decoration:none;">
        Sign Out
      </a>
    </div>
  `;

  container.querySelector("#signOutBtn").addEventListener("click", async (e) => {
    e.preventDefault();
    if (!confirm("Sign out?")) return;

    const btn = e.target;
    btn.disabled = true;
    btn.textContent = "Signing out...";
    showToast("Signing out...", "info");

    try {
      const logoutSound = document.getElementById("logoutSound");
      logoutSound?.play();
      const logoutWave = document.getElementById("logoutWave");
      logoutWave?.classList.add("active");

      await signOut(auth);
      localStorage.clear();
      sessionStorage.clear();
      setTimeout(() => window.location.href = "index.html", 600);
    } catch (err) {
      showToast("Sign out failed", "error");
      btn.disabled = false;
      btn.textContent = "Sign Out";
    }
  });
}

// ================= WELCOME MODAL =================
function showWelcomeIfNewUser(uid, toastFunc) {
  const key = `welcome_shown_${uid}`;
  if (localStorage.getItem(key) === "true") return;

  const overlay = document.createElement("div");
  overlay.className = "welcome-overlay";
  overlay.innerHTML = `
    <div class="welcome-modal">
      <button class="welcome-close">X</button>
      <h1>Welcome to Anon Group Chat!</h1>
      <p>This is a safe and friendly space where you can have fun and connect with new people anonymously.<br>
         You can choose whether or not to reveal your real identity.</p>
      <p>Browse the groups below to find the ones that best match your interests, and please make sure to read the
         <strong>Terms and Conditions</strong> for each group before joining. 
         <strong style="padding-left:10px;">Thank you!</strong>
         <span style="color:#a855ff;font-style:italic;">(Optional) You’re welcome to join multiple groups.</span></p>
      <h2 style="text-align:left;margin:20px 0 12px;">Terms and Conditions</h2>
      <ul>
        <li>By accessing or using Anon Group Chat, you agree to comply with and be bound by these Terms and Conditions.</li>
        <li>Anon Group Chat reserves the right to modify or update these Terms and Conditions at any time without prior notice.</li>
        <li>You must be at least 18 years of age to use this platform.</li>
      </ul>
      <div class="dont-show">
        <input type="checkbox" id="dontShowWelcome">
        <label>Don't show this again</label>
      </div>
      <button class="welcome-agree">I Agree</button>
    </div>
  `;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add("show"));

  const agreeBtn = overlay.querySelector(".welcome-agree");
  const closeBtn = overlay.querySelector(".welcome-close");
  const check = overlay.querySelector("#dontShowWelcome");

  const accept = () => {
    if (check.checked) localStorage.setItem(key, "true");
    overlay.classList.remove("show");
    setTimeout(() => overlay.remove(), 500);
    toastFunc?.("Welcome aboard!", "success");
  };
  [agreeBtn, closeBtn].forEach(el => el.onclick = accept);
}

// ================= DASHBOARD INIT =================
async function loadDashboard(uid) {
  currentUserId = uid;
  await fetchUserProfile(uid);
  attachDashCards(uid);
  
  // FCM: Safe init
  await initFCM(); // ← This replaces requestPushPermission()
  
  // Real-time
  const inboxBadge = document.querySelector('.dash-card[data-panel="inbox"] .unread-badge');
  startRealtimeInbox(uid, inboxBadge);
  startRealtimeInsights(uid);
  
  showWelcomeIfNewUser(uid, showToast);
}
// ================= AUTH GUARD =================
document.addEventListener("DOMContentLoaded", () => {
  setStatus("orange", "Checking session…", true);
  onAuthStateChanged(auth, user => {
    if (user) {
      currentUserId = user.uid;
      setStatus("green", "Welcome back");
      setTimeout(() => {
        hideStatus();
        loadDashboard(user.uid);
      }, 500);
    } else {
      setStatus("red", "Not signed in — redirecting…");
      setTimeout(() => window.location.href = "index.html", 700);
    }
  });
});

// Preload sound
messageSound.preload = "auto";