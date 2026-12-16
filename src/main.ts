import './style.css';
import { icon } from './icons';
import { awardGamePoints, mountPointsPanel } from './points';
import { challengeKey, dailySequence, milestones, utc8DateKey, type PracticeMode } from './challenges';
import {
  appendTone,
  BEST_KEY,
  checkInput,
  createSequence,
  parseBest,
  serializeBest,
  SOUND_KEY,
  TONES,
  type Tone,
} from './engine';

type Phase = 'idle' | 'playing' | 'input' | 'clear' | 'error';
type Mood = 'idle' | 'listening' | 'ready' | 'happy' | 'wobble';

const app = document.querySelector<HTMLDivElement>('#app')!;

app.innerHTML = `
  <div class="page-grain" aria-hidden="true"></div>
  <div class="shell">
    <header class="site-header">
      <a class="brand" href="./" aria-label="回音四格首页">
        <span class="brand-mark" aria-hidden="true">${icon('spark')}</span>
        <span class="brand-copy">回音四格<small>MEMORY SEQUENCE</small></span>
      </a>
      <div class="club-mark"><span>JOKE BEAR CLUB</span><b>记忆练习 01</b></div>
    </header>

    <section class="hero" aria-labelledby="page-title">
      <div class="hero-copy">
        <p class="eyebrow"><span></span> 听一遍，记一轮，再长一格</p>
        <h1 id="page-title">把旋律<br /><em>留在耳朵里。</em></h1>
        <p class="hero-lead">四个音板，一条越来越长的回声。小熊先弹，你照着顺序点回来。每一轮只多一个音，慢慢来就好。</p>
      </div>
      <div class="hero-sticker" aria-hidden="true">
        <span class="sticker-ring"></span>
        <span class="sticker-note">LISTEN</span>
        <span class="sticker-bear">${icon('paw')}</span>
        <span class="sticker-small">THEN PLAY</span>
      </div>
    </section>

    <section class="game-layout" aria-label="记忆序列游戏">
      <div class="game-card" id="game">
        <div class="game-topline">
          <div class="round-chip"><span>第</span><b id="round">1</b><span>轮</span></div>
          <div class="stat-strip">
            <div class="mini-stat"><span>最佳轮次</span><b><span id="best">0</span><small> 轮</small></b></div>
            <div class="mini-stat"><span>失误</span><b><span id="mistakes">0</span><small> 次</small></b></div>
          </div>
          <button class="icon-button sound-button" id="sound" type="button" aria-label="关闭音效" aria-pressed="true">${icon('sound')}</button>
        </div>

        <div class="status-line">
          <span class="status-light" id="statusLight" aria-hidden="true"></span>
          <p id="statusText">按下开始，小熊会先弹一个音。</p>
          <span class="turn-tag" id="turnTag">准备</span>
        </div>

        <div class="pad-grid" id="pads" aria-label="四个音板">
          ${TONES.map((tone, index) => `
            <button
              class="pad pad-${tone.id}"
              type="button"
              data-tone="${tone.id}"
              aria-label="${tone.name}音板，按键 ${index + 1}，音高 ${tone.note}"
              disabled
            >
              <span class="pad-glow" aria-hidden="true"></span>
              <span class="pad-top"><span class="pad-index">${index + 1}</span><span class="pad-note">${tone.note}</span></span>
              <span class="pad-bottom"><span class="pad-name">${tone.name}</span><span class="pad-wave" aria-hidden="true"><i></i><i></i><i></i></span></span>
            </button>
          `).join('')}
        </div>

        <div class="sequence-line">
          <span class="sequence-label">本轮回声</span>
          <div class="sequence-dots" id="dots" aria-hidden="true"></div>
          <span class="sequence-progress" id="progress">0 / 0</span>
        </div>

        <label class="challenge-picker">练习方式 <select id="mode"><option value="classic">经典音序</option><option value="daily">每日固定音序</option><option value="visual">静音视觉练习</option></select></label>
        <p class="key-hint" id="challengeDay"></p>
        <p class="milestones" id="milestones" aria-label="阶段徽章"></p>
        <div class="game-actions">
          <button class="primary-button" id="start" type="button"><span>开始游戏</span>${icon('ear')}</button>
          <button class="secondary-button" id="retry" type="button" hidden>重试本轮</button>
          <button class="text-button" id="restart" type="button">${icon('restart')}<span>重新开始</span></button>
        </div>
        <p class="key-hint"><span class="keycap">1</span><span class="keycap">2</span><span class="keycap">3</span><span class="keycap">4</span> 也能点按音板</p>
      </div>

      <aside class="side-column">
        <div class="companion-card" id="companion">
          <div class="companion-top">
            <div class="bear-frame">
              <img class="bear-photo" id="bearImg" src="./characters/classic.webp" alt="Joke Bear 小熊伙伴" />
              <svg class="bear-fallback" hidden viewBox="0 0 120 120" role="img" aria-label="手绘小熊伙伴">
                <path d="M60 23c-20 0-36 14-36 37 0 15 8 27 21 32v11h30V92c13-5 21-17 21-32 0-23-16-37-36-37Z" fill="#f7f3e9" stroke="#203e34" stroke-width="4"/>
                <circle cx="39" cy="26" r="10" fill="#f7f3e9" stroke="#203e34" stroke-width="4"/>
                <circle cx="81" cy="26" r="10" fill="#f7f3e9" stroke="#203e34" stroke-width="4"/>
                <circle cx="47" cy="60" r="3" fill="#203e34"/><circle cx="73" cy="60" r="3" fill="#203e34"/>
                <path d="M52 72c5 5 11 5 16 0" fill="none" stroke="#203e34" stroke-width="3" stroke-linecap="round"/>
              </svg>
              <span class="bear-status" aria-hidden="true"></span>
            </div>
            <div class="speech-bubble">
              <span class="speech-label">小熊说</span>
              <div class="mood-face" id="moodFace" aria-hidden="true"></div>
            </div>
          </div>
          <p class="bear-line" id="bearLine">按下开始，我会先弹一个音。听清之后再点。</p>
          <div class="bear-signature"><span>JOKE BEAR</span><i></i><span>你的练习搭子</span></div>
        </div>

        <div class="best-card">
          <span class="best-icon" aria-hidden="true">${icon('trophy')}</span>
          <div>
            <span class="card-kicker">个人回声纪录</span>
            <p><b id="bestBig">0</b> 轮</p>
            <span class="best-note" id="bestNote">通过第一轮，就会留下记录。</span>
          </div>
        </div>

        <div class="how-card">
          <div class="card-heading"><span>怎么玩</span><span class="tiny-note">3 个小步骤</span></div>
          <ol class="how-list">
            <li><span class="how-icon">${icon('ear')}</span><div><b>先听</b><p>音板会按顺序亮起，每个音都有自己的高低。</p></div></li>
            <li><span class="how-icon">${icon('paw')}</span><div><b>再点</b><p>照刚才的顺序点回去，也可以按键盘 1 到 4。</p></div></li>
            <li><span class="how-icon">${icon('spark')}</span><div><b>长一格</b><p>整轮正确就进下一轮，每次只多一个音。</p></div></li>
          </ol>
        </div>
      </aside>
    </section>

    <footer class="site-footer">
      <span>${icon('paw')} JOKE BEAR 陪伴练习</span>
      <span>听清、记住、点回来。</span>
    </footer>
    <p id="announcement" class="sr-only" role="status" aria-live="polite" aria-atomic="true"></p>
  </div>
`;
mountPointsPanel('memory-sequence');
let completedRoundId = 0;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const game = $('#game');
const pads = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tone]'));
const startButton = $<HTMLButtonElement>('#start');
const retryButton = $<HTMLButtonElement>('#retry');
const restartButton = $<HTMLButtonElement>('#restart');
const soundButton = $<HTMLButtonElement>('#sound');
const bearImg = $<HTMLImageElement>('#bearImg');
const announcement = $('#announcement');
let practiceMode: PracticeMode = 'classic';
let challengeDay = utc8DateKey();

const readBest = (): number => {
  try {
    return parseBest(localStorage.getItem(challengeKey(BEST_KEY, practiceMode, challengeDay)));
  } catch {
    return 0;
  }
};

const readSound = (): boolean => {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
};

const saveBest = (best: number) => {
  try {
    localStorage.setItem(challengeKey(BEST_KEY, practiceMode, challengeDay), serializeBest(best));
  } catch {
    // The game remains playable when storage is unavailable.
  }
};

const state = {
  phase: 'idle' as Phase,
  round: 1,
  best: readBest(),
  sequence: [] as Tone[],
  inputIndex: 0,
  mistakes: 0,
  activeTone: null as Tone | null,
  activePlayIndex: -1,
  wrongTone: null as Tone | null,
  muted: !readSound(),
  lastEvent: '',
};

let audio: AudioContext | null = null;
let playbackToken = 0;
let playbackTimers: number[] = [];
let nextRoundTimer: number | undefined;

function announce(message: string): void {
  announcement.textContent = '';
  window.setTimeout(() => {
    announcement.textContent = message;
  }, 20);
}

function moodFor(): Mood {
  if (state.phase === 'idle') return 'idle';
  if (state.phase === 'playing') return 'listening';
  if (state.phase === 'error') return 'wobble';
  if (state.phase === 'clear') return 'happy';
  return state.inputIndex > 0 ? 'happy' : 'ready';
}

function moodFace(mood: Mood): string {
  const eyes = mood === 'happy'
    ? '<path d="M18 24q6-8 12 0M40 24q6-8 12 0"/>'
    : mood === 'wobble'
      ? '<path d="M18 22l10 5M42 27l10-5"/><circle cx="23" cy="31" r="1.8" fill="currentColor" stroke="none"/><circle cx="47" cy="31" r="1.8" fill="currentColor" stroke="none"/>'
      : mood === 'listening'
        ? '<circle cx="23" cy="26" r="2.4" fill="currentColor" stroke="none"/><circle cx="47" cy="26" r="2.4" fill="currentColor" stroke="none"/><path d="M20 18q3-2 6 0M44 18q3-2 6 0"/>'
        : '<circle cx="23" cy="26" r="2.2" fill="currentColor" stroke="none"/><circle cx="47" cy="26" r="2.2" fill="currentColor" stroke="none"/>';
  const mouth = mood === 'happy'
    ? '<path d="M28 36q7 8 14 0"/>'
    : mood === 'wobble'
      ? '<path d="M29 41q6-6 12 0"/><path d="M53 37c5 2 7 6 5 10"/>'
      : mood === 'listening'
        ? '<path d="M32 38h6"/>'
        : '<path d="M30 38q5 4 10 0"/>';
  return `<svg viewBox="0 0 70 52" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${eyes}${mouth}</svg>`;
}

function statusCopy(): { text: string; tag: string } {
  if (state.phase === 'idle') return { text: '按下开始，小熊会先弹一个音。', tag: '准备' };
  if (state.phase === 'playing') return { text: `听好，这一轮有 ${state.sequence.length} 个音。`, tag: '播放中' };
  if (state.phase === 'clear') return { text: '这一轮通过，下一轮会更长一点。', tag: '通过' };
  if (state.phase === 'error') return { text: '顺序不对，再听一次这一轮。', tag: '再来' };
  const left = state.sequence.length - state.inputIndex;
  return {
    text: state.inputIndex > 0 ? `很准，再点 ${left} 个音。` : '轮到你，照着刚才的顺序点。',
    tag: '你的回合',
  };
}

function bearCopy(): string {
  if (state.phase === 'idle') return '按下开始，我会先弹一个音。听清之后再点。';
  if (state.phase === 'playing') return '认真听，音符会一个接一个亮起来。';
  if (state.phase === 'clear') return '这一轮接住了。下一段，我会多放一个音。';
  if (state.phase === 'error') return '没关系，顺序乱了一点点。我们把这轮再听一遍。';
  return state.inputIndex > 0 ? '对了，就是这个音。继续跟着耳朵走。' : '轮到你了。别急，先在心里唱一遍。';
}

function renderDots(): void {
  $('#dots').innerHTML = state.sequence.map((_, index) => {
    const done = index < state.inputIndex;
    const active = state.phase === 'playing' && index === state.activePlayIndex;
    return `<span class="sequence-dot${done ? ' is-done' : ''}${active ? ' is-active' : ''}"></span>`;
  }).join('');
  $('#progress').textContent = `${state.inputIndex} / ${state.sequence.length}`;
}

function renderPads(): void {
  for (const pad of pads) {
    const tone = Number(pad.dataset.tone) as Tone;
    const active = state.activeTone === tone;
    const wrong = state.wrongTone === tone;
    pad.classList.toggle('is-active', active);
    pad.classList.toggle('is-wrong', wrong);
    pad.disabled = state.phase !== 'input';
    pad.setAttribute('aria-disabled', String(state.phase !== 'input'));
  }
}

function render(): void {
  const status = statusCopy();
  const mood = moodFor();
  $('#round').textContent = String(state.round);
  $('#best').textContent = String(state.best);
  $('#bestBig').textContent = String(state.best);
  $('#bestNote').textContent = state.best > 0 ? `已经连续接住 ${state.best} 轮，下一次再长一格。` : '通过第一轮，就会留下记录。';
  $('#mistakes').textContent = String(state.mistakes);
  $('#challengeDay').textContent = practiceMode === 'daily' ? `${challengeDay} · UTC+8 零点更新，同日重开保持相同音序。` : practiceMode === 'visual' ? '仅看亮灯顺序，也可按 1–4 复现；视觉成绩单独保存。' : '每次随机增长，经典纪录独立保存。';
  $('#milestones').textContent = milestones(state.best).map(badge => `${badge.earned ? '🏅' : '○'} ${badge.round} 轮${badge.earned ? '已获得' : '待解锁'}`).join(' · ');
  $('#statusText').textContent = status.text;
  $('#turnTag').textContent = status.tag;
  $('#bearLine').textContent = bearCopy();
  $('#moodFace').innerHTML = moodFace(mood);
  $('#companion').dataset.mood = mood;
  $('#statusLight').dataset.phase = state.phase;
  game.dataset.phase = state.phase;
  game.dataset.sequence = state.sequence.join('');
  game.dataset.round = String(state.round);
  game.dataset.best = String(state.best);
  startButton.hidden = state.phase !== 'idle';
  retryButton.hidden = state.phase !== 'error';
  const silent = state.muted || practiceMode === 'visual';
  soundButton.disabled = practiceMode === 'visual';
  soundButton.setAttribute('aria-label', practiceMode === 'visual' ? '视觉练习保持静音' : silent ? '开启音效' : '关闭音效');
  soundButton.setAttribute('aria-pressed', String(!silent));
  soundButton.innerHTML = icon(silent ? 'muted' : 'sound');
  renderDots();
  renderPads();
}

function ensureAudio(): void {
  if (state.muted || practiceMode === 'visual') return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    state.muted = true;
  }
}

function toneAt(frequency: number, delay: number, duration: number, type: OscillatorType = 'sine', volume = 0.06): void {
  if (state.muted || practiceMode === 'visual') return;
  ensureAudio();
  if (!audio) return;
  try {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + delay;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  } catch {
    // Audio is progressive enhancement; visual playback still works.
  }
}

function clearPlaybackTimers(): void {
  playbackToken += 1;
  playbackTimers.forEach(timer => window.clearTimeout(timer));
  playbackTimers = [];
  window.clearTimeout(nextRoundTimer);
  if (audio) { void audio.close().catch(() => {}); audio = null; }
}

function playSequence(): void {
  clearPlaybackTimers();
  const token = playbackToken;
  state.phase = 'playing';
  state.activeTone = null;
  state.activePlayIndex = -1;
  state.wrongTone = null;
  render();
  ensureAudio();

  const step = 0.62;
  state.sequence.forEach((tone, index) => {
    toneAt(TONES[tone].frequency, 0.08 + index * step, 0.38, 'sine', 0.07);
    playbackTimers.push(window.setTimeout(() => {
      if (token !== playbackToken) return;
      state.activeTone = tone;
      state.activePlayIndex = index;
      render();
    }, (0.08 + index * step) * 1000));
    playbackTimers.push(window.setTimeout(() => {
      if (token !== playbackToken) return;
      state.activeTone = null;
      render();
    }, (0.08 + index * step + 0.38) * 1000));
  });

  const finishDelay = (0.08 + state.sequence.length * step + 0.3) * 1000;
  playbackTimers.push(window.setTimeout(() => {
    if (token !== playbackToken) return;
    state.phase = 'input';
    state.inputIndex = 0;
    state.activeTone = null;
    state.activePlayIndex = -1;
    render();
    announce(`轮到你了，这一轮有 ${state.sequence.length} 个音。`);
  }, finishDelay));
}

function startGame(): void {
  clearPlaybackTimers();
  challengeDay = utc8DateKey();
  state.best = readBest();
  state.phase = 'playing';
  state.round = 1;
  state.inputIndex = 0;
  state.mistakes = 0;
  state.wrongTone = null;
  state.sequence = practiceMode === 'daily' ? dailySequence(1, challengeDay) : createSequence(1);
  render();
  ensureAudio();
  announce('游戏开始。');
  playSequence();
}

function nextRound(): void {
  state.round += 1;
  state.sequence = practiceMode === 'daily' ? dailySequence(state.round, challengeDay) : appendTone(state.sequence);
  state.inputIndex = 0;
  state.wrongTone = null;
  state.phase = 'playing';
  render();
  announce(`第 ${state.round} 轮开始。`);
  playSequence();
}

function retryRound(): void {
  if (state.phase !== 'error') return;
  state.inputIndex = 0;
  state.wrongTone = null;
  state.phase = 'playing';
  render();
  announce('再听一次这一轮。');
  playSequence();
}

function restartGame(): void {
  clearPlaybackTimers();
  challengeDay = utc8DateKey();
  state.best = readBest();
  state.phase = 'idle';
  state.round = 1;
  state.sequence = [];
  state.inputIndex = 0;
  state.mistakes = 0;
  state.activeTone = null;
  state.activePlayIndex = -1;
  state.wrongTone = null;
  render();
  announce('已重新开始。');
  startButton.focus({ preventScroll: true });
}

function handlePad(tone: Tone): void {
  if (state.phase !== 'input') return;
  ensureAudio();
  toneAt(TONES[tone].frequency, 0, 0.3, 'sine', 0.06);
  const attempt = [...state.sequence.slice(0, state.inputIndex), tone];
  const result = checkInput(state.sequence, attempt);

  if (result === 'wrong') {
    state.phase = 'error';
    state.mistakes += 1;
    state.wrongTone = tone;
    state.inputIndex = 0;
    toneAt(110, 0, 0.28, 'triangle', 0.035);
    render();
    announce('顺序不对。可以重试本轮，或重新开始。');
    retryButton.focus({ preventScroll: true });
    return;
  }

  state.inputIndex += 1;
  state.wrongTone = null;

  if (result === 'correct') {
    awardGamePoints('memory-sequence', String(++completedRoundId));
    state.best = Math.max(state.best, state.round);
    saveBest(state.best);
    state.phase = 'clear';
    state.activeTone = tone;
    render();
    toneAt(523.25, 0, 0.22, 'sine', 0.045);
    toneAt(659.25, 0.1, 0.3, 'sine', 0.04);
    announce(`第 ${state.round} 轮通过，最佳轮次 ${state.best}。`);
    playbackTimers.push(window.setTimeout(() => {
      state.activeTone = null;
      render();
    }, 420));
    nextRoundTimer = window.setTimeout(nextRound, 1150);
    return;
  }

  render();
  announce(`已点 ${state.inputIndex} 个音，共 ${state.sequence.length} 个。`);
}

$('#mode').addEventListener('change', event => {
  const value = (event.target as HTMLSelectElement).value;
  practiceMode = value === 'daily' || value === 'visual' ? value : 'classic';
  restartGame();
});
startButton.addEventListener('click', startGame);
retryButton.addEventListener('click', retryRound);
restartButton.addEventListener('click', restartGame);

for (const pad of pads) {
  pad.addEventListener('click', () => handlePad(Number(pad.dataset.tone) as Tone));
}

soundButton.addEventListener('click', () => {
  state.muted = !state.muted;
  try {
    localStorage.setItem(SOUND_KEY, state.muted ? 'off' : 'on');
  } catch {
    // Ignore storage failures.
  }
  if (!state.muted) {
    ensureAudio();
    toneAt(392, 0, 0.2, 'sine', 0.04);
  }
  render();
  announce(state.muted ? '音效已关闭。' : '音效已开启。');
});

window.addEventListener('keydown', event => {
  if (event.key >= '1' && event.key <= '4' && state.phase === 'input') {
    event.preventDefault();
    handlePad((Number(event.key) - 1) as Tone);
  }
  if (event.key === 'Enter' && state.phase === 'error' && document.activeElement === retryButton) {
    event.preventDefault();
    retryRound();
  }
});

bearImg.addEventListener('error', () => {
  bearImg.hidden = true;
  const fallback = bearImg.nextElementSibling;
  if (fallback instanceof SVGElement) fallback.removeAttribute('hidden');
});

window.addEventListener('pagehide', clearPlaybackTimers);
render();
