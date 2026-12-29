import {
  esc,
  formatDuration,
  formatViews,
  formatClock,
  initials,
  extractYouTubeId,
  normalizeYouTubeUrl,
  getYouTubeEmbedUrl,
} from '../utils.js?v=680529afd517';
import { icon } from '../assets/icons.js?v=680529afd517';
import { loadYouTubePlayerApi } from './youtubePlayer.js?v=680529afd517';

/** Röportaj süresine orantılı standart bölüm zaman damgaları (saniye). */
export function buildChapters(interview) {
  const totalSec = (interview?.durationMin ?? 20) * 60;
  const marks = [
    [0, 'Tanışma & Mesleğe Başlangıç'],
    [0.24, 'Günlük Çalışma Rutini & Projeler'],
    [0.54, 'Üniversite, Eğitim & Yetkinlikler'],
    [0.78, 'Kariyer Tavsiyeleri'],
  ];
  return marks.map(([ratio, title], idx) => ({
    index: idx,
    seconds: Math.floor(totalSec * ratio),
    title,
  }));
}

/**
 * Video oynatıcı bileşeni.
 *  - variant 'default': sade oynatıcı önizlemesi (Stil Rehberi vb.)
 *  - variant 'hero'   : Ek 2'deki "Öne Çıkan Röportaj" kartı (tamamı bağlantı)
 *  - variant 'detail' : Röportaj Detay ekranındaki etkileşimli oynatıcı
 */
export function VideoPlayer({ interview = null, label = 'Öne Çıkan Röportaj', variant = 'default', href = '#/' } = {}) {
  const meta = interview ? `${formatDuration(interview.durationMin)} • ${formatViews(interview.views)} İzlenme` : '';
  const title = interview ? `${interview.profession.name} • ${interview.speaker.name}` : label;

  if (variant === 'hero') {
    const visual = interview?.thumbnail
      ? `<img class="video-player__img" src="${esc(interview.thumbnail)}" alt="">`
      : `<span class="video-player__art" aria-hidden="true">${icon(interview?.sector?.icon || 'briefcase', { size: 90 })}</span>`;
    const interviewTitle = interview?.title || title;
    return `
      <figure class="video-player video-player--hero" data-video-player>
        <a class="video-player__stage" href="${esc(href)}" aria-label="${esc(interviewTitle)} — ${esc(title)} röportajını incele">
          ${visual}
          <span class="video-player__badge">${esc(label.toLocaleUpperCase('tr'))}</span>
          <div class="video-player__hero-copy">
            <strong class="video-player__hero-title">${esc(interviewTitle)}</strong>
            <span class="video-player__hero-speaker">${esc(interview?.speaker?.name ?? '')} · ${esc(interview?.profession?.name ?? '')}</span>
            <span class="video-player__hero-meta">
              <span class="video-player__play-sm">${icon('play', { size: 14 })}</span>
              <span>Röportajı incele</span>
              <span class="video-player__hero-duration">· ${esc(meta)}</span>
            </span>
          </div>
        </a>
      </figure>`;
  }

  if (variant === 'detail' && interview) {
    const totalSec = interview.durationMin * 60;
    const accent = interview.sector?.colorToken ? `var(${interview.sector.colorToken})` : 'var(--brand-blue)';
    const chapters = buildChapters(interview);
    const ytId = extractYouTubeId(interview.videoUrl);

    if (!interview.videoUrl) {
      return `<figure class="video-player detail-player" style="--player-accent:${esc(accent)}">
        <div class="detail-player__stage">
          <span class="detail-player__art" aria-hidden="true">${icon(interview.sector?.icon || 'briefcase', { size: 76 })}</span>
          <div class="detail-player__top">
            <span class="detail-player__sector">${esc(interview.sector?.name ?? '')}</span>
            <span class="detail-player__status">Örnek önizleme</span>
          </div>
        </div>
        <figcaption class="detail-player__yt-bar">Bu örnek için henüz video eklenmedi.</figcaption>
      </figure>`;
    }

    if (ytId) {
      const embedUrl = getYouTubeEmbedUrl(ytId);
      const watchUrl = normalizeYouTubeUrl(ytId);
      return `
        <figure class="video-player detail-player detail-player--youtube" style="--player-accent:${esc(accent)}"
          data-detail-player data-youtube-id="${esc(ytId)}" data-duration="${totalSec}">
          <div class="detail-player__stage">
            <iframe class="detail-player__iframe"
              src="${esc(embedUrl)}"
              title="${esc(interview.title)} — YouTube video oynatıcı"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerpolicy="strict-origin-when-cross-origin"
              allowfullscreen
              data-youtube-iframe></iframe>
          </div>
          <figcaption class="detail-player__yt-bar">
            <span class="detail-player__yt-chapter" data-player-chapter>Bölüm 1: ${esc(chapters[0].title)}</span>
            <a class="detail-player__yt-link" href="${esc(watchUrl)}" target="_blank" rel="noopener noreferrer">
              ${icon('external-link', { size: 15 })}<span>YouTube'da İzle</span>
            </a>
          </figcaption>
        </figure>`;
    }

    const media = interview.videoUrl
      ? `<video class="detail-player__video" src="${esc(interview.videoUrl)}" preload="metadata" data-video-el></video>`
      : interview.thumbnail
        ? `<img class="video-player__img" src="${esc(interview.thumbnail)}" alt="">`
        : `<div class="detail-player__persona" aria-hidden="true">
             <span class="detail-player__initials">${esc(initials(interview.speaker.name))}</span>
             <span class="detail-player__speaker">${esc(interview.speaker.name)}</span>
             <span class="detail-player__role">${esc(interview.speaker.title)}</span>
           </div>`;

    return `
      <figure class="video-player detail-player" style="--player-accent:${esc(accent)}" data-detail-player data-duration="${totalSec}">
        <div class="detail-player__stage" data-player-stage>
          ${media}
          <div class="detail-player__top">
            <span class="detail-player__sector">${esc(interview.sector?.name ?? '')}</span>
            <span class="detail-player__status" data-player-status>Önizleme Hazır</span>
          </div>
          <button class="detail-player__center-btn" type="button" aria-label="Röportajı oynat veya duraklat" data-player-toggle>
            <span data-icon-play>${icon('play', { size: 32 })}</span>
            <span data-icon-pause hidden>${icon('pause', { size: 30 })}</span>
          </button>
          <div class="detail-player__chapter-pill" data-player-chapter>
            Bölüm 1: ${esc(chapters[0].title)}
          </div>
        </div>
        <figcaption class="detail-player__controls">
          <button class="detail-player__btn" type="button" aria-label="Oynat" data-player-toggle-bar>
            <span data-bar-play>${icon('play', { size: 18 })}</span>
            <span data-bar-pause hidden>${icon('pause', { size: 18 })}</span>
          </button>
          <span class="detail-player__time"><span data-player-current>0:00</span> / ${formatClock(totalSec)}</span>
          <label class="sr-only" for="player-seek">Video konumu</label>
          <input id="player-seek" class="detail-player__seek" type="range" min="0" max="${totalSec}" value="0" step="1" data-player-seek>
          <button class="detail-player__speed" type="button" aria-label="Oynatma hızı" data-player-speed>1x</button>
          <button class="detail-player__btn" type="button" aria-label="Tam ekran" data-player-fullscreen>${icon('maximize', { size: 18 })}</button>
        </figcaption>
      </figure>`;
  }

  return `
    <figure class="video-player" data-video-player>
      <div class="video-player__stage" role="img" aria-label="${esc(title)} video önizlemesi">
        <button class="video-player__play" type="button" aria-label="Oynat">${icon('play')}</button>
      </div>
      <figcaption class="video-player__bar">
        <strong>${esc(title)}</strong>
        <span class="video-player__track" aria-hidden="true"></span>
        <span>${esc(meta)}</span>
      </figcaption>
    </figure>`;
}

/**
 * Detay sayfasındaki etkileşimli video oynatıcıyı bağlar.
 * Mock veride videoUrl null olduğu için zamanlayıcı ile gerçekçi oynatma simülasyonu yapar;
 * videoUrl mevcutsa doğrudan HTML5 <video> öğesini sürer.
 * Sayfadan ayrılınca temizlenmesi için bir cleanup fonksiyonu döndürür.
 */
export function mountVideoPlayer(root, interview, { onFirstPlay = null } = {}) {
  const player = root.querySelector('[data-detail-player]');
  if (!player || !interview) return () => {};

  const ytId = player.dataset.youtubeId || '';
  const chapters = buildChapters(interview);
  const chapterEl = player.querySelector('[data-player-chapter]');
  const chapterButtons = [...root.querySelectorAll('[data-chapter-seek]')];

  // YouTube gömülü oynatıcı modu (gerçek YouTube URL ile eklenen röportajlar)
  if (ytId) {
    const iframeEl = player.querySelector('[data-youtube-iframe]');
    let viewCounted = false;
    let disposed = false;
    let youtubePlayer = null;
    let ready = false;
    let pendingSeek = null;

    const setActiveChapter = (sec) => {
      let found = chapters[0];
      for (const ch of chapters) {
        if (sec >= ch.seconds) found = ch;
      }
      if (chapterEl) chapterEl.textContent = 'Bölüm ' + (found.index + 1) + ': ' + found.title;
      chapterButtons.forEach((btn) => {
        const active = Number(btn.dataset.chapterIndex) === found.index;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-current', String(active));
      });
    };

    const seekAndPlay = (seconds) => {
      if (ready && youtubePlayer) {
        youtubePlayer.seekTo(seconds, true);
        youtubePlayer.playVideo();
      } else {
        pendingSeek = seconds;
      }
    };

    const onChapterClick = (event) => {
      const seconds = Math.max(0, Number(event.currentTarget.dataset.chapterSeek) || 0);
      setActiveChapter(seconds);
      seekAndPlay(seconds);
      player.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    chapterButtons.forEach((btn) => btn.addEventListener('click', onChapterClick));

    loadYouTubePlayerApi().then((api) => {
      if (disposed || !iframeEl) return;
      youtubePlayer = new api.Player(iframeEl, {
        events: {
          onReady: (event) => {
            if (disposed) return;
            youtubePlayer = event.target;
            ready = true;
            if (pendingSeek !== null) seekAndPlay(pendingSeek);
          },
          onStateChange: (event) => {
            if (disposed) return;
            if (event.data === api.PlayerState.PLAYING && !viewCounted) {
              viewCounted = true;
              onFirstPlay?.();
            }
          },
        },
      });
    }).catch(() => {
      if (!disposed && chapterEl) chapterEl.textContent = 'Bölümler için YouTube bağlantısını kullanabilirsin.';
    });

    return () => {
      disposed = true;
      chapterButtons.forEach((btn) => btn.removeEventListener('click', onChapterClick));
      youtubePlayer?.destroy();
    };
  }

  const totalSec = Number(player.dataset.duration) || interview.durationMin * 60;
  const videoEl = player.querySelector('[data-video-el]');
  const seek = player.querySelector('[data-player-seek]');
  const currentEl = player.querySelector('[data-player-current]');
  const statusEl = player.querySelector('[data-player-status]');
  const speedBtn = player.querySelector('[data-player-speed]');
  const fsBtn = player.querySelector('[data-player-fullscreen]');
  const toggleCenter = player.querySelector('[data-player-toggle]');
  const toggleBar = player.querySelector('[data-player-toggle-bar]');

  const speeds = [1, 1.25, 1.5, 2];
  let speedIdx = 0;
  let playing = false;
  let currentSec = 0;
  let timer = null;
  let viewCounted = false;

  function activeChapter(sec) {
    let found = chapters[0];
    for (const ch of chapters) {
      if (sec >= ch.seconds) found = ch;
    }
    return found;
  }

  function syncUI() {
    const sec = Math.min(totalSec, Math.max(0, Math.floor(currentSec)));
    seek.value = String(sec);
    const pct = totalSec > 0 ? (sec / totalSec) * 100 : 0;
    seek.style.setProperty('--seek-pct', `${pct.toFixed(2)}%`);
    currentEl.textContent = formatClock(sec);

    const ch = activeChapter(sec);
    chapterEl.textContent = `Bölüm ${ch.index + 1}: ${ch.title}`;
    chapterButtons.forEach((btn) => {
      const active = Number(btn.dataset.chapterIndex) === ch.index;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-current', active ? 'true' : 'false');
    });

    player.classList.toggle('is-playing', playing);
    statusEl.textContent = playing ? 'Oynatılıyor' : sec > 0 ? 'Duraklatıldı' : 'Önizleme Hazır';
    toggleBar.setAttribute('aria-label', playing ? 'Duraklat' : 'Oynat');

    player.querySelector('[data-icon-play]').hidden = playing;
    player.querySelector('[data-icon-pause]').hidden = !playing;
    player.querySelector('[data-bar-play]').hidden = playing;
    player.querySelector('[data-bar-pause]').hidden = !playing;
  }

  function stopTimer() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function setPlaying(next) {
    playing = next;
    if (videoEl) {
      if (playing) videoEl.play().catch(() => { playing = false; syncUI(); });
      else videoEl.pause();
      syncUI();
      return;
    }
    stopTimer();
    if (playing) {
      if (currentSec >= totalSec) currentSec = 0;
      timer = setInterval(() => {
        if (!player.isConnected) { stopTimer(); return; }
        currentSec += speeds[speedIdx] * 0.5;
        if (currentSec >= totalSec) {
          currentSec = totalSec;
          playing = false;
          stopTimer();
        }
        syncUI();
      }, 500);
    }
    syncUI();
  }

  function seekTo(seconds, autoPlay = false) {
    currentSec = Math.min(totalSec, Math.max(0, Number(seconds) || 0));
    if (videoEl) videoEl.currentTime = currentSec;
    if (autoPlay && !playing) setPlaying(true);
    else syncUI();
  }

  toggleCenter.addEventListener('click', () => setPlaying(!playing));
  toggleBar.addEventListener('click', () => setPlaying(!playing));

  seek.addEventListener('input', () => seekTo(seek.value));

  speedBtn.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % speeds.length;
    const rate = speeds[speedIdx];
    speedBtn.textContent = `${rate}x`;
    if (videoEl) videoEl.playbackRate = rate;
  });

  fsBtn.addEventListener('click', () => {
    if (document.fullscreenElement === player) {
      document.exitFullscreen?.();
    } else if (player.requestFullscreen) {
      player.requestFullscreen().catch(() => player.classList.toggle('is-expanded'));
    } else {
      player.classList.toggle('is-expanded');
    }
  });

  chapterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      seekTo(btn.dataset.chapterSeek, true);
      player.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });

  if (videoEl) {
    videoEl.addEventListener('playing', () => {
      if (!viewCounted) {
        viewCounted = true;
        onFirstPlay?.();
      }
      playing = true;
      syncUI();
    });
    videoEl.addEventListener('pause', () => { playing = false; syncUI(); });
    videoEl.addEventListener('timeupdate', () => { currentSec = videoEl.currentTime; syncUI(); });
    videoEl.addEventListener('ended', () => { playing = false; syncUI(); });
  }

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && player.classList.contains('is-expanded')) {
      player.classList.remove('is-expanded');
      fsBtn?.focus();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  syncUI();
  return () => {
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
    if (videoEl) videoEl.pause();
  };
}
