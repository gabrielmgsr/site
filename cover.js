(() => {
    const byId = (id) => document.getElementById(id);
    const hero = byId('hero-photo');
    const defaultCover = hero.src;
    const editor = byId('hero-cover-dialog');
    const fileInput = byId('hero-cover-file');
    const preview = byId('hero-cover-preview');
    const zoomInput = byId('hero-cover-zoom');
    const xInput = byId('hero-cover-x');
    const yInput = byId('hero-cover-y');
    const save = byId('save-hero-cover');
    const close = byId('close-hero-cover');
    const status = byId('hero-cover-status');
    const photoCollection = db.collection('momentos');
    const coverMarker = 'site-cover';
    const centered = { zoom: 1, x: 50, y: 50 };
    const maxPhotoSize = 900000;

    let savedCover;
    let latestCoverRecord;
    let legacyCover;
    let draftImage;
    let draftSource;
    let draftVersion = 0;
    let loading = false;
    let saving = false;
    let drag;

    async function decodeImage(source) {
        const image = new Image();
        image.src = source;
        await image.decode();
        return image;
    }

    function cropSettings() {
        return { zoom: Number(zoomInput.value), x: Number(xInput.value), y: Number(yInput.value) };
    }

    function applySettings({ zoom, x, y }) {
        zoomInput.value = zoom;
        xInput.value = x;
        yInput.value = y;
    }

    function cropArea(image, canvas, { zoom, x, y }) {
        const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight) * zoom;
        const width = canvas.width / scale;
        const height = canvas.height / scale;
        return {
            left: (image.naturalWidth - width) * x / 100,
            top: (image.naturalHeight - height) * y / 100,
            width,
            height
        };
    }

    function drawCrop(image, canvas, settings) {
        const area = cropArea(image, canvas, settings);
        const context = canvas.getContext('2d');
        context.fillStyle = '#1a1a1e';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, area.left, area.top, area.width, area.height, 0, 0, canvas.width, canvas.height);
    }

    function renderDraft() {
        if (draftImage) drawCrop(draftImage, preview, cropSettings());
    }

    function fitSource(image) {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
        for (const { size, quality } of [{ size: 1600, quality: .84 }, { size: 1300, quality: .76 }, { size: 1000, quality: .68 }]) {
            const scale = Math.min(1, size / longestSide);
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            context.fillStyle = '#1a1a1e';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            const jpeg = canvas.toDataURL('image/jpeg', quality);
            if (jpeg.length <= maxPhotoSize) return jpeg;
        }
        throw new Error('A foto é grande demais.');
    }

    let coverRevision = 0;
    let coverQueryReady = false;
    let legacyQueryReady = false;
    async function displaySavedCover() {
        if (!coverQueryReady || (!latestCoverRecord && !legacyQueryReady)) return;
        const revision = ++coverRevision;
        savedCover = latestCoverRecord || legacyCover;
        try {
            if (savedCover?.image && savedCover.crop) {
                const image = await decodeImage(savedCover.image);
                if (revision !== coverRevision) return;
                const canvas = document.createElement('canvas');
                canvas.width = 1280;
                canvas.height = 720;
                drawCrop(image, canvas, savedCover.crop);
                hero.src = canvas.toDataURL('image/jpeg', .9);
                hero.classList.add('is-custom');
            } else {
                hero.src = defaultCover;
                hero.classList.remove('is-custom');
            }
            await hero.decode();
        } catch (error) {
            console.error('Falha ao mostrar a capa:', error);
            if (revision === coverRevision) {
                hero.src = defaultCover;
                hero.classList.remove('is-custom');
                await hero.decode().catch(() => {});
            }
        } finally {
            if (revision === coverRevision) {
                hero.classList.remove('is-loading');
                window.dispatchEvent(new Event('site-cover-ready'));
            }
        }
    }

    function readCoverRecord(doc) {
        const { image, desc } = doc.data();
        try {
            const { crop, savedAt } = JSON.parse(desc);
            if (typeof image !== 'string' || !Number.isSafeInteger(savedAt) ||
                !(crop?.zoom >= 1 && crop.zoom <= 4 && crop.x >= 0 && crop.x <= 100 && crop.y >= 0 && crop.y <= 100)) return null;
            return { id: doc.id, image, crop, savedAt };
        } catch {
            return null;
        }
    }

    photoCollection.where('date', '==', coverMarker).onSnapshot({ includeMetadataChanges: true }, (snapshot) => {
        const covers = snapshot.docs.map(readCoverRecord).filter(Boolean);
        covers.sort((first, second) => second.savedAt - first.savedAt || second.id.localeCompare(first.id));
        const newest = covers[0];
        if (!coverQueryReady && snapshot.metadata.fromCache) return;
        if (!coverQueryReady || newest?.id !== latestCoverRecord?.id) {
            coverQueryReady = true;
            latestCoverRecord = newest;
            displaySavedCover();
        }
    }, (error) => {
        console.error('Falha ao consultar a capa:', error);
        coverQueryReady = true;
        displaySavedCover();
    });

    photoCollection.doc('capa-do-site').get().then((snapshot) => {
        legacyCover = snapshot.data();
    }).catch(() => {
        // Projetos antigos podem permitir a listagem, mas bloquear a leitura de um documento isolado.
    }).finally(() => {
        legacyQueryReady = true;
        if (!latestCoverRecord) displaySavedCover();
    });

    async function loadDraft(source, settings, optimize = false) {
        const version = ++draftVersion;
        loading = true;
        save.disabled = true;
        status.textContent = 'Preparando a foto…';
        try {
            let image = await decodeImage(source);
            if (optimize) {
                source = fitSource(image);
                image = await decodeImage(source);
            }
            if (version !== draftVersion) return;
            draftImage = image;
            draftSource = source;
            applySettings(settings);
            renderDraft();
            status.textContent = '';
        } catch (error) {
            if (version !== draftVersion) return;
            console.error('Falha ao abrir a foto da capa:', error);
            status.textContent = 'O navegador não conseguiu abrir essa foto. Tente um arquivo JPG ou PNG.';
        } finally {
            if (version === draftVersion) {
                loading = false;
                save.disabled = !draftImage;
            }
        }
    }

    function openEditor() {
        draftImage = null;
        draftSource = null;
        fileInput.value = '';
        preview.getContext('2d').clearRect(0, 0, preview.width, preview.height);
        editor.showModal();
        loadDraft(savedCover?.image || defaultCover, savedCover?.crop || centered, !savedCover?.image);
    }

    byId('edit-hero-cover').addEventListener('click', () => {
        if (auth.currentUser) openEditor();
        else openPasswordModal('cover', openEditor);
    });
    close.addEventListener('click', () => editor.close());
    editor.addEventListener('cancel', (event) => {
        if (saving) event.preventDefault();
    });
    editor.addEventListener('close', () => {
        draftVersion++;
        drag = null;
    });

    fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        try {
            await loadDraft(url, centered, true);
        } finally {
            URL.revokeObjectURL(url);
        }
    });

    [zoomInput, xInput, yInput].forEach((input) => input.addEventListener('input', renderDraft));
    preview.addEventListener('pointerdown', (event) => {
        if (!draftImage || loading || saving || event.button !== 0 || drag) return;
        const settings = cropSettings();
        const area = cropArea(draftImage, preview, settings);
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, settings, area };
        preview.setPointerCapture(event.pointerId);
    });
    preview.addEventListener('pointermove', (event) => {
        if (drag?.id !== event.pointerId) return;
        const { area, settings } = drag;
        const box = preview.getBoundingClientRect();
        const freeX = draftImage.naturalWidth - area.width;
        const freeY = draftImage.naturalHeight - area.height;
        const x = freeX > 0.01 ? settings.x - (event.clientX - drag.x) * area.width * 100 / (box.width * freeX) : settings.x;
        const y = freeY > 0.01 ? settings.y - (event.clientY - drag.y) * area.height * 100 / (box.height * freeY) : settings.y;
        applySettings({ zoom: settings.zoom, x, y });
        renderDraft();
    });
    preview.addEventListener('lostpointercapture', () => { drag = null; });

    byId('hero-cover-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!draftSource || loading || saving) return;
        if (!auth.currentUser) {
            status.textContent = 'A sessão expirou. Entre com a senha do site e tente salvar novamente.';
            editor.close();
            openPasswordModal('cover', () => editor.showModal());
            return;
        }
        saving = true;
        const controls = [fileInput, zoomInput, xInput, yInput, save, close];
        controls.forEach((control) => { control.disabled = true; });
        status.textContent = 'Salvando a capa…';
        try {
            const previousCover = latestCoverRecord;
            // Sem timestamp: a consulta da galeria ordenada por timestamp ignora a capa.
            const record = {
                image: draftSource,
                date: coverMarker,
                desc: JSON.stringify({ crop: cropSettings(), savedAt: Date.now() })
            };
            const created = await photoCollection.add(record);
            if (!latestCoverRecord || latestCoverRecord.id === previousCover?.id) {
                latestCoverRecord = readCoverRecord({ id: created.id, data: () => record });
                displaySavedCover();
            }
            if (previousCover) {
                photoCollection.doc(previousCover.id).delete().catch((error) => {
                    console.warn('A nova capa foi salva, mas a versão anterior não pôde ser removida:', error);
                });
            }
            editor.close();
            showFeedback('add', 'Capa atualizada!', 'A nova foto já aparece na página.');
        } catch (error) {
            console.error('Falha ao salvar a capa:', error);
            status.textContent = error.code === 'permission-denied'
                ? 'O Firebase recusou a gravação. Confira se você entrou com a senha do site.'
                : error.code === 'unavailable'
                    ? 'O Firebase está indisponível no momento. Tente novamente quando a conexão voltar.'
                    : 'Não foi possível salvar a capa. A foto e o recorte continuam no editor para tentar de novo.';
        } finally {
            saving = false;
            controls.forEach((control) => { control.disabled = false; });
        }
    });
})();
