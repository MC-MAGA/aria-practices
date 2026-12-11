'use strict';

const STEPS = 16;
const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SECONDS = 0.1;

const tracks = [
  {
    id: 'kick',
    name: 'Kick',
    shortcut: 'Q',
    color: '#d7fa66',
    pattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  },
  {
    id: 'snare',
    name: 'Snare',
    shortcut: 'W',
    color: '#ff8b6a',
    pattern: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
  },
  {
    id: 'hat',
    name: 'Hi-hat',
    shortcut: 'E',
    color: '#70d4ee',
    pattern: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
  },
  {
    id: 'clap',
    name: 'Clap',
    shortcut: 'R',
    color: '#c4a4ff',
    pattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
  },
];

const trackIcons = {
  kick: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"></circle><circle cx="12" cy="12" r="3"></circle><path d="M12 4v2m8 6h-2M6 12H4m8 8v-2"></path></svg>',
  snare:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 7 2-3h10l2 3M4 7h16v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Zm3 12 2-3m3 3 2-3m3 3 2-3"></path></svg>',
  hat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h16l-2 3H6l-2-3Zm2 5h12l2 3H4l2-3Zm6-11v2m-5-1 1 1m9-1-1 1"></path></svg>',
  clap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v6a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.7-2.9L3.5 15a1.7 1.7 0 0 1 2.5-2.3L8 15"></path></svg>',
};

const tracksNode = document.querySelector('#tracks');
const playButton = document.querySelector('#play-button');
const playLabel = document.querySelector('#play-label');
const tempoInput = document.querySelector('#tempo');
const tempoValue = document.querySelector('#tempo-value');
const statusNode = document.querySelector('#status');

let audioContext;
let isPlaying = false;
let currentStep = 0;
let nextStepTime = 0;
let timerId;
const animationTimers = new Set();

function renderTracks() {
  tracksNode.innerHTML = tracks
    .map(
      (track) => `
        <div class="track" data-track="${track.id}" style="--track-color: ${track.color}">
          <div class="track-info">
            <span class="track-icon" aria-hidden="true">${trackIcons[track.id]}</span>
            <span class="track-name">${track.name}<span class="track-shortcut">${track.shortcut}</span></span>
          </div>
          <div class="steps" role="group" aria-label="${track.name} steps">
            ${track.pattern
              .map(
                (active, index) => `
                  <button
                    class="step${active ? ' is-active' : ''}"
                    type="button"
                    aria-label="${track.name}, step ${index + 1}"
                    aria-pressed="${Boolean(active)}"
                    data-step="${index}"
                  ></button>
                `
              )
              .join('')}
          </div>
          <input class="track-level" type="range" min="0" max="100" value="78" aria-label="${track.name} volume">
        </div>
      `
    )
    .join('');
}

function getAudioContext() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
      throw new Error('This browser does not support Web Audio.');
    }

    audioContext = new AudioContextClass();
  }

  return audioContext;
}

function getTrackVolume(trackId) {
  const row = tracksNode.querySelector(`[data-track="${trackId}"]`);
  const control = row.querySelector('.track-level');

  return Number(control.value) / 100;
}

function createNoiseBuffer(duration) {
  const context = getAudioContext();
  const buffer = context.createBuffer(
    1,
    Math.floor(context.sampleRate * duration),
    context.sampleRate
  );
  const data = buffer.getChannelData(0);

  for (let index = 0; index < data.length; index += 1) {
    data[index] = Math.random() * 2 - 1;
  }

  return buffer;
}

function playKick(time, volume) {
  const context = getAudioContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(150, time);
  oscillator.frequency.exponentialRampToValueAtTime(42, time + 0.14);
  gain.gain.setValueAtTime(Math.max(volume, 0.001), time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(time);
  oscillator.stop(time + 0.3);
}

function playSnare(time, volume) {
  const context = getAudioContext();
  const noise = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const noiseGain = context.createGain();
  const tone = context.createOscillator();
  const toneGain = context.createGain();

  noise.buffer = createNoiseBuffer(0.2);
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(1200, time);
  noiseGain.gain.setValueAtTime(volume * 0.75, time);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(180, time);
  toneGain.gain.setValueAtTime(volume * 0.6, time);
  toneGain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(context.destination);
  tone.connect(toneGain);
  toneGain.connect(context.destination);
  noise.start(time);
  noise.stop(time + 0.2);
  tone.start(time);
  tone.stop(time + 0.13);
}

function playHat(time, volume) {
  const context = getAudioContext();
  const noise = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();

  noise.buffer = createNoiseBuffer(0.05);
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(7000, time);
  gain.gain.setValueAtTime(volume * 0.42, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  noise.start(time);
  noise.stop(time + 0.05);
}

function playClap(time, volume) {
  const context = getAudioContext();
  const noise = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();

  noise.buffer = createNoiseBuffer(0.24);
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1500, time);
  gain.gain.setValueAtTime(volume * 0.7, time);
  gain.gain.setValueAtTime(volume * 0.7, time + 0.012);
  gain.gain.setValueAtTime(volume * 0.45, time + 0.024);
  gain.gain.setValueAtTime(volume * 0.65, time + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  noise.start(time);
  noise.stop(time + 0.24);
}

const playSounds = {
  kick: playKick,
  snare: playSnare,
  hat: playHat,
  clap: playClap,
};

function playTrack(trackId) {
  const context = getAudioContext();

  if (context.state === 'suspended') {
    context.resume();
  }

  playSounds[trackId](context.currentTime, getTrackVolume(trackId));
}

function scheduleStep(step, time) {
  tracks.forEach((track) => {
    if (track.pattern[step]) {
      playSounds[track.id](time, getTrackVolume(track.id));
    }
  });

  const delay = Math.max(0, (time - audioContext.currentTime) * 1000);
  const animationTimer = window.setTimeout(() => {
    animationTimers.delete(animationTimer);
    tracksNode.querySelectorAll('.is-current').forEach((node) => {
      node.classList.remove('is-current');
    });

    tracksNode.querySelectorAll(`[data-step="${step}"]`).forEach((node) => {
      node.classList.add('is-current');
    });
  }, delay);

  animationTimers.add(animationTimer);
}

function advanceStep() {
  const secondsPerBeat = 60 / Number(tempoInput.value);
  nextStepTime += secondsPerBeat / 4;
  currentStep = (currentStep + 1) % STEPS;
}

function runScheduler() {
  while (nextStepTime < audioContext.currentTime + SCHEDULE_AHEAD_SECONDS) {
    scheduleStep(currentStep, nextStepTime);
    advanceStep();
  }
}

function stopSequence() {
  isPlaying = false;
  window.clearInterval(timerId);
  animationTimers.forEach((timer) => window.clearTimeout(timer));
  animationTimers.clear();
  tracksNode.querySelectorAll('.is-current').forEach((node) => {
    node.classList.remove('is-current');
  });
  playButton.classList.remove('is-playing');
  playButton.setAttribute('aria-label', 'Play sequence');
  playLabel.textContent = 'Play beat';
}

async function startSequence() {
  try {
    const context = getAudioContext();

    if (context.state === 'suspended') {
      await context.resume();
    }

    isPlaying = true;
    currentStep = 0;
    nextStepTime = context.currentTime + 0.05;
    playButton.classList.add('is-playing');
    playButton.setAttribute('aria-label', 'Stop sequence');
    playLabel.textContent = 'Stop beat';
    timerId = window.setInterval(runScheduler, LOOKAHEAD_MS);
    runScheduler();
  } catch (error) {
    statusNode.textContent = error.message;
    stopSequence();
  }
}

function updateTempo() {
  const tempo = Number(tempoInput.value);
  const percent =
    ((tempo - Number(tempoInput.min)) /
      (Number(tempoInput.max) - Number(tempoInput.min))) *
    100;

  tempoValue.value = tempo;
  tempoInput.style.background = `linear-gradient(to right, var(--acid) 0%, var(--acid) ${percent}%, #41423b ${percent}%, #41423b 100%)`;
}

function setAllSteps(active) {
  tracks.forEach((track) => {
    track.pattern = track.pattern.map(() => Number(active));
  });

  renderTracks();
}

function randomizePattern() {
  tracks.forEach((track, trackIndex) => {
    track.pattern = Array.from({ length: STEPS }, (_, step) => {
      if (step % 4 === 0 && trackIndex < 3) {
        return Math.random() < 0.8 ? 1 : 0;
      }

      return Math.random() < (trackIndex === 2 ? 0.45 : 0.22) ? 1 : 0;
    });
  });

  renderTracks();
  statusNode.textContent = 'A new beat is ready.';
}

playButton.addEventListener('click', () => {
  if (isPlaying) {
    stopSequence();
  } else {
    startSequence();
  }
});

tempoInput.addEventListener('input', updateTempo);

document.querySelector('#clear-button').addEventListener('click', () => {
  setAllSteps(false);
  statusNode.textContent = 'All steps cleared.';
});

document
  .querySelector('#random-button')
  .addEventListener('click', randomizePattern);

tracksNode.addEventListener('click', (event) => {
  const stepButton = event.target.closest('.step');

  if (!stepButton) {
    return;
  }

  const track = tracks.find(
    (item) => item.id === stepButton.closest('.track').dataset.track
  );
  const step = Number(stepButton.dataset.step);

  track.pattern[step] = Number(!track.pattern[step]);
  stepButton.classList.toggle('is-active', Boolean(track.pattern[step]));
  stepButton.setAttribute('aria-pressed', String(Boolean(track.pattern[step])));
});

tracksNode.addEventListener('keydown', (event) => {
  const stepButton = event.target.closest('.step');

  if (
    !stepButton ||
    !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
  ) {
    return;
  }

  const row = stepButton.closest('.steps');
  const buttons = Array.from(row.querySelectorAll('.step'));
  const currentIndex = buttons.indexOf(stepButton);
  let nextIndex = currentIndex;

  if (event.key === 'ArrowLeft') {
    nextIndex = (currentIndex + STEPS - 1) % STEPS;
  } else if (event.key === 'ArrowRight') {
    nextIndex = (currentIndex + 1) % STEPS;
  } else if (event.key === 'Home') {
    nextIndex = 0;
  } else if (event.key === 'End') {
    nextIndex = STEPS - 1;
  }

  event.preventDefault();
  buttons[nextIndex].focus();
});

document.addEventListener('keydown', (event) => {
  if (
    event.code === 'Space' &&
    !['BUTTON', 'INPUT'].includes(document.activeElement.tagName)
  ) {
    event.preventDefault();

    if (isPlaying) {
      stopSequence();
    } else {
      startSequence();
    }

    return;
  }

  if (
    event.repeat ||
    ['BUTTON', 'INPUT', 'TEXTAREA'].includes(document.activeElement.tagName) ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey
  ) {
    return;
  }

  const track = tracks.find(
    (item) => item.shortcut.toLowerCase() === event.key.toLowerCase()
  );

  if (track) {
    playTrack(track.id);
  }
});

window.addEventListener('pagehide', stopSequence);

renderTracks();
updateTempo();
