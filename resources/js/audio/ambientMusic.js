// resources/js/audio/ambientMusic.js
//
// Site-wide ambient music. Plays the tracks below in random order, forever,
// with a crossfade between tracks.
//
// It's a module-level singleton (not React state), so it keeps playing across
// Inertia page visits and never restarts when the page changes.
//
// Browsers block audio until the visitor interacts with the page, so playback
// begins on the first click / key press / tap.

// Files live in public/audio/music/ (served from /audio/music/...).
const TRACKS = [
  "/audio/music/lightverse-dark-system.mp3",
  "/audio/music/lightverse-quantum-vibes.mp3",
  "/audio/music/lightverse-rebound.mp3",
  "/audio/music/lightverse-space-equality.mp3",
];

const VOLUME = 0.3;           // 0..1
const CROSSFADE_MS = 3000;    // overlap between two tracks
const DEFAULT_MUTED = false;  // first visit: music starts on first interaction
const STORAGE_KEY = "lightverse:music-muted";
const GESTURE_EVENTS = ["pointerup", "keydown", "touchend", "click"];

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

let muted = readMuted();
let started = false;       // audio has actually begun at least once
let starting = false;      // a first play() is pending
let hiddenPaused = false;  // paused because the tab is hidden
let initialised = false;
let bag = [];              // tracks left in the current shuffle round
let lastSrc = null;
let current = null;        // the track that is "the" playing one
let errorStreak = 0;
const active = new Set();  // current + a track that is fading out
const listeners = new Set();
let snapshot = { muted, playing: false };

function readMuted() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === null ? DEFAULT_MUTED : v === "1";
  } catch {
    return DEFAULT_MUTED;
  }
}

function saveMuted() {
  try {
    localStorage.setItem(STORAGE_KEY, muted ? "1" : "0");
  } catch {
    /* storage unavailable: preference just isn't remembered */
  }
}

function emit() {
  snapshot = { muted, playing: started && !muted };
  listeners.forEach((l) => l());
}

/* ------------------------------------------------------------------ */
/* Random order: shuffle bag                                           */
/* ------------------------------------------------------------------ */
// Every track plays once per round, in random order; then it reshuffles.
// The same track is never played twice in a row, even across rounds.

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function nextSrc() {
  if (bag.length === 0) {
    bag = shuffle([...TRACKS]);
    if (bag.length > 1 && bag[0] === lastSrc) {
      [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
  }
  lastSrc = bag.shift();
  return lastSrc;
}

/* ------------------------------------------------------------------ */
/* Fading helpers                                                      */
/* ------------------------------------------------------------------ */

const clamp = (v) => Math.min(1, Math.max(0, v));

function fadeTo(entry, target, ms, done) {
  clearInterval(entry.timer);
  const from = entry.audio.volume;
  const steps = Math.max(1, Math.round(ms / 50));
  let i = 0;

  entry.timer = setInterval(() => {
    i += 1;
    entry.audio.volume = clamp(from + (target - from) * (i / steps));
    if (i >= steps) {
      clearInterval(entry.timer);
      done?.();
    }
  }, 50);
}

function discard(entry) {
  entry.dead = true;
  clearInterval(entry.timer);
  entry.audio.pause();
  entry.audio.removeAttribute("src");
  entry.audio.load();
  active.delete(entry);
  if (current === entry) current = null;
}

/* ------------------------------------------------------------------ */
/* Playback                                                            */
/* ------------------------------------------------------------------ */

function startTrack() {
  const src = nextSrc();
  const audio = new Audio(src);
  audio.preload = "auto";
  audio.volume = 0;

  const entry = { audio, timer: null, advanced: false, dead: false };

  // Start the next track shortly before this one ends (crossfade).
  const advance = () => {
    if (entry.advanced || entry.dead || muted || hiddenPaused) return;
    entry.advanced = true;
    startTrack();
  };

  audio.addEventListener("timeupdate", () => {
    const { duration, currentTime } = audio;
    if (!Number.isFinite(duration)) return;
    const lead = Math.min(CROSSFADE_MS / 1000, duration / 3);
    if (duration - currentTime <= lead) advance();
  });

  audio.addEventListener("ended", () => {
    advance();
    discard(entry);
  });

  // Missing / broken file: skip to another track, but give up quietly if
  // every track keeps failing (avoids a tight error loop).
  audio.addEventListener("error", () => {
    if (entry.dead) return;
    errorStreak += 1;
    discard(entry);
    if (errorStreak < TRACKS.length) {
      setTimeout(() => {
        if (!muted && !hiddenPaused) startTrack();
      }, 500);
    }
  });

  const prev = current;
  current = entry;
  active.add(entry);

  audio
    .play()
    .then(() => {
      starting = false;
      errorStreak = 0;
      if (entry.dead) return;

      fadeTo(entry, VOLUME, prev ? CROSSFADE_MS : 1500);
      if (prev) fadeTo(prev, 0, CROSSFADE_MS, () => discard(prev));

      if (!started) {
        started = true;
        detachGestureListeners();
        emit();
      }
    })
    .catch((err) => {
      starting = false;
      if (entry.dead) return;
      discard(entry);
      current = prev && !prev.dead ? prev : null;

      if (err?.name === "NotAllowedError") {
        // No user gesture yet: put the track back, retry on the next gesture.
        bag.unshift(src);
        lastSrc = null;
      }
    });
}

function tryStart() {
  if (started || starting || muted) return;
  starting = true;
  startTrack();
}

function pauseAll(instant = false) {
  [...active].forEach((e) => {
    if (e !== current) {
      discard(e);
    } else if (instant) {
      clearInterval(e.timer);
      e.audio.pause();
    } else {
      fadeTo(e, 0, 400, () => e.audio.pause());
    }
  });
}

function resumeAll() {
  if (!current || current.dead) {
    startTrack();
    return;
  }
  current.audio.play().catch(() => {});
  fadeTo(current, VOLUME, 800);
}

/* ------------------------------------------------------------------ */
/* Browser hooks                                                       */
/* ------------------------------------------------------------------ */

function onGesture(e) {
  // the toggle button handles its own clicks
  if (e.target?.closest?.("[data-music-toggle]")) return;
  tryStart();
}

function detachGestureListeners() {
  GESTURE_EVENTS.forEach((evt) => window.removeEventListener(evt, onGesture, true));
}

// Pause when the tab is hidden, resume when it's back.
function onVisibility() {
  if (document.hidden) {
    if (started && !muted && !hiddenPaused) {
      hiddenPaused = true;
      pauseAll(true);
    }
  } else if (hiddenPaused) {
    hiddenPaused = false;
    if (!muted) resumeAll();
  }
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

function init() {
  if (initialised || typeof window === "undefined") return;
  initialised = true;
  GESTURE_EVENTS.forEach((evt) => window.addEventListener(evt, onGesture, true));
  document.addEventListener("visibilitychange", onVisibility);
}

function toggle() {
  // Icon says "on" but nothing has played yet (no gesture so far): start it.
  if (!muted && !started) {
    tryStart();
    return;
  }

  muted = !muted;
  saveMuted();

  if (muted) pauseAll();
  else if (started) resumeAll();
  else tryStart();

  emit();
}

export default {
  init,
  toggle,
  subscribe(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  getSnapshot: () => snapshot,
};