/* ═══════════════════════════════════════════════════════════
   SoundBoard Pro — Renderer Process
   Handles audio device management, dual output routing,
   webview audio interception, and sidebar audio playback.
   ═══════════════════════════════════════════════════════════ */

// ── State ──
let audioDevices = [];
let vbCableDeviceId = null;
let monitorDeviceId = 'default';
let vbCableLabel = '';
let monitorLabel = '';
let masterVolume = 1.0;
let sidebarAudios = []; // Array of audio item objects
let devicesReady = false;
let idCounter = 0;

// ── DOM References ──
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ═══════════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', async () => {
  await loadAudioDevices();
  setupWindowControls();
  setupToolbar();
  setupSidebar();
  setupWebview();
  setupKeyboardShortcuts();
  setupDragAndDrop();
});

// ═══════════════════════════════════════════════════════════
// AUDIO DEVICE MANAGEMENT
// ═══════════════════════════════════════════════════════════

async function loadAudioDevices() {
  try {
    // Request mic access first to unlock device labels
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach(t => t.stop());
  } catch (e) {
    console.warn('Could not get mic access for device labels:', e);
  }

  const devices = await navigator.mediaDevices.enumerateDevices();
  audioDevices = devices.filter(d => d.kind === 'audiooutput');

  console.log('[SoundBoard] Audio output devices found:', audioDevices.length);
  audioDevices.forEach(d => console.log(`  - ${d.label} (${d.deviceId.substring(0, 8)}...)`));

  populateDeviceDropdowns();
  devicesReady = true;
}

function populateDeviceDropdowns() {
  const vbSelect = $('#vb-cable-select');
  const monSelect = $('#monitor-select');

  // Clear existing options
  vbSelect.innerHTML = '<option value="">— Select VB-Cable Device —</option>';
  monSelect.innerHTML = '<option value="default">Default System Speaker</option>';

  let vbCableFound = false;

  audioDevices.forEach(device => {
    const label = device.label || `Audio Device (${device.deviceId.substring(0, 8)})`;

    // VB-Cable dropdown
    const vbOpt = document.createElement('option');
    vbOpt.value = device.deviceId;
    vbOpt.textContent = label;
    vbSelect.appendChild(vbOpt);

    // Auto-detect VB-Cable
    if (label.toLowerCase().includes('cable') && !vbCableFound) {
      vbOpt.selected = true;
      vbCableDeviceId = device.deviceId;
      vbCableLabel = label;
      vbCableFound = true;
    }

    // Monitor dropdown
    const monOpt = document.createElement('option');
    monOpt.value = device.deviceId;
    monOpt.textContent = label;
    monSelect.appendChild(monOpt);
  });

  updateStatusIndicators();
}

function updateStatusIndicators() {
  const vbStatus = $('#vb-status');
  const monStatus = $('#monitor-status');

  if (vbCableDeviceId) {
    vbStatus.className = 'status-pill connected';
    vbStatus.querySelector('.status-text').textContent = `VB-Cable: Connected`;
  } else {
    vbStatus.className = 'status-pill warning';
    vbStatus.querySelector('.status-text').textContent = 'VB-Cable: Not Found';
  }

  const monitorName = monitorLabel || 'Default';
  monStatus.className = 'status-pill connected';
  monStatus.querySelector('.status-text').textContent = `Monitor: ${monitorName}`;
}

// ═══════════════════════════════════════════════════════════
// WINDOW CONTROLS
// ═══════════════════════════════════════════════════════════

function setupWindowControls() {
  $('#btn-minimize').addEventListener('click', () => window.electronAPI.minimizeWindow());
  $('#btn-maximize').addEventListener('click', () => window.electronAPI.maximizeWindow());
  $('#btn-close').addEventListener('click', () => window.electronAPI.closeWindow());

  window.electronAPI.onWindowStateChange((isMaximized) => {
    // Could update maximize button icon here
  });
}

// ═══════════════════════════════════════════════════════════
// TOOLBAR
// ═══════════════════════════════════════════════════════════

function setupToolbar() {
  // VB-Cable device selection
  $('#vb-cable-select').addEventListener('change', (e) => {
    vbCableDeviceId = e.target.value || null;
    const device = audioDevices.find(d => d.deviceId === vbCableDeviceId);
    vbCableLabel = device ? device.label : '';
    updateStatusIndicators();
    injectWebviewAudioInterceptor();
  });

  // Monitor device selection
  $('#monitor-select').addEventListener('change', (e) => {
    monitorDeviceId = e.target.value || 'default';
    const device = audioDevices.find(d => d.deviceId === monitorDeviceId);
    monitorLabel = device ? device.label : '';
    updateStatusIndicators();
    injectWebviewAudioInterceptor();
    updateSidebarAudioDevices();
  });

  // Master volume
  const volumeSlider = $('#master-volume');
  const volumeValue = $('#master-volume-value');

  volumeSlider.addEventListener('input', (e) => {
    masterVolume = e.target.value / 100;
    volumeValue.textContent = `${e.target.value}%`;
    updateAllVolumes();
  });

  // Refresh devices button
  $('#btn-refresh-devices').addEventListener('click', async () => {
    const btn = $('#btn-refresh-devices');
    btn.style.animation = 'spin 0.6s ease';
    await loadAudioDevices();
    injectWebviewAudioInterceptor();
    setTimeout(() => btn.style.animation = '', 600);
  });
}

// ═══════════════════════════════════════════════════════════
// SIDEBAR
// ═══════════════════════════════════════════════════════════

function setupSidebar() {
  $('#toggle-sidebar').addEventListener('click', toggleSidebar);
  $('#btn-add-audio').addEventListener('click', addAudioFiles);
}

function toggleSidebar() {
  const sidebar = $('#sidebar');
  sidebar.classList.toggle('collapsed');
}

async function addAudioFiles() {
  const files = await window.electronAPI.openFileDialog();
  if (!files || files.length === 0) return;

  files.forEach(file => {
    const id = ++idCounter;
    const audioItem = {
      id,
      name: file.name,
      path: file.path,
      url: `file:///${file.path}`,
      vbAudio: null,
      monitorAudio: null,
      isPlaying: false,
      isPaused: false,
      volume: 1.0
    };
    sidebarAudios.push(audioItem);
    createAudioItemUI(audioItem);
  });

  updateEmptyState();
}

function addAudioFromDrop(file) {
  const id = ++idCounter;
  const audioItem = {
    id,
    name: file.name,
    path: file.path.replace(/\\/g, '/'),
    url: file.path ? `file:///${file.path.replace(/\\/g, '/')}` : URL.createObjectURL(file),
    vbAudio: null,
    monitorAudio: null,
    isPlaying: false,
    isPaused: false,
    volume: 1.0
  };
  sidebarAudios.push(audioItem);
  createAudioItemUI(audioItem);
  updateEmptyState();
}

function createAudioItemUI(audioItem) {
  const list = $('#audio-list');

  const div = document.createElement('div');
  div.className = 'audio-item';
  div.id = `audio-${audioItem.id}`;

  div.innerHTML = `
    <div class="audio-item__header">
      <div class="audio-item__icon">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
          <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
        </svg>
      </div>
      <span class="audio-item__name" title="${audioItem.name}">${audioItem.name}</span>
      <button class="audio-item__remove" title="Remove">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    </div>
    <div class="audio-item__progress">
      <div class="audio-item__progress-bar"></div>
    </div>
    <div class="audio-item__controls">
      <button class="audio-item__btn play-btn" title="Play">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="5 3 19 12 5 21 5 3"/>
        </svg>
      </button>
      <button class="audio-item__btn pause-btn" title="Pause">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>
        </svg>
      </button>
      <button class="audio-item__btn stop-btn" title="Stop">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
          <rect x="4" y="4" width="16" height="16" rx="2"/>
        </svg>
      </button>
      <input type="range" class="audio-item__volume" min="0" max="100" value="100" title="Volume">
    </div>
  `;

  list.appendChild(div);

  // Event listeners
  div.querySelector('.play-btn').addEventListener('click', () => playAudio(audioItem.id));
  div.querySelector('.pause-btn').addEventListener('click', () => pauseAudio(audioItem.id));
  div.querySelector('.stop-btn').addEventListener('click', () => stopAudio(audioItem.id));
  div.querySelector('.audio-item__remove').addEventListener('click', () => removeAudio(audioItem.id));
  div.querySelector('.audio-item__volume').addEventListener('input', (e) => {
    const item = sidebarAudios.find(a => a.id === audioItem.id);
    if (item) {
      item.volume = e.target.value / 100;
      if (item.vbAudio) item.vbAudio.volume = item.volume * masterVolume;
      if (item.monitorAudio) item.monitorAudio.volume = item.volume * masterVolume;
    }
  });
}

function updateEmptyState() {
  const empty = $('#sidebar-empty');
  if (sidebarAudios.length > 0) {
    empty.classList.add('hidden');
  } else {
    empty.classList.remove('hidden');
  }
}

// ═══════════════════════════════════════════════════════════
// SIDEBAR AUDIO PLAYBACK (Dual Output)
// ═══════════════════════════════════════════════════════════

async function playAudio(id) {
  const item = sidebarAudios.find(a => a.id === id);
  if (!item) return;

  // If paused, resume
  if (item.isPaused && item.vbAudio) {
    try {
      const playPromises = [item.vbAudio.play()];
      if (item.monitorAudio) {
        // Sync monitor to vb cable position
        item.monitorAudio.currentTime = item.vbAudio.currentTime;
        playPromises.push(item.monitorAudio.play());
      }
      await Promise.all(playPromises);
      item.isPlaying = true;
      item.isPaused = false;
      updatePlayingState(id, true);
    } catch (e) {
      console.error('Resume error:', e);
    }
    return;
  }

  // Start fresh
  stopAudio(id);

  // Create VB-Cable audio
  item.vbAudio = new Audio(item.url);
  item.vbAudio.volume = item.volume * masterVolume;

  if (vbCableDeviceId) {
    try {
      await item.vbAudio.setSinkId(vbCableDeviceId);
    } catch (e) {
      console.warn('Could not set VB-Cable sink:', e);
    }
  }

  // Create Monitor audio
  item.monitorAudio = new Audio(item.url);
  item.monitorAudio.volume = item.volume * masterVolume;

  if (monitorDeviceId && monitorDeviceId !== 'default') {
    try {
      await item.monitorAudio.setSinkId(monitorDeviceId);
    } catch (e) {
      console.warn('Could not set Monitor sink:', e);
    }
  }

  // Track progress via the VB-Cable audio element
  item.vbAudio.addEventListener('timeupdate', () => {
    if (!item.vbAudio) return;
    const progress = (item.vbAudio.currentTime / item.vbAudio.duration) * 100;
    const bar = document.querySelector(`#audio-${id} .audio-item__progress-bar`);
    if (bar) bar.style.width = `${isNaN(progress) ? 0 : progress}%`;
  });

  item.vbAudio.addEventListener('ended', () => {
    item.isPlaying = false;
    item.isPaused = false;
    updatePlayingState(id, false);
    const bar = document.querySelector(`#audio-${id} .audio-item__progress-bar`);
    if (bar) bar.style.width = '0%';
  });

  // Play both simultaneously
  try {
    await Promise.all([
      item.vbAudio.play(),
      item.monitorAudio.play()
    ]);
    item.isPlaying = true;
    item.isPaused = false;
    updatePlayingState(id, true);
  } catch (e) {
    console.error('Playback error:', e);
  }
}

function pauseAudio(id) {
  const item = sidebarAudios.find(a => a.id === id);
  if (!item || !item.isPlaying) return;

  if (item.vbAudio) item.vbAudio.pause();
  if (item.monitorAudio) item.monitorAudio.pause();

  item.isPlaying = false;
  item.isPaused = true;
  updatePlayingState(id, false);
}

function stopAudio(id) {
  const item = sidebarAudios.find(a => a.id === id);
  if (!item) return;

  if (item.vbAudio) {
    item.vbAudio.pause();
    item.vbAudio.removeAttribute('src');
    item.vbAudio.load();
    item.vbAudio = null;
  }
  if (item.monitorAudio) {
    item.monitorAudio.pause();
    item.monitorAudio.removeAttribute('src');
    item.monitorAudio.load();
    item.monitorAudio = null;
  }

  item.isPlaying = false;
  item.isPaused = false;
  updatePlayingState(id, false);

  const bar = document.querySelector(`#audio-${id} .audio-item__progress-bar`);
  if (bar) bar.style.width = '0%';
}

function removeAudio(id) {
  stopAudio(id);
  sidebarAudios = sidebarAudios.filter(a => a.id !== id);
  const el = document.getElementById(`audio-${id}`);
  if (el) {
    el.style.animation = 'slideOut 0.2s ease forwards';
    setTimeout(() => el.remove(), 200);
  }
  updateEmptyState();
}

function updatePlayingState(id, isPlaying) {
  const el = document.getElementById(`audio-${id}`);
  if (el) {
    el.classList.toggle('playing', isPlaying);
  }
}

function updateAllVolumes() {
  sidebarAudios.forEach(item => {
    if (item.vbAudio) item.vbAudio.volume = item.volume * masterVolume;
    if (item.monitorAudio) item.monitorAudio.volume = item.volume * masterVolume;
  });
}

function updateSidebarAudioDevices() {
  sidebarAudios.forEach(item => {
    if (item.vbAudio && vbCableDeviceId) {
      item.vbAudio.setSinkId(vbCableDeviceId).catch(() => {});
    }
    if (item.monitorAudio && monitorDeviceId) {
      item.monitorAudio.setSinkId(monitorDeviceId).catch(() => {});
    }
  });
}

// ═══════════════════════════════════════════════════════════
// WEBVIEW MANAGEMENT
// ═══════════════════════════════════════════════════════════

function setupWebview() {
  const webview = $('#webview');
  const overlay = $('#webview-overlay');
  const loadingIndicator = $('#loading-indicator');

  // Wait for webview to be ready
  webview.addEventListener('dom-ready', () => {
    console.log('[SoundBoard] Webview dom-ready');
    overlay.classList.add('hidden');
    injectWebviewAudioInterceptor();
  });

  webview.addEventListener('did-start-loading', () => {
    loadingIndicator.classList.add('loading');
  });

  webview.addEventListener('did-stop-loading', () => {
    loadingIndicator.classList.remove('loading');
  });

  webview.addEventListener('did-navigate', (e) => {
    updateUrlBar();
    // Re-inject after navigation
    setTimeout(() => injectWebviewAudioInterceptor(), 500);
  });

  webview.addEventListener('did-navigate-in-page', () => {
    updateUrlBar();
  });

  webview.addEventListener('did-fail-load', (e) => {
    if (e.errorCode !== -3) { // -3 is aborted, ignore
      console.error('[SoundBoard] Webview load failed:', e.errorDescription);
      overlay.classList.remove('hidden');
      overlay.querySelector('p').textContent = `Failed to load: ${e.errorDescription}`;
    }
  });

  // Handle new window requests (block popups from ads)
  webview.addEventListener('new-window', (e) => {
    e.preventDefault();
    // Navigate in the same webview instead
    webview.loadURL(e.url);
  });

  // Navigation buttons
  $('#btn-back').addEventListener('click', () => {
    if (webview.canGoBack()) webview.goBack();
  });

  $('#btn-forward').addEventListener('click', () => {
    if (webview.canGoForward()) webview.goForward();
  });

  $('#btn-refresh').addEventListener('click', () => {
    webview.reload();
  });

  $('#btn-home').addEventListener('click', () => {
    webview.loadURL('https://www.myinstants.com/en/index/us/');
  });
}

function updateUrlBar() {
  const webview = $('#webview');
  try {
    $('#url-bar').value = webview.getURL();
  } catch (e) {}
}

// ═══════════════════════════════════════════════════════════
// WEBVIEW AUDIO INTERCEPTION
// Injects JavaScript into the webview to intercept all
// audio playback and route it through VB-Cable + Monitor.
// ═══════════════════════════════════════════════════════════

function injectWebviewAudioInterceptor() {
  if (!devicesReady) {
    setTimeout(injectWebviewAudioInterceptor, 500);
    return;
  }

  const webview = $('#webview');
  if (!webview) return;

  // Escape strings for injection
  const escMonitorLabel = (monitorLabel || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  const script = `
    (async function() {
      try {
        // Get media permission to unlock device labels
        try {
          const s = await navigator.mediaDevices.getUserMedia({ audio: true });
          s.getTracks().forEach(t => t.stop());
        } catch(e) {}

        const devices = await navigator.mediaDevices.enumerateDevices();
        const outputs = devices.filter(d => d.kind === 'audiooutput');

        // Find VB-Cable by label
        const vbDevice = outputs.find(d =>
          d.label.toLowerCase().includes('cable')
        );
        const vbId = vbDevice ? vbDevice.deviceId : null;

        // Find Monitor device by label
        let monId = null;
        const monLabel = '${escMonitorLabel}';
        if (monLabel) {
          const monDevice = outputs.find(d => d.label === monLabel);
          monId = monDevice ? monDevice.deviceId : null;
        }
        if (!monId) {
          // Use default output
          monId = 'default';
        }

        console.log('[SoundBoard Interceptor] VB-Cable:', vbId ? 'Found' : 'Not found');
        console.log('[SoundBoard Interceptor] Monitor:', monId);

        // ── Store original play method ──
        if (!HTMLAudioElement.prototype.__sbOrigPlay) {
          HTMLAudioElement.prototype.__sbOrigPlay = HTMLAudioElement.prototype.play;
        }
        const origPlay = HTMLAudioElement.prototype.__sbOrigPlay;

        // ── Override HTMLAudioElement.play() ──
        HTMLAudioElement.prototype.play = function() {
          // Skip our own clones to prevent infinite recursion
          if (this.__sbIsClone) {
            return origPlay.call(this);
          }

          // Route this audio element to VB-Cable
          if (vbId) {
            try { this.setSinkId(vbId); } catch(e) {}
          }

          // Create a monitor clone so user can hear the sound
          const src = this.src || this.currentSrc;
          if (src && !src.startsWith('blob:') && !src.startsWith('data:') && !src.startsWith('mediastream:')) {
            try {
              const clone = new Audio();
              clone.__sbIsClone = true;
              clone.src = src;
              clone.volume = this.volume;
              clone.currentTime = 0;

              if (monId) {
                clone.setSinkId(monId).then(() => {
                  origPlay.call(clone).catch(() => {});
                }).catch(() => {
                  origPlay.call(clone).catch(() => {});
                });
              } else {
                origPlay.call(clone).catch(() => {});
              }

              // Sync pause/stop with the original
              this.addEventListener('pause', () => { try { clone.pause(); } catch(e) {} });
              this.addEventListener('ended', () => { try { clone.pause(); clone.currentTime = 0; } catch(e) {} });

            } catch(e) {
              console.warn('[SoundBoard] Clone error:', e);
            }
          }

          return origPlay.call(this);
        };

        // ── Override AudioContext constructor for Web Audio API sounds ──
        if (window.AudioContext || window.webkitAudioContext) {
          const OrigAudioContext = window.AudioContext || window.webkitAudioContext;

          if (!window.__sbOrigAudioContext) {
            window.__sbOrigAudioContext = OrigAudioContext;
          }
          const OrigCtx = window.__sbOrigAudioContext;

          window.AudioContext = function(options) {
            options = options || {};
            if (vbId) {
              options.sinkId = vbId;
            }
            const ctx = new OrigCtx(options);
            return ctx;
          };

          // Copy static properties and prototype
          window.AudioContext.prototype = OrigCtx.prototype;
          Object.setPrototypeOf(window.AudioContext, OrigCtx);

          if (window.webkitAudioContext) {
            window.webkitAudioContext = window.AudioContext;
          }
        }

        // Mark as injected
        window.__sbInterceptorActive = true;
        console.log('[SoundBoard Interceptor] ✓ Audio interception active');

      } catch(err) {
        console.error('[SoundBoard Interceptor] Error:', err);
      }
    })();
  `;

  webview.executeJavaScript(script).catch(e => {
    console.warn('[SoundBoard] Could not inject interceptor:', e);
  });
}

// ═══════════════════════════════════════════════════════════
// DRAG & DROP
// ═══════════════════════════════════════════════════════════

function setupDragAndDrop() {
  const sidebar = $('#sidebar');
  const dropZone = $('#drop-zone');

  // Prevent default drag behavior on the whole window
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => e.preventDefault());

  sidebar.addEventListener('dragenter', (e) => {
    e.preventDefault();
    sidebar.classList.add('drag-over');
    dropZone.classList.add('active');
  });

  sidebar.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });

  sidebar.addEventListener('dragleave', (e) => {
    // Only remove if leaving the sidebar entirely
    if (!sidebar.contains(e.relatedTarget)) {
      sidebar.classList.remove('drag-over');
      dropZone.classList.remove('active');
    }
  });

  sidebar.addEventListener('drop', (e) => {
    e.preventDefault();
    sidebar.classList.remove('drag-over');
    dropZone.classList.remove('active');

    const files = Array.from(e.dataTransfer.files);
    const audioFiles = files.filter(f =>
      f.type.startsWith('audio/') ||
      /\.(mp3|wav|ogg|flac|aac|m4a|wma|webm)$/i.test(f.name)
    );

    audioFiles.forEach(file => addAudioFromDrop(file));
  });
}

// ═══════════════════════════════════════════════════════════
// KEYBOARD SHORTCUTS
// ═══════════════════════════════════════════════════════════

function setupKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Ctrl+O: Add audio files
    if (e.ctrlKey && e.key === 'o') {
      e.preventDefault();
      addAudioFiles();
    }

    // Ctrl+B: Toggle sidebar
    if (e.ctrlKey && e.key === 'b') {
      e.preventDefault();
      toggleSidebar();
    }

    // F5: Refresh webview
    if (e.key === 'F5' && !e.ctrlKey) {
      e.preventDefault();
      const webview = $('#webview');
      if (webview) webview.reload();
    }

    // Alt+Left: Webview back
    if (e.altKey && e.key === 'ArrowLeft') {
      const webview = $('#webview');
      if (webview && webview.canGoBack()) webview.goBack();
    }

    // Alt+Right: Webview forward
    if (e.altKey && e.key === 'ArrowRight') {
      const webview = $('#webview');
      if (webview && webview.canGoForward()) webview.goForward();
    }
  });
}

// ═══════════════════════════════════════════════════════════
// CSS INJECTION (add slideOut animation)
// ═══════════════════════════════════════════════════════════

const styleInjection = document.createElement('style');
styleInjection.textContent = `
  @keyframes slideOut {
    to {
      opacity: 0;
      transform: translateX(-20px) scale(0.95);
      height: 0;
      padding: 0;
      margin: 0;
      border-width: 0;
    }
  }
`;
document.head.appendChild(styleInjection);
