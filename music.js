(() => {
    const byId = (id) => document.getElementById(id);
    const audio = byId('music-audio');
    const title = byId('music-title');
    const record = byId('music-record');
    const previous = byId('music-prev');
    const next = byId('music-next');
    const play = byId('music-play');
    const repeat = byId('music-repeat');
    const login = byId('music-login');
    const editor = byId('music-editor');
    const upload = byId('music-upload');
    const submit = upload.querySelector('button[type="submit"]');
    const filesInput = byId('music-files');
    const list = byId('music-list');
    const status = byId('music-status');
    const maxBytes = 25 * 1024 * 1024;
    const folder = firebase.storage().ref('musicas');
    const audioTypes = {
        mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav',
        ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', webm: 'audio/webm'
    };

    let tracks = [];
    let currentTrack = null;

    function updateControls() {
        const playing = !audio.paused && !audio.ended;
        play.textContent = playing ? '⏸' : '▶';
        play.setAttribute('aria-label', playing ? 'Pausar' : 'Reproduzir');
        play.title = play.getAttribute('aria-label');
        record.classList.toggle('is-playing', playing);
        play.disabled = repeat.disabled = tracks.length === 0;
        previous.disabled = next.disabled = tracks.length < 2;
    }

    function playTrack() {
        const requestedTrack = currentTrack;
        audio.play().catch((error) => {
            if (error.name !== 'AbortError' && currentTrack === requestedTrack) {
                title.textContent = `Falha ao tocar: ${requestedTrack.title}`;
            }
        });
    }

    function selectTrack(track, startPlaying = false) {
        if (currentTrack?.id !== track?.id) {
            audio.pause();
            if (track) {
                audio.src = track.url;
            } else {
                audio.removeAttribute('src');
                audio.load();
            }
        }
        currentTrack = track;
        title.textContent = track?.title || 'Nenhuma música adicionada';
        updateControls();
        if (track && startPlaying) playTrack();
    }

    function stepTrack(direction, startPlaying = !audio.paused) {
        const index = tracks.findIndex((track) => track.id === currentTrack?.id);
        const nextIndex = (index + direction + tracks.length) % tracks.length;
        selectTrack(tracks[nextIndex], startPlaying);
    }

    previous.addEventListener('click', () => stepTrack(-1));
    next.addEventListener('click', () => stepTrack(1));
    play.addEventListener('click', () => {
        if (audio.paused || audio.ended) {
            title.textContent = currentTrack.title;
            playTrack();
        } else {
            audio.pause();
        }
    });
    repeat.addEventListener('click', () => {
        audio.loop = !audio.loop;
        repeat.setAttribute('aria-pressed', String(audio.loop));
    });
    ['play', 'pause', 'ended'].forEach((event) => audio.addEventListener(event, updateControls));
    audio.addEventListener('ended', () => {
        const index = tracks.findIndex((track) => track.id === currentTrack?.id);
        if (index >= 0 && index + 1 < tracks.length) selectTrack(tracks[index + 1], true);
    });

    function renderEditor() {
        list.replaceChildren(...tracks.map((track) => {
            const row = document.createElement('li');
            const form = document.createElement('form');
            const name = document.createElement('input');
            name.type = 'text';
            name.value = track.title;
            name.maxLength = 120;
            name.required = true;
            name.setAttribute('aria-label', `Título de ${track.title}`);

            const save = document.createElement('button');
            save.textContent = 'Salvar';
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.textContent = 'Remover';

            async function editTrack(action) {
                name.disabled = save.disabled = remove.disabled = true;
                try {
                    await action();
                } catch (error) {
                    console.error('Falha ao editar música:', error);
                    status.textContent = 'Não foi possível alterar a música.';
                } finally {
                    name.disabled = save.disabled = remove.disabled = false;
                }
            }

            form.addEventListener('submit', (event) => {
                event.preventDefault();
                const newTitle = name.value.trim();
                if (!newTitle) {
                    status.textContent = 'Digite um título para a música.';
                    name.focus();
                    return;
                }
                editTrack(async () => {
                    await track.ref.updateMetadata({ customMetadata: { title: newTitle } });
                    track.title = newTitle;
                    name.value = newTitle;
                    name.setAttribute('aria-label', `Título de ${newTitle}`);
                    if (currentTrack?.id === track.id) title.textContent = newTitle;
                    status.textContent = 'Título salvo.';
                });
            });
            remove.addEventListener('click', () => {
                if (!window.confirm(`Remover “${track.title}” da lista do site?`)) return;
                editTrack(async () => {
                    await track.ref.delete();
                    tracks = tracks.filter((item) => item.id !== track.id);
                    row.remove();
                    if (currentTrack?.id === track.id) selectTrack(tracks[0] || null);
                    updateControls();
                    status.textContent = 'Música removida.';
                });
            });

            form.append(name, save, remove);
            row.appendChild(form);
            return row;
        }));
    }

    async function loadTracks() {
        const { items } = await folder.listAll();
        const loaded = await Promise.allSettled(items.map(async (ref) => {
            const [metadata, url] = await Promise.all([ref.getMetadata(), ref.getDownloadURL()]);
            return {
                id: ref.name,
                ref,
                url,
                title: metadata.customMetadata?.title || ref.name,
                addedAt: metadata.timeCreated
            };
        }));
        tracks = loaded.filter(({ status }) => status === 'fulfilled').map(({ value }) => value);
        tracks.sort((first, second) => first.addedAt.localeCompare(second.addedAt) || first.id.localeCompare(second.id));
        selectTrack(tracks.find((track) => track.id === currentTrack?.id) || tracks[0] || null);
        renderEditor();
        return loaded.some(({ status }) => status === 'rejected');
    }

    login.addEventListener('click', () => openPasswordModal(() => requestAnimationFrame(() => filesInput.focus())));
    auth.onAuthStateChanged((user) => {
        const canEdit = user?.email === SHARED_EMAIL;
        login.hidden = canEdit;
        editor.hidden = !canEdit;
    });

    upload.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (auth.currentUser?.email !== SHARED_EMAIL) return;
        const files = Array.from(filesInput.files);
        const failed = [];
        let saved = 0;
        submit.disabled = filesInput.disabled = true;
        try {
            for (const file of files) {
                status.textContent = `Enviando ${file.name}…`;
                const extension = file.name.split('.').pop().toLowerCase();
                const contentType = Object.hasOwn(audioTypes, extension) ? audioTypes[extension] : file.type;
                if (!contentType.startsWith('audio/') || file.size === 0 || file.size > maxBytes) {
                    failed.push(file.name);
                    continue;
                }
                try {
                    const trackTitle = file.name.replace(/\.[^.]+$/, '').trim().slice(0, 120) || 'Música';
                    await folder.child(crypto.randomUUID()).put(file, {
                        contentType,
                        customMetadata: { title: trackTitle }
                    });
                    saved++;
                } catch (error) {
                    console.error('Falha ao enviar música:', error);
                    failed.push(file.name);
                }
            }
            if (saved) upload.reset();
            const result = saved === 1 ? '1 música enviada.' : `${saved} músicas enviadas.`;
            status.textContent = failed.length ? `${result} Não enviadas: ${failed.join(', ')}.` : result;
            if (saved && await loadTracks()) status.textContent += ' Algumas faixas não puderam ser carregadas.';
        } catch (error) {
            console.error('Falha ao atualizar a lista de músicas:', error);
            status.textContent += ' Recarregue a página para atualizar a lista.';
        } finally {
            submit.disabled = filesInput.disabled = false;
        }
    });

    loadTracks().then((partial) => {
        if (partial) status.textContent = 'Algumas faixas não puderam ser carregadas.';
    }).catch((error) => {
        console.error('Falha ao carregar músicas:', error);
        title.textContent = 'Músicas indisponíveis';
        status.textContent = 'Não foi possível consultar a lista de músicas no Firebase Storage.';
    }).finally(() => {
        submit.disabled = false;
    });
})();
