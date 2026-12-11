const firebaseConfig = {
    apiKey: "AIzaSyBNUAn70ge_y1dIuT6MUorR26llwRZrbc0",
    authDomain: "site-7386d.firebaseapp.com",
    projectId: "site-7386d",
    storageBucket: "site-7386d.firebasestorage.app",
    messagingSenderId: "496420926203",
    appId: "1:496420926203:web:afda39fdfd27853e68765e",
    measurementId: "G-PTKVP8LZ4T"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// E-mail compartilhado cadastrado no Firebase Authentication
const SHARED_EMAIL = "amandamarcoscasal@gamil.com";

const btnTopUpload = document.getElementById('btn-top-upload');
const btnLockUpload = document.getElementById('btn-lock-upload');
const adminSection = document.getElementById('admin-section');
const passwordModal = document.getElementById('password-modal');
const passwordForm = document.getElementById('password-form');
const uploadPasswordInput = document.getElementById('upload-password');
const passwordError = document.getElementById('password-error');
const passwordClose = document.getElementById('password-close');
const passwordBackdrop = document.getElementById('password-backdrop');

const modal = document.getElementById('photo-modal');
const modalImg = document.getElementById('modal-img');
const modalDate = document.getElementById('modal-date');
const modalDesc = document.getElementById('modal-desc');
const modalDownload = document.getElementById('modal-download');
const modalDelete = document.getElementById('modal-delete');
const modalClose = document.getElementById('modal-close');
const modalBackdrop = document.getElementById('modal-backdrop');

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

let isAuthenticated = false;
let latestSnapshotDocs = [];
let currentDocId = null;
let pendingDelete = null;
let feedbackTimer = null;
let afterPasswordLogin;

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
function openPasswordModal(onSuccess) {
    afterPasswordLogin = onSuccess;
    passwordError.textContent = '';
    passwordForm.reset();
    passwordModal.classList.add('open');
    passwordModal.setAttribute('aria-hidden', 'false');
    setTimeout(() => uploadPasswordInput.focus(), 50);
}

function closePasswordModal() {
    afterPasswordLogin = null;
    passwordModal.classList.remove('open');
    passwordModal.setAttribute('aria-hidden', 'true');
    passwordError.textContent = '';
}

// Ao abrir/atualizar a página, encerra sessão anterior para sempre exigir senha ao clicar em Upload
auth.signOut().catch(() => {});

btnTopUpload.addEventListener('click', () => {
    openPasswordModal();
});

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
    const senha = uploadPasswordInput.value;
    const submitPassBtn = passwordForm.querySelector('button[type="submit"]');

    passwordError.textContent = '';
    submitPassBtn.disabled = true;
    submitPassBtn.innerText = 'Entrando...';

    try {
        await auth.signInWithEmailAndPassword(SHARED_EMAIL, senha);
        const onSuccess = afterPasswordLogin;
        closePasswordModal();
        if (onSuccess) {
            onSuccess();
        } else {
            adminSection.style.display = 'block';
            adminSection.scrollIntoView({ behavior: 'smooth' });
        }
    } catch (error) {
        console.error('Falha no login:', error);
        passwordError.textContent = 'Senha incorreta ou não foi possível autenticar.';
        uploadPasswordInput.select();
    } finally {
        submitPassBtn.disabled = false;
        submitPassBtn.innerText = 'Liberar Upload';
    }
});

auth.onAuthStateChanged((user) => {
    isAuthenticated = Boolean(user);
    if (!isAuthenticated) {
        adminSection.style.display = 'none';
    }
    if (modalDelete) {
        modalDelete.style.display = isAuthenticated ? '' : 'none';
    }
    renderGallery();
});

// 24 de Agosto de 2026 (mês começa em 0: 7 = Agosto)
const startDate = new Date(2026, 7, 24, 0, 0, 0);

function updateCounter() {
    const now = new Date();
    const diff = now - startDate;
    if (diff < 0) return;

    const seconds = Math.floor(diff / 1000) % 60;
    const minutes = Math.floor(diff / (1000 * 60)) % 60;
    const hours = Math.floor(diff / (1000 * 60 * 60)) % 24;

    let years = now.getFullYear() - startDate.getFullYear();
    let months = now.getMonth() - startDate.getMonth();
    let days = now.getDate() - startDate.getDate();

    if (days < 0) {
        months--;
        const previousMonth = new Date(now.getFullYear(), now.getMonth(), 0);
        days += previousMonth.getDate();
    }
    if (months < 0) {
        years--;
        months += 12;
    }

    document.getElementById('years').innerText = years;
    document.getElementById('months').innerText = months;
    document.getElementById('days').innerText = days;
    document.getElementById('hours').innerText = String(hours).padStart(2, '0');
    document.getElementById('minutes').innerText = String(minutes).padStart(2, '0');
    document.getElementById('seconds').innerText = String(seconds).padStart(2, '0');
}

setInterval(updateCounter, 1000);
updateCounter();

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
const originalPhotoFileInput = document.getElementById('original-photo-files');
const browsePhotoFiles = document.getElementById('browse-photo-files');
const photoPickers = [photoFileInput, originalPhotoFileInput];
const photoDateFields = document.getElementById('photo-date-fields');
const photoDateStatus = document.getElementById('photo-date-status');
const form = document.getElementById('photo-form');
const submitBtn = form.querySelector('button[type="submit"]');
let photoSelectionVersion = 0;
let photoDateInputs = [];
let selectedPhotoFiles = [];

async function preparePhotoDates(event) {
    const version = ++photoSelectionVersion;
    const picker = event.currentTarget;
    const files = Array.from(picker.files);
    selectedPhotoFiles = files;
    photoPickers.forEach((input) => {
        if (input !== picker) input.value = '';
    });
    photoDateInputs = [];
    photoDateFields.replaceChildren();
    photoDateStatus.textContent = '';
    submitBtn.disabled = files.length > 0;
    if (files.length === 0) return;

    photoDateStatus.textContent = 'Lendo a data das fotos…';
    const results = await Promise.all(files.map(detectPhotoDate));
    if (version !== photoSelectionVersion) return;

    photoDateInputs = results.map(({ date, fromFilename }, index) => {
        const group = document.createElement('div');
        group.className = 'input-group photo-date-field';
        const input = document.createElement('input');
        input.type = 'date';
        input.id = `upload-photo-date-${index}`;
        input.value = date;
        input.required = true;
        const label = document.createElement('label');
        label.htmlFor = input.id;
        label.textContent = files.length === 1 ? 'Data da foto' : files[index].name;
        const source = document.createElement('small');
        source.id = `${input.id}-source`;
        source.textContent = fromFilename ? 'Sugestão pelo nome do arquivo' : date ? 'Data dos metadados' : 'Informe a data desta foto';
        input.setAttribute('aria-describedby', source.id);
        group.append(label, input, source);
        photoDateFields.appendChild(group);
        return input;
    });
    const missing = results.some(({ date }) => !date);
    if (missing) {
        photoDateStatus.textContent = picker === photoFileInput
            ? 'Algumas fotos vieram sem data. Tente escolher os originais pelo app Arquivos ou informe as datas abaixo de cada nome.'
            : 'Informe as datas das fotos em que o arquivo não trouxe essa informação.';
    } else {
        photoDateStatus.textContent = '';
    }
    submitBtn.disabled = false;
}

photoPickers.forEach((input) => input.addEventListener('change', preparePhotoDates));
browsePhotoFiles.addEventListener('click', () => originalPhotoFileInput.click());

// --- ENVIO DIRETO PARA O FIRESTORE (SUPORTA 1 OU VÁRIAS FOTOS) ---
form.addEventListener('submit', async function (e) {
    e.preventDefault();

    if (!auth.currentUser) {
        showFeedback('delete', 'Login necessário', 'Faça login com a senha antes de enviar fotos.');
        openPasswordModal();
        return;
    }

    const descInput = document.getElementById('photo-desc').value.trim();
    const files = selectedPhotoFiles;
    const uploadDates = photoDateInputs.map((input) => input.value);

    if (files.length === 0) {
        photoDateStatus.textContent = 'Escolha pelo menos uma foto para enviar.';
        photoFileInput.focus();
        return;
    }
    if (uploadDates.length !== files.length || uploadDates.includes('')) return;

    submitBtn.disabled = true;
    photoPickers.forEach((input) => { input.disabled = true; });
    browsePhotoFiles.disabled = true;
    photoDateInputs.forEach((input) => { input.disabled = true; });
    let savedCount = 0;
    const failedNames = [];

    try {
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            submitBtn.innerText = files.length > 1
                ? `Enviando ${i + 1} de ${files.length}...`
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
                    date: uploadDates[i],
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
            photoSelectionVersion++;
            selectedPhotoFiles = [];
            photoDateInputs = [];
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
                    `${savedCount} de ${files.length} enviadas`,
                    `Não foi possível enviar: ${failedNames.join(', ')}.`
                );
            }
        } else {
            showFeedback('delete', 'Erro ao enviar', 'Nenhuma foto pôde ser enviada.');
        }
    } finally {
        submitBtn.disabled = false;
        photoPickers.forEach((input) => { input.disabled = false; });
        browsePhotoFiles.disabled = false;
        photoDateInputs.forEach((input) => { input.disabled = false; });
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
    if (!auth.currentUser) {
        showFeedback('delete', 'Login necessário', 'Faça login com a senha para excluir fotos.');
        openPasswordModal();
        return;
    }
    openDeleteConfirm([docId], desc);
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
    modalImg.src = photo.image;
    modalImg.alt = photo.desc || 'Momento';
    modalDate.textContent = formattedDate ? `📅 ${formattedDate}` : '';
    modalDesc.textContent = photo.desc || '';
    modalDownload.href = photo.image;
    modalDownload.download = fileName;
    if (modalDelete) {
        modalDelete.style.display = isAuthenticated ? '' : 'none';
    }
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
}

function closeModal() {
    currentDocId = null;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    modalImg.src = '';
    if (dayModal.classList.contains('open')) {
        dayPhotoTrigger?.focus();
    }
}

modalClose.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', closeModal);

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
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
        const link = document.createElement('a');
        document.body.appendChild(link);
        selected.forEach((id) => {
            const { image, fileName } = entries.get(id);
            link.href = image;
            link.download = fileName;
            link.click();
        });
        link.remove();
    });

    remove.addEventListener('click', () => {
        const ids = [...selected];
        const confirm = () => openDeleteConfirm(ids);
        if (auth.currentUser) confirm();
        else openPasswordModal(confirm);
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
    dayModalClose.focus();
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

        const downloadLink = document.createElement('a');
        downloadLink.className = 'btn-download';
        downloadLink.href = photo.image;
        downloadLink.download = fileName;
        downloadLink.textContent = 'Baixar foto 📥';

        card.append(button, downloadLink);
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
function renderGallery() {
    galleryGrid.innerHTML = '';
    gallerySelection.reset();

    if (!latestSnapshotDocs || latestSnapshotDocs.length === 0) {
        galleryGrid.innerHTML = '<p style="grid-column: 1/-1; color: #82828c;">Nenhum momento publicado ainda.</p>';
        gallerySelection.finish();
        return;
    }

    latestSnapshotDocs.forEach((doc, index) => {
        const photo = doc.data();

        const formattedDate = formatPhotoDate(photo.date);

        const fileName = `momento-${index + 1}.jpg`;
        const card = document.createElement('div');
        card.className = 'photo-card';
        card.innerHTML = `
            <div>
                <img src="${photo.image}" alt="${photo.desc || 'Momento'}">
                <div class="photo-info">
                    <div class="photo-date">📅 ${formattedDate}</div>
                    <div class="photo-caption">${photo.desc || ''}</div>
                </div>
            </div>
            <div class="card-actions">
                <a href="${photo.image}" download="${fileName}" class="btn-download">Baixar Foto 📥</a>
                ${isAuthenticated ? '<button type="button" class="btn-delete">Excluir Foto 🗑️</button>' : ''}
            </div>
        `;

        card.querySelector('img').addEventListener('click', () => {
            openModal(photo, formattedDate, fileName, doc.id);
        });

        const deleteBtn = card.querySelector('.btn-delete');
        if (deleteBtn) {
            deleteBtn.addEventListener('click', () => {
                deletePhoto(doc.id, photo.desc || '');
            });
        }

        gallerySelection.add(card, doc.id, photo, fileName);
        galleryGrid.appendChild(card);
    });
    gallerySelection.finish();
}


db.collection('momentos')
    .orderBy('timestamp', 'desc')
    .onSnapshot(
        (snapshot) => {
    latestSnapshotDocs = snapshot.docs;

    // Atualiza a galeria principal
    renderGallery();

    // Atualiza o calendário com as fotos recebidas
    renderCalendar();
},
        (error) => {
            console.error('Erro ao ler momentos:', error);
            galleryGrid.innerHTML = '<p style="grid-column: 1/-1; color: #ff6b81;">Não foi possível carregar as fotos. Verifique as regras do Cloud Firestore.</p>';
            gallerySelection.reset(true);
            gallerySelection.finish();
        }
    );
