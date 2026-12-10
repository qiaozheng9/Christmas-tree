import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function easeOutExpo(t) {
  const c = clamp01(t);
  return c >= 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

function easeOutCubic(t) {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Draws centered text with explicit luxury letter-spacing (100% consistent across all browsers).
 */
function drawTrackedText(ctx, text, cx, y, trackingPx) {
  if (!text) return;
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + Math.max(0, chars.length - 1) * trackingPx;

  let cursorX = cx - totalWidth * 0.5;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursorX, y);
    cursorX += widths[i] + trackingPx;
  }
}

/**
 * Evaluates which copy phrase & staggered opacity/tracking values apply at tree-choreography time `tc`.
 */
function evaluateCanvasTypography(tc, { customCopy, phrases }) {
  const copyStart = 8.1;
  if (tc < copyStart) {
    return null;
  }

  let activePhrase;
  let inSlot;
  let isSteady = false;

  if (customCopy) {
    activePhrase = customCopy;
    if (customCopy.mode === 'steady') {
      isSteady = true;
      inSlot = tc - copyStart;
    } else {
      const cycle = 11.2;
      inSlot = (tc - copyStart) % cycle;
    }
  } else {
    const cycle = 11.2;
    const elapsedCopy = tc - copyStart;
    const slot = Math.floor(elapsedCopy / cycle);
    inSlot = elapsedCopy - slot * cycle;
    activePhrase = phrases[slot % phrases.length];
  }

  if (!isSteady && inSlot >= 10.4) {
    return null; // Clean dark rest pause between phrases
  }

  // Compute staggered entrance & reverse-staggered dissolve for each element
  function elementProgress(enterDelay, enterDur, exitStart, exitDur) {
    const enterP = easeOutExpo((inSlot - enterDelay) / enterDur);
    if (isSteady) {
      return { alpha: enterP, focus: enterP, exit: 0 };
    }
    const exitP = clamp01((inSlot - exitStart) / exitDur);
    const exitEase = easeOutCubic(exitP);
    return {
      alpha: enterP * (1 - exitEase),
      focus: enterP,
      exit: exitEase,
    };
  }

  return {
    phrase: activePhrase,
    inSlot,
    kicker: elementProgress(0.14, 1.9, 8.24, 1.6),
    title: elementProgress(0.28, 2.3, 8.14, 1.9),
    ornament: elementProgress(0.42, 1.9, 8.28, 1.5),
    subtitle: elementProgress(0.62, 2.1, 8.0, 1.6),
  };
}

/**
 * Draws the subtle luxury cinema vignette + bottom editorial typography onto the 2D export canvas.
 */
function drawCinemaOverlay(ctx, w, h, elapsed, state, copyConfig) {
  // 1. Subtle radial & vertical obsidian-emerald vignette matching .cinema-vignette
  ctx.save();
  const maxR = Math.hypot(w * 0.5, h * 0.5);
  const radGrad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.48,
    maxR * 0.36,
    w * 0.5,
    h * 0.48,
    maxR * 1.05
  );
  radGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  radGrad.addColorStop(0.66, 'rgba(1, 6, 4, 0.34)');
  radGrad.addColorStop(1, 'rgba(0, 2, 1, 0.78)');
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, w, h);

  const vertGrad = ctx.createLinearGradient(0, 0, 0, h);
  vertGrad.addColorStop(0, 'rgba(1, 4, 3, 0.42)');
  vertGrad.addColorStop(0.16, 'rgba(1, 4, 3, 0)');
  vertGrad.addColorStop(0.76, 'rgba(1, 4, 3, 0)');
  vertGrad.addColorStop(1, 'rgba(1, 4, 3, 0.68)');
  ctx.fillStyle = vertGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // 2. Staggered Cinema Bottom Editorial Typography
  const typo = evaluateCanvasTypography(state.tc, copyConfig);
  if (!typo) return;

  const { phrase, kicker, title, ornament, subtitle } = typo;
  const cx = w * 0.5;
  const minDim = Math.min(w, h);
  const scale = minDim / 1080;

  const hasKicker = Boolean(phrase.kicker && phrase.kicker.trim());
  const hasTitle = Boolean(phrase.title && phrase.title.trim());
  const hasSubtitle = Boolean(phrase.subtitle && phrase.subtitle.trim());
  if (!hasKicker && !hasTitle && !hasSubtitle) return;

  // Responsive typography sizes scaled cleanly to 1080p export canvas
  const titleFontSize = Math.round((w < h ? 40 : 48) * scale);
  const kickerFontSize = Math.round(15 * scale);
  const subtitleFontSize = Math.round((w < h ? 20 : 21) * scale);

  const serifEn = '"Cinzel", "Bodoni MT", "Didot", "Georgia", "Songti SC", "STSong", serif';
  const serifZh = '"Songti SC", "Noto Serif SC", "STSong", "SimSun", Georgia, serif';

  // Vertical anchor cleanly above bottom edge
  const bottomPad = Math.round(h * (w < h ? 0.055 : 0.052));
  let cursorY = h - bottomPad;

  // Subtitle (bottom-most)
  let subtitleY = cursorY;
  if (hasSubtitle) {
    subtitleY = cursorY - subtitleFontSize * 0.5;
    cursorY = subtitleY - subtitleFontSize * 0.9;
  }

  // Ornament divider between title and subtitle
  const ornamentY = cursorY - 12 * scale;
  cursorY = ornamentY - 16 * scale;

  // Main Title
  let titleY = cursorY;
  if (hasTitle) {
    titleY = cursorY - titleFontSize * 0.55;
    cursorY = titleY - titleFontSize * 0.78;
  }

  // Kicker
  const kickerY = cursorY - kickerFontSize * 0.6;

  // Draw Kicker
  if (hasKicker && kicker.alpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = kicker.alpha * 0.78;
    ctx.font = `400 ${kickerFontSize}px ${serifEn}`;
    ctx.fillStyle = '#daba70';
    const tracking = kickerFontSize * (0.62 - 0.18 * kicker.focus);
    const dy = (1 - kicker.focus) * 8 * scale - kicker.exit * 6 * scale;
    drawTrackedText(ctx, phrase.kicker.toUpperCase(), cx, kickerY + dy, tracking);
    ctx.restore();
  }

  // Draw Hero Title with Living 24K Gold Foil Sheen Sweep
  if (hasTitle && title.alpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = title.alpha;
    ctx.font = `400 ${titleFontSize}px ${serifEn}`;

    const tracking = titleFontSize * (0.48 - 0.16 * title.focus + 0.08 * title.exit);
    const dy = (1 - title.focus) * 6 * scale - title.exit * 4 * scale;
    const sc = 1.0 + (1 - title.focus) * 0.04 + title.exit * 0.025;

    ctx.translate(cx, titleY + dy);
    ctx.scale(sc, sc);

    // Moving metallic gold sheen across the lettering
    const sweepPhase = ((elapsed * 0.14) % 1.0);
    const gradSpan = w * 0.72;
    const sheenX = gradSpan * (1.1 - sweepPhase * 2.2);
    const goldGrad = ctx.createLinearGradient(
      sheenX - gradSpan * 0.55,
      -titleFontSize * 0.5,
      sheenX + gradSpan * 0.55,
      titleFontSize * 0.5
    );
    goldGrad.addColorStop(0.0, '#c69336');
    goldGrad.addColorStop(0.32, '#ebd088');
    goldGrad.addColorStop(0.5, '#fffdf4');
    goldGrad.addColorStop(0.68, '#f3d586');
    goldGrad.addColorStop(1.0, '#be8b30');

    const breathGlow = 18 + 10 * (0.5 + 0.5 * Math.sin(elapsed * 1.3));
    ctx.shadowColor = 'rgba(235, 192, 92, 0.34)';
    ctx.shadowBlur = breathGlow * scale;
    ctx.fillStyle = goldGrad;

    drawTrackedText(ctx, phrase.title, 0, 0, tracking);
    ctx.restore();
  }

  // Draw Expanding Golden Hairline Ornament (— ✦ —)
  if (ornament.alpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = ornament.alpha * 0.85;
    const halfLine = Math.round((w < h ? 76 : 96) * scale) * (0.2 + 0.8 * ornament.focus) * (1 - 0.65 * ornament.exit);
    const starGap = 16 * scale;

    // Left line
    const leftGrad = ctx.createLinearGradient(cx - starGap - halfLine, ornamentY, cx - starGap, ornamentY);
    leftGrad.addColorStop(0, 'rgba(240, 208, 128, 0)');
    leftGrad.addColorStop(1, 'rgba(240, 208, 128, 0.65)');
    ctx.strokeStyle = leftGrad;
    ctx.lineWidth = Math.max(1, 1.3 * scale);
    ctx.beginPath();
    ctx.moveTo(cx - starGap - halfLine, ornamentY);
    ctx.lineTo(cx - starGap, ornamentY);
    ctx.stroke();

    // Right line
    const rightGrad = ctx.createLinearGradient(cx + starGap, ornamentY, cx + starGap + halfLine, ornamentY);
    rightGrad.addColorStop(0, 'rgba(240, 208, 128, 0.65)');
    rightGrad.addColorStop(1, 'rgba(240, 208, 128, 0)');
    ctx.strokeStyle = rightGrad;
    ctx.beginPath();
    ctx.moveTo(cx + starGap, ornamentY);
    ctx.lineTo(cx + starGap + halfLine, ornamentY);
    ctx.stroke();

    // Center micro-star
    ctx.fillStyle = '#fce8a8';
    ctx.shadowColor = 'rgba(242, 202, 108, 0.8)';
    ctx.shadowBlur = 10 * scale;
    ctx.font = `400 ${Math.round(13 * scale)}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦', cx, ornamentY + 1 * scale);
    ctx.restore();
  }

  // Draw Subtitle
  if (hasSubtitle && subtitle.alpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = subtitle.alpha * 0.82;
    ctx.font = `300 ${subtitleFontSize}px ${serifZh}`;
    ctx.fillStyle = '#eedcb2';
    const tracking = subtitleFontSize * (0.44 - 0.10 * subtitle.focus);
    const dy = (1 - subtitle.focus) * 10 * scale - subtitle.exit * 6 * scale;
    drawTrackedText(ctx, phrase.subtitle, cx, subtitleY + dy, tracking);
    ctx.restore();
  }
}

/**
 * Probes WebCodecs VideoEncoder for the highest-quality supported H.264 (AVC1) configuration.
 */
async function findSupportedH264Config(width, height, fps, bitrate) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }

  const codecs = [
    'avc1.640032', // High Profile L5.0
    'avc1.64002a', // High Profile L4.2
    'avc1.4d002a', // Main Profile L4.2
    'avc1.42002a', // Baseline L4.2
    'avc1.42e01f', // Constrained Baseline L3.1
  ];
  const accelModes = ['prefer-hardware', 'no-preference', 'prefer-software'];

  for (const accel of accelModes) {
    for (const codec of codecs) {
      const cfg = {
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        hardwareAcceleration: accel,
        avc: { format: 'avc' },
      };
      try {
        const res = await VideoEncoder.isConfigSupported(cfg);
        if (res && res.supported) {
          return res.config || cfg;
        }
      } catch {
        // Try next profile
      }
    }
  }

  return null;
}

/**
 * Fallback exporter using MediaRecorder (prefers native MP4 H.264 if supported, else WebM).
 */
async function exportViaMediaRecorder({
  width,
  height,
  fps,
  durationSec,
  renderAtTime,
  getCopyConfig,
  webglCanvas,
  onProgress,
  signal,
}) {
  const mimeCandidates = [
    { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];

  const chosen = mimeCandidates.find(
    (c) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)
  );
  if (!chosen) {
    throw new Error('当前浏览器不支持视频导出，请使用最新版 Chrome 或 Edge 浏览器。');
  }

  const compCanvas = document.createElement('canvas');
  compCanvas.width = width;
  compCanvas.height = height;
  const ctx = compCanvas.getContext('2d');

  const stream = compCanvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType: chosen.mime,
    videoBitsPerSecond: 10_000_000,
  });

  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopPromise = new Promise((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(250);

  const totalFrames = Math.ceil(durationSec * fps);
  const frameIntervalMs = 1000 / fps;
  const startWall = performance.now();

  for (let i = 0; i < totalFrames; i++) {
    if (signal?.aborted) {
      recorder.stop();
      throw new DOMException('已取消导出', 'AbortError');
    }

    const t = i / fps;
    const state = renderAtTime(t, 1 / fps);
    ctx.drawImage(webglCanvas, 0, 0, width, height);
    drawCinemaOverlay(ctx, width, height, t, state, getCopyConfig());

    const elapsedWall = (performance.now() - startWall) * 0.001;
    const progress = (i + 1) / totalFrames;
    const etaSec = progress > 0.03 ? (elapsedWall / progress) * (1 - progress) : durationSec;
    onProgress?.({
      frame: i + 1,
      totalFrames,
      percent: Math.round(progress * 100),
      phase: '正在录制封装视频...',
      etaSec,
    });

    const targetMs = (i + 1) * frameIntervalMs;
    const waitMs = Math.max(0, targetMs - (performance.now() - startWall));
    await new Promise((r) => setTimeout(r, waitMs));
  }

  recorder.stop();
  await stopPromise;
  stream.getTracks().forEach((tr) => tr.stop());

  return {
    blob: new Blob(chunks, { type: chosen.mime }),
    ext: chosen.ext,
  };
}

/**
 * Deterministic High-Definition H.264 MP4 Video Exporter.
 * Uses WebCodecs VideoEncoder + mp4-muxer for zero-dropped-frame 1080p MP4 output (even offline via file://!).
 */
export async function exportAnimationToMp4({
  width,
  height,
  fps = 30,
  durationSec = 15,
  renderAtTime,
  getCopyConfig,
  webglCanvas,
  onProgress,
  signal,
}) {
  // Ensure even dimensions required by H.264 YUV420p
  const safeW = width % 2 === 0 ? width : width - 1;
  const safeH = height % 2 === 0 ? height : height - 1;
  const bitrate = fps >= 50 ? 14_000_000 : 10_000_000;

  const encoderConfig = await findSupportedH264Config(safeW, safeH, fps, bitrate);

  if (!encoderConfig) {
    return exportViaMediaRecorder({
      width: safeW,
      height: safeH,
      fps,
      durationSec,
      renderAtTime,
      getCopyConfig,
      webglCanvas,
      onProgress,
      signal,
    });
  }

  const compCanvas = document.createElement('canvas');
  compCanvas.width = safeW;
  compCanvas.height = safeH;
  const ctx = compCanvas.getContext('2d');

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: {
      codec: 'avc',
      width: safeW,
      height: safeH,
    },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encoderError = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encoderError = err;
    },
  });

  encoder.configure(encoderConfig);

  const totalFrames = Math.ceil(durationSec * fps);
  const frameDurationUs = Math.round(1_000_000 / fps);
  const dt = 1 / fps;
  const startWall = performance.now();

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) {
        throw new DOMException('已取消导出', 'AbortError');
      }
      if (encoderError) {
        throw encoderError;
      }

      // Backpressure guard so hardware/software encoder queue never overflows
      while (encoder.encodeQueueSize > 8) {
        if (signal?.aborted) throw new DOMException('已取消导出', 'AbortError');
        await new Promise((r) => setTimeout(r, 12));
      }

      const t = i * dt;
      const state = renderAtTime(t, dt);

      // Composite Three.js WebGL render + luxury cinema vignette + bottom editorial typography
      ctx.drawImage(webglCanvas, 0, 0, safeW, safeH);
      drawCinemaOverlay(ctx, safeW, safeH, t, state, getCopyConfig());

      const frame = new VideoFrame(compCanvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });

      const isKeyFrame = i % (fps * 2) === 0;
      encoder.encode(frame, { keyFrame: isKeyFrame });
      frame.close();

      // Update progress & yield to UI thread cleanly
      if (i % 2 === 0 || i === totalFrames - 1) {
        const elapsedWall = (performance.now() - startWall) * 0.001;
        const ratio = (i + 1) / totalFrames;
        const etaSec = ratio > 0.03 ? (elapsedWall / ratio) * (1 - ratio) : 0;

        let phase = '正在逐帧渲染星光场景...';
        if (state.tc <= 0.1) {
          phase = '正在渲染开场照片快闪...';
        } else if (state.tc < 5.2) {
          phase = '正在渲染粒子汇聚成树...';
        } else if (state.tc < 7.2) {
          phase = '正在渲染鎏金螺旋丝带...';
        } else if (state.tc < 8.4) {
          phase = '正在渲染顶部星芒点亮...';
        } else {
          phase = '正在渲染璀璨展示与文案...';
        }

        onProgress?.({
          frame: i + 1,
          totalFrames,
          percent: Math.min(99, Math.round(ratio * 100)),
          phase,
          etaSec,
        });

        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress?.({
      frame: totalFrames,
      totalFrames,
      percent: 99,
      phase: '正在封装高清 MP4 文件...',
      etaSec: 0,
    });

    await encoder.flush();
    if (encoderError) throw encoderError;
    encoder.close();
    muxer.finalize();

    const buffer = muxer.target.buffer;
    return {
      blob: new Blob([buffer], { type: 'video/mp4' }),
      ext: 'mp4',
    };
  } catch (err) {
    try {
      if (encoder.state !== 'closed') encoder.close();
    } catch {
      // Ignore cleanup error
    }
    throw err;
  }
}

/**
 * Triggers clean browser download of the exported MP4 Blob.
 */
export function triggerVideoDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
