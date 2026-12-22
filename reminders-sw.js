self.addEventListener('push', event => {
    const { title, body, tag } = event.data.json().data;
    event.waitUntil(self.registration.showNotification(title, { body, tag, icon: './heart.svg' }));
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(self.clients.openWindow(self.registration.scope));
});
