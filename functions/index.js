const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { defineString } = require('firebase-functions/params');
const { reminders } = require('./reminders');

initializeApp();
const db = getFirestore();
const devices = db.collection('privateReminders');
const vapid = defineString('PUBLIC_VAPID_KEY');
const slots = ['android', 'iphone'];

exports.manageReminders = onCall(async ({ auth, data }) => {
    if (auth?.token.email !== 'amandamarcoscasal@gmail.com' ||
        auth.token.firebase.sign_in_provider !== 'password' ||
        Date.now() / 1000 - auth.token.auth_time > 300) {
        throw new HttpsError('permission-denied', 'Entre novamente com a senha.');
    }
    const { action, slot, token } = data || {};
    if (!slots.includes(slot)) throw new HttpsError('invalid-argument', 'Aparelho inválido.');
    if (action === 'key') return { key: vapid.value() };
    if (!['enable', 'disable'].includes(action) || typeof token !== 'string' ||
        token.length < 20 || token.length > 4096) {
        throw new HttpsError('invalid-argument', 'Cadastro inválido.');
    }
    const ref = devices.doc(slot);
    await db.runTransaction(async tx => {
        const existing = await tx.get(ref);
        if (existing.exists && existing.get('token') !== token) {
            throw new HttpsError('already-exists', 'Desative os avisos no aparelho anterior primeiro.');
        }
        if (action === 'disable') tx.delete(ref);
        else tx.set(ref, { token });
    });
    return { enabled: action === 'enable' };
});

exports.dailyReminders = onSchedule({ schedule: '0 12 * * *', timeZone: 'UTC', retryCount: 2 }, async event => {
    const ring = await db.doc('momentos/entrega-alianca').get();
    const date = ring.get('startedAt')?.toDate() ?? (ring.exists ? new Date(ring.get('desc')) : null);
    const messages = reminders(new Date(event.scheduleTime), date);
    if (!messages.length) return;
    await Promise.all(slots.map(async slot => {
        const ref = devices.doc(slot);
        const snapshot = await ref.get();
        const token = snapshot.get('token');
        if (!token) return;
        for (const data of messages) {
            if (snapshot.get(data.tag.split('-')[0]) === data.tag) continue;
            try {
                await getMessaging().send({ token, data, webpush: { headers: { TTL: '43200' } } });
            } catch (error) {
                if (error.code !== 'messaging/registration-token-not-registered') throw error;
                await ref.delete({ lastUpdateTime: snapshot.updateTime });
                return;
            }
            await db.runTransaction(async tx => {
                if ((await tx.get(ref)).get('token') === token) tx.update(ref, { [data.tag.split('-')[0]]: data.tag });
            });
        }
    }));
});
