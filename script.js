const firebaseConfig = {
    apiKey: "AIzaSyBNUAn70ge_y1dIuT6MUorR26llwRZrbc0",
    authDomain: "site-7386d.firebaseapp.com",
    projectId: "site-7386d",
    messagingSenderId: "496420926203",
    appId: "1:496420926203:web:afda39fdfd27853e68765e",
    measurementId: "G-PTKVP8LZ4T"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// E-mail compartilhado cadastrado no Firebase Authentication
const SHARED_EMAIL = "amandamarcoscasal@gmail.com";

const btnTopUpload = document.getElementById('btn-top-upload');
const btnLockUpload = document.getElementById('btn-lock-upload');
const adminSection = document.getElementById('admin-section');
const passwordModal = document.getElementById('password-modal');
const passwordForm = document.getElementById('password-form');
const uploadPasswordInput = document.getElementById('upload-password');
const passwordError = document.getElementById('password-error');
const passwordHeading = document.getElementById('password-heading');
const passwordInstruction = document.getElementById('password-instruction');
const passwordSubmit = document.getElementById('password-submit');
const passwordClose = document.getElementById('password-close');
const passwordBackdrop = document.getElementById('password-backdrop');

const modal = document.getElementById('photo-modal');
const modalImg = document.getElementById('modal-img');
const modalDate = document.getElementById('modal-date');
const modalDesc = document.getElementById('modal-desc');
const modalDownload = document.getElementById('modal-download');
const modalFavorite = document.getElementById('modal-favorite');
const modalDelete = document.getElementById('modal-delete');
const modalClose = document.getElementById('modal-close');
const modalBackdrop = document.getElementById('modal-backdrop');
const photoEditDialog = document.getElementById('edit-photo-dialog');
const photoEditForm = document.getElementById('edit-photo-form');
const photoEditDate = document.getElementById('edit-photo-date');
const photoEditCaption = document.getElementById('edit-photo-caption');
const photoEditStatus = document.getElementById('edit-photo-status');
const photoEditSave = document.getElementById('save-edit-photo');
const photoEditCancel = document.getElementById('cancel-edit-photo');

const confirmDeleteModal = document.getElementById('confirm-delete-modal');
const confirmDeleteText = document.getElementById('confirm-delete-text');
const confirmDeleteClose = document.getElementById('confirm-delete-close');
const confirmDeleteBackdrop = document.getElementById('confirm-delete-backdrop');
const confirmDeleteCancel = document.getElementById('confirm-delete-cancel');
const confirmDeleteYes = document.getElementById('confirm-delete-yes');

const feedbackToast = document.getElementById('feedback-toast');
const feedbackHearts = document.getElementById('feedback-hearts');
const feedbackIcon = document.getElementById('feedback-icon');
const feedbackTitle = document.getElementById('feedback-title');
const feedbackMessage = document.getElementById('feedback-message');

let latestSnapshotDocs = [];
let currentDocId = null;
let currentPhotoDownload = null;
let editingPhoto;
let pendingDelete = null;
let feedbackTimer = null;
let passwordRequest;

// --- ANIMAÇÃO DE FEEDBACK (ADICIONAR / APAGAR) ---
function spawnHearts(emojis) {
    if (!feedbackHearts) return;
    feedbackHearts.innerHTML = '';
    const positions = ['12%', '28%', '46%', '65%', '82%'];
    positions.forEach((left, idx) => {
        const heart = document.createElement('span');
        heart.className = 'floating-heart';
        heart.textContent = emojis[idx % emojis.length];
        heart.style.left = left;
        heart.style.animationDelay = `${idx * 0.09}s`;
        feedbackHearts.appendChild(heart);
    });
}

function showFeedback(type, title, message) {
    if (!feedbackToast) return;
    clearTimeout(feedbackTimer);
    feedbackToast.classList.remove('show', 'is-add', 'is-delete');

    if (type === 'delete') {
        feedbackToast.classList.add('is-delete');
        if (feedbackIcon) feedbackIcon.textContent = '💔';
        spawnHearts(['🗑️', '✨', '💨', '🖤']);
    } else {
        feedbackToast.classList.add('is-add');
        if (feedbackIcon) feedbackIcon.textContent = '❤️';
        spawnHearts(['❤️', '💖', '💕', '✨', '💘']);
    }

    if (feedbackTitle) feedbackTitle.textContent = title;
    if (feedbackMessage) feedbackMessage.textContent = message;

    void feedbackToast.offsetWidth;
    feedbackToast.classList.add('show');

    feedbackTimer = setTimeout(() => {
        feedbackToast.classList.remove('show');
    }, 2800);
}

// --- MODAL DE SENHA ---
const passwordActions = {
    resetDating: {
        heading: 'Descartar contador da aliança',
        instruction: 'Digite a senha do site para continuar. Você ainda poderá cancelar antes de apagar a data.',
        button: 'Continuar'
    },
    dating: {
        heading: 'Sincronizar a data',
        instruction: 'Digite a senha do site para compartilhar o horário do sim nos dois celulares.',
        button: 'Sincronizar'
    },
    upload: {
        heading: 'Enviar fotos',
        instruction: 'Digite a senha do site para abrir o formulário de envio.',
        button: 'Liberar envio'
    },
    delete: {
        heading: 'Excluir fotos',
        instruction: 'Digite a senha do site para continuar para a confirmação da exclusão.',
        button: 'Continuar para exclusão'
    },
    download: {
        heading: 'Baixar fotos',
        instruction: 'Digite a mesma senha que você usa para enviar ou excluir fotos.',
        button: 'Liberar download'
    },
    editPhoto: {
        heading: 'Editar foto',
        instruction: 'Digite a senha do site para editar a data ou a legenda da foto.',
        button: 'Liberar edição'
    },
    cover: {
        heading: 'Editar capa',
        instruction: 'Digite a senha do site para abrir o editor da foto de capa.',
        button: 'Liberar edição'
    }
};

function showUploadPanel() {
    adminSection.style.display = 'block';
    adminSection.scrollIntoView({ behavior: 'smooth' });
}

function openPasswordModal(action = 'upload', onSuccess = showUploadPanel) {
    const copy = passwordActions[action];
    passwordRequest = { copy, onSuccess };
    passwordHeading.textContent = copy.heading;
    passwordInstruction.textContent = copy.instruction;
    if (!passwordSubmit.disabled) passwordSubmit.textContent = copy.button;
    passwordError.textContent = '';
    passwordForm.reset();
    passwordModal.classList.add('open');
    passwordModal.setAttribute('aria-hidden', 'false');
    setTimeout(() => uploadPasswordInput.focus(), 50);
}

function closePasswordModal() {
    passwordRequest = null;
    passwordModal.classList.remove('open');
    passwordModal.setAttribute('aria-hidden', 'true');
    passwordError.textContent = '';
}

// Ao abrir/atualizar a página, encerra sessão anterior para sempre exigir senha ao clicar em Upload
auth.signOut().catch(() => {});

btnTopUpload.addEventListener('click', () => {
    openPasswordModal();
});
document.getElementById('gallery-add-photo').addEventListener('click', () => openPasswordModal());

const sectionLinks = document.querySelectorAll('.bottom-nav a');
function updateNavigation() {
    const section = location.hash || '#inicio';
    sectionLinks.forEach((link) => {
        if (link.hash === section) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
    });
}
window.addEventListener('hashchange', updateNavigation);
updateNavigation();

if (btnLockUpload) {
    btnLockUpload.addEventListener('click', async () => {
        adminSection.style.display = 'none';
        try {
            await auth.signOut();
        } catch (err) {
            console.error('Erro ao sair:', err);
        }
    });
}

passwordClose.addEventListener('click', closePasswordModal);
passwordBackdrop.addEventListener('click', closePasswordModal);

passwordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!passwordRequest || passwordSubmit.disabled) return;
    const request = passwordRequest;
    const senha = uploadPasswordInput.value;

    passwordError.textContent = '';
    passwordSubmit.disabled = true;
    passwordSubmit.textContent = 'Verificando senha…';

    try {
        await auth.signInWithEmailAndPassword(SHARED_EMAIL, senha);
    } catch (error) {
        console.error('Falha no login:', error);
        if (passwordRequest === request) {
            passwordError.textContent = 'Senha incorreta ou não foi possível autenticar.';
            uploadPasswordInput.select();
        }
        return;
    } finally {
        passwordSubmit.disabled = false;
        passwordSubmit.textContent = (passwordRequest || request).copy.button;
    }
    if (passwordRequest !== request) return;
    closePasswordModal();
    request.onSuccess();
});

auth.onAuthStateChanged((user) => {
    if (!user) adminSection.style.display = 'none';
});

// 24 de Agosto de 2026 (mês começa em 0: 7 = Agosto)
const startDate = new Date('2026-08-24T00:00:00-04:00');
const utcOffset = 4 * 3600000;
const calendarTime = date => new Date(date.getTime() - utcOffset);
let serverClock;
let clockRequest = false;

function counterNow() {
    return serverClock === undefined ? new Date() : new Date(serverClock + performance.now());
}

async function syncClock() {
    if (clockRequest || document.hidden) return;
    clockRequest = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
        // batchGet fornece readTime mesmo antes de existir um registro da aliança.
        const root = 'projects/' + firebaseConfig.projectId + '/databases/(default)/documents';
        const before = performance.now();
        const response = await fetch('https://firestore.googleapis.com/v1/' + root + ':batchGet', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
                documents: [root + '/momentos/entrega-alianca'],
                mask: { fieldPaths: ['desc'] }
            })
        });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const [result] = await response.json();
        const after = performance.now();
        const readTime = Date.parse(result.readTime);
        if (!Number.isFinite(readTime)) throw new Error('Horário inválido');
        serverClock = readTime - (before + after) / 2;
        updateCounter();
    } catch (error) {
        console.warn('Não foi possível atualizar o relógio do Firebase.', error);
    } finally {
        clearTimeout(timeout);
        clockRequest = false;
    }
}
const milestones = document.getElementById('relationship-milestones');
const milestoneFormat = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'Etc/GMT+4',
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
});
const monthMilestones = Array.from({ length: 11 }, (_, index) => {
    const months = index + 1;
    return { months, label: months === 1 ? '1 mês' : `${months} meses` };
});
const yearMilestones = Array.from({ length: 80 }, (_, index) => {
    const years = index + 1;
    return { months: years * 12, label: years === 1 ? '1 ano' : `${years} anos` };
});
function anniversary(start, offset) {
    const date = calendarTime(start);
    const day = date.getUTCDate();
    date.setUTCMonth(date.getUTCMonth() + offset + 1, 0);
    date.setUTCDate(Math.min(day, date.getUTCDate()));
    return new Date(date.getTime() + utcOffset);
}

function buildMilestones(panel, start) {
    const milestoneList = panel.querySelector('ul');
    milestoneList.replaceChildren();
    return [...monthMilestones, ...yearMilestones].map(({ label, months }) => {
        const date = anniversary(start, months);
        const row = document.createElement('li');
        const name = document.createElement('strong');
        name.textContent = label;
        const time = document.createElement('time');
        time.dateTime = date.toISOString();
        time.textContent = milestoneFormat.format(date);
        const countdown = document.createElement('small');
        row.append(name, time, countdown);
        milestoneList.appendChild(row);
        return { date, countdown, row };
    });
}

const datingMilestones = document.getElementById('dating-milestones');
const meetingRows = buildMilestones(milestones, startDate);
let datingRows = [];

function updateMilestones(now = counterNow()) {
    if (milestones.open) updateCountdowns(meetingRows, now);
    if (datingMilestones.open) updateCountdowns(datingRows, now);
}

function updateCountdowns(milestoneRows, now) {
    milestoneRows.forEach(({ date, countdown }) => {
        const remaining = Math.ceil((date - now) / 1000);
        if (remaining <= 0) {
            countdown.textContent = 'Alcançado';
            return;
        }
        const days = Math.floor(remaining / 86400);
        const clock = [Math.floor(remaining / 3600) % 24, Math.floor(remaining / 60) % 60, remaining % 60]
            .map((part) => String(part).padStart(2, '0')).join(':');
        countdown.textContent = `Faltam ${days} ${days === 1 ? 'dia' : 'dias'} · ${clock}`;
    });
}

function positionMilestones(details, rows, now = counterNow()) {
    if (!details.open || !rows.length) return;
    updateCountdowns(rows, now);
    // Mantém o marco deste mês no topo mesmo depois do dia do aniversário.
    const local = calendarTime(now);
    const monthStart = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1, 4));
    const current = rows.find(({ date }) => date >= monthStart) || rows[rows.length - 1];
    const panel = details.querySelector('.milestones-panel');
    panel.scrollTop += current.row.getBoundingClientRect().top
        - panel.getBoundingClientRect().top - panel.clientTop;
}

milestones.addEventListener('toggle', () => positionMilestones(milestones, meetingRows));
datingMilestones.addEventListener('toggle', () => positionMilestones(datingMilestones, datingRows));

const datingRef = db.collection('momentos').doc('entrega-alianca');
const prepareDating = document.getElementById('prepare-dating');
const startDating = document.getElementById('start-dating');
const proposal = document.getElementById('proposal');
const celebration = document.getElementById('celebration');
const burst = document.getElementById('heart-burst');
const celebrationClock = document.getElementById('celebration-clock');

let celebrationFrame;
function celebrate() {
    celebration.showModal();
    updateCounter();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = burst.getContext('2d');
    if (!ctx) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    const width = burst.clientWidth;
    const height = burst.clientHeight;
    burst.width = width * scale;
    burst.height = height * scale;
    ctx.scale(scale, scale);
    const heart = new Path2D('M0 8 C-2 6 -10 1 -9 -5 C-8 -10 -2 -10 0 -6 C2 -10 8 -10 9 -5 C10 1 2 6 0 8Z');
    const star = new Path2D('M0 -10 Q1 -1 7 0 Q1 1 0 10 Q-1 1 -7 0 Q-1 -1 0 -10Z');
    const colors = ['#ff5478', '#ffb2c0', '#fff0f5', '#ff819a', '#e53768'];
    const particles = [];
    // Abertura, seis impactos dos números e uma última explosão em forma de coração.
    const waves = [[.5, .5, 0], [.16, .26, 520], [.84, .26, 740], [.1, .65, 960],
        [.9, .65, 1180], [.3, .85, 1400], [.7, .85, 1620], [.5, .45, 2700]];
    waves.forEach(([x, y, delay], wave) => {
        const finale = wave === waves.length - 1;
        const count = finale ? 120 : wave === 0 ? 72 : 36;
        for (let i = 0; i < count; i++) {
            const a = 2 * Math.PI * i / count;
            const radius = (.6 + Math.random() * .5) * (wave ? .32 : .62);
            const size = Math.min(width * .028, height * .022);
            particles.push({
                x: x * width, y: y * height,
                dx: finale ? size * 16 * Math.sin(a) ** 3 : width * radius * Math.cos(a),
                dy: finale ? size * (-13 * Math.cos(a) + 5 * Math.cos(2*a) + 2 * Math.cos(3*a) + Math.cos(4*a))
                    : height * radius * Math.sin(a),
                delay: delay + Math.random() * 110,
                duration: finale ? 3200 : 1500 + Math.random() * 900,
                spin: (Math.random() - .5) * (finale ? 1 : 5),
                shape: i % 5 === 0 ? star : heart,
                color: colors[i % colors.length],
                size: .35 + Math.random() * (finale ? .55 : 1.1)
            });
        }
    });
    const started = performance.now();
    function draw(now) {
        ctx.clearRect(0, 0, width, height);
        const elapsed = now - started;
        let active = false;
        for (const p of particles) {
            const t = (elapsed - p.delay) / p.duration;
            if (t >= 1) continue;
            active = true;
            if (t < 0) continue;
            const spread = 1 - (1 - t) ** 5;
            const zoom = p.size * Math.min(1, t * 10);
            ctx.save();
            ctx.translate(p.x + p.dx * spread, p.y + p.dy * spread + height * .32 * t ** 3);
            ctx.rotate(p.spin * t);
            ctx.scale(zoom, zoom);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = Math.min(.95, (1 - t) * 2.4);
            ctx.fill(p.shape);
            ctx.restore();
        }
        if (active) celebrationFrame = requestAnimationFrame(draw);
    }
    celebrationFrame = requestAnimationFrame(draw);
}
celebration.addEventListener('close', () => {
    cancelAnimationFrame(celebrationFrame);
    burst.width = 0;
    if (datingStart) document.getElementById('dating').scrollIntoView({ block: 'center' });
});
const proposalTitle = document.getElementById('proposal-title');
const proposalSteps = document.getElementById('proposal-steps');
const proposalYes = proposal.querySelector('button[type="submit"]');
const proposalClose = document.getElementById('proposal-close');
const questions = [
    proposalTitle.textContent,
    'Se você disse sim, é porque quer me conhecer ainda mais?',
    'E se quer me conhecer ainda mais, quer conhecer minha família também?',
    'Se quer conhecer minha família, é porque quer dar mais um passo no nosso relacionamento?',
    'E se a gente der esse passo, você quer morar comigo um dia?',
    'Se quer morar comigo, então quer casar comigo também, né?',
    'E se quer casar comigo, quer envelhecer ao meu lado e ver nós dois bem velhinhos, ainda de mãos dadas?'
];
let questionIndex = 0;
let firstYes;
let proposalTimer;
let nextAnswerAt = 0;
for (const question of questions) proposalSteps.appendChild(document.createElement('span'));

function displayQuestion() {
    const finished = questionIndex === questions.length;
    proposal.classList.toggle('final-message', finished);
    proposalTitle.textContent = finished ? 'Amanda, é tudo isso que eu quero viver com você. ♡' : questions[questionIndex];
    proposalSteps.hidden = proposalYes.hidden = proposalClose.hidden = finished;
    Array.from(proposalSteps.children).forEach((dot, i) => {
        dot.classList.toggle('filled', i <= questionIndex);
    });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        proposalTitle.animate([
            { opacity: 0, transform: 'translateY(10px)' },
            { opacity: 1, transform: 'translateY(0)' }
        ], { duration: finished ? 700 : 320, easing: 'ease-out' });
    }
}

proposalClose.addEventListener('click', () => proposal.close());
proposal.addEventListener('close', () => clearTimeout(proposalTimer));
document.getElementById('proposal-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!proposal.open || datingStart || questionIndex >= questions.length || performance.now() < nextAnswerAt) return;
    if (questionIndex === 0) firstYes = counterNow();
    nextAnswerAt = performance.now() + 350;
    questionIndex++;
    displayQuestion();
    if (questionIndex < questions.length) return;
    clickedAt = firstYes;
    showDating(clickedAt, true);
    saveDating();
    proposalTimer = setTimeout(() => {
        if (!proposal.open || !datingStart) return;
        proposal.close();
        celebrate();
    }, 5000);
});
const datingStatus = document.getElementById('dating-status');
const discardDating = document.getElementById('discard-dating');
const datingConfirm = document.getElementById('dating-confirm');
function askDatingDiscard(stamp, pending) {
    document.getElementById('dating-confirm-title').textContent = pending
        ? 'Descartar o horário pendente?' : 'Descartar o contador da aliança?';
    document.getElementById('dating-confirm-date').textContent = stamp;
    document.getElementById('dating-confirm-copy').textContent = pending
        ? 'O horário deste clique será apagado. Você poderá registrar a entrega novamente.'
        : 'A data da entrega será apagada para vocês dois. O primeiro contador continuará igual. Essa ação não pode ser desfeita.';
    datingConfirm.returnValue = 'cancel';
    datingConfirm.showModal();
    return new Promise(resolve => {
        datingConfirm.addEventListener('close', () => resolve(datingConfirm.returnValue === 'discard'), { once: true });
    });
}

discardDating.addEventListener('click', async () => {
    const pending = clickedAt;
    if (!pending || startDating.disabled) return;
    if (!await askDatingDiscard(pending.toLocaleString('pt-BR'), true) || clickedAt !== pending) return;
    clearDating();
    milestones.open = true;
    prepareDating.focus();
});
const datingGrid = document.getElementById('dating-counter');
let datingStart;
let clickedAt;
const pendingDatingKey = 'entrega-alianca-pendente';
try {
    const savedAt = localStorage.getItem(pendingDatingKey);
    if (savedAt && Number.isFinite(Date.parse(savedAt))) clickedAt = new Date(savedAt);
} catch (error) {
    console.warn(error);
}

for (const box of document.querySelectorAll('#counter .time-box')) {
    const copy = box.cloneNode(true);
    const value = copy.querySelector('span');
    value.id = 'dating-' + value.id;
    datingGrid.appendChild(copy);
    const tile = copy.cloneNode(true);
    tile.querySelector('span').id = 'party-' + box.querySelector('span').id;
    tile.style.setProperty('--order', celebrationClock.childElementCount);
    celebrationClock.appendChild(tile);
}

function elapsedParts(start, now) {
    if (now < start) return [0, 0, 0, 0, 0, 0];
    const from = calendarTime(start);
    const to = calendarTime(now);
    let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
    if (anniversary(start, months) > now) months--;
    const seconds = Math.floor((now - anniversary(start, months)) / 1000);
    return [Math.floor(months / 12), months % 12, Math.floor(seconds / 86400),
        Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
}

function renderCounter(start, now, prefix = '') {
    const parts = elapsedParts(start, now);
    ['years', 'months', 'days', 'hours', 'minutes', 'seconds'].forEach((unit, i) => {
        document.getElementById(prefix + unit).textContent = String(parts[i]).padStart(i < 3 ? 1 : 2, '0');
    });
}

let counterTimer;
function updateCounter() {
    clearTimeout(counterTimer);
    const now = counterNow();
    updateMilestones(now);
    renderCounter(startDate, now);
    if (datingStart) renderCounter(datingStart, now, 'dating-');
    if (celebration.open && datingStart) renderCounter(datingStart, now, 'party-');
    const nextSecond = 1000 - now.getMilliseconds();
    const nextDatingSecond = datingStart ? 1000 - ((now - datingStart) % 1000 + 1000) % 1000 : 1000;
    counterTimer = setTimeout(updateCounter, Math.min(nextSecond, nextDatingSecond) + 5);
}

updateCounter();
syncClock();
setInterval(syncClock, 15 * 60 * 1000);
document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
        updateCounter();
        syncClock();
    }
});
window.addEventListener('online', syncClock);

function showDating(date, pending = false) {
    if (proposal.open && (questionIndex < questions.length || date.getTime() !== firstYes.getTime())) proposal.close();
    if (!pending) {
        clickedAt = undefined;
        try { localStorage.removeItem(pendingDatingKey); } catch (error) { console.warn(error); }
    }
    resetDating.hidden = pending;
    discardDating.hidden = startDating.hidden = !pending;
    prepareDating.hidden = true;
    datingStatus.textContent = pending ? 'Aguardando sincronização neste aparelho.' : '';
    if (datingStart?.getTime() === date.getTime()) return;
    datingRows = buildMilestones(datingMilestones, date);
    datingStart = date;
    const stamp = document.getElementById('dating-date');
    stamp.dateTime = date.toISOString();
    const localTime = date.toLocaleString('pt-BR', {
        timeZone: 'Etc/GMT+4', // Na convenção Etc/GMT, +4 corresponde a UTC−4.
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    });
    stamp.textContent = localTime + ' UTC−4';
    updateCounter();
    document.getElementById('dating').hidden = false;
}

function readDatingDate(snapshot) {
    const date = snapshot.get('startedAt')?.toDate() ?? new Date(snapshot.get('desc'));
    if (!Number.isFinite(date.getTime())) throw new Error('Data de entrega da aliança inválida');
    return date;
}

const resetDating = document.getElementById('reset-dating');
const resetError = document.getElementById('reset-dating-error');

function clearDating() {
    if (proposal.open) proposal.close();
    datingStart = clickedAt = undefined;
    datingRows = [];
    datingMilestones.open = false;
    document.getElementById('dating').hidden = true;
    startDating.disabled = false;
    try { localStorage.removeItem(pendingDatingKey); } catch (error) { console.warn(error); }
    if (celebration.open) celebration.close();
    prepareDating.hidden = false;
    resetError.textContent = '';
}

resetDating.addEventListener('click', () => {
    const target = datingStart;
    if (!target || resetDating.disabled) return;
    resetError.textContent = '';
    openPasswordModal('resetDating', async () => {
        if (datingStart !== target) return;
        const stamp = document.getElementById('dating-date').textContent;
        if (!await askDatingDiscard(stamp, false) || datingStart !== target) return;
        resetDating.disabled = true;
        try {
            await db.runTransaction(async transaction => {
                const snapshot = await transaction.get(datingRef);
                if (!snapshot.exists) return;
                if (readDatingDate(snapshot).getTime() !== target.getTime()) {
                    throw new Error('A data foi alterada em outro dispositivo.');
                }
                transaction.delete(datingRef);
            });
            if (datingStart === target) clearDating();
            if (!datingStart) {
                milestones.open = true;
                prepareDating.focus();
            }
        } catch (error) {
            resetError.textContent = 'Não foi possível descartar o contador. ' + (error.code || error.message);
        } finally {
            resetDating.disabled = false;
        }
    });
});

if (clickedAt) showDating(clickedAt, true);
datingRef.onSnapshot(snapshot => {
    if (snapshot.metadata.hasPendingWrites) return;
    if (snapshot.exists) showDating(readDatingDate(snapshot));
    else if (clickedAt) return;
    else if (datingStart) clearDating();
    else if (startDating.hidden) prepareDating.hidden = false;
}, error => {
    console.error(error);
    datingStatus.textContent = 'Não foi possível carregar o segundo contador. Recarregue a página.';
});

prepareDating.addEventListener('click', () => {
    if (datingStart) return;
    questionIndex = 0;
    nextAnswerAt = 0;
    displayQuestion();
    proposal.showModal();
});
startDating.addEventListener('click', () => openPasswordModal('dating', saveDating));

async function saveDating() {
    if (!clickedAt || startDating.disabled) return;
    const instant = clickedAt;
    let stored = false;
    try {
        localStorage.setItem(pendingDatingKey, instant.toISOString());
        stored = true;
    } catch (error) { console.warn(error); }
    startDating.disabled = true;
    discardDating.hidden = true;
    datingStatus.textContent = 'Sincronizando o horário do sim…';
    try {
        const saved = await db.runTransaction(async transaction => {
            const snapshot = await transaction.get(datingRef);
            if (snapshot.exists) return readDatingDate(snapshot);
            transaction.set(datingRef, {
                image: '',
                date: 'entrega-alianca',
                desc: instant.toISOString()
            });
            return instant;
        });
        if (clickedAt === instant) showDating(saved);
    } catch (error) {
        if (clickedAt !== instant) return;
        datingStatus.textContent = stored
            ? 'Horário salvo só neste aparelho. Sincronize para aparecer nos dois celulares.'
            : 'Horário salvo só nesta página. Sincronize antes de fechar.';
        discardDating.hidden = false;
    } finally {
        startDating.disabled = false;
    }
}

// --- COMPRESSÃO DA IMAGEM NO NAVEGADOR ---
function compressImage(file, maxWidth = 800, quality = 0.7) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Falha ao ler a imagem.'));
        reader.onload = (event) => {
            const img = new Image();
            img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
            img.onload = () => {
                let width = img.width;
                let height = img.height;

                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                const base64 = canvas.toDataURL('image/jpeg', quality);
                resolve(base64);
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    });
}

// --- DATA ORIGINAL DA FOTO ---
function parsePhotoMetadataDate(value) {
    if (typeof value !== 'string') return '';
    const parts = /^(\d{4})[:-](\d{2})[:-](\d{2})(?=$|[T\s])/.exec(value.trim());
    if (!parts || parts[1] === '0000') return '';
    const date = parts.slice(1).join('-');
    const parsed = new Date(date + 'T00:00:00Z');
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : '';
}

const photoDateReads = new WeakMap();

async function readPhotoDate(file) {
    try {
        const metadata = await exifr.parse(file, {
            xmp: { parse: true },
            reviveValues: false,
            mergeOutput: false
        });
        const date = [
            metadata?.exif?.DateTimeOriginal,
            metadata?.xmp?.DateTimeOriginal,
            metadata?.xmp?.DateCreated
        ].map(parsePhotoMetadataDate).find(Boolean);
        if (date) return { date, fromFilename: false };
    } catch (error) {
        console.warn('Não foi possível ler a data da foto:', error);
    }

    const filenameDate = /^(?:IMG|PXL|DSC|Screenshot)[_-](\d{4})([-_]?)(\d{2})\2(\d{2})(?=[-_.])/i.exec(file.name);
    const date = filenameDate
        ? parsePhotoMetadataDate([filenameDate[1], filenameDate[3], filenameDate[4]].join('-'))
        : '';
    return { date, fromFilename: Boolean(date) };
}

function detectPhotoDate(file) {
    if (!photoDateReads.has(file)) photoDateReads.set(file, readPhotoDate(file));
    return photoDateReads.get(file);
}

const photoFileInput = document.getElementById('photo-file');
const photoDateFields = document.getElementById('photo-date-fields');
const photoDateStatus = document.getElementById('photo-date-status');
const form = document.getElementById('photo-form');
const submitBtn = form.querySelector('button[type="submit"]');
let nextPhotoFieldId = 0;
let selectedPhotos = [];

function updatePhotoSelection() {
    const count = selectedPhotos.length;
    photoDateStatus.textContent = count === 1 ? '1 foto selecionada.' : `${count} fotos selecionadas.`;
    submitBtn.disabled = count === 0;
}

photoFileInput.addEventListener('change', async () => {
    const files = Array.from(photoFileInput.files);
    if (files.length === 0) return;

    submitBtn.disabled = true;
    photoFileInput.disabled = true;
    photoFileInput.value = '';
    photoDateStatus.textContent = 'Lendo a data das fotos…';
    try {
        const dates = await Promise.all(files.map(detectPhotoDate));
        dates.forEach(({ date, fromFilename }, index) => addPhotoToSelection(files[index], date, fromFilename));
    } finally {
        photoFileInput.disabled = false;
        updatePhotoSelection();
    }
});

function addPhotoToSelection(file, date, fromFilename) {
    const group = document.createElement('div');
    group.className = 'input-group photo-date-field';
    const input = document.createElement('input');
    input.type = 'date';
    input.id = `upload-photo-date-${nextPhotoFieldId++}`;
    input.value = date;
    input.required = true;
    const label = document.createElement('label');
    label.htmlFor = input.id;
    label.textContent = file.name;
    const source = document.createElement('small');
    source.id = `${input.id}-source`;
    source.textContent = fromFilename ? 'Sugestão pelo nome do arquivo' : date ? 'Data dos metadados' : 'Informe a data desta foto';
    input.setAttribute('aria-describedby', source.id);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn-lock';
    remove.textContent = 'Remover da seleção';
    remove.setAttribute('aria-label', `Remover ${file.name} da seleção`);
    const entry = { file, input, remove };
    remove.addEventListener('click', () => {
        const position = selectedPhotos.indexOf(entry);
        selectedPhotos.splice(position, 1);
        group.remove();
        if (!photoFileInput.disabled) updatePhotoSelection();
        const next = selectedPhotos[position] || selectedPhotos[position - 1];
        (next?.remove || photoFileInput).focus();
    });
    group.append(label, input, source, remove);
    photoDateFields.appendChild(group);
    selectedPhotos.push(entry);
}

// --- ENVIO DIRETO PARA O FIRESTORE (SUPORTA 1 OU VÁRIAS FOTOS) ---
form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (submitBtn.disabled) return;

    if (!auth.currentUser) {
        showFeedback('delete', 'Login necessário', 'Faça login com a senha antes de enviar fotos.');
        openPasswordModal();
        return;
    }

    const descInput = document.getElementById('photo-desc').value.trim();
    const uploads = selectedPhotos.map(({ file, input }) => ({ file, date: input.value }));

    if (uploads.length === 0 || uploads.some(({ date }) => !date)) return;

    submitBtn.disabled = true;
    photoFileInput.disabled = true;
    selectedPhotos.forEach(({ input, remove }) => { input.disabled = remove.disabled = true; });
    let savedCount = 0;
    const failedNames = [];

    try {
        for (let i = 0; i < uploads.length; i++) {
            const { file, date } = uploads[i];
            submitBtn.innerText = uploads.length > 1
                ? `Enviando ${i + 1} de ${uploads.length}...`
                : 'Comprimindo e enviando...';

            try {
                let compressedBase64 = await compressImage(file, 800, 0.7);

                if (compressedBase64.length > 700000) {
                    compressedBase64 = await compressImage(file, 600, 0.55);
                }

                if (compressedBase64.length > 950000) {
                    throw new Error('A foto ficou grande demais mesmo após compressão. Tente outra imagem.');
                }

                const docTimestamp = firebase.firestore.Timestamp.fromMillis(Date.now() + i);

                await db.collection('momentos').add({
                    image: compressedBase64,
                    date,
                    desc: descInput,
                    timestamp: docTimestamp
                });

                savedCount++;
            } catch (fileErr) {
                console.error(`Erro ao enviar "${file.name}":`, fileErr);
                failedNames.push(file.name);
            }
        }

        if (savedCount > 0) {
            form.reset();
            selectedPhotos = [];
            photoDateFields.replaceChildren();
            photoDateStatus.textContent = '';
            if (failedNames.length === 0) {
                showFeedback(
                    'add',
                    savedCount > 1 ? `${savedCount} momentos adicionados!` : 'Momento adicionado!',
                    savedCount > 1
                        ? 'Todas as fotos selecionadas entraram na galeria.'
                        : 'Mais uma lembrança especial entrou na galeria.'
                );
            } else {
                showFeedback(
                    'add',
                    `${savedCount} de ${uploads.length} enviadas`,
                    `Não foi possível enviar: ${failedNames.join(', ')}.`
                );
            }
        } else {
            showFeedback('delete', 'Erro ao enviar', 'Nenhuma foto pôde ser enviada.');
        }
    } finally {
        submitBtn.disabled = selectedPhotos.length === 0;
        photoFileInput.disabled = false;
        selectedPhotos.forEach(({ input, remove }) => { input.disabled = remove.disabled = false; });
        submitBtn.innerText = 'Enviar para o Site';
    }
});

// --- MODAL DE FOTO, CONFIRMAÇÃO E EXCLUSÃO ---
function openDeleteConfirm(docIds, desc) {
    pendingDelete = { docIds, desc };
    const multiple = docIds.length > 1;
    if (confirmDeleteText) {
        confirmDeleteText.textContent = multiple
            ? `Tem certeza que deseja excluir ${docIds.length} fotos?`
            : desc
            ? `Tem certeza que deseja excluir "${desc}"?`
            : 'Tem certeza que deseja excluir esta foto?';
    }
    if (confirmDeleteModal) {
        confirmDeleteModal.classList.add('open');
        confirmDeleteModal.setAttribute('aria-hidden', 'false');
    }
}

function closeDeleteConfirm() {
    pendingDelete = null;
    if (confirmDeleteModal) {
        confirmDeleteModal.classList.remove('open');
        confirmDeleteModal.setAttribute('aria-hidden', 'true');
    }
}

if (confirmDeleteClose) confirmDeleteClose.addEventListener('click', closeDeleteConfirm);
if (confirmDeleteBackdrop) confirmDeleteBackdrop.addEventListener('click', closeDeleteConfirm);
if (confirmDeleteCancel) confirmDeleteCancel.addEventListener('click', closeDeleteConfirm);

if (confirmDeleteYes) {
    confirmDeleteYes.addEventListener('click', async () => {
        if (!pendingDelete) return;
        const { docIds, desc } = pendingDelete;
        closeDeleteConfirm();

        let removedCount = 0;
        for (let offset = 0; offset < docIds.length; offset += 400) {
            const group = docIds.slice(offset, offset + 400);
            try {
                const batch = db.batch();
                group.forEach((id) => batch.delete(db.collection('momentos').doc(id)));
                await batch.commit();
                removedCount += group.length;
                if (group.includes(currentDocId)) closeModal();
            } catch (error) {
                console.error('Erro ao excluir fotos:', error);
                break;
            }
        }
        if (removedCount < docIds.length) {
            showFeedback('delete', 'Erro ao excluir', `${removedCount} de ${docIds.length} fotos foram excluídas.`);
        } else if (docIds.length > 1) {
            showFeedback('delete', 'Fotos excluídas', `${removedCount} fotos foram removidas da galeria.`);
        } else {
            showFeedback(
                'delete',
                'Foto excluída',
                desc ? `"${desc}" foi removida da galeria.` : 'O momento foi removido da galeria.'
            );
        }
    });
}

function deletePhoto(docId, desc) {
    const confirm = () => openDeleteConfirm([docId], desc);
    if (!auth.currentUser) {
        openPasswordModal('delete', confirm);
        return;
    }
    confirm();
}

if (modalDelete) {
    modalDelete.addEventListener('click', () => {
        if (currentDocId) {
            deletePhoto(currentDocId, modalDesc.textContent);
        }
    });
}

function openModal(photo, formattedDate, fileName, docId) {
    currentDocId = docId;
    modalFavorite.dataset.favoritePhoto = docId;
    updateFavoriteButton(modalFavorite);
    modalImg.src = photo.image;
    modalImg.alt = photo.desc || 'Momento';
    modalDate.textContent = formattedDate ? `📅 ${formattedDate}` : '';
    modalDesc.textContent = photo.desc || '';
    currentPhotoDownload = { image: photo.image, fileName };
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
}

function closeModal() {
    currentDocId = null;
    currentPhotoDownload = null;
    delete modalFavorite.dataset.favoritePhoto;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    modalImg.src = '';
    if (dayModal.classList.contains('open')) {
        dayPhotoTrigger?.focus();
    }
}

const photoDatePicker = createEditPhotoDatePicker();

function createEditPhotoDatePicker() {
    const toggle = document.getElementById('edit-photo-date-toggle');
    const display = document.getElementById('edit-photo-date-display');
    const calendar = document.getElementById('edit-photo-calendar');
    const month = document.getElementById('edit-photo-month');
    const year = document.getElementById('edit-photo-year');
    const days = document.getElementById('edit-photo-days');
    const dateLabel = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full' });
    const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long' });
    let shownDate;

    function makeDate(yearNumber, monthNumber, day = 1) {
        const date = new Date(0);
        date.setHours(12, 0, 0, 0);
        date.setFullYear(yearNumber, monthNumber, day);
        return date;
    }

    function dateKey(date) {
        return [
            String(date.getFullYear()).padStart(4, '0'),
            String(date.getMonth() + 1).padStart(2, '0'),
            String(date.getDate()).padStart(2, '0')
        ].join('-');
    }

    function render(focusDay = false) {
        const currentYear = shownDate.getFullYear();
        const currentMonth = shownDate.getMonth();
        month.value = currentMonth;
        year.value = currentYear;
        days.replaceChildren();
        const first = makeDate(currentYear, currentMonth);
        const lastDay = makeDate(currentYear, currentMonth + 1, 0).getDate();
        const todayKey = dateKey(new Date());
        const focusedKey = dateKey(shownDate);
        for (let offset = 0; offset < first.getDay(); offset++) {
            days.appendChild(document.createElement('span'));
        }
        for (let day = 1; day <= lastDay; day++) {
            const date = makeDate(currentYear, currentMonth, day);
            const key = dateKey(date);
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = day;
            button.dataset.date = key;
            button.tabIndex = key === focusedKey ? 0 : -1;
            button.setAttribute('aria-label', dateLabel.format(date));
            button.setAttribute('aria-pressed', String(key === photoEditDate.value));
            if (key === todayKey) button.setAttribute('aria-current', 'date');
            button.addEventListener('click', () => setDate(key, true));
            days.appendChild(button);
            if (focusDay && key === focusedKey) button.focus();
        }
    }

    function close(focusToggle = false) {
        calendar.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        if (focusToggle) toggle.focus();
    }

    function setDate(value, focusToggle = false) {
        photoEditDate.value = /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value : '';
        display.textContent = photoEditDate.value ? formatPhotoDate(photoEditDate.value) : 'Escolher data';
        close(focusToggle);
    }

    function navigate(date, focusDay = false) {
        if (date.getFullYear() < 1 || date.getFullYear() > 9999) return;
        shownDate = date;
        render(focusDay);
    }

    for (let index = 0; index < 12; index++) {
        const option = document.createElement('option');
        option.value = index;
        option.textContent = monthLabel.format(makeDate(2026, index));
        month.appendChild(option);
    }
    toggle.addEventListener('click', () => {
        if (!calendar.hidden) {
            close();
            return;
        }
        const [selectedYear, selectedMonth, selectedDay] = photoEditDate.value.split('-').map(Number);
        calendar.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
        navigate(selectedYear ? makeDate(selectedYear, selectedMonth - 1, selectedDay) : new Date(), true);
    });
    document.getElementById('edit-photo-prev-month').addEventListener('click', () => {
        navigate(makeDate(shownDate.getFullYear(), shownDate.getMonth() - 1));
    });
    document.getElementById('edit-photo-next-month').addEventListener('click', () => {
        navigate(makeDate(shownDate.getFullYear(), shownDate.getMonth() + 1));
    });
    month.addEventListener('change', () => navigate(makeDate(shownDate.getFullYear(), Number(month.value))));
    year.addEventListener('change', () => {
        if (year.valueAsNumber >= 1 && year.valueAsNumber <= 9999) {
            navigate(makeDate(Math.trunc(year.valueAsNumber), shownDate.getMonth()));
        } else {
            year.value = shownDate.getFullYear();
        }
    });
    document.getElementById('edit-photo-today').addEventListener('click', () => setDate(dateKey(new Date()), true));
    days.addEventListener('keydown', (event) => {
        if (!event.target.dataset.date) return;
        const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
        const offset = offsets[event.key];
        if (offset === undefined) return;
        const [focusYear, focusMonth, focusDay] = event.target.dataset.date.split('-').map(Number);
        event.preventDefault();
        navigate(makeDate(focusYear, focusMonth - 1, focusDay + offset), true);
    });
    photoEditDialog.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !calendar.hidden) {
            event.preventDefault();
            close(true);
        }
        if (event.key === 'Enter' && event.target === year) {
            event.preventDefault();
            year.dispatchEvent(new Event('change'));
        }
    });
    return {
        setDate,
        setDisabled(disabled) {
            toggle.disabled = disabled;
            if (disabled) close();
        }
    };
}

function openPhotoEditor(id) {
    const doc = latestSnapshotDocs.find((item) => item.id === id);
    if (!doc) {
        showFeedback('delete', 'Foto indisponível', 'A foto não está mais na galeria.');
        return;
    }
    const photo = doc.data();
    photoDatePicker.setDate(photo.date);
    photoEditCaption.value = photo.desc || '';
    photoEditStatus.textContent = '';
    editingPhoto = { id, date: photoEditDate.value, desc: photoEditCaption.value };
    photoEditDialog.showModal();
}

function requestPhotoEdit(id) {
    if (!id) return;
    const edit = () => openPhotoEditor(id);
    if (auth.currentUser) edit();
    else openPasswordModal('editPhoto', edit);
}

document.getElementById('modal-edit-photo').addEventListener('click', () => requestPhotoEdit(currentDocId));
photoEditCancel.addEventListener('click', () => photoEditDialog.close());
photoEditDialog.addEventListener('cancel', (event) => {
    if (photoEditSave.disabled) event.preventDefault();
});
photoEditDialog.addEventListener('close', () => { editingPhoto = null; });

photoEditForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!editingPhoto || photoEditSave.disabled) return;
    if (!auth.currentUser) {
        photoEditStatus.textContent = 'Sua sessão expirou. Reabra o editor e entre com a senha do site.';
        return;
    }

    const { id, date, desc } = editingPhoto;
    const changes = {};
    if (photoEditDate.value !== date) changes.date = photoEditDate.value;
    if (photoEditCaption.value !== desc) changes.desc = photoEditCaption.value.trim();
    if (Object.keys(changes).length === 0) {
        photoEditDialog.close();
        return;
    }

    const controls = [photoEditDate, photoEditCaption, photoEditSave, photoEditCancel];
    controls.forEach((control) => { control.disabled = true; });
    photoDatePicker.setDisabled(true);
    photoEditStatus.textContent = 'Salvando alterações…';
    try {
        await db.collection('momentos').doc(id).update(changes);
        if (currentDocId === id) {
            if (changes.date !== undefined) {
                modalDate.textContent = changes.date ? `📅 ${formatPhotoDate(changes.date)}` : '';
            }
            if (changes.desc !== undefined) {
                modalDesc.textContent = changes.desc;
                modalImg.alt = changes.desc || 'Momento';
            }
        }
        photoEditDialog.close();
        showFeedback('add', 'Foto atualizada', 'As alterações foram salvas.');
    } catch (error) {
        console.error('Falha ao editar a foto:', error);
        photoEditStatus.textContent = error.code === 'permission-denied'
            ? 'O Firebase não permitiu editar esta foto.'
            : 'Não foi possível salvar. Suas alterações continuam aqui para tentar de novo.';
    } finally {
        controls.forEach((control) => { control.disabled = false; });
        photoDatePicker.setDisabled(false);
    }
});

function requestPhotoDownload(photos) {
    if (!photos.length) return;
    const download = () => {
        const link = document.createElement('a');
        document.body.appendChild(link);
        for (const { image, fileName } of photos) {
            link.href = image;
            link.download = fileName;
            link.click();
        }
        link.remove();
    };
    if (auth.currentUser) download();
    else openPasswordModal('download', download);
}

modalDownload.addEventListener('click', () => {
    if (currentPhotoDownload) requestPhotoDownload([currentPhotoDownload]);
});
modalClose.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', closeModal);

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (photoEditDialog.open || document.getElementById('hero-cover-dialog').open) return;
        if (confirmDeleteModal && confirmDeleteModal.classList.contains('open')) {
            closeDeleteConfirm();
        } else if (passwordModal.classList.contains('open')) {
            closePasswordModal();
        } else if (modal.classList.contains('open')) {
            closeModal();
        } else if (dayModal.classList.contains('open')) {
            closeDayModal();
        }
    }
});

// --- CARREGAR FOTOS DO FIRESTORE EM TEMPO REAL ---

/* Referência da galeria principal */
const galleryGrid = document.getElementById('gallery-grid');
const galleryPreview = document.getElementById('gallery-preview');
const galleryDetails = document.getElementById('gallery-details');
const favoriteFilter = document.getElementById('gallery-favorites');
const favoritesKey = 'amanda-marcos-favoritos';
let favoritePhotoIds = loadFavoritePhotoIds();
let favoritesOnly = false;

function loadFavoritePhotoIds() {
    try {
        const ids = JSON.parse(localStorage.getItem(favoritesKey) || '[]');
        return new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : []);
    } catch {
        return new Set();
    }
}

function updateFavoriteButton(button) {
    const selected = favoritePhotoIds.has(button.dataset.favoritePhoto);
    const label = selected ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
    button.textContent = selected ? '♥' : '♡';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(selected));
    button.title = label;
}

function createFavoriteButton(id) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn-favorite';
    button.dataset.favoritePhoto = id;
    updateFavoriteButton(button);
    return button;
}

function updateFavoriteControls() {
    const count = latestSnapshotDocs.filter((doc) => favoritePhotoIds.has(doc.id)).length;
    favoriteFilter.textContent = favoritesOnly ? `♥ Favoritos (${count})` : `♡ Favoritos (${count})`;
    favoriteFilter.setAttribute('aria-pressed', String(favoritesOnly));
    document.querySelectorAll('[data-favorite-photo]').forEach(updateFavoriteButton);
}

favoriteFilter.addEventListener('click', () => {
    favoritesOnly = !favoritesOnly;
    galleryDetails.open = true;
    renderGallery(false);
});

document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-favorite-photo]');
    if (!button) return;
    const id = button.dataset.favoritePhoto;
    if (favoritePhotoIds.has(id)) favoritePhotoIds.delete(id);
    else favoritePhotoIds.add(id);
    try {
        localStorage.setItem(favoritesKey, JSON.stringify([...favoritePhotoIds]));
    } catch {
        // A seleção continua disponível durante esta visita.
    }

    if (favoritesOnly) {
        const focusedGalleryButton = galleryGrid.contains(document.activeElement);
        renderGallery(false);
        if (focusedGalleryButton) favoriteFilter.focus();
    } else {
        updateFavoriteControls();
    }
});

window.addEventListener('storage', (event) => {
    if (event.key !== favoritesKey && event.key !== null) return;
    favoritePhotoIds = loadFavoritePhotoIds();
    if (favoritesOnly) renderGallery(false);
    else updateFavoriteControls();
});


/* Referências dos elementos HTML do calendário */
const calendarMonth = document.getElementById('calendar-month');
const calendarDays = document.getElementById('calendar-days');

const prevMonthButton = document.getElementById('prev-month');
const nextMonthButton = document.getElementById('next-month');
const todayButton = document.getElementById('today-button');

const dayModal = document.getElementById('day-modal');
const dayModalTitle = document.getElementById('day-modal-title');
const dayModalCount = document.getElementById('day-modal-count');
const dayPhotoGrid = document.getElementById('day-photo-grid');
const dayModalClose = document.getElementById('close-day-modal');
const dayModalBackdrop = document.getElementById('day-modal-backdrop');

function createPhotoSelection(toolbar) {
    const entries = new Map();
    const selected = new Set();
    const selectAllLabel = document.createElement('label');
    const selectAll = document.createElement('input');
    selectAll.type = 'checkbox';
    selectAllLabel.append(selectAll, ' Selecionar todas');
    const count = document.createElement('span');
    count.setAttribute('role', 'status');
    const download = document.createElement('button');
    download.type = 'button';
    download.textContent = 'Baixar selecionadas';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Excluir selecionadas';
    toolbar.append(selectAllLabel, count, download, remove);

    function update() {
        toolbar.hidden = entries.size === 0;
        count.textContent = `${selected.size} selecionada${selected.size === 1 ? '' : 's'}`;
        selectAll.checked = selected.size > 0 && selected.size === entries.size;
        selectAll.indeterminate = selected.size > 0 && !selectAll.checked;
        download.disabled = selected.size === 0;
        remove.disabled = selected.size === 0;
    }

    selectAll.addEventListener('change', () => {
        selected.clear();
        entries.forEach(({ checkbox }, id) => {
            checkbox.checked = selectAll.checked;
            if (selectAll.checked) selected.add(id);
        });
        update();
    });

    download.addEventListener('click', () => {
        requestPhotoDownload([...selected].map((id) => entries.get(id)));
    });

    remove.addEventListener('click', () => {
        const ids = [...selected];
        const confirm = () => openDeleteConfirm(ids);
        if (auth.currentUser) confirm();
        else openPasswordModal('delete', confirm);
    });

    update();
    return {
        reset(clearSelection = false) {
            entries.clear();
            if (clearSelection) selected.clear();
        },
        add(card, id, photo, fileName) {
            const label = document.createElement('label');
            label.className = 'photo-select-option';
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = selected.has(id);
            checkbox.setAttribute('aria-label', `Selecionar foto: ${photo.desc || fileName}`);
            checkbox.addEventListener('change', () => {
                if (checkbox.checked) selected.add(id);
                else selected.delete(id);
                update();
            });
            label.append(checkbox, ' Selecionar');
            card.appendChild(label);
            entries.set(id, { checkbox, image: photo.image, fileName });
        },
        finish() {
            selected.forEach((id) => {
                if (!entries.has(id)) selected.delete(id);
            });
            update();
        }
    };
}

const gallerySelection = createPhotoSelection(document.getElementById('gallery-photo-actions'));
const daySelection = createPhotoSelection(document.getElementById('day-photo-actions'));

let dayTrigger;
let dayPhotoTrigger;
let openDayDate;

function formatPhotoDate(date) {
    const parts = (date || '').split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : (date || '');
}

function openDayModal(date, photos, trigger) {
    dayTrigger = trigger;
    openDayDate = date;
    renderDayPhotos(date, photos);
    dayModal.classList.add('open');
    dayModal.setAttribute('aria-hidden', 'false');
    dayPhotoGrid.closest('.day-modal-content').scrollTop = 0;
    dayModalClose.focus({ preventScroll: true });
}

function renderDayPhotos(date, photos) {
    const formattedDate = formatPhotoDate(date);
    dayModalTitle.textContent = `Momentos de ${formattedDate}`;
    dayModalCount.textContent = photos.length === 1 ? '1 foto' : `${photos.length} fotos`;
    dayPhotoGrid.replaceChildren();
    daySelection.reset();

    photos.forEach(({ photo, docId, fileName }) => {
        const card = document.createElement('div');
        card.className = 'day-photo-card';

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'day-photo-button';
        button.setAttribute('aria-label', `Ampliar foto: ${photo.desc || fileName}`);

        const image = document.createElement('img');
        image.src = photo.image;
        image.alt = photo.desc || 'Momento';
        button.appendChild(image);
        button.addEventListener('click', () => {
            dayPhotoTrigger = button;
            openModal(photo, formattedDate, fileName, docId);
            modalClose.focus();
        });

        const downloadButton = document.createElement('button');
        downloadButton.type = 'button';
        downloadButton.className = 'btn-download';
        downloadButton.textContent = 'Baixar foto 📥';
        downloadButton.addEventListener('click', () => requestPhotoDownload([{ image: photo.image, fileName }]));

        const editButton = document.createElement('button');
        editButton.type = 'button';
        editButton.className = 'btn-lock';
        editButton.textContent = 'Editar foto';
        editButton.addEventListener('click', () => requestPhotoEdit(docId));

        const actions = document.createElement('div');
        actions.className = 'day-photo-actions';
        actions.append(createFavoriteButton(docId), downloadButton, editButton);
        card.append(button, actions);
        daySelection.add(card, docId, photo, fileName);
        dayPhotoGrid.appendChild(card);
    });
    daySelection.finish();
}

function closeDayModal() {
    dayModal.classList.remove('open');
    dayModal.setAttribute('aria-hidden', 'true');
    dayPhotoGrid.replaceChildren();
    daySelection.reset(true);
    daySelection.finish();
    dayTrigger?.focus();
    dayTrigger = null;
    dayPhotoTrigger = null;
    openDayDate = null;
}

dayModalClose.addEventListener('click', closeDayModal);
dayModalBackdrop.addEventListener('click', closeDayModal);
/* Guarda o mês e o ano que estão sendo exibidos */
const currentDate = new Date();

let displayedMonth = currentDate.getMonth();
let displayedYear = currentDate.getFullYear();


/* Gera os dias do calendário */
function renderCalendar() {
    // Limpa os dias exibidos anteriormente
    calendarDays.innerHTML = '';

    // Descobre o primeiro e o último dia do mês
    const firstDay = new Date(displayedYear, displayedMonth, 1);
    const lastDay = new Date(displayedYear, displayedMonth + 1, 0);

    const totalDays = lastDay.getDate();
    const startingDay = firstDay.getDay();

    // Atualiza o título do calendário
    calendarMonth.textContent = firstDay.toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric'
    });

    // Cria espaços vazios antes do primeiro dia
    for (let i = 0; i < startingDay; i++) {
        const emptyDay = document.createElement('div');
        calendarDays.appendChild(emptyDay);
    }

    // Cria os botões de cada dia do mês
    for (let day = 1; day <= totalDays; day++) {
        const dayButton = document.createElement('button');

        dayButton.type = 'button';
        dayButton.className = 'calendar-day';

        const dayNumber = document.createElement('span');
        dayNumber.className = 'calendar-day-number';
        dayNumber.textContent = day;

        dayButton.appendChild(dayNumber);

        // Destaca o dia atual
        const isToday =
            day === currentDate.getDate() &&
            displayedMonth === currentDate.getMonth() &&
            displayedYear === currentDate.getFullYear();

        if (isToday) {
            dayButton.classList.add('today');
        }

        calendarDays.appendChild(dayButton);
    }
}


/* Navegação entre os meses */
prevMonthButton.addEventListener('click', () => {
    displayedMonth--;

    if (displayedMonth < 0) {
        displayedMonth = 11;
        displayedYear--;
    }

    renderCalendar();
});


nextMonthButton.addEventListener('click', () => {
    displayedMonth++;

    if (displayedMonth > 11) {
        displayedMonth = 0;
        displayedYear++;
    }

    renderCalendar();
});


/* Retorna ao mês atual */
todayButton.addEventListener('click', () => {
    displayedMonth = currentDate.getMonth();
    displayedYear = currentDate.getFullYear();

    renderCalendar();
});



// Gera o calendário e identifica os dias que possuem fotos
function renderCalendar() {
    // Limpa os dias exibidos anteriormente
    calendarDays.innerHTML = '';

    // Descobre o primeiro e o último dia do mês
    const firstDay = new Date(displayedYear, displayedMonth, 1);
    const lastDay = new Date(displayedYear, displayedMonth + 1, 0);

    const totalDays = lastDay.getDate();
    const startingDay = firstDay.getDay();

    // Atualiza o título do calendário
    calendarMonth.textContent = firstDay.toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric'
    });

    // Agrupa as fotos pela data
    const photosByDate = {};

    latestSnapshotDocs.forEach((doc, index) => {
        const photo = doc.data();

        // Ignora fotos sem data ou sem imagem
        if (!photo.date || !photo.image) return;

        // Cria uma lista para essa data, caso ainda não exista
        if (!photosByDate[photo.date]) {
            photosByDate[photo.date] = [];
        }

        // Adiciona a foto à lista daquele dia
        photosByDate[photo.date].push({
            photo,
            docId: doc.id,
            fileName: `momento-${index + 1}.jpg`
        });
    });
    if (openDayDate) renderDayPhotos(openDayDate, photosByDate[openDayDate] || []);

    // Cria espaços vazios antes do primeiro dia do mês
    for (let i = 0; i < startingDay; i++) {
        const emptyDay = document.createElement('div');
        calendarDays.appendChild(emptyDay);
    }

    // Cria cada dia do mês
    for (let day = 1; day <= totalDays; day++) {
        const dayButton = document.createElement('button');

        dayButton.type = 'button';
        dayButton.className = 'calendar-day';

        // Monta a data no formato YYYY-MM-DD
        const monthString = String(displayedMonth + 1).padStart(2, '0');
        const dayString = String(day).padStart(2, '0');

        const dateKey = `${displayedYear}-${monthString}-${dayString}`;

        // Cria o número do dia
        const dayNumber = document.createElement('span');
        dayNumber.className = 'calendar-day-number';
        dayNumber.textContent = day;

        dayButton.appendChild(dayNumber);

        // Destaca o dia atual
        const isToday =
            day === currentDate.getDate() &&
            displayedMonth === currentDate.getMonth() &&
            displayedYear === currentDate.getFullYear();

        if (isToday) {
            dayButton.classList.add('today');
        }

        // Busca as fotos correspondentes à data
        const photosOfDay = photosByDate[dateKey] || [];

        // Se houver fotos, adiciona miniatura e quantidade
        if (photosOfDay.length > 0) {
            dayButton.classList.add('has-photos');
            const thumbnail = document.createElement('img');

            thumbnail.className = 'calendar-thumbnail';
            thumbnail.src = photosOfDay[0].photo.image;
            thumbnail.alt = '';

            dayButton.appendChild(thumbnail);

            const photoCount = document.createElement('span');

            photoCount.className = 'calendar-photo-count';
            photoCount.textContent = photosOfDay.length;

            dayButton.appendChild(photoCount);
            dayButton.setAttribute('aria-label', `Ver fotos de ${formatPhotoDate(dateKey)}`);
            dayButton.addEventListener('click', () => openDayModal(dateKey, photosOfDay, dayButton));
        }

        calendarDays.appendChild(dayButton);
    }
}

/* Função original da galeria de fotos */
function renderGallery(refreshPreview = true) {
    galleryGrid.innerHTML = '';
    if (refreshPreview) galleryPreview.replaceChildren();
    gallerySelection.reset();

    latestSnapshotDocs.forEach((doc, index) => {
        const photo = doc.data();

        const formattedDate = formatPhotoDate(photo.date);

        const fileName = `momento-${index + 1}.jpg`;
        if (refreshPreview && index < 3 && photo.image) {
            const preview = document.createElement('button');
            preview.type = 'button';
            preview.setAttribute('aria-label', `Ampliar foto: ${photo.desc || formattedDate || fileName}`);
            const image = document.createElement('img');
            image.alt = '';
            image.src = photo.image;
            image.loading = 'lazy';
            preview.appendChild(image);
            preview.addEventListener('click', () => openModal(photo, formattedDate, fileName, doc.id));
            galleryPreview.appendChild(preview);
        }
        if (favoritesOnly && !favoritePhotoIds.has(doc.id)) return;
        const card = document.createElement('div');
        card.className = 'photo-card';
        card.innerHTML = `
            <div>
                <img>
                <div class="photo-info">
                    <div class="photo-date"></div>
                    <div class="photo-caption"></div>
                </div>
            </div>
            <div class="card-actions">
                <button type="button" class="btn-download" aria-label="Baixar foto" title="Baixar foto">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>
                </button>
                <button type="button" class="btn-delete" aria-label="Excluir foto" title="Excluir foto">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>
                </button>
            </div>
        `;

        const galleryImage = card.querySelector('img');
        galleryImage.src = photo.image;
        galleryImage.alt = photo.desc || 'Momento';
        card.querySelector('.photo-date').textContent = formattedDate ? `📅 ${formattedDate}` : '';
        card.querySelector('.photo-caption').textContent = photo.desc || '';
        galleryImage.addEventListener('click', () => {
            openModal(photo, formattedDate, fileName, doc.id);
        });
        card.querySelector('.btn-download').addEventListener('click', () => {
            requestPhotoDownload([{ image: photo.image, fileName }]);
        });

        const deleteBtn = card.querySelector('.btn-delete');
        if (deleteBtn) {
            deleteBtn.addEventListener('click', () => {
                deletePhoto(doc.id, photo.desc || '');
            });
        }

        card.querySelector('.card-actions').prepend(createFavoriteButton(doc.id));
        gallerySelection.add(card, doc.id, photo, fileName);
        galleryGrid.appendChild(card);
    });
    if (!galleryGrid.children.length) {
        const empty = document.createElement('p');
        empty.className = 'gallery-empty';
        empty.textContent = favoritesOnly ? 'Nenhuma foto favorita ainda. Toque no coração de uma foto para marcar.' : 'Nenhum momento publicado ainda.';
        galleryGrid.appendChild(empty);
    }
    gallerySelection.finish();
    updateFavoriteControls();
}


db.collection('momentos')
    .orderBy('timestamp', 'desc')
    .onSnapshot(
        (snapshot) => {
            latestSnapshotDocs = snapshot.docs;
            renderGallery();
            renderCalendar();
            const previews = document.querySelectorAll('#gallery-preview img, #calendar-days img');
            Promise.allSettled(Array.from(previews, (image) => image.decode())).then(() => {
                window.dispatchEvent(new Event('site-gallery-ready'));
            });
        },
        (error) => {
            console.error('Erro ao ler momentos:', error);
            galleryGrid.innerHTML = '<p style="grid-column: 1/-1; color: #ff6b81;">Não foi possível carregar as fotos. Verifique as regras do Cloud Firestore.</p>';
            gallerySelection.reset(true);
            gallerySelection.finish();
            window.dispatchEvent(new Event('site-gallery-ready'));
        }
    );
