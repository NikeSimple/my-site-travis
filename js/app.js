import { ERAS_DATA } from './data.js';

// ================= 1. СИНТЕЗАТОР ЗВУКОВ И МУЗЫКИ ЭР =================
class SoundEngine {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.musicInterval = null;
    this.isMusicPlaying = false;
    this.step = 0;
  }

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playClick() {
    if (!this.enabled) return;
    this.init();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playNote(freq, duration = 0.22, type = 'sawtooth', volume = 0.05, filterFreq = 900) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  startEraLoop(preset = 'utopia') {
    this.stopEraLoop();
    this.init();
    this.isMusicPlaying = true;
    this.step = 0;

    const patterns = {
      rodeo: {
        tempo: 260,
        notes: [146.83, 174.61, 220.00, 261.63, 220.00, 174.61, 130.81, 164.81],
        type: 'triangle',
        vol: 0.07,
        cutoff: 750
      },
      birds: {
        tempo: 220,
        notes: [110.00, 110.00, 130.81, 146.83, 110.00, 98.00, 130.81, 123.47],
        type: 'sawtooth',
        vol: 0.045,
        cutoff: 520
      },
      astroworld: {
        tempo: 185,
        notes: [220.00, 277.18, 329.63, 440.00, 369.99, 329.63, 277.18, 329.63],
        type: 'sine',
        vol: 0.08,
        cutoff: 1600
      },
      utopia: {
        tempo: 170,
        notes: [82.41, 82.41, 164.81, 82.41, 98.00, 82.41, 123.47, 73.42],
        type: 'sawtooth',
        vol: 0.055,
        cutoff: 680
      },
      fortnite: {
        tempo: 165,
        notes: [196.00, 246.94, 293.66, 392.00, 493.88, 392.00, 293.66, 246.94],
        type: 'sawtooth',
        vol: 0.065,
        cutoff: 1850
      }
    };

    const cfg = patterns[preset] || patterns.utopia;

    const tick = () => {
      if (!this.isMusicPlaying) return;
      const freq = cfg.notes[this.step % cfg.notes.length];
      this.playNote(freq, (cfg.tempo / 1000) * 1.1, cfg.type, cfg.vol, cfg.cutoff);

      if (this.step % 4 === 0) {
        this.playNote(freq * 0.5, 0.25, 'sine', 0.12, 190);
      }
      this.step++;
    };

    tick();
    this.musicInterval = setInterval(tick, cfg.tempo);
  }

  stopEraLoop() {
    this.isMusicPlaying = false;
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }
}

const sound = new SoundEngine();

// ================= 2. SMOOTH SCROLL (LENIS) =================
const lenis = new Lenis({
  duration: 1.2,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: true
});

function raf(time) {
  lenis.raf(time);
  requestAnimationFrame(raf);
}
requestAnimationFrame(raf);

gsap.registerPlugin(ScrollTrigger);

// ================= 3. СОСТОЯНИЕ И ЗАГРУЗКА =================
let currentEraKey = 'bio';
let activePhotoEraKey = 'utopia';
let isTravisDancing = false;

const travisStage = document.getElementById('travis-stage');
const travisImg = document.getElementById('travis-img');
const badgeLeft = document.getElementById('badge-left');
const badgeRight = document.getElementById('badge-right');
const bgText = document.getElementById('hero-bg-text');
const photoThumbsEl = document.getElementById('photo-thumbs');
const fortniteSection = document.getElementById('fortnite-section');
const contactSection = document.getElementById('contact-section');
const galleryTrack = document.getElementById('era-gallery-track');
const galleryEraLabel = document.getElementById('gallery-era-label');
const cardDialog = document.getElementById('card-dialog');
const dialogLabel = document.getElementById('card-dialog-label');
const dialogTitle = document.getElementById('card-dialog-title');
const dialogPreview = document.getElementById('card-dialog-preview');
const dialogMore = document.getElementById('card-dialog-more');
let lastDetailOpener = null;

function addExpansionTrigger(card, className) {
  if (card.querySelector(`.${className}`)) return;
  const trigger = document.createElement('button');
  trigger.className = className;
  trigger.type = 'button';
  trigger.setAttribute('aria-label', 'Открыть подробный текст');
  trigger.innerHTML = '<span aria-hidden="true">↗</span><span class="sr-only">Открыть подробный текст</span>';
  card.append(trigger);
}

function appendDialogParagraph(text, className = '') {
  if (!text) return;
  const paragraph = document.createElement('p');
  paragraph.textContent = text;
  if (className) paragraph.className = className;
  dialogPreview.append(paragraph);
}

function openCardDetails(card, label, title, expandedText) {
  lastDetailOpener = card.querySelector('.card-open-trigger, .event-open-trigger') || card;
  dialogLabel.textContent = label;
  dialogTitle.textContent = title;
  dialogPreview.replaceChildren();
  dialogMore.textContent = expandedText || '';

  const stat = card.querySelector('.big-number');
  if (stat) appendDialogParagraph(stat.textContent, 'dialog-stat');
  const eventMetric = card.closest('.event-stats') ? card.querySelector('strong') : null;
  if (eventMetric) {
    appendDialogParagraph(eventMetric.textContent, 'dialog-stat');
    appendDialogParagraph(card.querySelector('span')?.textContent || 'Показатель события');
  }

  const trackRows = card.querySelectorAll('.tracks-list .track-row');
  if (trackRows.length) {
    trackRows.forEach((row) => {
      const item = document.createElement('p');
      const trackTitle = row.querySelector('span:first-child')?.textContent || '';
      const duration = row.querySelector('span:last-child')?.textContent.replace(/[▶❚]/g, '').trim() || '';
      item.className = 'dialog-item';
      item.textContent = duration ? `${trackTitle} · ${duration}` : trackTitle;
      dialogPreview.append(item);
    });
  } else {
    card.querySelectorAll('p, .highlights-list li').forEach((item) => {
      appendDialogParagraph(item.textContent.trim(), item.matches('li') ? 'dialog-item' : '');
    });
  }

  cardDialog.classList.remove('is-closing');
  cardDialog.showModal();
  lenis.stop();
  document.body.classList.add('dialog-open');
}

function closeCardDetails() {
  if (!cardDialog.open || cardDialog.classList.contains('is-closing')) return;
  cardDialog.classList.add('is-closing');
  window.setTimeout(() => {
    if (cardDialog.open) cardDialog.close();
  }, 220);
}

document.addEventListener('click', (event) => {
  const card = event.target.closest('.bento-card[data-card]');
  if (card) {
    if (event.target.closest('.track-row-playable')) return;
    const kind = card.dataset.card;
    const title = card.querySelector('h3')?.textContent ||
      (kind === 'stat' ? document.getElementById('card-stat-label').textContent : '') ||
      (kind === 'highlights' ? 'Главные факты эпохи' : '') ||
      (kind === 'tracks' ? 'Ключевые треки эпохи' : '') ||
      card.querySelector('.card-tag')?.textContent || 'Подробнее';
    openCardDetails(card, card.querySelector('.card-tag')?.textContent || '', title, card.dataset.expandedText);
    return;
  }

  const eventCard = event.target.closest('.event-experience article, .event-stats > div');
  if (eventCard) {
    const title = eventCard.querySelector('h3')?.textContent || eventCard.querySelector('span')?.textContent || 'Astronomical';
    openCardDetails(eventCard, 'FORTNITE // ASTRONOMICAL', title, eventCard.dataset.expandedText);
    return;
  }

  if (event.target === cardDialog) closeCardDetails();
});

document.getElementById('card-dialog-close').addEventListener('click', closeCardDetails);
cardDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeCardDetails();
});
cardDialog.addEventListener('close', () => {
  cardDialog.classList.remove('is-closing');
  document.body.classList.remove('dialog-open');
  lenis.start();
  lastDetailOpener?.focus?.({ preventScroll: true });
});

function renderEraGallery(eraKey) {
  const data = ERAS_DATA[eraKey];
  if (!data || !galleryTrack) return;

  galleryEraLabel.textContent = data.label;
  galleryTrack.style.scrollBehavior = 'auto';
  galleryTrack.scrollLeft = 0;
  galleryTrack.style.scrollBehavior = '';
  const eraPhotos = data.gallery || [];
  const eraPhotoPaths = new Set(eraPhotos.map((photo) => photo.image));
  const archivePhotos = [...new Map(
    Object.values(ERAS_DATA)
      .flatMap((era) => era.gallery || [])
      .map((photo) => [photo.image, photo])
  ).values()].filter((photo) => !eraPhotoPaths.has(photo.image));
  const photos = [...eraPhotos, ...archivePhotos];

  galleryTrack.innerHTML = photos
    .map((photo) => `
      <figure class="era-gallery-card">
        <div class="gallery-image-wrap"><img src="${photo.image}" alt="${photo.alt}" loading="lazy"></div>
        <figcaption>${photo.title}</figcaption>
      </figure>
    `)
    .join('');

  galleryTrack.querySelectorAll('img').forEach((image) => {
    image.addEventListener('error', () => image.closest('.era-gallery-card')?.remove(), { once: true });
  });
}

if (galleryTrack) {
  galleryTrack.addEventListener('wheel', (event) => {
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const maxScroll = galleryTrack.scrollWidth - galleryTrack.clientWidth;
    const canScroll = delta < 0 ? galleryTrack.scrollLeft > 0 : galleryTrack.scrollLeft < maxScroll - 1;
    if (!delta || !canScroll) return;

    event.preventDefault();
    galleryTrack.scrollLeft += delta;
  }, { passive: false });

  document.getElementById('gallery-prev').addEventListener('click', () => {
    galleryTrack.scrollBy({ left: -galleryTrack.clientWidth * 0.75, behavior: 'smooth' });
  });
  document.getElementById('gallery-next').addEventListener('click', () => {
    galleryTrack.scrollBy({ left: galleryTrack.clientWidth * 0.75, behavior: 'smooth' });
  });
}

function renderPhotoThumbs() {
  const keys = Object.keys(ERAS_DATA).filter((key) => key !== 'bio');
  photoThumbsEl.innerHTML = keys
    .map((key) => {
      const activeClass = key === activePhotoEraKey ? 'active' : '';
      return `<button class="photo-thumb-btn ${activeClass}" data-photo-era="${key}"><img src="${ERAS_DATA[key].image}" alt="" onerror="this.hidden=true"><span>${ERAS_DATA[key].label}</span></button>`;
    })
    .join('');

  photoThumbsEl.querySelectorAll('.photo-thumb-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playClick();
      const targetEra = btn.dataset.photoEra;
      pullPhotoToHero(targetEra);
    });
  });
}

function setCutoutImage(eraKey) {
  const data = ERAS_DATA[eraKey];
  if (!data) return;
  travisImg.alt = `Обложка эры ${data.label}`;
  const fortniteModel = document.getElementById('fortnite-model');
  const showFortniteModel = eraKey === 'fortnite';
  travisImg.hidden = showFortniteModel;
  fortniteModel.hidden = !showFortniteModel;
  if (showFortniteModel) {
    if (!fortniteModel.hasAttribute('src')) {
      fortniteModel.setAttribute('src', fortniteModel.dataset.modelSrc);
    }
    return;
  }

  travisImg.onerror = () => {
    travisImg.onerror = null;
    travisImg.src = "data:image/svg+xml;utf8," + encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 520" width="420" height="520">
        <rect x="30" y="30" width="360" height="460" rx="24" fill="#15111f" stroke="#c084fc" stroke-opacity="0.7" stroke-width="2"/>
        <text x="210" y="235" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="30" font-weight="700">${data.bgTitle}</text>
        <text x="210" y="278" text-anchor="middle" fill="#d4d4d8" font-family="sans-serif" font-size="14">ОФИЦИАЛЬНАЯ ОБЛОЖКА</text>
        <text x="210" y="306" text-anchor="middle" fill="#d4d4d8" font-family="sans-serif" font-size="14">assets/images/${eraKey}.jpg</text>
      </svg>
    `);
  };

  travisImg.src = data.image;
}

// Подтягиваем фото любой эры на главный экран
function pullPhotoToHero(eraKey) {
  if (eraKey !== 'bio') activePhotoEraKey = eraKey;
  renderPhotoThumbs();

  gsap.to(travisImg, {
    opacity: 0,
    scale: 0.92,
    duration: 0.22,
    ease: 'power2.in',
    onComplete: () => {
      setCutoutImage(eraKey);
      gsap.to(travisImg, {
        opacity: 1,
        scale: 1,
        duration: 0.45,
        ease: 'power3.out'
      });
    }
  });
}

window.addEventListener('DOMContentLoaded', () => {
  renderPhotoThumbs();
  loadEraContent(currentEraKey);

  const counterEl = document.getElementById('preloader-counter');
  let count = { val: 0 };

  const tl = gsap.timeline();
  tl.to(count, {
    val: 100,
    duration: 1.2,
    ease: 'power2.out',
    onUpdate: () => {
      counterEl.textContent = String(Math.floor(count.val)).padStart(2, '0');
    }
  })
  .to('.preloader-content', { opacity: 0, duration: 0.25 })
  .add(() => {
    document.body.classList.remove('is-loading');
    ScrollTrigger.refresh();
  }, 'open')
  .to('.preloader-top', { yPercent: -100, duration: 0.75, ease: 'power4.inOut' }, 'open')
  .to('.preloader-bottom', { yPercent: 100, duration: 0.75, ease: 'power4.inOut' }, 'open')
  .set('#preloader', { display: 'none' })
  .from('.travis-cutout', { scale: 0.88, opacity: 0, duration: 0.9, ease: 'power3.out' }, '-=0.35');
});

// ================= 4. ЖИВОЙ ТРЭВИС (3D ПАРАЛЛАКС И СКРОЛЛ) =================
window.addEventListener('mousemove', (e) => {
  const { innerWidth, innerHeight } = window;
  const xNorm = (e.clientX / innerWidth - 0.5) * 2;
  const yNorm = (e.clientY / innerHeight - 0.5) * 2;

  gsap.to('#cursor-dot', { x: e.clientX, y: e.clientY, duration: 0.1 });
  gsap.to('#cursor-ring', { x: e.clientX, y: e.clientY, duration: 0.25 });

  if (!isTravisDancing) {
    gsap.to(travisImg, {
      rotationY: xNorm * 14,
      rotationX: -yNorm * 10,
      x: xNorm * 18,
      y: yNorm * 12,
      duration: 0.8,
      ease: 'power2.out'
    });
  }

  gsap.to(badgeLeft, { x: xNorm * 35, y: yNorm * 25, duration: 0.9, ease: 'power2.out' });
  gsap.to(badgeRight, { x: xNorm * 30, y: yNorm * 20, duration: 0.9, ease: 'power2.out' });
  gsap.to(bgText, { xPercent: -50 - xNorm * 3, yPercent: -50 - yNorm * 3, duration: 1 });
});

gsap.to(travisStage, {
  scrollTrigger: {
    trigger: '.hero',
    start: 'top top',
    end: 'bottom top',
    scrub: true
  },
  y: 120,
  scale: 0.9,
  opacity: 0.3
});

gsap.utils.toArray('.reveal').forEach((el) => {
  gsap.from(el, {
    scrollTrigger: {
      trigger: el,
      start: 'top 85%',
    },
    y: 40,
    opacity: 0,
    duration: 0.8,
    ease: 'power3.out'
  });
});

// ================= 5. ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК =================
const tabs = document.querySelectorAll('.era-tab');
const audioPlayer = document.getElementById('audio-player');
const miniPlayer = document.getElementById('mini-player');
const playBtn = document.getElementById('play-btn');
const audioStatus = document.getElementById('audio-status');
let activeTrack = null;

tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    if (tab.classList.contains('active')) return;
    sound.playClick();

    tabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');

    currentEraKey = tab.dataset.era;
    switchEra(currentEraKey);
  });
});

function setDanceState(dancing) {
  isTravisDancing = dancing;
  travisStage.classList.toggle('dancing', dancing);
  if (dancing) {
    gsap.killTweensOf(travisImg);
    gsap.set(travisImg, { x: 0, y: 0, rotationX: 0, rotationY: 0 });
  }
}

function stopPlayback() {
  audioPlayer.pause();
  audioPlayer.currentTime = 0;
  setPlayingUI(false);
  sound.stopEraLoop();
  setDanceState(false);
}

function setPlayingUI(playing) {
  miniPlayer.classList.toggle('playing', playing);
  travisStage.classList.toggle('playing', playing);
  playBtn.textContent = playing ? '❚❚' : '▶';
  playBtn.setAttribute('aria-label', playing ? 'Поставить трек на паузу' : 'Воспроизвести трек');
  document.querySelectorAll('.track-row-playable').forEach((button) => {
    const isCurrentTrack = activeTrack?.audio === button.dataset.audio;
    const icon = isCurrentTrack && playing ? '❚❚' : '▶';
    const title = isCurrentTrack && playing ? 'Поставить на паузу' : 'Воспроизвести';
    const control = button.querySelector('[data-track-control]');
    if (control) control.textContent = `${button.dataset.time}　${icon}`;
    button.setAttribute('aria-label', `${title}: ${button.dataset.title}`);
    button.classList.toggle('is-playing', isCurrentTrack && playing);
  });
}

function startPlaybackForTrack(track) {
  if (!track?.audio) return;
  const sameTrack = audioPlayer.dataset.trackPath === track.audio;
  activeTrack = track;
  document.getElementById('track-name').textContent = track.title;
  if (!sameTrack) {
    audioPlayer.src = track.audio;
    audioPlayer.dataset.trackPath = track.audio;
    audioPlayer.currentTime = 0;
  }
  audioPlayer.play().then(() => {
    setPlayingUI(true);
    audioStatus.textContent = 'Играет файл из assets/audio';
  }).catch((error) => {
    setPlayingUI(false);
    if (error.name === 'NotAllowedError') {
      audioStatus.textContent = 'Нажми ▶, чтобы включить трек';
    } else {
      audioStatus.textContent = `Файл не найден: ${track.audio}`;
    }
  });
}

function togglePlaybackForTrack(track) {
  if (!track?.audio) return;
  if (activeTrack?.audio === track.audio && !audioPlayer.paused) {
    audioPlayer.pause();
    setPlayingUI(false);
    audioStatus.textContent = 'Пауза';
    sound.stopEraLoop();
    setDanceState(false);
    return;
  }
  startPlaybackForTrack(track);
}

playBtn.addEventListener('click', () => {
  togglePlaybackForTrack(activeTrack);
});

audioPlayer.addEventListener('ended', () => setPlayingUI(false));

const contactForm = document.getElementById('contact-form');
if (contactForm) {
  contactForm.addEventListener('submit', async (event) => {
    if (event.submitter?.hasAttribute('data-native-submit')) return;
    event.preventDefault();
    const status = document.getElementById('contact-status');
    const submit = contactForm.querySelector('.contact-submit');
    const fallback = contactForm.querySelector('[data-native-submit]');
    const values = Object.fromEntries(new FormData(contactForm).entries());
    status.className = 'contact-status';
    status.textContent = 'Отправляю сообщение…';
    fallback.hidden = true;
    submit.disabled = true;

    try {
      if (values._honey) {
        status.classList.add('success');
        status.textContent = 'Спасибо! Сообщение отправлено.';
        contactForm.reset();
        return;
      }
      const response = await fetch('https://formsubmit.co/ajax/boba.mix999@gmail.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(values)
      });
      const responseText = await response.text();
      let result = {};
      try {
        result = responseText ? JSON.parse(responseText) : {};
      } catch {
        throw new Error('Сервис вернул непонятный ответ. Попробуй обычную отправку формы.');
      }
      if (!response.ok || result.success === 'false' || result.success === false) {
        throw new Error(result.message || `Сервис не принял сообщение (код ${response.status}).`);
      }
      if (result.success !== 'true' && result.success !== true) {
        throw new Error(result.message || 'Сервис не подтвердил отправку сообщения.');
      }
      status.classList.add('success');
      status.textContent = 'Готово! Сообщение отправлено создателю сайта 💌';
      contactForm.reset();
    } catch (error) {
      status.classList.add('error');
      status.textContent = `${error.message || 'Не получилось связаться с сервисом отправки.'} Если это первая отправка на этот адрес, проверь почту и подтверди FormSubmit.`;
      fallback.hidden = false;
      console.error('Contact form submission failed:', error);
    } finally {
      submit.disabled = false;
    }
  });
}

function switchEra(eraKey) {
  lenis.scrollTo(0, { duration: 0.8, force: true });
  document.body.setAttribute('data-theme', eraKey);
  stopPlayback();

  const tl = gsap.timeline();
  tl.to([travisImg, '.floating-badge', bgText], {
    opacity: 0,
    scale: 0.92,
    y: 20,
    duration: 0.28,
    ease: 'power2.in',
    onComplete: () => {
      loadEraContent(eraKey);
    }
  })
  .to([travisImg, '.floating-badge', bgText], {
    opacity: 1,
    scale: 1,
    y: 0,
    duration: 0.55,
    ease: 'power3.out',
    stagger: 0.05
  });
}

function loadEraContent(eraKey) {
  const data = ERAS_DATA[eraKey];
  if (!data) return;

  if (eraKey !== 'bio') activePhotoEraKey = eraKey;
  renderPhotoThumbs();
  renderEraGallery(eraKey);

  bgText.textContent = data.bgTitle;
  setCutoutImage(eraKey);

  document.getElementById('badge-album').textContent = data.album;
  document.getElementById('badge-adlib').textContent = data.adlib;
  document.getElementById('hero-subtitle').textContent = data.subtitle;
  document.getElementById('track-name').textContent = data.featuredTrack;
  activeTrack = { title: data.featuredTrack, audio: data.audio };
  audioPlayer.src = data.audio;
  audioStatus.textContent = `Файл: ${data.audio}`;

  document.getElementById('era-eyebrow').textContent = data.eyebrow;
  document.getElementById('era-heading').textContent = data.heading;
  document.getElementById('card-concept-title').textContent = data.conceptTitle;
  document.getElementById('card-concept-desc').textContent = data.conceptDesc;
  document.getElementById('card-extra-title').textContent = data.extraFactTitle;
  document.getElementById('card-extra-desc').textContent = data.extraFactDesc;
  document.getElementById('card-stat-num').textContent = data.statNum;
  document.getElementById('card-stat-label').textContent = data.statLabel;
  document.getElementById('card-collab-title').textContent = data.collabTitle;
  document.getElementById('card-collab-desc').textContent = data.collabDesc;

  const highlightsContainer = document.getElementById('era-highlights');
  if (highlightsContainer && Array.isArray(data.highlights)) {
    highlightsContainer.innerHTML = data.highlights
      .map(item => `<li>${item}</li>`)
      .join('');
  }

  const tracksContainer = document.getElementById('tracks-list');
  tracksContainer.innerHTML = data.tracks
    .filter(t => t.audio)
    .map(t => {
      const tag = t.audio ? 'button' : 'div';
      const playable = t.audio ? ' track-row-playable' : '';
      const audioAttrs = t.audio ? ` data-audio="${t.audio}" data-title="${t.title}" data-time="${t.time}" aria-label="Воспроизвести ${t.title}"` : '';
      return `<${tag} class="track-row${playable}"${audioAttrs}><span>${t.title}</span><span${t.audio ? ' data-track-control' : ''}>${t.time}${t.audio ? '　▶' : ''}</span></${tag}>`;
    })
    .join('');
  tracksContainer.querySelectorAll('.track-row-playable').forEach((button) => {
    button.addEventListener('click', () => {
      togglePlaybackForTrack({ title: button.dataset.title, audio: button.dataset.audio });
    });
  });

  document.querySelectorAll('.bento-card[data-card]').forEach((card) => {
    card.dataset.expandedText = data.expanded?.[card.dataset.card] || '';
    addExpansionTrigger(card, 'card-open-trigger');
  });
  document.querySelectorAll('.event-experience article').forEach((card) => {
    addExpansionTrigger(card, 'event-open-trigger');
  });
  document.querySelectorAll('.event-stats > div').forEach((card) => {
    addExpansionTrigger(card, 'event-open-trigger');
  });

  setPlayingUI(!audioPlayer.paused && Boolean(activeTrack));

  // Информационный блок события показывается только на вкладке Fortnite
  if (fortniteSection) {
    fortniteSection.style.display = eraKey === 'fortnite' ? 'block' : 'none';
    if (eraKey === 'fortnite') {
      ScrollTrigger.refresh();
    }
  }
  if (contactSection) contactSection.hidden = eraKey !== 'bio';
}

// ================= 7. КНОПКА ЗВУКА ИНТЕРФЕЙСА =================
const soundToggle = document.getElementById('sound-toggle');
soundToggle.addEventListener('click', () => {
  sound.enabled = !sound.enabled;
  soundToggle.classList.toggle('muted', !sound.enabled);
  soundToggle.querySelector('.sound-text').textContent = sound.enabled ? 'SFX ON' : 'SFX OFF';
  if (!sound.enabled) {
    sound.stopEraLoop();
  } else {
    sound.playClick();
  }
});

