// firebase-messaging-sw.js
importScripts('https://www.gstatic.com/firebasejs/12.4.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.4.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyDPuCWQ-ZE69I2rQkKaiA0WID81M-EfW4M",
  authDomain: "anonconnectgame.firebaseapp.com",
  databaseURL: "https://anonconnectgame-default-rtdb.firebaseio.com",
  projectId: "anonconnectgame",
  storageBucket: "anonconnectgame.appspot.com",
  messagingSenderId: "233637645711",
  appId: "1:233637645711:web:75f60a8af956338bdf8ffa"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || 'Anon Alert';
  const options = {
    body: payload.notification?.body || 'Tap to view',
    icon: '/icon-192.png',
    badge: '/badge-72.png',
    tag: 'anon-chat',
    renotify: true,
    data: payload.data || {},
    actions: [
      { action: 'open', title: 'Open Dashboard' },
      { action: 'later', title: 'Later' }
    ]
  };
  
  self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.action === 'open' ? '/dashboard.html' : '/';
  event.waitUntil(clients.openWindow(url));
});