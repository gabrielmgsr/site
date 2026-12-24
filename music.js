(() => {
    const byId = (id) => document.getElementById(id);
    const audio = byId('music-audio');
    const title = byId('music-title');
    const record = byId('music-record');
    const previous = byId('music-prev');
    const next = byId('music-next');
    const play = byId('music-play');
    const repeat = byId('music-repeat');
    const progress = byId('music-progress');
    let tracks = [];
    let currentTrack = null;

    function updateProgress() {
        const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
        progress.max = duration || 1;
        progress.value = duration ? audio.currentTime : 0;
        progress.disabled = duration === 0;
    }

    function updateControls() {
        const playing = !audio.paused && !audio.ended;
        play.textContent = playing ? '⏸' : '▶';
        play.setAttribute('aria-label', playing ? 'Pausar' : 'Reproduzir');
        play.title = play.getAttribute('aria-label');
        record.classList.toggle('is-playing', playing);
        play.disabled = repeat.disabled = tracks.length === 0;
        previous.disabled = next.disabled = tracks.length < 2;
    }

    function retryAutoplay(event) {
        if (play.contains(event.target) || !audio.paused || !currentTrack) return;
        document.removeEventListener('click', retryAutoplay, true);
        playTrack(true);
    }

    function playTrack(automatic = false) {
        const requestedTrack = currentTrack;
        audio.play().catch((error) => {
            if (automatic && error.name === 'NotAllowedError' && currentTrack === requestedTrack) {
                document.addEventListener('click', retryAutoplay, true);
                return;
            }
            if (error.name !== 'AbortError' && currentTrack === requestedTrack) {
                title.textContent = `Falha ao tocar: ${requestedTrack.title}`;
            }
        });
    }

    function selectTrack(track, startPlaying = false) {
        if (currentTrack !== track) {
            audio.pause();
            if (track) {
                audio.src = track.url;
            } else {
                audio.removeAttribute('src');
                audio.load();
            }
        }
        currentTrack = track;
        updateProgress();
        title.textContent = track?.title || 'Nenhuma música adicionada';
        updateControls();
        if (track && startPlaying) playTrack();
    }

    function stepTrack(direction, startPlaying = !audio.paused) {
        const index = tracks.indexOf(currentTrack);
        const nextIndex = (index + direction + tracks.length) % tracks.length;
        selectTrack(tracks[nextIndex], startPlaying);
    }

    previous.addEventListener('click', () => stepTrack(-1));
    next.addEventListener('click', () => stepTrack(1));
    play.addEventListener('click', () => {
        document.removeEventListener('click', retryAutoplay, true);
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
    ['loadedmetadata', 'durationchange', 'timeupdate', 'emptied'].forEach((event) => {
        audio.addEventListener(event, updateProgress);
    });
    progress.addEventListener('input', () => {
        if (!progress.disabled) audio.currentTime = Number(progress.value);
    });
    audio.addEventListener('ended', () => {
        const index = tracks.indexOf(currentTrack);
        if (index >= 0 && index + 1 < tracks.length) selectTrack(tracks[index + 1], true);
    });

    async function loadTracks() {
        if (location.protocol === 'file:') {
            tracks = [{ title: audio.dataset.title, url: audio.src }];
            selectTrack(tracks[0]);
            return;
        }
        const playlistUrl = new URL('musicas/playlist.json', document.baseURI);
        const response = await fetch(playlistUrl, { cache: 'no-cache' });
        if (!response.ok) throw new Error('Falha ao carregar a lista de músicas');

        const playlist = await response.json();
        tracks = playlist.map(({ title, file }) => ({
            title,
            url: new URL(encodeURIComponent(file), playlistUrl).href
        }));
        selectTrack(tracks[0] || null);
    }

    audio.addEventListener('error', () => {
        if (currentTrack) title.textContent = 'Falha ao tocar: ' + currentTrack.title;
        updateControls();
    });

    loadTracks().then(() => {
        if (currentTrack) playTrack(true);
    }).catch((error) => {
        console.error('Falha ao carregar músicas:', error);
        title.textContent = 'Músicas indisponíveis';
    }).finally(() => {
        window.dispatchEvent(new Event('site-music-ready'));
    });
})();
