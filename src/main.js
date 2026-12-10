import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { TIMELINE, clamp01, smoothstep, smootherstep } from './scene/constants.js';
import { createBackgroundLayer } from './scene/background.js';
import { createParticleTreeLayer } from './scene/particleTree.js';
import { createGoldenRibbonsLayer } from './scene/goldenRibbons.js';
import { createDecorationsLayer } from './scene/decorations.js';
import { createSnowAtmosphereLayer } from './scene/atmosphere.js';
import { createPhotoMemoriesLayer, loadImageFromFile } from './scene/photoMemories.js';
import { exportAnimationToMp4, triggerVideoDownload } from './export/videoExporter.js';
import { WECHAT_GATE_CONFIG } from './config/gateConfig.js';
import { isGateUnlocked, verifyAndStoreGateCode } from './ui/accessGate.js';

// ============================================================================
// Curated Haute-Luxury Editorial Copy Phrases
// ============================================================================
const PURE_GOLD_PHRASES = [
  {
    kicker: "EDITION D'OR · NOËL",
    title: 'MERRY CHRISTMAS',
    subtitle: '星夜流金 · 静谧冬日里的璀璨仪式',
  },
  {
    kicker: 'LUMIÈRE DE MINUIT',
    title: 'GOLDEN NOCTURNE',
    subtitle: '万千星尘汇聚 · 鎏金丝带绕树而生',
  },
  {
    kicker: 'HAUTE COLLECTION',
    title: 'STARLIGHT WISH',
    subtitle: '愿今夜星芒点亮 · 岁末皆成华章',
  },
];

const MEMORY_PHRASES = [
  {
    kicker: 'LUMIÈRE DE MÉMOIRE',
    title: 'MEMORY IN STARLIGHT',
    subtitle: '回忆被吸进星光里，最终长成今夜的树',
  },
  {
    kicker: "EDITION D'OR · NOËL",
    title: 'MERRY CHRISTMAS',
    subtitle: '星夜流金 · 树影间隐约浮现的温柔旧梦',
  },
  {
    kicker: 'HAUTE COLLECTION',
    title: 'ETERNAL GLOW',
    subtitle: '每一帧珍藏的光影，都化作今夜永恒星芒',
  },
];

// ============================================================================
// DOM References
// ============================================================================
const container = document.getElementById('canvas-container');
const copyEl = document.getElementById('editorial-copy');
const copyKickerEl = document.getElementById('copy-kicker');
const copyTitleEl = document.getElementById('copy-title');
const copySubtitleEl = document.getElementById('copy-subtitle');

const btnPhotos = document.getElementById('btn-photos');
const btnPhotosLabel = document.getElementById('btn-photos-label');
const btnCopy = document.getElementById('btn-copy');
const btnCopyLabel = document.getElementById('btn-copy-label');
const btnExport = document.getElementById('btn-export');
const btnReplay = document.getElementById('btn-replay');
const btnAspect = document.getElementById('btn-aspect');
const btnPure = document.getElementById('btn-pure');
const aspectFrameEl = document.getElementById('aspect-frame');

const memoryModal = document.getElementById('memory-modal');
const btnModalClose = document.getElementById('btn-modal-close');
const uploadDropzone = document.getElementById('upload-dropzone');
const photoFileInput = document.getElementById('photo-file-input');
const thumbGrid = document.getElementById('thumb-grid');
const btnClearPhotos = document.getElementById('btn-clear-photos');
const btnLaunchMemories = document.getElementById('btn-launch-memories');
const optPills = Array.from(document.querySelectorAll('.opt-pill'));
const globalDropVeil = document.getElementById('global-drop-veil');

const copyModal = document.getElementById('copy-modal');
const btnCopyModalClose = document.getElementById('btn-copy-modal-close');
const copyForm = document.getElementById('copy-form');
const inputCopyKicker = document.getElementById('input-copy-kicker');
const inputCopyTitle = document.getElementById('input-copy-title');
const inputCopySubtitle = document.getElementById('input-copy-subtitle');
const btnResetCopy = document.getElementById('btn-reset-copy');
const copyModePills = Array.from(document.querySelectorAll('.copy-mode-pill'));
const presetChips = Array.from(document.querySelectorAll('.preset-chip'));

const exportModal = document.getElementById('export-modal');
const btnExportModalClose = document.getElementById('btn-export-modal-close');
const exportSettingsEl = document.getElementById('export-settings');
const exportAspectPills = Array.from(document.querySelectorAll('#export-aspect-pills .export-pill'));
const exportFpsPills = Array.from(document.querySelectorAll('#export-fps-pills .export-pill'));
const exportDurPills = Array.from(document.querySelectorAll('#export-dur-pills .export-pill'));
const pillDurShort = document.getElementById('pill-dur-short');
const pillDurMid = document.getElementById('pill-dur-mid');
const pillDurLong = document.getElementById('pill-dur-long');
const exportSummaryEl = document.getElementById('export-summary');
const exportProgressBox = document.getElementById('export-progress-box');
const exportPhaseEl = document.getElementById('export-phase');
const exportPctEl = document.getElementById('export-pct');
const exportFillEl = document.getElementById('export-fill');
const exportSubEl = document.getElementById('export-sub');
const exportErrorEl = document.getElementById('export-error');
const btnStartExport = document.getElementById('btn-start-export');
const btnCancelExport = document.getElementById('btn-cancel-export');

const gateModal = document.getElementById('gate-modal');
const btnGateModalClose = document.getElementById('btn-gate-modal-close');
const gateContextDescEl = document.getElementById('gate-context-desc');
const gateQrImg = document.getElementById('gate-qr-img');
const gateQrPlaceholder = document.getElementById('gate-qr-placeholder');
const gateAccountNameEl = document.getElementById('gate-account-name');
const gateReplyKeywordEl = document.getElementById('gate-reply-keyword');
const gateForm = document.getElementById('gate-form');
const inputGateCode = document.getElementById('input-gate-code');
const gateErrorEl = document.getElementById('gate-error');

// ============================================================================
// Renderer, Scene, Camera & Post-Processing Setup
// ============================================================================
const scene = new THREE.Scene();
scene.background = new THREE.Color('#010302');
scene.fog = new THREE.FogExp2('#010705', 0.02);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 140);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  alpha: false,
});
const getPixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(getPixelRatio());
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

// Optical Bloom Post-Processing
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.62,
  0.52,
  0.42
);
composer.addPass(bloomPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

// Smooth OrbitControls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minDistance = 8.5;
controls.maxDistance = 30.0;
controls.minPolarAngle = Math.PI * 0.22;
controls.maxPolarAngle = Math.PI * 0.62;
controls.target.set(0, -0.1, 0);

let userInteracting = false;
let lastInteractionTime = -999;

controls.addEventListener('start', () => {
  userInteracting = true;
});

controls.addEventListener('end', () => {
  userInteracting = false;
  lastInteractionTime = performance.now() * 0.001;
});

const pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0 };
window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
});

// ============================================================================
// Assemble Visual Layers (Including Photo-Memory Mosaic Layer)
// ============================================================================
const treeRoot = new THREE.Group();
treeRoot.name = 'LuxuryTreeRoot';
scene.add(treeRoot);

const backgroundLayer = createBackgroundLayer(scene);
const particleTreeLayer = createParticleTreeLayer(treeRoot);
const photoMemoriesLayer = createPhotoMemoriesLayer(treeRoot);
const goldenRibbonsLayer = createGoldenRibbonsLayer(treeRoot);
const decorationsLayer = createDecorationsLayer(treeRoot);
const snowLayer = createSnowAtmosphereLayer(scene);

// ============================================================================
// Responsive Framing Calculator
// ============================================================================
function getBaseCameraDistance() {
  const aspect = camera.aspect || window.innerWidth / Math.max(1, window.innerHeight);
  const vFovRad = THREE.MathUtils.degToRad(camera.fov);
  const tanHalf = Math.tan(vFovRad * 0.5);

  const distForHeight = 16.0 / (2 * tanHalf);
  const distForWidth = 9.2 / (2 * aspect * tanHalf);

  return Math.max(distForHeight, distForWidth);
}

function resetCameraForOpening() {
  const baseDist = getBaseCameraDistance();
  camera.position.set(0, 0.2, baseDist * 1.18);
  controls.target.set(0, 0.1, 0);
  controls.update();
}

resetCameraForOpening();

// ============================================================================
// Master Choreography Timeline Evaluator
// ============================================================================
function evaluateChoreography(t) {
  const hasPhotos = photoMemoriesLayer.hasPhotos();
  const timing = hasPhotos ? photoMemoriesLayer.getTimingInfo() : null;

  let tc = t;
  let treeAssemble;
  let dustOpacity;
  let photoShatter = 0;

  if (hasPhotos && timing) {
    const { galleryFinishTime, convergeBaseStart, convergeEndTime } = timing;
    const convergeSpan = Math.max(0.5, convergeEndTime - convergeBaseStart);

    // Map sequential photo-by-photo cascade cleanly onto tree assembly [1.9 .. 5.1],
    // then run ribbons (5.1..7.05), crown star ignition (7.0..8.0), and showcase (8.0+) in 1:1 real time!
    if (t <= convergeBaseStart) {
      tc = 0;
      treeAssemble = 0;
    } else if (t <= convergeEndTime) {
      const frac = clamp01((t - convergeBaseStart) / convergeSpan);
      treeAssemble = smootherstep(0.0, 1.0, frac);
      tc = TIMELINE.ASSEMBLE_START + frac * (TIMELINE.ASSEMBLE_END - TIMELINE.ASSEMBLE_START);
    } else {
      treeAssemble = 1.0;
      tc = TIMELINE.ASSEMBLE_END + (t - convergeEndTime);
    }

    dustOpacity =
      smootherstep(0.05, 0.9, t) * 0.56 +
      smootherstep(galleryFinishTime, convergeBaseStart + 1.4, t) * 0.44;
    photoShatter = smootherstep(convergeBaseStart, convergeEndTime, t);
  } else {
    treeAssemble = smootherstep(TIMELINE.ASSEMBLE_START, TIMELINE.ASSEMBLE_END, t);
    dustOpacity = smootherstep(0.12, 1.75, t);
  }

  const photoAppear = smootherstep(0.05, 0.65, t);

  // Base floor halo blooms gently as the tree coalesces
  const baseHalo = smootherstep(2.4, 5.4, tc) * 0.88 + smootherstep(6.95, 7.6, tc) * 0.12;

  // Golden silk spiral ribbons trace upward around the tree
  const ribbonReveal = smootherstep(TIMELINE.RIBBON_START, TIMELINE.RIBBON_END, tc);

  // Jewelry diamond glints & base gift light-nodes
  const glintsOpacity = smootherstep(4.2, 5.8, tc);
  const giftsOpacity = smootherstep(5.4, 7.2, tc);
  const snowOpacity = smootherstep(3.2, 6.2, tc);

  // Crown star snaps bright ("啪" dramatic ignition!)
  const starIgnite = smoothstep(TIMELINE.STAR_IGNITE - 0.02, TIMELINE.STAR_IGNITE + 0.11, tc);

  let starFlash = 0;
  let starRingProgress = 0;
  let starBurstTime = -1;
  let starWave = -1;

  if (tc >= TIMELINE.STAR_IGNITE) {
    const dt = tc - TIMELINE.STAR_IGNITE;
    starFlash = Math.min(1.0, dt / 0.055) * Math.exp(-dt * 3.4);
    starRingProgress = clamp01(dt / 1.18);
    starBurstTime = dt;
    starWave = dt <= 1.75 ? 1.06 - (dt / 1.65) * 1.32 : -1.0;
  }

  // Steady luxury showcase state
  const showcase = smootherstep(TIMELINE.SHOWCASE_START - 0.2, TIMELINE.SHOWCASE_START + 1.0, tc);

  return {
    tc,
    dustOpacity,
    photoAppear,
    photoShatter,
    treeAssemble,
    baseHalo,
    ribbonReveal,
    glintsOpacity,
    giftsOpacity,
    snowOpacity,
    starIgnite,
    starFlash,
    starRingProgress,
    starBurstTime,
    starWave,
    showcase,
  };
}

// ============================================================================
// Bottom Editorial Typography (Default Rotation + Custom User Copy)
// ============================================================================
const CUSTOM_COPY_STORAGE_KEY = 'lumiere_dor_custom_copy_v1';

let currentPhraseIndex = 0;
let lastPhraseSlot = -1;
let copyState = 'hidden';

// null = default curated phrase rotation; object = user-customized copy
let customCopy = null;
let draftCopyMode = 'steady'; // 'steady' | 'breathe'

function loadSavedCustomCopy() {
  try {
    const raw = localStorage.getItem(CUSTOM_COPY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      ('kicker' in parsed || 'title' in parsed || 'subtitle' in parsed)
    ) {
      return {
        kicker: String(parsed.kicker || ''),
        title: String(parsed.title || ''),
        subtitle: String(parsed.subtitle || ''),
        mode: parsed.mode === 'breathe' ? 'breathe' : 'steady',
      };
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
  return null;
}

function saveCustomCopyToStorage(data) {
  try {
    if (!data) {
      localStorage.removeItem(CUSTOM_COPY_STORAGE_KEY);
    } else {
      localStorage.setItem(CUSTOM_COPY_STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage errors
  }
}

function getActivePhrases() {
  return photoMemoriesLayer.hasPhotos() ? MEMORY_PHRASES : PURE_GOLD_PHRASES;
}

function renderCopyFields({ kicker = '', title = '', subtitle = '' }) {
  const k = kicker.trim();
  const ti = title.trim();
  const sub = subtitle.trim();
  const isAllEmpty = !k && !ti && !sub;
  copyEl.classList.toggle('is-empty', isAllEmpty);
  copyKickerEl.textContent = k;
  copyTitleEl.textContent = ti;
  copySubtitleEl.textContent = sub;
}

function applyPhrase(index) {
  if (customCopy) {
    renderCopyFields(customCopy);
    return;
  }
  const list = getActivePhrases();
  const item = list[index % list.length];
  renderCopyFields(item);
}

function syncCopyButtonState() {
  if (customCopy) {
    const isBlank = !customCopy.kicker && !customCopy.title && !customCopy.subtitle;
    btnCopy.classList.add('active');
    btnCopyLabel.textContent = isBlank ? '文案 · 无字' : '文案 · 已定';
  } else {
    btnCopy.classList.remove('active');
    btnCopyLabel.textContent = '文案';
  }
}

function updateEditorialTypography(t) {
  if (copyModal.classList.contains('open')) return;

  const copyStart = 8.1;
  if (t < copyStart) {
    if (copyState !== 'hidden') {
      copyEl.classList.remove('visible', 'fading');
      copyState = 'hidden';
      lastPhraseSlot = -1;
      currentPhraseIndex = 0;
      applyPhrase(0);
    }
    return;
  }

  // Custom copy mode: stays steady or breathes softly with a clean dark rest between cycles
  if (customCopy) {
    renderCopyFields(customCopy);
    if (customCopy.mode === 'steady') {
      if (copyState !== 'visible') {
        copyEl.classList.remove('fading');
        copyEl.classList.add('visible');
        copyState = 'visible';
      }
      return;
    }

    const cycleDuration = 11.2;
    const inSlot = (t - copyStart) % cycleDuration;
    if (inSlot < 8.1) {
      if (copyState !== 'visible') {
        copyEl.classList.remove('fading');
        copyEl.classList.add('visible');
        copyState = 'visible';
      }
    } else if (inSlot < 10.4) {
      if (copyState !== 'fading') {
        copyEl.classList.remove('visible');
        copyEl.classList.add('fading');
        copyState = 'fading';
      }
    } else if (copyState !== 'hidden') {
      // Clean invisible reset pause so next entrance starts from crisp optical focus-pull
      copyEl.classList.remove('visible', 'fading');
      copyState = 'hidden';
    }
    return;
  }

  // Default curated multi-phrase rotation (unhurried 11.2s luxury cinema cadence:
  // 0..8.0s staggered optical reveal & gold-foil shimmer -> 8.0..10.4s misty dissolve -> 10.4..11.2s clean invisible swap)
  const cycleDuration = 11.2;
  const elapsedCopy = t - copyStart;
  const slot = Math.floor(elapsedCopy / cycleDuration);
  const inSlot = elapsedCopy - slot * cycleDuration;

  if (inSlot < 8.0) {
    if (slot !== lastPhraseSlot) {
      lastPhraseSlot = slot;
      currentPhraseIndex = slot % getActivePhrases().length;
      applyPhrase(currentPhraseIndex);
    }
    if (copyState !== 'visible') {
      copyEl.classList.remove('fading');
      copyEl.classList.add('visible');
      copyState = 'visible';
    }
  } else if (inSlot < 10.4) {
    if (copyState !== 'fading') {
      copyEl.classList.remove('visible');
      copyEl.classList.add('fading');
      copyState = 'fading';
    }
  } else if (copyState !== 'hidden') {
    // Wait until completely dissolved before resetting optical start pose for the next phrase
    copyEl.classList.remove('visible', 'fading');
    copyState = 'hidden';
  }
}

// Initialize saved custom copy if present
customCopy = loadSavedCustomCopy();
syncCopyButtonState();

// ============================================================================
// Photo Memory Upload State & Luxury Modal Interaction
// ============================================================================
const MAX_PHOTOS = 9;
let uploadedItems = []; // Array<{ img, url, name }>

function syncPhotoUI() {
  thumbGrid.innerHTML = '';
  uploadedItems.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'thumb-item';

    const imgEl = document.createElement('img');
    imgEl.src = item.url;
    imgEl.alt = item.name || `回忆照片 ${index + 1}`;
    card.appendChild(imgEl);

    const rmBtn = document.createElement('button');
    rmBtn.type = 'button';
    rmBtn.className = 'thumb-remove';
    rmBtn.title = '移除照片';
    rmBtn.textContent = '×';
    rmBtn.addEventListener('click', () => {
      const [removed] = uploadedItems.splice(index, 1);
      if (removed?.url?.startsWith('blob:')) {
        URL.revokeObjectURL(removed.url);
      }
      syncPhotoUI();
    });
    card.appendChild(rmBtn);
    thumbGrid.appendChild(card);
  });

  const count = uploadedItems.length;
  btnLaunchMemories.disabled = count === 0;
  btnClearPhotos.hidden = !photoMemoriesLayer.hasPhotos() && count === 0;

  if (photoMemoriesLayer.hasPhotos()) {
    btnPhotosLabel.textContent = `照片 (${uploadedItems.length})`;
    btnPhotos.classList.add('active');
  } else {
    btnPhotosLabel.textContent = '上传照片';
    btnPhotos.classList.remove('active');
  }
}

function syncControlsEnabled() {
  const anyModalOpen =
    memoryModal.classList.contains('open') ||
    copyModal.classList.contains('open') ||
    exportModal.classList.contains('open') ||
    gateModal.classList.contains('open');
  controls.enabled = !anyModalOpen;
}

function openMemoryModal() {
  syncPhotoUI();
  memoryModal.classList.add('open');
  memoryModal.setAttribute('aria-hidden', 'false');
  syncControlsEnabled();
}

function closeMemoryModal() {
  memoryModal.classList.remove('open');
  memoryModal.setAttribute('aria-hidden', 'true');
  syncControlsEnabled();
}

async function ingestImageFiles(fileList, autoLaunch = false) {
  const files = Array.from(fileList || []).filter((f) => f.type && f.type.startsWith('image/'));
  if (files.length === 0) return;

  const remaining = Math.max(0, MAX_PHOTOS - uploadedItems.length);
  const toLoad = files.slice(0, remaining);

  const loaded = await Promise.all(
    toLoad.map((file) => loadImageFromFile(file).catch(() => null))
  );

  loaded.forEach((item) => {
    if (item) uploadedItems.push(item);
  });

  syncPhotoUI();

  if (autoLaunch && uploadedItems.length > 0) {
    activateUploadedMemories();
  }
}

function activateUploadedMemories() {
  if (uploadedItems.length === 0) return;
  const images = uploadedItems.map((it) => it.img);
  const memoryData = photoMemoriesLayer.setPhotos(images);
  particleTreeLayer.applyPhotoMemoryInfusion(memoryData);
  closeMemoryModal();
  syncPhotoUI();
  replayChoreography();
}

function clearAllMemories() {
  uploadedItems.forEach((it) => {
    if (it.url?.startsWith('blob:')) URL.revokeObjectURL(it.url);
  });
  uploadedItems = [];
  photoMemoriesLayer.clearPhotos();
  particleTreeLayer.applyPhotoMemoryInfusion(null);
  closeMemoryModal();
  syncPhotoUI();
  replayChoreography();
}

btnPhotos.addEventListener('click', () => {
  requireWechatUnlock('解锁后即可上传照片，体验流沙星树联动特效', openMemoryModal);
});
btnModalClose.addEventListener('click', closeMemoryModal);
memoryModal.addEventListener('click', (e) => {
  if (e.target === memoryModal) closeMemoryModal();
});

photoFileInput.addEventListener('change', (e) => {
  ingestImageFiles(e.target.files, false);
  photoFileInput.value = '';
});

// Modal dropzone drag & drop
['dragenter', 'dragover'].forEach((ev) => {
  uploadDropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    uploadDropzone.classList.add('drag-over');
  });
});

['dragleave', 'drop'].forEach((ev) => {
  uploadDropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    uploadDropzone.classList.remove('drag-over');
  });
});

uploadDropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  e.stopPropagation();
  globalDragDepth = 0;
  globalDropVeil.classList.remove('active');
  uploadDropzone.classList.remove('drag-over');
  if (e.dataTransfer?.files?.length) {
    ingestImageFiles(e.dataTransfer.files, false);
  }
});

// Global window drag & drop — drop photos straight onto the 3D canvas to launch immediately!
let globalDragDepth = 0;
window.addEventListener('dragenter', (e) => {
  if (!e.dataTransfer?.types?.includes('Files')) return;
  e.preventDefault();
  globalDragDepth++;
  if (!memoryModal.classList.contains('open')) {
    globalDropVeil.classList.add('active');
  }
});

window.addEventListener('dragover', (e) => {
  if (!e.dataTransfer?.types?.includes('Files')) return;
  e.preventDefault();
});

window.addEventListener('dragleave', (e) => {
  if (!e.dataTransfer?.types?.includes('Files')) return;
  globalDragDepth = Math.max(0, globalDragDepth - 1);
  if (globalDragDepth === 0) {
    globalDropVeil.classList.remove('active');
  }
});

window.addEventListener('drop', (e) => {
  if (!e.dataTransfer?.files?.length) return;
  e.preventDefault();
  globalDragDepth = 0;
  globalDropVeil.classList.remove('active');
  if (e.target instanceof Node && uploadDropzone.contains(e.target)) return;
  const droppedFiles = Array.from(e.dataTransfer.files);
  const isModalOpen = memoryModal.classList.contains('open');
  requireWechatUnlock('关注公众号解锁后，即可将照片注入星光长成圣诞树', () => {
    ingestImageFiles(droppedFiles, !isModalOpen);
  });
});

// Memory vividness selector
optPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    optPills.forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    const val = Number.parseFloat(pill.dataset.vividness || '0.96');
    photoMemoriesLayer.setVividness(val);
  });
});

btnLaunchMemories.addEventListener('click', activateUploadedMemories);
btnClearPhotos.addEventListener('click', clearAllMemories);

// ============================================================================
// Playback Controls, Keyboard Shortcuts & Optional Deterministic Preview Hooks
// ============================================================================
let startWallTime = performance.now() * 0.001;
let forcedTime = null;
let lastFrameWall = performance.now() * 0.001;
let treeRotationY = 0;

function replayChoreography() {
  forcedTime = null;
  startWallTime = performance.now() * 0.001;
  treeRotationY = 0;
  treeRoot.rotation.y = 0;
  lastInteractionTime = -999;
  resetCameraForOpening();
  lastPhraseSlot = -1;
  applyPhrase(0);
  updateEditorialTypography(0);
}

btnReplay.addEventListener('click', replayChoreography);

btnAspect.addEventListener('click', () => {
  const active = aspectFrameEl.classList.toggle('active');
  btnAspect.classList.toggle('active', active);
});

function togglePureMode() {
  const pure = document.body.classList.toggle('pure-mode');
  btnPure.classList.toggle('active', pure);
}

btnPure.addEventListener('click', togglePureMode);

// ============================================================================
// Custom Bottom Copy Modal Interaction (Live Preview + Persistence)
// ============================================================================
function syncCopyModePills(mode) {
  draftCopyMode = mode === 'breathe' ? 'breathe' : 'steady';
  copyModePills.forEach((p) => {
    p.classList.toggle('active', p.dataset.copyMode === draftCopyMode);
  });
}

function openCopyModal() {
  const seed = customCopy || getActivePhrases()[currentPhraseIndex % getActivePhrases().length];
  inputCopyKicker.value = seed.kicker || '';
  inputCopyTitle.value = seed.title || '';
  inputCopySubtitle.value = seed.subtitle || '';
  syncCopyModePills(customCopy?.mode || 'steady');
  copyModal.classList.add('open');
  copyModal.setAttribute('aria-hidden', 'false');
  syncControlsEnabled();
  setTimeout(() => inputCopyTitle.focus(), 60);
}

function closeCopyModal() {
  copyModal.classList.remove('open');
  copyModal.setAttribute('aria-hidden', 'true');
  syncControlsEnabled();
  applyPhrase(currentPhraseIndex);
}

function applyLiveCopyPreview() {
  renderCopyFields({
    kicker: inputCopyKicker.value,
    title: inputCopyTitle.value,
    subtitle: inputCopySubtitle.value,
  });
}

btnCopy.addEventListener('click', () => {
  requireWechatUnlock('解锁后即可自定义底部仪式文案与专属落款', openCopyModal);
});
btnCopyModalClose.addEventListener('click', closeCopyModal);

let copyBackdropPointerDown = false;
copyModal.addEventListener('pointerdown', (e) => {
  copyBackdropPointerDown = e.target === copyModal;
});
copyModal.addEventListener('click', (e) => {
  if (e.target === copyModal && copyBackdropPointerDown) {
    closeCopyModal();
  }
  copyBackdropPointerDown = false;
});

[inputCopyKicker, inputCopyTitle, inputCopySubtitle].forEach((input) => {
  input.addEventListener('input', applyLiveCopyPreview);
  // Guarantee clicking/tapping back into any input always restores caret cleanly
  input.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (document.activeElement !== input) {
      input.focus();
    }
  });
});

copyModePills.forEach((pill) => {
  pill.addEventListener('click', () => {
    syncCopyModePills(pill.dataset.copyMode || 'steady');
  });
});

presetChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    inputCopyKicker.value = chip.dataset.kicker || '';
    inputCopyTitle.value = chip.dataset.title || '';
    inputCopySubtitle.value = chip.dataset.subtitle || '';
    applyLiveCopyPreview();
  });
});

copyForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const kicker = inputCopyKicker.value.trim();
  const title = inputCopyTitle.value.trim();
  const subtitle = inputCopySubtitle.value.trim();

  // Always save user's exact fields — including completely empty ("无文字")!
  customCopy = { kicker, title, subtitle, mode: draftCopyMode };
  saveCustomCopyToStorage(customCopy);

  lastPhraseSlot = -1;
  syncCopyButtonState();
  applyPhrase(0);
  closeCopyModal();
});

btnResetCopy.addEventListener('click', () => {
  customCopy = null;
  saveCustomCopyToStorage(null);
  lastPhraseSlot = -1;
  syncCopyButtonState();
  applyPhrase(0);
  closeCopyModal();
});

// ============================================================================
// High-Definition MP4 Export Studio Controller
// ============================================================================
let isExporting = false;
let activeExportController = null;
const exportConfig = {
  width: 1080,
  height: 1920,
  tag: '9x16',
  fps: 30,
  extraShowcaseSec: 7,
};

function computeExportDurationSec(extraSec = exportConfig.extraShowcaseSec) {
  if (photoMemoriesLayer.hasPhotos()) {
    const { convergeEndTime } = photoMemoriesLayer.getTimingInfo();
    // After sequential photo convergence ends (tc = 5.1s), ribbons + star + copy start need ~3.1s, plus showcase
    return Math.ceil(convergeEndTime + 3.1 + extraSec);
  }
  return Math.ceil(8.2 + extraSec);
}

function syncExportModalSummary() {
  const dShort = computeExportDurationSec(4);
  const dMid = computeExportDurationSec(7);
  const dLong = computeExportDurationSec(13);

  pillDurShort.textContent = `紧凑 (${dShort}s)`;
  pillDurMid.textContent = `标准 (${dMid}s)`;
  pillDurLong.textContent = `加长 (${dLong}s)`;

  const totalSec = computeExportDurationSec();
  exportSummaryEl.textContent = `将导出 ${exportConfig.width}×${exportConfig.height} · ${exportConfig.fps} FPS · 共 ${totalSec} 秒高清 MP4`;
}

function openExportModal() {
  exportErrorEl.hidden = true;
  exportErrorEl.textContent = '';
  syncExportModalSummary();
  exportModal.classList.add('open');
  exportModal.setAttribute('aria-hidden', 'false');
  syncControlsEnabled();
}

function closeExportModal() {
  if (isExporting) return;
  exportModal.classList.remove('open');
  exportModal.setAttribute('aria-hidden', 'true');
  syncControlsEnabled();
}

exportAspectPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    if (isExporting) return;
    exportAspectPills.forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    exportConfig.width = Number.parseInt(pill.dataset.w || '1080', 10);
    exportConfig.height = Number.parseInt(pill.dataset.h || '1920', 10);
    exportConfig.tag = pill.dataset.tag || '9x16';
    syncExportModalSummary();
  });
});

exportFpsPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    if (isExporting) return;
    exportFpsPills.forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    exportConfig.fps = Number.parseInt(pill.dataset.fps || '30', 10);
    syncExportModalSummary();
  });
});

exportDurPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    if (isExporting) return;
    exportDurPills.forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    exportConfig.extraShowcaseSec = Number.parseInt(pill.dataset.extra || '7', 10);
    syncExportModalSummary();
  });
});

function renderDeterministicFrame(t, dt) {
  const state = evaluateChoreography(t);
  const targetRotSpeed = photoMemoriesLayer.hasPhotos() ? 0.095 : 0.14;
  treeRoot.rotation.y = Math.max(0, state.tc - 2.0) * targetRotSpeed;

  bloomPass.strength = 0.6 + state.starFlash * 0.55 + Math.sin(t * 1.15) * 0.04 * state.showcase;

  // Deterministic silky camera path (no pointer jitter, instant exact curve sampling)
  const tc = state.tc;
  const baseDist = getBaseCameraDistance();
  const dollyIn = smootherstep(0.0, 5.6, tc);
  const starSettle = smootherstep(6.8, 8.4, tc);
  const breathR = Math.sin(t * 0.55) * 0.36 * state.showcase;
  const dist = baseDist * (1.2 - 0.19 * dollyIn - 0.015 * starSettle) + breathR;

  const openOrbit = Math.sin(tc * 0.24) * 0.14 * (1.0 - state.showcase * 0.45) * state.treeAssemble;
  const showcaseOrbit = Math.sin((tc - 8.0) * 0.19) * 0.18 * state.showcase;
  const azim = openOrbit + showcaseOrbit;

  const liftForStar = smootherstep(4.8, 7.3, tc) * 0.5 - smootherstep(7.8, 9.5, tc) * 0.28;
  const breathY = Math.sin(t * 0.72) * 0.2 * state.showcase;
  const targetCamY = 0.1 + liftForStar + breathY;

  camera.position.set(Math.sin(azim) * dist, targetCamY, Math.cos(azim) * dist);
  controls.target.set(
    0,
    -0.18 + smootherstep(5.0, 7.2, tc) * 0.34 - smootherstep(8.0, 9.6, tc) * 0.18,
    0
  );
  camera.lookAt(controls.target);

  backgroundLayer.update(t, state, camera);
  particleTreeLayer.update(t, state);
  photoMemoriesLayer.update(t, state, camera);
  goldenRibbonsLayer.update(t, state);
  decorationsLayer.update(t, state, camera);
  snowLayer.update(t, state);

  composer.render();
  return state;
}

async function runMp4Export(overrides = null) {
  if (isExporting) return null;

  const width = overrides?.width ?? exportConfig.width;
  const height = overrides?.height ?? exportConfig.height;
  const fps = overrides?.fps ?? exportConfig.fps;
  const tag = overrides?.tag ?? exportConfig.tag;
  const durationSec = overrides?.durationSec ?? computeExportDurationSec();
  const skipDownload = Boolean(overrides?.skipDownload);

  isExporting = true;
  activeExportController = new AbortController();

  exportErrorEl.hidden = true;
  exportSettingsEl.style.opacity = '0.45';
  exportSettingsEl.style.pointerEvents = 'none';
  exportProgressBox.hidden = false;
  exportFillEl.style.width = '0%';
  exportPctEl.textContent = '0%';
  exportPhaseEl.textContent = '正在准备高清逐帧渲染...';
  exportSubEl.textContent = '逐帧精准渲染中，请勿关闭当前标签页';
  btnStartExport.disabled = true;
  btnCancelExport.hidden = false;
  btnExportModalClose.style.visibility = 'hidden';

  // Save current live viewport & camera state so we restore seamlessly afterwards
  const prevWidth = window.innerWidth;
  const prevHeight = window.innerHeight;
  const prevPr = getPixelRatio();
  const prevCamPos = camera.position.clone();
  const prevTarget = controls.target.clone();
  const prevRotY = treeRoot.rotation.y;

  try {
    // Configure Three.js offscreen buffer to exact export resolution (without shifting CSS layout!)
    const exportPointPr = Math.min(2.0, Math.max(1.25, height / 920));
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloomPass.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    particleTreeLayer.setPixelRatio(exportPointPr);
    goldenRibbonsLayer.setPixelRatio(exportPointPr);
    decorationsLayer.setPixelRatio(exportPointPr);
    snowLayer.setPixelRatio(exportPointPr);

    const result = await exportAnimationToMp4({
      width,
      height,
      fps,
      durationSec,
      renderAtTime: renderDeterministicFrame,
      getCopyConfig: () => ({
        customCopy,
        phrases: getActivePhrases(),
      }),
      webglCanvas: renderer.domElement,
      signal: activeExportController.signal,
      onProgress: ({ frame, totalFrames, percent, phase, etaSec }) => {
        exportFillEl.style.width = `${percent}%`;
        exportPctEl.textContent = `${percent}%`;
        exportPhaseEl.textContent = phase;
        const etaStr = etaSec > 1 ? ` · 预计剩余约 ${Math.ceil(etaSec)} 秒` : '';
        exportSubEl.textContent = `已渲染 ${frame} / ${totalFrames} 帧${etaStr}`;
      },
    });

    exportFillEl.style.width = '100%';
    exportPctEl.textContent = '100%';
    exportPhaseEl.textContent = '导出完成，已开始下载！';
    exportSubEl.textContent = `文件大小 ${(result.blob.size / (1024 * 1024)).toFixed(2)} MB`;

    if (!skipDownload) {
      const stamp = new Date().toISOString().slice(0, 10);
      triggerVideoDownload(result.blob, `Lumiere-dOr-Christmas-Tree-${tag}-${stamp}.${result.ext}`);
    }

    return result;
  } catch (err) {
    if (err?.name !== 'AbortError') {
      exportErrorEl.textContent = err?.message || '导出视频时遇到错误，请稍后重试或切换 30 FPS。';
      exportErrorEl.hidden = false;
    }
    return null;
  } finally {
    // Restore live interactive viewport cleanly
    camera.aspect = prevWidth / Math.max(1, prevHeight);
    camera.updateProjectionMatrix();
    camera.position.copy(prevCamPos);
    controls.target.copy(prevTarget);
    treeRoot.rotation.y = prevRotY;
    controls.update();

    renderer.setPixelRatio(prevPr);
    renderer.setSize(prevWidth, prevHeight, false);
    composer.setSize(prevWidth, prevHeight);
    bloomPass.setSize(prevWidth, prevHeight);

    particleTreeLayer.setPixelRatio(prevPr);
    goldenRibbonsLayer.setPixelRatio(prevPr);
    decorationsLayer.setPixelRatio(prevPr);
    snowLayer.setPixelRatio(prevPr);

    isExporting = false;
    activeExportController = null;
    exportSettingsEl.style.opacity = '1';
    exportSettingsEl.style.pointerEvents = 'auto';
    btnStartExport.disabled = false;
    btnCancelExport.hidden = true;
    btnExportModalClose.style.visibility = 'visible';
    lastFrameWall = performance.now() * 0.001;
  }
}

btnExport.addEventListener('click', () => {
  requireWechatUnlock('解锁后即可一键导出 9:16 / 16:9 高清 H.264 MP4 视频', openExportModal);
});
btnExportModalClose.addEventListener('click', closeExportModal);
exportModal.addEventListener('click', (e) => {
  if (e.target === exportModal) closeExportModal();
});
btnStartExport.addEventListener('click', () => {
  runMp4Export();
});
btnCancelExport.addEventListener('click', () => {
  if (activeExportController) {
    activeExportController.abort();
  }
});

// ============================================================================
// WeChat Official Account Keyword-Code Access Gate Controller
// ============================================================================
let pendingGateAction = null;

function initWechatGateUI() {
  gateAccountNameEl.textContent = `「${WECHAT_GATE_CONFIG.accountName}」`;
  gateReplyKeywordEl.textContent = WECHAT_GATE_CONFIG.replyKeyword;
  gateQrImg.src = WECHAT_GATE_CONFIG.qrCodeUrl;

  const showPlaceholder = () => {
    gateQrImg.hidden = true;
    gateQrPlaceholder.hidden = false;
  };
  const showQrImg = () => {
    gateQrImg.hidden = false;
    gateQrPlaceholder.hidden = true;
  };

  gateQrImg.addEventListener('error', showPlaceholder);
  gateQrImg.addEventListener('load', () => {
    if (gateQrImg.naturalWidth > 0) showQrImg();
    else showPlaceholder();
  });
  if (gateQrImg.complete && gateQrImg.naturalWidth === 0) {
    showPlaceholder();
  }
}

initWechatGateUI();

function openGateModal(contextDesc, onUnlocked) {
  pendingGateAction = typeof onUnlocked === 'function' ? onUnlocked : null;
  if (contextDesc) {
    gateContextDescEl.textContent = contextDesc;
  }
  gateErrorEl.hidden = true;
  gateErrorEl.textContent = '';
  inputGateCode.value = '';
  inputGateCode.classList.remove('shake');
  gateModal.classList.add('open');
  gateModal.setAttribute('aria-hidden', 'false');
  syncControlsEnabled();
  setTimeout(() => inputGateCode.focus(), 60);
}

function closeGateModal(clearPending = true) {
  gateModal.classList.remove('open');
  gateModal.setAttribute('aria-hidden', 'true');
  if (clearPending) pendingGateAction = null;
  syncControlsEnabled();
}

function requireWechatUnlock(contextDesc, onUnlocked) {
  if (isGateUnlocked()) {
    onUnlocked();
    return;
  }
  openGateModal(contextDesc, onUnlocked);
}

btnGateModalClose.addEventListener('click', () => closeGateModal(true));

let gateBackdropPointerDown = false;
gateModal.addEventListener('pointerdown', (e) => {
  gateBackdropPointerDown = e.target === gateModal;
});
gateModal.addEventListener('click', (e) => {
  if (e.target === gateModal && gateBackdropPointerDown) {
    closeGateModal(true);
  }
  gateBackdropPointerDown = false;
});

inputGateCode.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  if (document.activeElement !== inputGateCode) {
    inputGateCode.focus();
  }
});

gateForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const code = inputGateCode.value.trim();
  if (!code) {
    gateErrorEl.textContent = `请先关注公众号回复「${WECHAT_GATE_CONFIG.replyKeyword}」获取解锁口令`;
    gateErrorEl.hidden = false;
    inputGateCode.classList.remove('shake');
    void inputGateCode.offsetWidth;
    inputGateCode.classList.add('shake');
    inputGateCode.focus();
    return;
  }

  if (verifyAndStoreGateCode(code)) {
    const nextAction = pendingGateAction;
    pendingGateAction = null;
    closeGateModal(false);
    if (nextAction) {
      nextAction();
    }
  } else {
    gateErrorEl.textContent = `口令不正确，请在公众号「${WECHAT_GATE_CONFIG.accountName}」回复「${WECHAT_GATE_CONFIG.replyKeyword}」核对最新口令`;
    gateErrorEl.hidden = false;
    inputGateCode.classList.remove('shake');
    void inputGateCode.offsetWidth;
    inputGateCode.classList.add('shake');
    inputGateCode.focus();
    inputGateCode.select();
  }
});

window.__testExportMp4 = (opts) => runMp4Export({ ...opts, skipDownload: true });

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (gateModal.classList.contains('open')) {
      closeGateModal(true);
      return;
    }
    if (exportModal.classList.contains('open')) {
      closeExportModal();
      return;
    }
    if (copyModal.classList.contains('open')) {
      closeCopyModal();
      return;
    }
    if (memoryModal.classList.contains('open')) {
      closeMemoryModal();
      return;
    }
    if (document.body.classList.contains('pure-mode')) {
      togglePureMode();
      return;
    }
  }
  if (
    memoryModal.classList.contains('open') ||
    copyModal.classList.contains('open') ||
    exportModal.classList.contains('open') ||
    gateModal.classList.contains('open') ||
    (e.target instanceof Element && e.target.closest('input, textarea'))
  ) {
    return;
  }

  if (e.key === 'h' || e.key === 'H') {
    togglePureMode();
  } else if (e.key === 'r' || e.key === 'R') {
    replayChoreography();
  } else if (e.key === 'v' || e.key === 'V') {
    const active = aspectFrameEl.classList.toggle('active');
    btnAspect.classList.toggle('active', active);
  } else if (e.key === 'p' || e.key === 'P') {
    requireWechatUnlock('解锁后即可上传照片，体验流沙星树联动特效', openMemoryModal);
  } else if (e.key === 't' || e.key === 'T') {
    requireWechatUnlock('解锁后即可自定义底部仪式文案与专属落款', openCopyModal);
  } else if (e.key === 'e' || e.key === 'E') {
    requireWechatUnlock('解锁后即可一键导出 9:16 / 16:9 高清 H.264 MP4 视频', openExportModal);
  }
});

/**
 * Generates procedural painterly test photographs ONLY when `?demoPhotos=1` is passed in URL
 * for automated visual verification of the photo-shatter-to-tree pipeline.
 */
function createProceduralDemoPhotos() {
  // 4 distinct recognizable pictorial scenes (Night Crescent Moon & Mountains, Warm Portrait Silhouette,
  // Parisian Arch Lights, Ruby Rose Bouquet) ONLY for ?demoPhotos=1 verification
  const scenes = [
    // 1. Warm Golden-Ruby Portrait & Heart Bokeh
    (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 512, 512);
      g.addColorStop(0, '#4a1020');
      g.addColorStop(0.5, '#c44b4f');
      g.addColorStop(1, '#f7c873');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
      // Warm sunset halo behind figure
      const rg = ctx.createRadialGradient(256, 210, 20, 256, 210, 210);
      rg.addColorStop(0, '#fff4cc');
      rg.addColorStop(0.45, 'rgba(255, 192, 118, 0.7)');
      rg.addColorStop(1, 'rgba(180, 45, 58, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, 512, 512);
      // Clear couple / portrait silhouette in foreground
      ctx.fillStyle = '#1b0910';
      ctx.beginPath();
      ctx.arc(215, 205, 48, 0, Math.PI * 2);
      ctx.arc(298, 222, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(215, 365, 86, 128, 0, Math.PI, 0, false);
      ctx.ellipse(302, 375, 78, 118, 0, Math.PI, 0, false);
      ctx.fill();
      // Crisp floating starlight bokeh
      ctx.fillStyle = 'rgba(255, 246, 214, 0.9)';
      [[90, 95, 12], [418, 108, 16], [125, 330, 9], [405, 290, 11]].forEach(([x, y, r]) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    },
    // 2. Sapphire Winter Night, Glowing Crescent Moon & Snow Peaks
    (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, '#071b3b');
      g.addColorStop(0.55, '#1d568c');
      g.addColorStop(1, '#79c2d0');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
      // Bright crescent moon
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(340, 140, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f3361';
      ctx.beginPath();
      ctx.arc(362, 126, 52, 0, Math.PI * 2);
      ctx.fill();
      // Snow mountains
      ctx.fillStyle = '#e7f4ff';
      ctx.beginPath();
      ctx.moveTo(0, 440);
      ctx.lineTo(155, 225);
      ctx.lineTo(290, 385);
      ctx.lineTo(395, 255);
      ctx.lineTo(512, 420);
      ctx.lineTo(512, 512);
      ctx.lineTo(0, 512);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#102a4c';
      ctx.beginPath();
      ctx.moveTo(0, 512);
      ctx.lineTo(155, 295);
      ctx.lineTo(260, 445);
      ctx.lineTo(395, 315);
      ctx.lineTo(512, 470);
      ctx.lineTo(512, 512);
      ctx.closePath();
      ctx.fill();
    },
    // 3. Parisian Eiffel / Golden Arch Twilight
    (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 512, 512);
      g.addColorStop(0, '#2a1242');
      g.addColorStop(0.55, '#9e3e6f');
      g.addColorStop(1, '#f8b976');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(256, 280, 125, 0, Math.PI * 2);
      ctx.fill();
      // Golden Eiffel-like spire silhouette
      ctx.fillStyle = '#1b0d26';
      ctx.beginPath();
      ctx.moveTo(256, 75);
      ctx.lineTo(355, 470);
      ctx.lineTo(302, 470);
      ctx.arc(256, 470, 46, 0, Math.PI, true);
      ctx.lineTo(157, 470);
      ctx.closePath();
      ctx.fill();
    },
    // 4. Emerald Forest & Golden Sunburst
    (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 512, 512);
      g.addColorStop(0, '#093829');
      g.addColorStop(0.5, '#2b8a64');
      g.addColorStop(1, '#f5d98c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#fff5cc';
      ctx.beginPath();
      ctx.arc(256, 220, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff5cc';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(256, 220, 112, 0, Math.PI * 2);
      ctx.stroke();
    },
  ];

  return scenes.map((paint, idx) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    paint(ctx);
    return { img: c, url: c.toDataURL('image/png'), name: `demo-${idx + 1}.png` };
  });
}

// URL query hooks for inspection
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get('demoPhotos') === '1') {
  uploadedItems = createProceduralDemoPhotos();
  const images = uploadedItems.map((it) => it.img);
  const memData = photoMemoriesLayer.setPhotos(images);
  particleTreeLayer.applyPhotoMemoryInfusion(memData);
  if (urlParams.has('vivid')) {
    photoMemoriesLayer.setVividness(Number.parseFloat(urlParams.get('vivid')) || 0.72);
  }
  syncPhotoUI();
}
if (urlParams.has('t')) {
  const parsed = Number.parseFloat(urlParams.get('t'));
  if (!Number.isNaN(parsed) && parsed >= 0) {
    forcedTime = parsed;
  }
}
if (urlParams.get('pure') === '1') {
  document.body.classList.add('pure-mode');
}

window.__setDemoTime = (seconds) => {
  forcedTime = seconds;
};

// ============================================================================
// Resize Handling
// ============================================================================
window.addEventListener('resize', () => {
  if (isExporting) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const pr = getPixelRatio();

  camera.aspect = width / Math.max(1, height);
  camera.updateProjectionMatrix();

  renderer.setPixelRatio(pr);
  renderer.setSize(width, height);
  composer.setSize(width, height);
  bloomPass.setSize(width, height);

  particleTreeLayer.setPixelRatio(pr);
  goldenRibbonsLayer.setPixelRatio(pr);
  decorationsLayer.setPixelRatio(pr);
  snowLayer.setPixelRatio(pr);
});

// ============================================================================
// Main Render Loop
// ============================================================================
function updateCameraChoreography(elapsed, dt, state) {
  const tc = state.tc;
  const nowSec = performance.now() * 0.001;
  const idleSinceInteract = nowSec - lastInteractionTime;

  pointer.smoothX += (pointer.x - pointer.smoothX) * Math.min(1, dt * 2.5);
  pointer.smoothY += (pointer.y - pointer.smoothY) * Math.min(1, dt * 2.5);

  if (!userInteracting && idleSinceInteract > 4.5) {
    const baseDist = getBaseCameraDistance();

    const dollyIn = smootherstep(0.0, 5.6, tc);
    const starSettle = smootherstep(6.8, 8.4, tc);
    const breathR = Math.sin(elapsed * 0.55) * 0.36 * state.showcase;
    const dist = baseDist * (1.2 - 0.19 * dollyIn - 0.015 * starSettle) + breathR;

    const openOrbit = Math.sin(tc * 0.24) * 0.14 * (1.0 - state.showcase * 0.45) * state.treeAssemble;
    const showcaseOrbit = Math.sin((tc - 8.0) * 0.19) * 0.18 * state.showcase;
    const azim = openOrbit + showcaseOrbit + pointer.smoothX * 0.12 * state.showcase;

    const liftForStar = smootherstep(4.8, 7.3, tc) * 0.5 - smootherstep(7.8, 9.5, tc) * 0.28;
    const breathY = Math.sin(elapsed * 0.72) * 0.2 * state.showcase;
    const targetCamY = 0.1 + liftForStar + breathY - pointer.smoothY * 0.26 * state.showcase;

    const desiredPos = new THREE.Vector3(
      Math.sin(azim) * dist,
      targetCamY,
      Math.cos(azim) * dist
    );

    const desiredTarget = new THREE.Vector3(
      0,
      -0.18 + smootherstep(5.0, 7.2, tc) * 0.34 - smootherstep(8.0, 9.6, tc) * 0.18,
      0
    );

    const lerpRate = forcedTime !== null ? 1.0 : Math.min(1, dt * 2.4);
    camera.position.lerp(desiredPos, lerpRate);
    controls.target.lerp(desiredTarget, lerpRate);
  }

  controls.update();
}

function animate() {
  requestAnimationFrame(animate);
  if (isExporting) return;

  const nowWall = performance.now() * 0.001;
  const dt = Math.min(0.05, Math.max(0.001, nowWall - lastFrameWall));
  lastFrameWall = nowWall;

  const elapsed = forcedTime !== null ? forcedTime : nowWall - startWallTime;
  const state = evaluateChoreography(elapsed);

  // Keep treeRoot steady during photo hold & shatter, then glide into serene rotation
  const targetRotSpeed = photoMemoriesLayer.hasPhotos() ? 0.095 : 0.14;
  if (forcedTime !== null) {
    treeRotationY = Math.max(0, state.tc - 2.0) * targetRotSpeed;
  } else {
    const rotSpeed = targetRotSpeed * state.treeAssemble;
    treeRotationY += dt * rotSpeed;
  }
  treeRoot.rotation.y = treeRotationY;

  bloomPass.strength = 0.6 + state.starFlash * 0.55 + Math.sin(elapsed * 1.15) * 0.04 * state.showcase;

  updateCameraChoreography(elapsed, dt, state);

  backgroundLayer.update(elapsed, state, camera);
  particleTreeLayer.update(elapsed, state);
  photoMemoriesLayer.update(elapsed, state, camera);
  goldenRibbonsLayer.update(elapsed, state);
  decorationsLayer.update(elapsed, state, camera);
  snowLayer.update(elapsed, state);

  updateEditorialTypography(state.tc);

  composer.render();
}

applyPhrase(0);
animate();
