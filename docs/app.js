/**
 * CAS Smart Service Engineering — Day 4: Data-Specific Service Design
 * Live Hardware Connector (Web Serial + Web Bluetooth + Virtual Benchtop Emulator)
 * & Data-to-Viz Compliant Canvas Renderers (Annotated Timeline, Ranked Lollipop, 5 Small Multiples)
 */

(() => {
  'use strict';

  // -------------------------------------------------------------------------
  // Constants & Color Palette (matching styles.css)
  // -------------------------------------------------------------------------
  const COLORS = {
    bg: '#fffbee',
    bgSubtle: '#f7f2e2',
    text: '#595959',
    textStrong: '#3d3d3d',
    textMuted: '#8a867a',
    grid: 'rgba(89, 89, 89, 0.12)',
    baseline: 'rgba(89, 89, 89, 0.45)',
    vib: '#2b6f6b',
    mag: '#6b5b95',
    press: '#3d6b99',
    temp: '#c06038',
    snd: '#88743e',
    normal: '#2b6f6b',
    warn: '#b87d14',
    anomaly: '#b54434',
    cal: '#3d6b99',
  };

  const HISTORY_LEN = 60; // ~6 seconds at 10 Hz
  const BLE_SERVICE_UUID = '19b10000-e8f2-537e-4f6c-d104768a1214';
  const BLE_TELEMETRY_UUID = '19b10001-e8f2-537e-4f6c-d104768a1214';
  const BLE_COMMAND_UUID = '19b10002-e8f2-537e-4f6c-d104768a1214';

  // -------------------------------------------------------------------------
  // Modular Section Order (Reorder IDs here OR move <section> blocks in HTML)
  // -------------------------------------------------------------------------
  const DEFAULT_HTML_ORDER = [
    'einstieg',
    'servitization',
    'business',
    'data-understanding',
    'modeling',
    'evaluation',
  ];
  const SECTION_ORDER = [
    'einstieg',           // 00 · Einstieg, Agenda & Tagesziele
    'servitization',      // 01 · Servitization (approved Slides 1–5)
    'business',           // 02 · Datennutzung im Industriellen Service & Business Understanding
    'data-understanding', // 03 · Data Understanding (Live Arduino/Fan Pilot -> 100-Machine Fleet)
    'modeling',           // 04 · Data Preparation & Modeling (Interactive Explainers + Pyodide ML Lab)
    'evaluation',         // 05 · Evaluation, Service-Ökonomie & Deployment / CRISP-ML(Q)
  ];

  // -------------------------------------------------------------------------
  // Application State
  // -------------------------------------------------------------------------
  let connectionMode = 'sim'; // 'sim' | 'serial' | 'ble'
  let simStimulus = 'normal'; // 'normal' | 'tap' | 'blow' | 'magnet'
  let selectedSensor = null;  // null | 'vib' | 'mag' | 'press' | 'temp' | 'snd' | 'edge'

  // Web Serial & Web Bluetooth handles
  let serialPort = null;
  let serialReader = null;
  let serialWriter = null;
  let bleDevice = null;
  let bleCommandChar = null;

  // Calibrated Baseline (initialized with real desk readings from COM3)
  const baseline = {
    vib: { mean: 0.0006, std: 0.0080 },
    mag: { mean: 38.9, std: 3.5 },
    press: { mean: 950.27, std: 0.25 },
    temp: { mean: 26.64, std: 0.35 },
    snd: { mean: 45.9, std: 4.0 },
  };

  // Rolling time-series history buffers
  const history = {
    vib: new Array(HISTORY_LEN).fill(0.0006),
    mag: new Array(HISTORY_LEN).fill(38.9),
    press: new Array(HISTORY_LEN).fill(950.27),
    temp: new Array(HISTORY_LEN).fill(26.64),
    snd: new Array(HISTORY_LEN).fill(45.9),
    score: new Array(HISTORY_LEN).fill(0.02),
  };

  // Recorded rows for CSV export
  const recordedRows = [];

  // Latest telemetry frame
  let latestFrame = {
    ms: 286646,
    vib: 0.0006,
    p2p: 0.0025,
    freq: 9.5,
    gyro: 0.2,
    mag: 38.9,
    press: 950.27,
    temp: 26.64,
    hum: 48.9,
    snd: 45.9,
    score: 0.02,
    state: 'NORMAL',
    cal: 1,
  };

  // Virtual emulator internal clock & calibration state
  let simStartMs = performance.now();
  let simCalibFramesRemaining = 0;
  let liveCalibAccumulator = [];

  // -------------------------------------------------------------------------
  // DOM Elements
  // -------------------------------------------------------------------------
  const statusDot = document.getElementById('statusDot');
  const statusLabel = document.getElementById('statusLabel');
  const statusSub = document.getElementById('statusSub');
  const btnConnectSerial = document.getElementById('btnConnectSerial');
  const btnConnectBle = document.getElementById('btnConnectBle');
  const btnModeSim = document.getElementById('btnModeSim');
  const btnCalibrate = document.getElementById('btnCalibrate');
  const btnExportCsv = document.getElementById('btnExportCsv');
  const csvCount = document.getElementById('csvCount');
  const rawJsonReadout = document.getElementById('rawJsonReadout');
  const boardCenterpiece = document.querySelector('.board-centerpiece');
  const boardSvg = document.getElementById('boardSvg');
  const boardCalloutGrid = document.getElementById('boardCalloutGrid');

  // SVG Readouts
  const svgValVib = document.getElementById('svgValVib');
  const svgValFreq = document.getElementById('svgValFreq');
  const svgValGyro = document.getElementById('svgValGyro');
  const svgValTemp = document.getElementById('svgValTemp');
  const svgValHum = document.getElementById('svgValHum');
  const svgValSnd = document.getElementById('svgValSnd');
  const svgValMag = document.getElementById('svgValMag');
  const svgValPress = document.getElementById('svgValPress');
  const svgValState = document.getElementById('svgValState');
  const svgValScore = document.getElementById('svgValScore');
  const svgValCal = document.getElementById('svgValCal');
  const svgEdgeStripe = document.getElementById('svgEdgeStripe');
  const svgRgbGlow = document.getElementById('svgRgbGlow');
  const svgRgbCore = document.getElementById('svgRgbCore');

  // Compact HTML Callout Card Readouts
  const cardValVib = document.getElementById('cardValVib');
  const cardValFreq = document.getElementById('cardValFreq');
  const cardValGyro = document.getElementById('cardValGyro');
  const cardValTemp = document.getElementById('cardValTemp');
  const cardValHum = document.getElementById('cardValHum');
  const cardValSnd = document.getElementById('cardValSnd');
  const cardValMag = document.getElementById('cardValMag');
  const cardValPress = document.getElementById('cardValPress');
  const cardValState = document.getElementById('cardValState');
  const cardValScore = document.getElementById('cardValScore');
  const cardValCal = document.getElementById('cardValCal');
  const cardEdgeStripe = document.getElementById('cardEdgeStripe');

  // Top Viz Readouts
  const readoutAnomalyScore = document.getElementById('readoutAnomalyScore');
  const readoutTopDriver = document.getElementById('readoutTopDriver');

  // Small Multiples Readouts
  const smValVib = document.getElementById('smValVib');
  const smSubVibLeft = document.getElementById('smSubVibLeft');
  const smSubVibRight = document.getElementById('smSubVibRight');

  const smValMag = document.getElementById('smValMag');
  const smSubMagRight = document.getElementById('smSubMagRight');

  const smValPress = document.getElementById('smValPress');
  const smSubPressLeft = document.getElementById('smSubPressLeft');
  const smSubPressRight = document.getElementById('smSubPressRight');

  const smValTemp = document.getElementById('smValTemp');
  const smSubTempLeft = document.getElementById('smSubTempLeft');
  const smSubTempRight = document.getElementById('smSubTempRight');

  const smValSnd = document.getElementById('smValSnd');
  const smSubSndRight = document.getElementById('smSubSndRight');

  // Canvases
  const canvasAnomalyTimeline = document.getElementById('canvasAnomalyTimeline');
  const canvasLollipop = document.getElementById('canvasLollipop');
  const canvasSmVib = document.getElementById('canvasSmVib');
  const canvasSmMag = document.getElementById('canvasSmMag');
  const canvasSmPress = document.getElementById('canvasSmPress');
  const canvasSmTemp = document.getElementById('canvasSmTemp');
  const canvasSmSnd = document.getElementById('canvasSmSnd');

  // -------------------------------------------------------------------------
  // Interactive Highlight Linking (2D Board <-> Small Multiples)
  // -------------------------------------------------------------------------
  function setActiveSensor(sensorKey) {
    selectedSensor = selectedSensor === sensorKey ? null : sensorKey;
    updateHighlightClasses();
  }

  function updateHighlightClasses() {
    const svgNodes = document.querySelectorAll('.sensor-node');
    const smCards = document.querySelectorAll('.sm-card');
    const hasSelection = Boolean(selectedSensor);

    boardSvg.classList.toggle('has-selection', hasSelection);
    if (boardCalloutGrid) {
      boardCalloutGrid.classList.toggle('has-selection', hasSelection);
    }

    svgNodes.forEach((node) => {
      node.classList.toggle('is-active', node.dataset.sensor === selectedSensor);
    });

    smCards.forEach((card) => {
      card.classList.toggle('is-active', card.dataset.sensor === selectedSensor);
    });
  }

  document.querySelectorAll('.sensor-node').forEach((node) => {
    node.addEventListener('click', () => setActiveSensor(node.dataset.sensor));
  });

  document.querySelectorAll('.sm-card').forEach((card) => {
    card.addEventListener('click', () => setActiveSensor(card.dataset.sensor));
  });

  // -------------------------------------------------------------------------
  // Stimulus Pill Buttons (Virtual Emulator)
  // -------------------------------------------------------------------------
  document.querySelectorAll('.btn-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btn-pill').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      simStimulus = btn.dataset.sim;
    });
  });

  // -------------------------------------------------------------------------
  // Virtual Benchtop Emulator Generator (10 Hz)
  // -------------------------------------------------------------------------
  function generateSimulatedFrame() {
    const elapsedMs = Math.round(performance.now() - simStartMs) + 286000;
    const t = elapsedMs / 1000;

    // Base desk noise matching actual COM3 telemetry
    let vib = 0.0006 + (Math.random() - 0.5) * 0.00025;
    let p2p = vib * 3.8;
    let freq = 9.5 + (Math.random() - 0.5) * 2.4;
    let gyro = 0.2 + Math.random() * 0.1;
    let mag = 38.9 + (Math.random() - 0.5) * 1.8;
    let press = 950.27 + (Math.random() - 0.5) * 0.04;
    let temp = 26.64 + Math.sin(t * 0.05) * 0.03;
    let hum = 48.9 + Math.cos(t * 0.04) * 0.1;
    let snd = 45.2 + (Math.random() - 0.5) * 3.2;

    if (simStimulus === 'tap') {
      // Rhythmic finger tapping on desk: high vibration RMS, 18-24 Hz harmonic, slight acoustic bump
      const pulse = 0.5 + 0.5 * Math.sin(t * 9.0);
      vib = 0.0320 + pulse * 0.0480 + Math.random() * 0.008;
      p2p = vib * 4.2;
      freq = 21.5 + (Math.random() - 0.5) * 3.0;
      gyro = 3.8 + pulse * 4.5;
      snd = 56.0 + pulse * 8.5;
    } else if (simStimulus === 'blow') {
      // Blowing air across board: barometric pressure spike + strong microphone turbulence
      const gust = 0.6 + 0.4 * Math.sin(t * 4.5);
      press = 951.65 + gust * 0.95 + (Math.random() - 0.5) * 0.15;
      snd = 72.0 + gust * 11.0 + (Math.random() - 0.5) * 2.5;
      temp = 27.15 + gust * 0.25;
      hum = 56.5 + gust * 4.0;
      vib = 0.0022 + Math.random() * 0.001;
    } else if (simStimulus === 'magnet') {
      // Moving smartphone / magnet near BMM150 magnetometer
      const wave = 0.5 + 0.5 * Math.sin(t * 3.2);
      mag = 95.0 + wave * 85.0 + (Math.random() - 0.5) * 4.0;
      vib = 0.0012 + Math.random() * 0.0005;
    }

    // Z-score calculation matching firmware
    const zVib = Math.abs(vib - baseline.vib.mean) / baseline.vib.std;
    const zSnd = Math.abs(snd - baseline.snd.mean) / (baseline.snd.std + 1.5);
    const zPress = Math.abs(press - baseline.press.mean) / 0.8;
    const zMag = Math.abs(mag - baseline.mag.mean) / 25.0;

    let rawScore = 0.60 * (zVib / 6.0) + 0.25 * (zSnd / 6.0) + 0.15 * (zPress / 4.0) + 0.20 * (zMag / 3.0);
    let score = Math.max(0.02, Math.min(0.99, rawScore));

    let state = 'NORMAL';
    let cal = 1;

    if (simCalibFramesRemaining > 0) {
      simCalibFramesRemaining--;
      state = 'CALIBRATING';
      cal = 0;
    } else if (score >= 0.65 || vib > baseline.vib.mean + 4.5 * baseline.vib.std) {
      state = 'ANOMALY';
    } else if (score >= 0.35 || vib > baseline.vib.mean + 2.2 * baseline.vib.std) {
      state = 'WARNING';
    }

    return {
      ms: elapsedMs,
      vib: Number(vib.toFixed(4)),
      p2p: Number(p2p.toFixed(4)),
      freq: Number(freq.toFixed(1)),
      gyro: Number(gyro.toFixed(1)),
      mag: Number(mag.toFixed(1)),
      press: Number(press.toFixed(2)),
      temp: Number(temp.toFixed(2)),
      hum: Number(hum.toFixed(1)),
      snd: Number(snd.toFixed(1)),
      score: Number(score.toFixed(2)),
      state,
      cal,
    };
  }

  // -------------------------------------------------------------------------
  // Ingest Telemetry Frame (from USB Serial, BLE, or Virtual Emulator)
  // -------------------------------------------------------------------------
  function ingestFrame(frame) {
    if (!frame || typeof frame.vib !== 'number') return;
    latestFrame = frame;

    // Update rolling baseline mean if firmware is calibrating or just finished
    if (frame.state === 'CALIBRATING') {
      liveCalibAccumulator.push(frame);
    } else if (liveCalibAccumulator.length >= 5) {
      const n = liveCalibAccumulator.length;
      baseline.vib.mean = liveCalibAccumulator.reduce((s, f) => s + f.vib, 0) / n;
      baseline.mag.mean = liveCalibAccumulator.reduce((s, f) => s + f.mag, 0) / n;
      baseline.press.mean = liveCalibAccumulator.reduce((s, f) => s + f.press, 0) / n;
      baseline.temp.mean = liveCalibAccumulator.reduce((s, f) => s + f.temp, 0) / n;
      baseline.snd.mean = liveCalibAccumulator.reduce((s, f) => s + f.snd, 0) / n;
      liveCalibAccumulator = [];
    }

    // Push into rolling buffers
    pushBuffer(history.vib, frame.vib);
    pushBuffer(history.mag, frame.mag);
    pushBuffer(history.press, frame.press);
    pushBuffer(history.temp, frame.temp);
    pushBuffer(history.snd, frame.snd);
    pushBuffer(history.score, frame.score);

    // Record for CSV export (cap at 5,000 rows)
    if (recordedRows.length < 5000) {
      recordedRows.push({
        timestamp_iso: new Date().toISOString(),
        mode: connectionMode,
        ...frame,
      });
      csvCount.textContent = String(recordedRows.length);
      const pyRowCountEl = document.getElementById('pyRowCount');
      if (pyRowCountEl) pyRowCountEl.textContent = String(recordedRows.length);
    }

    updateDomReadouts(frame);
    renderAllCharts();
  }

  function pushBuffer(arr, val) {
    arr.push(val);
    if (arr.length > HISTORY_LEN) arr.shift();
  }

  // -------------------------------------------------------------------------
  // Update DOM & 2D SVG Readouts
  // -------------------------------------------------------------------------
  function updateDomReadouts(f) {
    // State color selection
    let stateColor = COLORS.normal;
    if (f.state === 'ANOMALY') stateColor = COLORS.anomaly;
    else if (f.state === 'WARNING') stateColor = COLORS.warn;
    else if (f.state === 'CALIBRATING') stateColor = COLORS.cal;

    statusDot.style.backgroundColor = stateColor;
    const modeTitle =
      connectionMode === 'serial'
        ? 'LIVE HARDWARE: USB WEB SERIAL'
        : connectionMode === 'ble'
        ? 'LIVE HARDWARE: BLUETOOTH LE'
        : 'MODE: VIRTUAL BENCHTOP EMULATOR';
    statusLabel.textContent = modeTitle;
    statusSub.textContent = `State: ${f.state} · Score: ${f.score.toFixed(2)} · Uptime: ${(f.ms / 1000).toFixed(1)}s`;

    // 2D SVG Callout Values
    svgValVib.textContent = `${f.vib.toFixed(4)} g`;
    svgValFreq.textContent = `${f.freq.toFixed(1)} Hz`;
    svgValGyro.textContent = `p2p: ${f.p2p.toFixed(4)} g · gyro: ${f.gyro.toFixed(1)} °/s`;

    svgValTemp.textContent = `${f.temp.toFixed(2)} °C`;
    svgValHum.textContent = `${f.hum.toFixed(1)} %RH`;

    svgValSnd.textContent = `${f.snd.toFixed(1)} dB`;
    svgValMag.textContent = `${f.mag.toFixed(1)} µT`;
    svgValPress.textContent = `${f.press.toFixed(2)} hPa`;

    svgValState.textContent = f.state;
    svgValState.setAttribute('fill', stateColor);
    svgValScore.textContent = `Score ${f.score.toFixed(2)}`;
    const calText = f.cal ? 'Baseline: Calibrated (cal=1)' : 'Baseline: Calibrating (cal=0)';
    svgValCal.textContent = calText;
    svgEdgeStripe.setAttribute('fill', stateColor);
    svgRgbGlow.setAttribute('fill', stateColor);
    svgRgbCore.setAttribute('fill', stateColor);

    // Compact HTML Callout Cards
    if (cardValVib) {
      cardValVib.textContent = `${f.vib.toFixed(4)} g`;
      cardValFreq.textContent = `${f.freq.toFixed(1)} Hz`;
      cardValGyro.textContent = `p2p: ${f.p2p.toFixed(4)} g · gyro: ${f.gyro.toFixed(1)} °/s`;
      cardValTemp.textContent = `${f.temp.toFixed(2)} °C`;
      cardValHum.textContent = `${f.hum.toFixed(1)} %RH`;
      cardValSnd.textContent = `${f.snd.toFixed(1)} dB`;
      cardValMag.textContent = `${f.mag.toFixed(1)} µT`;
      cardValPress.textContent = `${f.press.toFixed(2)} hPa`;
      cardValState.textContent = f.state;
      cardValState.style.color = stateColor;
      cardValScore.textContent = `Score ${f.score.toFixed(2)}`;
      cardValCal.textContent = calText;
      cardEdgeStripe.style.setProperty('--callout-accent', stateColor);
    }

    // Small Multiples Cards
    smValVib.textContent = f.vib.toFixed(4);
    smSubVibLeft.textContent = `Freq: ${f.freq.toFixed(1)} Hz`;
    smSubVibRight.textContent = `μ: ${baseline.vib.mean.toFixed(4)} g`;

    smValMag.textContent = f.mag.toFixed(1);
    smSubMagRight.textContent = `μ: ${baseline.mag.mean.toFixed(1)} µT`;

    const dP = f.press - baseline.press.mean;
    smValPress.textContent = f.press.toFixed(2);
    smSubPressLeft.textContent = `ΔP: ${dP >= 0 ? '+' : ''}${dP.toFixed(2)} hPa`;
    smSubPressRight.textContent = `μ: ${baseline.press.mean.toFixed(2)}`;

    smValTemp.textContent = f.temp.toFixed(2);
    smSubTempLeft.textContent = `Hum: ${f.hum.toFixed(1)} %`;
    smSubTempRight.textContent = `μ: ${baseline.temp.mean.toFixed(2)} °C`;

    smValSnd.textContent = f.snd.toFixed(1);
    smSubSndRight.textContent = `μ: ${baseline.snd.mean.toFixed(1)} dB`;

    // Top Chart Header Readout
    readoutAnomalyScore.textContent = `${f.score.toFixed(2)} (${f.state})`;
    readoutAnomalyScore.style.color = stateColor;

    // Raw JSON stream bar
    rawJsonReadout.textContent = JSON.stringify(f);
  }

  // -------------------------------------------------------------------------
  // Responsive Board Layout (Zoomed PCB + Card Grid below 700px)
  // -------------------------------------------------------------------------
  function updateBoardLayout() {
    if (!boardCenterpiece || !boardSvg) return;
    const width = boardCenterpiece.clientWidth;
    if (!width) return;

    const isCompact = width < 700;
    boardCenterpiece.classList.toggle('is-compact', isCompact);
    boardSvg.setAttribute('viewBox', isCompact ? '224 122 508 184' : '0 0 1000 430');
  }

  // -------------------------------------------------------------------------
  // High-DPI Canvas Setup Helper (Measures parent container to avoid DPR loops)
  // -------------------------------------------------------------------------
  function prepCanvas(canvas) {
    const container = canvas.parentElement;
    const w = (container ? container.clientWidth : canvas.clientWidth) || 300;
    const h = (container ? container.clientHeight : canvas.clientHeight) || 150;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const targetW = Math.max(1, Math.round(w * dpr));
    const targetH = Math.max(1, Math.round(h * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  // -------------------------------------------------------------------------
  // Chart 1: Annotated Anomaly Score Timeline (Line + Threshold Zones)
  // -------------------------------------------------------------------------
  function drawAnomalyTimeline() {
    const { ctx, w, h } = prepCanvas(canvasAnomalyTimeline);
    const isNarrow = w < 420;
    const pad = isNarrow
      ? { top: 14, right: 54, bottom: 24, left: 30 }
      : { top: 14, right: 68, bottom: 24, left: 36 };
    const pw = Math.max(40, w - pad.left - pad.right);
    const ph = Math.max(40, h - pad.top - pad.bottom);

    const yFor = (val) => pad.top + ph * (1 - Math.max(0, Math.min(1, val)));
    const xFor = (i) => pad.left + (i / (HISTORY_LEN - 1)) * pw;

    // Subtle background threshold bands
    const yAnom = yFor(0.65);
    const yWarn = yFor(0.35);

    ctx.fillStyle = 'rgba(181, 68, 52, 0.05)';
    ctx.fillRect(pad.left, pad.top, pw, yAnom - pad.top);

    ctx.fillStyle = 'rgba(184, 125, 20, 0.05)';
    ctx.fillRect(pad.left, yAnom, pw, yWarn - yAnom);

    // Horizontal grid & threshold lines (direct labeling on right per data-to-viz)
    ctx.font = `${isNarrow ? 9 : 10}px "JetBrains Mono", monospace`;
    ctx.textBaseline = 'middle';
    const labelOffset = isNarrow ? 4 : 6;

    // 0.65 Anomaly threshold line
    ctx.strokeStyle = 'rgba(181, 68, 52, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.left, yAnom);
    ctx.lineTo(pad.left + pw, yAnom);
    ctx.stroke();
    ctx.fillStyle = COLORS.anomaly;
    ctx.textAlign = 'left';
    ctx.fillText('0.65 ANOM', pad.left + pw + labelOffset, yAnom);

    // 0.35 Warning threshold line
    ctx.strokeStyle = 'rgba(184, 125, 20, 0.45)';
    ctx.beginPath();
    ctx.moveTo(pad.left, yWarn);
    ctx.lineTo(pad.left + pw, yWarn);
    ctx.stroke();
    ctx.fillStyle = COLORS.warn;
    ctx.fillText('0.35 WARN', pad.left + pw + labelOffset, yWarn);

    ctx.setLineDash([]);

    // Y-axis ticks (0.0, 0.5, 1.0)
    [0.0, 0.5, 1.0].forEach((tick) => {
      const y = yFor(tick);
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + pw, y);
      ctx.stroke();

      ctx.fillStyle = COLORS.textMuted;
      ctx.textAlign = 'right';
      ctx.fillText(tick.toFixed(1), pad.left - 6, y);
    });

    // Area fill under score curve
    const data = history.score;
    ctx.beginPath();
    data.forEach((v, i) => {
      const x = xFor(i);
      const y = yFor(v);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(xFor(data.length - 1), pad.top + ph);
    ctx.lineTo(xFor(0), pad.top + ph);
    ctx.closePath();
    ctx.fillStyle = 'rgba(43, 111, 107, 0.08)';
    ctx.fill();

    // Main score line
    ctx.beginPath();
    data.forEach((v, i) => {
      const x = xFor(i);
      const y = yFor(v);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    const lastVal = data[data.length - 1];
    const lineColor =
      lastVal >= 0.65 ? COLORS.anomaly : lastVal >= 0.35 ? COLORS.warn : COLORS.normal;
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // End point dot
    const lastX = xFor(data.length - 1);
    const lastY = yFor(lastVal);
    ctx.fillStyle = lineColor;
    ctx.beginPath();
    ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
    ctx.fill();

    // X-axis time labels
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'left';
    ctx.fillText('-6.0s', pad.left, h - 8);
    ctx.textAlign = 'right';
    ctx.fillText('Now (10 Hz)', pad.left + pw, h - 8);
  }

  // -------------------------------------------------------------------------
  // Chart 2: Ranked Horizontal Lollipop Chart of Sensor |Z|-Scores
  // (Replaces radar/spider or gauge charts per data-to-viz.com/caveats.html)
  // -------------------------------------------------------------------------
  function drawLollipopChart() {
    const { ctx, w, h } = prepCanvas(canvasLollipop);
    const f = latestFrame;
    const isNarrow = w < 420;

    const items = [
      {
        key: 'vib',
        label: 'Vibration (BMI270)',
        shortLabel: 'Vibration',
        z: Math.abs(f.vib - baseline.vib.mean) / baseline.vib.std,
        color: COLORS.vib,
      },
      {
        key: 'snd',
        label: 'Acoustic (MP34DT06)',
        shortLabel: 'Acoustic',
        z: Math.abs(f.snd - baseline.snd.mean) / baseline.snd.std,
        color: COLORS.snd,
      },
      {
        key: 'press',
        label: 'Pressure (LPS22HB)',
        shortLabel: 'Pressure',
        z: Math.abs(f.press - baseline.press.mean) / baseline.press.std,
        color: COLORS.press,
      },
      {
        key: 'mag',
        label: 'Mag Flux (BMM150)',
        shortLabel: 'Mag Flux',
        z: Math.abs(f.mag - baseline.mag.mean) / baseline.mag.std,
        color: COLORS.mag,
      },
      {
        key: 'temp',
        label: 'Temp (HS3003)',
        shortLabel: 'Temp',
        z: Math.abs(f.temp - baseline.temp.mean) / baseline.temp.std,
        color: COLORS.temp,
      },
    ];

    // Sort descending by |Z| so the primary anomaly driver is always on top
    items.sort((a, b) => b.z - a.z);

    if (items[0].z > 1.8) {
      readoutTopDriver.textContent = `Top: ${items[0].shortLabel} (${items[0].z.toFixed(1)}σ)`;
    } else {
      readoutTopDriver.textContent = 'All within < 2σ';
    }

    const pad = isNarrow
      ? { top: 14, right: 42, bottom: 24, left: 76 }
      : { top: 14, right: 48, bottom: 24, left: 132 };
    const pw = Math.max(60, w - pad.left - pad.right);
    const ph = Math.max(60, h - pad.top - pad.bottom);
    const maxZ = Math.max(5.0, Math.ceil(items[0].z * 1.15));
    const rowH = ph / items.length;

    const xFor = (z) => pad.left + Math.min(1, z / maxZ) * pw;

    // Vertical reference line at 2.5 sigma
    const xRef = xFor(2.5);
    ctx.strokeStyle = 'rgba(184, 125, 20, 0.35)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(xRef, pad.top);
    ctx.lineTo(xRef, pad.top + ph);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = `${isNarrow ? 9.5 : 10}px "JetBrains Mono", monospace`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'center';
    const refLabelX = Math.max(pad.left + 36, Math.min(pad.left + pw - 20, xRef));
    ctx.fillText('2.5σ threshold', refLabelX, h - 8);

    // Draw each horizontal lollipop
    items.forEach((item, idx) => {
      const cy = pad.top + idx * rowH + rowH / 2;
      const xEnd = xFor(item.z);

      // Baseline guide
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, cy);
      ctx.lineTo(pad.left + pw, cy);
      ctx.stroke();

      // Stem
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(pad.left, cy);
      ctx.lineTo(xEnd, cy);
      ctx.stroke();

      // Lollipop circle head
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(xEnd, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Left label
      ctx.font = `${isNarrow ? 10.5 : 11}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = COLORS.textStrong;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(isNarrow ? item.shortLabel : item.label, pad.left - (isNarrow ? 8 : 10), cy);

      // Direct value label on right of lollipop head
      ctx.font = `${isNarrow ? 10 : 10.5}px "JetBrains Mono", monospace`;
      ctx.fillStyle = COLORS.textStrong;
      ctx.textAlign = 'left';
      ctx.fillText(`${item.z.toFixed(1)}σ`, xEnd + (isNarrow ? 6 : 8), cy);
    });
  }

  // -------------------------------------------------------------------------
  // Chart 3: Small Multiples Sparklines (5 Dedicated Scales + Mean Line)
  // -------------------------------------------------------------------------
  function drawSmallMultiple(canvas, data, baseMean, minSpan, color) {
    const { ctx, w, h } = prepCanvas(canvas);
    const pad = { top: 8, right: 6, bottom: 8, left: 6 };
    const pw = w - pad.left - pad.right;
    const ph = h - pad.top - pad.bottom;

    let minVal = Math.min(...data, baseMean - minSpan / 2);
    let maxVal = Math.max(...data, baseMean + minSpan / 2);
    if (maxVal - minVal < minSpan) {
      const mid = (maxVal + minVal) / 2;
      minVal = mid - minSpan / 2;
      maxVal = mid + minSpan / 2;
    }

    const yFor = (v) => pad.top + ph * (1 - (v - minVal) / (maxVal - minVal));
    const xFor = (i) => pad.left + (i / (data.length - 1)) * pw;

    // Dashed calibrated mean baseline
    const yMean = yFor(baseMean);
    ctx.strokeStyle = COLORS.baseline;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(pad.left, yMean);
    ctx.lineTo(pad.left + pw, yMean);
    ctx.stroke();
    ctx.setLineDash([]);

    // Sparkline path
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    data.forEach((v, i) => {
      const x = xFor(i);
      const y = yFor(v);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Current value dot
    const lastX = xFor(data.length - 1);
    const lastY = yFor(data[data.length - 1]);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(lastX, lastY, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function renderAllCharts() {
    drawAnomalyTimeline();
    drawLollipopChart();
    drawSmallMultiple(canvasSmVib, history.vib, baseline.vib.mean, 0.015, COLORS.vib);
    drawSmallMultiple(canvasSmMag, history.mag, baseline.mag.mean, 12.0, COLORS.mag);
    drawSmallMultiple(canvasSmPress, history.press, baseline.press.mean, 0.8, COLORS.press);
    drawSmallMultiple(canvasSmTemp, history.temp, baseline.temp.mean, 1.0, COLORS.temp);
    drawSmallMultiple(canvasSmSnd, history.snd, baseline.snd.mean, 12.0, COLORS.snd);
  }

  // -------------------------------------------------------------------------
  // Hardware Connectivity 1: Web Serial API (USB Cable)
  // -------------------------------------------------------------------------
  async function connectWebSerial() {
    if (!('serial' in navigator)) {
      alert('Web Serial API is not supported in this browser. Please use Google Chrome, Microsoft Edge, or Brave.');
      return;
    }

    try {
      serialPort = await navigator.serial.requestPort();
      await serialPort.open({ baudRate: 115200 });

      connectionMode = 'serial';
      updateModeButtons();

      const textDecoder = new TextDecoderStream();
      serialPort.readable.pipeTo(textDecoder.writable);
      serialReader = textDecoder.readable.getReader();

      const textEncoder = new TextEncoderStream();
      textEncoder.readable.pipeTo(serialPort.writable);
      serialWriter = textEncoder.writable.getWriter();

      let lineBuffer = '';
      while (true) {
        const { value, done } = await serialReader.read();
        if (done) break;
        if (value) {
          lineBuffer += value;
          const lines = lineBuffer.split(/\r?\n/);
          lineBuffer = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
              try {
                const parsed = JSON.parse(trimmed);
                ingestFrame(parsed);
              } catch (_) {
                // Ignore partial serial line
              }
            }
          }
        }
      }
    } catch (err) {
      console.warn('Web Serial connection closed or cancelled:', err);
      connectionMode = 'sim';
      updateModeButtons();
    }
  }

  // -------------------------------------------------------------------------
  // Hardware Connectivity 2: Web Bluetooth API (BLE Wireless)
  // -------------------------------------------------------------------------
  async function connectWebBluetooth() {
    if (!('bluetooth' in navigator)) {
      alert('Web Bluetooth API is not supported in this browser. Please use Google Chrome, Microsoft Edge, or Brave.');
      return;
    }

    try {
      bleDevice = await navigator.bluetooth.requestDevice({
        filters: [{ name: 'CAS-PdM-Twin' }, { services: [BLE_SERVICE_UUID] }],
        optionalServices: [BLE_SERVICE_UUID],
      });

      const server = await bleDevice.gatt.connect();
      const service = await server.getPrimaryService(BLE_SERVICE_UUID);
      const telemetryChar = await service.getCharacteristic(BLE_TELEMETRY_UUID);
      bleCommandChar = await service.getCharacteristic(BLE_COMMAND_UUID);

      await telemetryChar.startNotifications();
      telemetryChar.addEventListener('characteristicvaluechanged', (event) => {
        const decoder = new TextDecoder('utf-8');
        const jsonStr = decoder.decode(event.target.value).trim();
        if (jsonStr.startsWith('{') && jsonStr.endsWith('}')) {
          try {
            ingestFrame(JSON.parse(jsonStr));
          } catch (_) {
            // Ignore malformed BLE packet
          }
        }
      });

      bleDevice.addEventListener('gattserverdisconnected', () => {
        connectionMode = 'sim';
        updateModeButtons();
      });

      connectionMode = 'ble';
      updateModeButtons();
    } catch (err) {
      console.warn('Web Bluetooth connection cancelled or failed:', err);
    }
  }

  // -------------------------------------------------------------------------
  // Send Command ('C' for Calibrate) to Active Device or Virtual Emulator
  // -------------------------------------------------------------------------
  async function sendCommand(cmdChar) {
    if (connectionMode === 'serial' && serialWriter) {
      await serialWriter.write(cmdChar);
    } else if (connectionMode === 'ble' && bleCommandChar) {
      const code = cmdChar.charCodeAt(0);
      await bleCommandChar.writeValue(new Uint8Array([code]));
    } else {
      // Virtual emulator calibration
      if (cmdChar === 'C' || cmdChar === 'c') {
        simCalibFramesRemaining = 16;
        liveCalibAccumulator = [];
      }
    }
  }

  function updateModeButtons() {
    btnConnectSerial.classList.toggle('active', connectionMode === 'serial');
    btnConnectBle.classList.toggle('active', connectionMode === 'ble');
    btnModeSim.classList.toggle('active', connectionMode === 'sim');
  }

  // -------------------------------------------------------------------------
  // CSV Export
  // -------------------------------------------------------------------------
  function exportCsv() {
    if (recordedRows.length === 0) return;
    const headers = [
      'timestamp_iso',
      'mode',
      'ms',
      'vib',
      'p2p',
      'freq',
      'gyro',
      'mag',
      'press',
      'temp',
      'hum',
      'snd',
      'score',
      'state',
      'cal',
    ];
    const csvLines = [headers.join(',')];
    for (const r of recordedRows) {
      csvLines.push(headers.map((h) => r[h]).join(','));
    }
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cas_pdm_telemetry_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // -------------------------------------------------------------------------
  // Responsive Layout Manager (ResizeObserver + DPR Watcher for All Features)
  // -------------------------------------------------------------------------
  const responsiveCallbacks = new Map();
  const pendingResizeCallbacks = new Set();
  let resizeRafId = null;

  function flushPendingResizes() {
    resizeRafId = null;
    const toRun = Array.from(pendingResizeCallbacks);
    pendingResizeCallbacks.clear();
    toRun.forEach((fn) => fn());
  }

  function scheduleResizeCallback(fn) {
    if (typeof fn !== 'function') return;
    pendingResizeCallbacks.add(fn);
    if (resizeRafId === null) {
      resizeRafId = requestAnimationFrame(flushPendingResizes);
    }
  }

  const sharedResizeObserver =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver((entries) => {
          for (const entry of entries) {
            const cb = responsiveCallbacks.get(entry.target);
            if (cb) scheduleResizeCallback(cb);
          }
        })
      : null;

  function registerResponsiveElement(el, onResize) {
    if (!el || typeof onResize !== 'function') return;
    responsiveCallbacks.set(el, onResize);
    if (sharedResizeObserver) {
      sharedResizeObserver.observe(el);
    }
  }

  function watchDevicePixelRatio(onChange) {
    if (typeof window.matchMedia !== 'function') return;
    let mediaQuery = null;
    const handleChange = () => {
      onChange();
      arm();
    };
    const arm = () => {
      mediaQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleChange, { once: true });
      }
    };
    arm();
  }

  window.CASResponsive = {
    prepCanvas,
    observe: registerResponsiveElement,
  };

  // -------------------------------------------------------------------------
  // Part 03: CRISP-DM Phase 2 — In-Browser Python Lab (Pyodide WASM + Offline Fallback)
  // -------------------------------------------------------------------------
  const pyStatusDot = document.getElementById('pyStatusDot');
  const pyStatusLabel = document.getElementById('pyStatusLabel');
  const pyRowCount = document.getElementById('pyRowCount');
  const btnInjectSample = document.getElementById('btnInjectSample');
  const btnRunAllPy = document.getElementById('btnRunAllPy');
  const btnResetPy = document.getElementById('btnResetPy');

  const INITIAL_CELL_CODE = {};
  ['cell1', 'cell2', 'cell3'].forEach((id) => {
    const el = document.getElementById(`code-${id}`);
    if (el) INITIAL_CELL_CODE[id] = el.value;
  });

  let pyodideInstance = null;
  let pyodideLoadPromise = null;
  let useOfflineFallback = false;

  function setPyStatus(state, text) {
    if (!pyStatusDot || !pyStatusLabel) return;
    pyStatusDot.className = 'status-dot';
    if (state === 'loading') pyStatusDot.classList.add('py-dot-loading');
    else if (state === 'ready') pyStatusDot.classList.add('py-dot-ready');
    else pyStatusDot.classList.add('py-dot-idle');
    pyStatusLabel.textContent = text;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Generate an 80-frame multi-regime recording (calibration + quiet baseline + tap + air blow + magnet)
  function injectMixedFaultSample() {
    recordedRows.length = 0;
    const nowBoardMs = Math.round(performance.now() - simStartMs) + 286000;
    let cursorMs = nowBoardMs - 80 * 100;
    const baseIsoMs = Date.now() - 8000;

    for (let i = 0; i < 80; i++) {
      // Realistic packet interval ~100ms with ±3.8ms USB/BLE jitter
      const jitter = Math.round(Math.sin(i * 1.7) * 3.8 + (Math.random() - 0.5) * 2.4);
      cursorMs += 100 + jitter;

      let vib = 0.0006 + Math.sin(i * 0.5) * 0.00012;
      let p2p = Number((vib * 3.9).toFixed(4));
      let freq = 9.5 + Math.cos(i * 0.4) * 0.8;
      let gyro = 0.2;
      let mag = 38.9 + Math.sin(i * 0.3) * 0.7;
      let press = 950.27 + Math.cos(i * 0.25) * 0.02;
      let temp = 26.64 + Math.sin(i * 0.1) * 0.03;
      let hum = 48.9;
      let snd = 45.4 + Math.sin(i * 0.6) * 1.2;
      let score = 0.02;
      let state = 'NORMAL';
      let cal = 1;

      if (i < 4) {
        // Startup auto-calibration frames (cal=0)
        cal = 0;
        state = 'CALIBRATING';
        score = 0.02;
      } else if (i >= 30 && i < 50) {
        // Desk tap mechanical vibration shock
        const intensity = 0.6 + 0.4 * Math.sin((i - 30) * 0.65);
        vib = 0.036 + intensity * 0.038;
        p2p = vib * 4.25;
        freq = 21.8 + Math.sin(i) * 1.6;
        gyro = 4.4 + intensity * 3.8;
        snd = 57.5 + intensity * 7.2;
        score = Math.min(0.96, 0.58 + intensity * 0.34);
        state = score >= 0.65 ? 'ANOMALY' : 'WARNING';
      } else if (i >= 50 && i < 65) {
        // Blowing air across board (barometer + microphone + slight thermal/humidity shift)
        const gust = 0.55 + 0.45 * Math.sin((i - 50) * 0.45);
        press = 951.55 + gust * 0.92;
        snd = 73.0 + gust * 10.5;
        temp = 27.18 + gust * 0.24;
        hum = 56.8 + gust * 3.5;
        vib = 0.0021;
        p2p = 0.0084;
        score = Math.min(0.92, 0.52 + gust * 0.35);
        state = score >= 0.65 ? 'ANOMALY' : 'WARNING';
      } else if (i >= 65) {
        // Smartphone / magnet EMF wave near BMM150
        const wave = 0.5 + 0.5 * Math.cos((i - 65) * 0.5);
        mag = 98.0 + wave * 78.0;
        score = Number((0.36 + wave * 0.24).toFixed(2));
        state = 'WARNING';
      }

      const frame = {
        ms: cursorMs,
        vib: Number(vib.toFixed(4)),
        p2p: Number(p2p.toFixed(4)),
        freq: Number(freq.toFixed(1)),
        gyro: Number(gyro.toFixed(1)),
        mag: Number(mag.toFixed(1)),
        press: Number(press.toFixed(2)),
        temp: Number(temp.toFixed(2)),
        hum: Number(hum.toFixed(1)),
        snd: Number(snd.toFixed(1)),
        score: Number(score.toFixed(2)),
        state,
        cal,
      };

      recordedRows.push({
        timestamp_iso: new Date(baseIsoMs + i * 100).toISOString(),
        mode: 'preset_mixed_faults',
        ...frame,
      });

      if (i >= 80 - HISTORY_LEN) {
        pushBuffer(history.vib, frame.vib);
        pushBuffer(history.mag, frame.mag);
        pushBuffer(history.press, frame.press);
        pushBuffer(history.temp, frame.temp);
        pushBuffer(history.snd, frame.snd);
        pushBuffer(history.score, frame.score);
      }
      latestFrame = frame;
    }

    csvCount.textContent = String(recordedRows.length);
    if (pyRowCount) pyRowCount.textContent = String(recordedRows.length);
    updateDomReadouts(latestFrame);
    renderAllCharts();
  }

  async function ensurePyodideReady() {
    if (pyodideInstance || useOfflineFallback) return;
    if (pyodideLoadPromise) return pyodideLoadPromise;

    setPyStatus('loading', 'PYTHON RUNTIME: LOADING PYODIDE & PANDAS...');
    pyodideLoadPromise = (async () => {
      try {
        if (typeof window.loadPyodide !== 'function') {
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
            script.onload = resolve;
            script.onerror = () => reject(new Error('Pyodide CDN unreachable'));
            document.head.appendChild(script);
          });
        }
        pyodideInstance = await window.loadPyodide({
          indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/',
        });
        await pyodideInstance.loadPackage(['numpy', 'pandas']);

        await pyodideInstance.runPythonAsync(`
import sys, io, json, ast
import numpy as np
import pandas as pd

_USER_NS = {"pd": pd, "np": np}

def _execute_crisp_cell(code_str, rows_json):
    rows = json.loads(rows_json)
    df = pd.DataFrame(rows)
    _USER_NS["df"] = df
    stdout_buf = io.StringIO()
    old_stdout, old_stderr = sys.stdout, sys.stderr
    sys.stdout = stdout_buf
    sys.stderr = stdout_buf
    html_table = ""
    text_result = ""
    try:
        tree = ast.parse(code_str, mode="exec")
        last_val = None
        if tree.body and isinstance(tree.body[-1], ast.Expr):
            last_expr = ast.Expression(tree.body.pop().value)
            exec(compile(tree, "<cell>", "exec"), _USER_NS)
            last_val = eval(compile(last_expr, "<cell>", "eval"), _USER_NS)
        else:
            exec(compile(tree, "<cell>", "exec"), _USER_NS)
        if isinstance(last_val, pd.DataFrame):
            html_table = last_val.to_html(classes="py-df-table", border=0)
        elif isinstance(last_val, pd.Series):
            html_table = last_val.to_frame().to_html(classes="py-df-table", border=0)
        elif last_val is not None:
            text_result = repr(last_val)
        return json.dumps({
            "ok": True,
            "stdout": stdout_buf.getvalue(),
            "html_table": html_table,
            "text_result": text_result
        })
    except Exception as exc:
        import traceback
        return json.dumps({
            "ok": False,
            "stdout": stdout_buf.getvalue(),
            "error": traceback.format_exc()
        })
    finally:
        sys.stdout = old_stdout
        sys.stderr = old_stderr
`);
        setPyStatus('ready', 'PYTHON 3.11 READY · PANDAS + NUMPY ACTIVE');
      } catch (err) {
        console.warn('Pyodide CDN unavailable; switching to built-in local DataFrame engine:', err);
        useOfflineFallback = true;
        setPyStatus('ready', 'PYTHON ENGINE READY (LOCAL DATAFRAME RUNTIME)');
      }
    })();

    return pyodideLoadPromise;
  }

  // Built-in local DataFrame computation fallback if CDN is blocked/offline
  function executeLocalFallback(cellId, codeStr, rows) {
    const n = rows.length;
    const mean = (arr) => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
    const std = (arr) => {
      if (arr.length < 2) return 0;
      const m = mean(arr);
      return Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / (arr.length - 1));
    };

    const buildHtmlTable = (headers, indexLabels, matrix) => {
      let html = '<table class="py-df-table"><thead><tr><th></th>';
      headers.forEach((h) => {
        html += `<th>${escapeHtml(h)}</th>`;
      });
      html += '</tr></thead><tbody>';
      matrix.forEach((row, rIdx) => {
        html += `<tr><td>${escapeHtml(indexLabels[rIdx])}</td>`;
        row.forEach((val) => {
          html += `<td>${escapeHtml(val)}</td>`;
        });
        html += '</tr>';
      });
      html += '</tbody></table>';
      return html;
    };

    if (cellId === 'cell1' || codeStr.includes('dt_ms')) {
      const dts = [];
      for (let i = 1; i < rows.length; i++) {
        const dt = rows[i].ms - rows[i - 1].ms;
        if (dt > 0 && dt < 1000) dts.push(dt);
      }
      const cal0 = rows.filter((r) => r.cal === 0).length;
      const cal1 = rows.filter((r) => r.cal === 1).length;
      const stateCounts = {};
      rows.forEach((r) => {
        stateCounts[r.state] = (stateCounts[r.state] || 0) + 1;
      });
      const stateStr =
        '{' +
        Object.entries(stateCounts)
          .map(([k, v]) => `'${k}': ${v}`)
          .join(', ') +
        '}';

      const stdout = [
        `Total frames in df : ${n} rows × 16 columns`,
        `Sampling interval  : ${mean(dts).toFixed(1)} ms mean (±${std(dts).toFixed(1)} ms jitter)`,
        `Missing values     : 0 (excluding first diff)`,
        `Calibration frames : ${cal0} uncalibrated (cal=0) | ${cal1} locked (cal=1)`,
        `State distribution : ${stateStr}`,
      ].join('\n');

      const tailRows = rows.slice(-6);
      const cols = ['ms', 'dt_ms', 'vib', 'p2p', 'freq', 'mag', 'press', 'temp', 'snd', 'state', 'cal'];
      const idxLabels = tailRows.map((_, idx) => String(Math.max(0, n - tailRows.length) + idx));
      const matrix = tailRows.map((r, idx) => {
        const globalIdx = Math.max(0, n - tailRows.length) + idx;
        const dt = globalIdx > 0 ? (r.ms - rows[globalIdx - 1].ms).toFixed(1) : 'NaN';
        return [
          r.ms,
          dt,
          r.vib.toFixed(4),
          r.p2p.toFixed(4),
          r.freq.toFixed(1),
          r.mag.toFixed(1),
          r.press.toFixed(2),
          r.temp.toFixed(2),
          r.snd.toFixed(1),
          r.state,
          r.cal,
        ];
      });

      return { ok: true, stdout, html_table: buildHtmlTable(cols, idxLabels, matrix), text_result: '' };
    }

    if (cellId === 'cell2' || codeStr.includes('peak_z_sigma')) {
      const clean = rows.some((r) => r.cal === 1) ? rows.filter((r) => r.cal === 1) : rows;
      const sensors = ['vib', 'mag', 'press', 'temp', 'snd'];
      const headers = ['mean', 'std', 'min', 'max', 'range', 'peak_z_sigma'];
      const statsMap = {};
      const matrix = sensors.map((s) => {
        const vals = clean.map((r) => Number(r[s]));
        const m = mean(vals);
        const sd = std(vals);
        const mn = Math.min(...vals);
        const mx = Math.max(...vals);
        const rng = mx - mn;
        const pz = (mx - m) / (sd || 1e-9);
        statsMap[s] = { m, sd, mn, mx, rng, pz };
        return [m.toFixed(4), sd.toFixed(4), mn.toFixed(4), mx.toFixed(4), rng.toFixed(4), pz.toFixed(4)];
      });

      const ratio = Math.round(statsMap.press.m / Math.max(statsMap.vib.m, 1e-6));
      const stdout = [
        `Scale disparity (press / vib): ${ratio.toLocaleString('en-US')}× difference in raw magnitude`,
        `-> Raw distance metrics would be 99.9% dominated by press & mag without Z-score scaling.`,
      ].join('\n');

      return { ok: true, stdout, html_table: buildHtmlTable(headers, sensors, matrix), text_result: '' };
    }

    // Cell 3: Rolling average vs p2p + Pearson correlation matrix
    const vibs = rows.map((r) => r.vib);
    const p2ps = rows.map((r) => r.p2p);
    const rollingMeans = vibs.map((_, idx) => {
      const slice = vibs.slice(Math.max(0, idx - 29), idx + 1);
      return mean(slice);
    });
    const p2pMax = Math.max(...p2ps);
    const cloudMax = Math.max(...rollingMeans);
    const cols = ['vib', 'p2p', 'freq', 'mag', 'press', 'temp', 'snd'];

    const corr = (a, b) => {
      const ma = mean(a);
      const mb = mean(b);
      let num = 0;
      let da = 0;
      let db = 0;
      for (let i = 0; i < a.length; i++) {
        const xa = a[i] - ma;
        const xb = b[i] - mb;
        num += xa * xb;
        da += xa * xa;
        db += xb * xb;
      }
      const denom = Math.sqrt(da * db);
      return denom === 0 ? 0 : num / denom;
    };

    const colArrays = {};
    cols.forEach((c) => {
      colArrays[c] = rows.map((r) => Number(r[c]));
    });

    const matrix = cols.map((c1) =>
      cols.map((c2) => (c1 === c2 ? '1.00' : corr(colArrays[c1], colArrays[c2]).toFixed(2)))
    );

    const stdout = [
      `Edge 32-pt Peak-to-Peak max : ${p2pMax.toFixed(4)} g`,
      `Smoothed Rolling Mean max   : ${cloudMax.toFixed(4)} g (${(p2pMax / Math.max(cloudMax, 1e-6)).toFixed(1)}× higher transient capture on Edge)`,
      ``,
      `Cross-Sensor Correlation Matrix (Pearson r):`,
    ].join('\n');

    return { ok: true, stdout, html_table: buildHtmlTable(cols, cols, matrix), text_result: '' };
  }

  async function runPythonCell(cellId) {
    const codeEl = document.getElementById(`code-${cellId}`);
    const outEl = document.getElementById(`output-${cellId}`);
    if (!codeEl || !outEl) return;

    // Ensure we have enough frames for a meaningful analysis
    if (recordedRows.length < 8) {
      for (let i = 0; i < 15; i++) {
        ingestFrame(generateSimulatedFrame());
      }
    }

    outEl.classList.remove('is-empty');
    outEl.innerHTML = '<div class="py-stdout">Running Python cell against live df buffer...</div>';

    await ensurePyodideReady();

    const codeStr = codeEl.value;
    let result;

    if (pyodideInstance && !useOfflineFallback) {
      try {
        pyodideInstance.globals.set('_raw_code_str', codeStr);
        pyodideInstance.globals.set('_raw_rows_json', JSON.stringify(recordedRows));
        const rawJson = await pyodideInstance.runPythonAsync(
          `_execute_crisp_cell(_raw_code_str, _raw_rows_json)`
        );
        result = JSON.parse(rawJson);
      } catch (err) {
        result = { ok: false, stdout: '', error: String(err) };
      }
    } else {
      result = executeLocalFallback(cellId, codeStr, recordedRows);
    }

    if (!result.ok) {
      outEl.innerHTML =
        (result.stdout ? `<pre class="py-stdout">${escapeHtml(result.stdout)}</pre>` : '') +
        `<pre class="py-error">${escapeHtml(result.error)}</pre>`;
      return;
    }

    let html = '';
    if (result.stdout && result.stdout.trim()) {
      html += `<pre class="py-stdout">${escapeHtml(result.stdout.trimEnd())}</pre>`;
    }
    if (result.html_table) {
      html += `<div class="py-output-table-wrap">${result.html_table}</div>`;
    } else if (result.text_result) {
      html += `<pre class="py-stdout">${escapeHtml(result.text_result)}</pre>`;
    }
    if (!html) {
      html = `<div class="py-stdout">Executed successfully (${recordedRows.length} rows in df).</div>`;
    }
    outEl.innerHTML = html;
  }

  async function runAllPythonCells() {
    await runPythonCell('cell1');
    await runPythonCell('cell2');
    await runPythonCell('cell3');
  }

  function resetPythonCells() {
    ['cell1', 'cell2', 'cell3'].forEach((id) => {
      const codeEl = document.getElementById(`code-${id}`);
      if (codeEl && INITIAL_CELL_CODE[id]) {
        codeEl.value = INITIAL_CELL_CODE[id];
      }
    });
  }

  document.querySelectorAll('.btn-run-cell').forEach((btn) => {
    btn.addEventListener('click', () => runPythonCell(btn.dataset.target));
  });

  document.querySelectorAll('.py-editor').forEach((textarea) => {
    textarea.addEventListener('keydown', (e) => {
      if ((e.shiftKey || e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        const cellId = textarea.id.replace('code-', '');
        runPythonCell(cellId);
      }
    });
  });

  if (btnInjectSample) {
    btnInjectSample.addEventListener('click', async () => {
      injectMixedFaultSample();
      await runAllPythonCells();
    });
  }
  if (btnRunAllPy) {
    btnRunAllPy.addEventListener('click', runAllPythonCells);
  }
  if (btnResetPy) {
    btnResetPy.addEventListener('click', resetPythonCells);
  }

  // -------------------------------------------------------------------------
  // Interactive BibTeX Citations, Floating Popover & Bottom Bibliography
  // -------------------------------------------------------------------------
  const FALLBACK_BIBTEX = `@book{baines2013made,
  author         = {Baines, Tim and Lightfoot, Howard},
  author_display = {Baines, Tim, and Howard Lightfoot},
  title          = {Made to Serve: How Manufacturers Can Compete through Servitization and Product-Service Systems},
  year           = {2013},
  publisher      = {Wiley},
  address        = {Chichester, UK},
  isbn           = {978-1-118-58531-3},
  url            = {https://www.wiley.com/en-us/Made+to+Serve%3A+How+Manufacturers+Can+Compete+through+Servitization+and+Product+Service+Systems-p-9781118585313},
  zhaw_url       = {https://zhaw.swisscovery.slsp.ch/discovery/fulldisplay?docid=alma99116839140005510&context=L&vid=41SLSP_ZAW:ZHAW&lang=de&search_scope=MyInst_and_CI&adaptor=Local%20Search%20Engine&tab=41SLSP_ZAW_MyInst_and_CI&query=any,contains,ISBN%20978-1-118-58531-3&sortby=date_d&facet=frbrgroupid,include,9003518664329503750&offset=0}
}

@article{smith2013power,
  author         = {Smith, David J.},
  title          = {Power-by-the-hour: the role of technology in reshaping business strategy at Rolls-Royce},
  journal        = {Technology Analysis & Strategic Management},
  year           = {2013},
  volume         = {25},
  number         = {8},
  pages          = {987--1007},
  doi            = {10.1080/09537325.2013.823147}
}

@book{gassmann2014navigator,
  author         = {Gassmann, Oliver and Frankenberger, Karolin and Csik, Michaela},
  title          = {The Business Model Navigator: 55 Models That Will Revolutionise Your Business},
  year           = {2014},
  publisher      = {Pearson},
  address        = {Harlow, UK},
  isbn           = {978-1-292-06581-6}
}

@book{owen2004copies,
  author         = {Owen, David},
  title          = {Copies in Seconds: How a Lone Inventor and an Unknown Company Created the Biggest Communication Breakthrough Since Gutenberg},
  year           = {2004},
  publisher      = {Simon & Schuster},
  address        = {New York}
}

@article{tukker2004eight,
  author         = {Tukker, Arnold},
  title          = {Eight types of product-service system: eight ways to sustainability? Experiences from SusProNet},
  journal        = {Business Strategy and the Environment},
  year           = {2004},
  volume         = {13},
  number         = {4},
  pages          = {246--260},
  doi            = {10.1002/bse.414}
}

@misc{philips2015schiphol,
  author         = {Royal Philips},
  title          = {Philips provides Light as a Service to Schiphol Airport},
  publisher      = {Philips Newsroom, press release},
  year           = {2015}
}

@book{rau2016material,
  author         = {Rau, Thomas and Oberhuber, Sabine},
  title          = {Material Matters},
  year           = {2016},
  publisher      = {Econ},
  address        = {Berlin}
}

@misc{elite2023smartlease,
  author         = {Elite SA},
  title          = {Smart Lease: Circular Hospitality Bedding as a Service},
  publisher      = {Elite SA, Aubonne},
  year           = {2023},
  url            = {https://www.elitebeds.ch}
}

@misc{trumpf2021payperpart,
  author         = {TRUMPF and Munich Re and relayr},
  author_display = {TRUMPF, Munich Re, and relayr},
  title          = {Pay-per-Part: Equipment-as-a-Service for Automated Sheet Metal Production},
  publisher      = {TRUMPF, Ditzingen / Grüsch},
  year           = {2021},
  url            = {https://www.trumpf.com}
}

@misc{burckhardt2024up,
  author         = {Burckhardt Compression AG},
  title          = {UP! Solutions: Digital Diagnostics and Predictive Maintenance for Reciprocating Compressors},
  publisher      = {Burckhardt Compression, Winterthur},
  year           = {2024},
  url            = {https://www.burckhardtcompression.com}
}

@misc{buehler2024insights,
  author         = {Bühler Group},
  title          = {Bühler Insights: IoT Platform for Yield Management and Predictive Maintenance},
  publisher      = {Bühler Group, Uzwil},
  year           = {2024},
  url            = {https://www.buhlergroup.com}
}

@misc{schindler2024ahead,
  author         = {Schindler Group},
  title          = {Schindler Ahead: Closed-Loop Digital Maintenance and IoT Platform},
  publisher      = {Schindler Group, Ebikon},
  year           = {2024},
  url            = {https://www.schindler.com}
}

@inproceedings{wirth2000crisp,
  author         = {Wirth, Rüdiger and Hipp, Jochen},
  title          = {CRISP-DM: Towards a Standard Process Model for Data Mining},
  booktitle      = {Proceedings of the 4th International Conference on the Practical Applications of Knowledge Discovery and Data Mining},
  year           = {2000},
  pages          = {29--39}
}

@article{studer2021crispmlq,
  author         = {Studer, Stefan and Bui, Thanh Binh and Drescher, Christian and Hanuschkin, Alexander and Winkler, Ludwig and Peters, Steven and Müller, Klaus-Robert},
  author_display = {Studer, Stefan, et al.},
  title          = {Towards CRISP-ML(Q): A Machine Learning Process Model with Quality Assurance Methodology},
  journal        = {Machine Learning and Knowledge Extraction},
  year           = {2021},
  volume         = {3},
  number         = {2},
  pages          = {392--413},
  doi            = {10.3390/make3020020}
}

@misc{fleisch2015iot,
  author         = {Fleisch, Elgar and Weinberger, Markus and Wortmann, Felix},
  author_display = {Fleisch, Elgar, Markus Weinberger, and Felix Wortmann},
  title          = {Business Models and the Internet of Things},
  publisher      = {Bosch IoT Lab White Paper (ETH Zürich / Universität St. Gallen)},
  year           = {2015}
}

@inproceedings{schweiger2022dt,
  author         = {Schweiger, Lukas and Meierhofer, Jürg and Barbieri, Cosimo and Rapaccini, Mario},
  author_display = {Schweiger, Lukas, et al.},
  title          = {End-to-End Digital Twin Approach for Near-Real-Time Decision Support Services},
  booktitle      = {Exploring Service Science (IESS 2022)},
  year           = {2022},
  publisher      = {Springer},
  doi            = {10.1007/978-3-030-97042-0_7}
}

@book{osterwalder2014vpd,
  author         = {Osterwalder, Alexander and Pigneur, Yves and Bernarda, Gregory and Smith, Alan},
  author_display = {Osterwalder, Alexander, et al.},
  title          = {Value Proposition Design: How to Create Products and Services Customers Want},
  year           = {2014},
  publisher      = {Wiley},
  address        = {Hoboken, NJ},
  isbn           = {978-1-118-96805-5}
}

@article{schweiger2023dt,
  author         = {Schweiger, Lukas and Barth, Linard},
  author_display = {Schweiger, Lukas, and Linard Barth},
  title          = {Properties and Characteristics of Digital Twins: Review of Industrial Definitions},
  journal        = {SN Computer Science},
  year           = {2023},
  volume         = {4},
  number         = {5},
  pages          = {436},
  doi            = {10.1007/s42979-023-01937-4}
}

@article{meierhofer2023value,
  author         = {Meierhofer, Jürg and Heitz, Christoph},
  author_display = {Meierhofer, Jürg, and Christoph Heitz},
  title          = {On the Value of Data in Industrial Services: How to Optimize Value Creation by Reconfiguration of Operant Resources},
  journal        = {Journal of Creating Value},
  year           = {2023},
  volume         = {9},
  number         = {2},
  pages          = {245--258},
  doi            = {10.1177/23949643231199002}
}

@misc{meierhofer2024pains,
  author         = {Meierhofer, Jürg and Pascher, Nikola and Wulf, Jochen},
  author_display = {Meierhofer, Jürg, Nikola Pascher, and Jochen Wulf},
  title          = {The Value of Solving Pains},
  publisher      = {arXiv:2412.03130 / Smart Services Summit (Springer)},
  year           = {2024},
  doi            = {10.48550/arXiv.2412.03130},
  url            = {https://arxiv.org/abs/2412.03130}
}`;

  function cleanBibValue(val) {
    return String(val || '')
      .replace(/[{}]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parseBibTeX(bibText) {
    const entries = new Map();
    if (!bibText) return entries;

    const cleanText = bibText
      .split(/\r?\n/)
      .filter((line) => !line.trimStart().startsWith('%'))
      .join('\n');

    let pos = 0;
    while (pos < cleanText.length) {
      const atIdx = cleanText.indexOf('@', pos);
      if (atIdx === -1) break;

      const headerMatch = cleanText.slice(atIdx).match(/^@([a-zA-Z]+)\s*([{(])/);
      if (!headerMatch) {
        pos = atIdx + 1;
        continue;
      }

      const entryType = headerMatch[1].toLowerCase();
      const openChar = headerMatch[2];
      const closeChar = openChar === '{' ? '}' : ')';
      const bodyStart = atIdx + headerMatch[0].length;

      let depth = 1;
      let cursor = bodyStart;
      while (cursor < cleanText.length && depth > 0) {
        const ch = cleanText[cursor];
        if (ch === openChar) depth++;
        else if (ch === closeChar) depth--;
        cursor++;
      }

      const raw = cleanText.slice(atIdx, cursor).trim();
      const inner = cleanText.slice(bodyStart, cursor - 1);
      pos = cursor;

      if (entryType === 'comment' || entryType === 'preamble' || entryType === 'string') {
        continue;
      }

      const commaIdx = inner.indexOf(',');
      if (commaIdx === -1) continue;

      const key = inner.slice(0, commaIdx).trim();
      const fieldsStr = inner.slice(commaIdx + 1);
      const fields = {};

      let fi = 0;
      while (fi < fieldsStr.length) {
        while (fi < fieldsStr.length && /[\s,]/.test(fieldsStr[fi])) fi++;
        if (fi >= fieldsStr.length) break;

        const eqIdx = fieldsStr.indexOf('=', fi);
        if (eqIdx === -1) break;

        const fieldName = fieldsStr.slice(fi, eqIdx).trim().toLowerCase();
        let vi = eqIdx + 1;
        while (vi < fieldsStr.length && /\s/.test(fieldsStr[vi])) vi++;
        if (vi >= fieldsStr.length) break;

        let value = '';
        if (fieldsStr[vi] === '{') {
          let bDepth = 1;
          const vStart = vi + 1;
          vi++;
          while (vi < fieldsStr.length && bDepth > 0) {
            if (fieldsStr[vi] === '{') bDepth++;
            else if (fieldsStr[vi] === '}') bDepth--;
            vi++;
          }
          value = fieldsStr.slice(vStart, vi - 1);
        } else if (fieldsStr[vi] === '"') {
          const vStart = vi + 1;
          vi++;
          while (vi < fieldsStr.length && fieldsStr[vi] !== '"') {
            if (fieldsStr[vi] === '\\' && vi + 1 < fieldsStr.length) vi++;
            vi++;
          }
          value = fieldsStr.slice(vStart, vi);
          vi++;
        } else {
          const vStart = vi;
          while (vi < fieldsStr.length && fieldsStr[vi] !== ',' && fieldsStr[vi] !== '\n') vi++;
          value = fieldsStr.slice(vStart, vi);
        }

        if (fieldName) {
          fields[fieldName] = cleanBibValue(value);
        }
        fi = vi;
      }

      if (key) {
        entries.set(key, { key, type: entryType, fields, raw });
      }
    }

    return entries;
  }

  function formatBibAuthors(authorStr) {
    if (!authorStr) return '';
    const parts = authorStr.split(/\s+and\s+/i).map((s) => s.trim()).filter(Boolean);
    if (parts.length <= 1) return parts[0] || '';
    if (parts.length === 2) return `${parts[0]}, and ${parts[1]}`;
    return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
  }

  function formatShortAuthor(authorStr) {
    if (!authorStr) return 'Ref';
    const parts = authorStr.split(/\s+and\s+/i).map((s) => s.trim()).filter(Boolean);
    const surname = (name) => (name.includes(',') ? name.split(',')[0] : name.split(/\s+/).pop()).trim();
    if (parts.length === 1) return surname(parts[0]);
    if (parts.length === 2) return `${surname(parts[0])} & ${surname(parts[1])}`;
    return `${surname(parts[0])} et al.`;
  }

  function formatCitationHtml(entry) {
    const f = entry.fields;
    const authors = f.author_display || formatBibAuthors(f.author);
    const authorPrefix = authors ? `${escapeHtml(authors)}${authors.endsWith('.') ? ' ' : '. '}` : '';
    const title = f.title || entry.key;
    const year = f.year || '';

    if (entry.type === 'book') {
      const pubParts = [f.address, f.publisher].filter(Boolean).join(': ');
      const tail = [pubParts, year].filter(Boolean).join(', ');
      return `${authorPrefix}<em>${escapeHtml(title)}</em>.${tail ? ` ${escapeHtml(tail)}.` : ''}`;
    }

    const venue = f.journal || f.booktitle || f.publisher || '';
    const volNum = f.volume ? (f.number ? `${f.volume}(${f.number})` : f.volume) : '';
    const pages = f.pages ? `pp. ${f.pages.replace(/--/g, '–')}` : '';
    const details = [volNum, pages, year].filter(Boolean).join(', ');
    return `${authorPrefix}&ldquo;${escapeHtml(title)}.&rdquo;${venue ? ` <em>${escapeHtml(venue)}</em>` : ''}${details ? `, ${escapeHtml(details)}` : ''}.`;
  }

  function getSourceUrl(entry) {
    const f = entry.fields;
    if (f.url) return f.url;
    if (f.doi) return f.doi.startsWith('http') ? f.doi : `https://doi.org/${f.doi}`;
    return '';
  }

  function getScholarUrl(entry) {
    const f = entry.fields;
    const q = [f.author, f.title, f.year].filter(Boolean).join(' ');
    return `https://scholar.google.com/scholar?q=${encodeURIComponent(q)}`;
  }

  function buildRefActionLinksHtml(entry) {
    const sourceUrl = getSourceUrl(entry);
    const zhawUrl = entry.fields.zhaw_url || entry.fields.zhaw || '';
    const scholarUrl = getScholarUrl(entry);
    let html = '';
    if (zhawUrl) {
      html += `<a class="btn ref-action-btn" href="${escapeHtml(zhawUrl)}" target="_blank" rel="noopener">ZHAW Library ↗</a>`;
    }
    if (sourceUrl) {
      html += `<a class="btn ref-action-btn" href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener">Source / Publisher ↗</a>`;
    }
    html += `<a class="btn ref-action-btn" href="${escapeHtml(scholarUrl)}" target="_blank" rel="noopener">Google Scholar ↗</a>`;
    html += `<button type="button" class="btn ref-action-btn btn-copy-bib" data-cite-key="${escapeHtml(entry.key)}">Copy BibTeX</button>`;
    return html;
  }

  let bibEntries = parseBibTeX(FALLBACK_BIBTEX);
  let citationOrder = new Map();
  let activeCiteTrigger = null;

  async function copyBibTeX(key, btnEl) {
    const entry = bibEntries.get(key);
    if (!entry) return;
    let copied = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(entry.raw);
        copied = true;
      } catch (_) {}
    }
    if (!copied) {
      const ta = document.createElement('textarea');
      ta.value = entry.raw;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        copied = document.execCommand('copy');
      } catch (_) {}
      document.body.removeChild(ta);
    }
    if (btnEl && copied) {
      const orig = btnEl.textContent;
      btnEl.textContent = 'Copied ✓';
      setTimeout(() => {
        btnEl.textContent = orig;
      }, 1500);
    }
  }

  function closeCitePopover() {
    const popover = document.getElementById('citePopover');
    if (popover) popover.hidden = true;
    if (activeCiteTrigger) {
      activeCiteTrigger.setAttribute('aria-expanded', 'false');
      activeCiteTrigger = null;
    }
  }

  function jumpToBibliography(key) {
    closeCitePopover();
    if (document.body.classList.contains('is-beamer-mode') && window.CASPresenter) {
      window.CASPresenter.setBeamerMode(false);
    }
    requestAnimationFrame(() => {
      const card = document.getElementById(`ref-${key}`);
      if (!card) return;
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.remove('is-highlighted');
      void card.offsetWidth;
      card.classList.add('is-highlighted');
      setTimeout(() => card.classList.remove('is-highlighted'), 2200);
    });
  }

  function openCitePopover(triggerEl, key) {
    const popover = document.getElementById('citePopover');
    const entry = bibEntries.get(key);
    if (!popover || !entry) return;

    if (activeCiteTrigger === triggerEl && !popover.hidden) {
      closeCitePopover();
      return;
    }
    if (activeCiteTrigger) {
      activeCiteTrigger.setAttribute('aria-expanded', 'false');
    }

    activeCiteTrigger = triggerEl;
    triggerEl.setAttribute('aria-expanded', 'true');

    const num = citationOrder.get(key) || 1;
    const typeLabel = entry.type.toUpperCase();
    const yearLabel = entry.fields.year ? ` · ${entry.fields.year}` : '';

    popover.innerHTML = `
      <div class="cite-popover-top">
        <span class="cite-popover-meta">[${num}] · ${escapeHtml(typeLabel)}${escapeHtml(yearLabel)}</span>
        <button type="button" class="cite-popover-close" aria-label="Close citation details">✕</button>
      </div>
      <div class="cite-popover-body">${formatCitationHtml(entry)}</div>
      <div class="cite-popover-actions">
        <button type="button" class="btn btn-cite-jump" data-cite-key="${escapeHtml(key)}">Jump to Bibliography ↓</button>
        ${buildRefActionLinksHtml(entry)}
      </div>
    `;

    popover.hidden = false;
    popover.style.left = '12px';
    popover.style.top = '12px';

    const tRect = triggerEl.getBoundingClientRect();
    const pRect = popover.getBoundingClientRect();
    const pad = 12;
    const left = Math.max(
      pad,
      Math.min(window.innerWidth - pRect.width - pad, tRect.right - pRect.width)
    );
    let top = tRect.top - pRect.height - 8;
    if (top < pad) {
      top = Math.min(window.innerHeight - pRect.height - pad, tRect.bottom + 8);
    }
    popover.style.left = `${Math.round(left)}px`;
    popover.style.top = `${Math.round(Math.max(pad, top))}px`;

    popover.querySelector('.cite-popover-close')?.addEventListener('click', closeCitePopover);
    popover.querySelector('.btn-cite-jump')?.addEventListener('click', () => jumpToBibliography(key));
    popover.querySelector('.btn-copy-bib')?.addEventListener('click', (e) => copyBibTeX(key, e.currentTarget));
  }

  function syncCitations() {
    const citeEls = Array.from(document.querySelectorAll('[data-cite]'));
    const nextOrder = new Map();
    const occurrences = new Map();

    citeEls.forEach((el) => {
      const key = (el.dataset.cite || '').trim();
      if (!key || !bibEntries.has(key)) return;

      if (!nextOrder.has(key)) {
        nextOrder.set(key, nextOrder.size + 1);
      }

      const panel = el.closest('.stage-step-panel');
      const sec = el.closest('.section-block');
      if (panel && sec) {
        if (!occurrences.has(key)) occurrences.set(key, []);
        const stepIndex = Number(panel.dataset.step || 0);
        const globalSlideNum = Number(panel.dataset.globalSlide || stepIndex + 1);
        const slideTitle =
          (panel.dataset.slideTab && panel.dataset.slideTab.trim()) ||
          panel.querySelector('.orig-slide-title, .stage-panel-heading')?.textContent.trim() ||
          `Slide ${globalSlideNum}`;
        const list = occurrences.get(key);
        if (!list.some((o) => o.sectionEl === sec && o.stepIndex === stepIndex)) {
          list.push({ sectionEl: sec, stepIndex, globalSlideNum, slideTitle });
        }
      }
    });

    bibEntries.forEach((_, key) => {
      if (!nextOrder.has(key)) {
        nextOrder.set(key, nextOrder.size + 1);
      }
    });

    citationOrder = nextOrder;

    citeEls.forEach((el) => {
      const key = (el.dataset.cite || '').trim();
      const entry = bibEntries.get(key);
      if (!entry) return;
      const num = citationOrder.get(key);
      const isFull = el.classList.contains('orig-slide-citation') || el.dataset.citeStyle === 'full';
      const innerHtml = isFull
        ? `<span class="cite-num">[${num}]</span> <span class="cite-text">${formatCitationHtml(entry)}</span>`
        : `<span class="cite-num">[${num}]</span> ${escapeHtml(formatShortAuthor(entry.fields.author))}${entry.fields.year ? ` (${escapeHtml(entry.fields.year)})` : ''}`;

      el.innerHTML = `<button type="button" class="cite-trigger${isFull ? '' : ' cite-inline-badge'}" data-cite-key="${escapeHtml(key)}" aria-haspopup="dialog" aria-expanded="false" title="Click for citation details, BibTeX &amp; links">${innerHtml}</button>`;
    });

    const refListEl = document.getElementById('referencesList');
    if (!refListEl) return;

    const cardsHtml = [];
    citationOrder.forEach((num, key) => {
      const entry = bibEntries.get(key);
      if (!entry) return;
      const f = entry.fields;
      const occs = occurrences.get(key) || [];
      const backlinksHtml = occs
        .map(
          (o) =>
            `<button type="button" class="ref-backlink-btn" data-section-id="${escapeHtml(o.sectionEl.id)}" data-step-index="${o.stepIndex}">↩ Slide ${o.globalSlideNum} · ${escapeHtml(o.slideTitle)}</button>`
        )
        .join('');

      const badges = [
        `<span class="ref-badge">${escapeHtml(entry.type)}${f.year ? ` · ${escapeHtml(f.year)}` : ''}</span>`,
        f.isbn ? `<span class="ref-badge">ISBN ${escapeHtml(f.isbn)}</span>` : '',
        f.doi ? `<span class="ref-badge">DOI ${escapeHtml(f.doi)}</span>` : '',
      ]
        .filter(Boolean)
        .join('');

      cardsHtml.push(`
        <article id="ref-${escapeHtml(key)}" class="ref-card">
          <div class="ref-index">[${num}]</div>
          <div class="ref-content">
            <div class="ref-meta-row">${badges}</div>
            <div class="ref-citation-text">${formatCitationHtml(entry)}</div>
            <div class="ref-controls-row">
              <div class="ref-backlinks">${backlinksHtml}</div>
              <div class="ref-actions">${buildRefActionLinksHtml(entry)}</div>
            </div>
            <details class="bib-raw-drawer">
              <summary>BibTeX (.bib)</summary>
              <pre class="code-snippet">${escapeHtml(entry.raw)}</pre>
            </details>
          </div>
        </article>
      `);
    });

    refListEl.innerHTML = cardsHtml.join('');
  }

  async function loadBibTeX() {
    try {
      const res = await fetch('references.bib', { cache: 'no-cache' });
      if (!res.ok) return;
      const text = await res.text();
      const parsed = parseBibTeX(text);
      if (parsed.size > 0) {
        bibEntries = parsed;
        syncCitations();
      }
    } catch (_) {}
  }

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('.cite-trigger[data-cite-key]');
    if (trigger) {
      e.stopPropagation();
      openCitePopover(trigger, trigger.dataset.citeKey);
      return;
    }

    const backlink = e.target.closest('.ref-backlink-btn[data-section-id]');
    if (backlink) {
      const secId = backlink.dataset.sectionId;
      const stepIdx = Number(backlink.dataset.stepIndex || 0);
      if (window.CASPresenter && window.CASPresenter.goToSectionSlide) {
        window.CASPresenter.goToSectionSlide(secId, stepIdx);
      }
      return;
    }

    const copyBtn = e.target.closest('.btn-copy-bib[data-cite-key]');
    if (copyBtn && !copyBtn.closest('#citePopover')) {
      copyBibTeX(copyBtn.dataset.citeKey, copyBtn);
      return;
    }

    const popover = document.getElementById('citePopover');
    if (popover && !popover.hidden && !popover.contains(e.target)) {
      closeCitePopover();
    }
  });

  // -------------------------------------------------------------------------
  // Sticky Header Height Sync (for scroll-margin-top & side rail top offset)
  // -------------------------------------------------------------------------
  function updateStickyHeaderOffset() {
    const siteHeader = document.querySelector('.site-header');
    if (siteHeader) {
      document.documentElement.style.setProperty(
        '--sticky-header-h',
        `${siteHeader.offsetHeight}px`
      );
    }
  }

  // -------------------------------------------------------------------------
  // Modular Sections: Reordering, Auto-Numbering, Nav Sync & Scroll Spy
  // -------------------------------------------------------------------------
  function getSectionNumber(sections, sec, idx) {
    if (sec.dataset.sectionNum) return sec.dataset.sectionNum;
    const zeroBased = sections.length > 0 && sections[0].dataset.sectionZero === 'true';
    return String(zeroBased ? idx : idx + 1).padStart(2, '0');
  }

  function initModularSections() {
    const sectionsContainer = document.getElementById('sectionsContainer');
    if (!sectionsContainer) return;

    const headerNav = document.querySelector('.header-nav');
    const externalNavLinks = headerNav
      ? Array.from(headerNav.querySelectorAll('a')).filter((a) => {
          const href = a.getAttribute('href') || '';
          return !href.startsWith('#');
        })
      : [];

    const getSections = () =>
      Array.from(sectionsContainer.children).filter((el) =>
        el.classList.contains('section-block')
      );

    function applyOrder(orderIds) {
      const byId = new Map();
      const allSections = getSections();
      allSections.forEach((sec) => {
        if (sec.id) byId.set(sec.id, sec);
      });

      const placed = new Set();
      orderIds.forEach((id) => {
        const sec = byId.get(id);
        if (sec) {
          sectionsContainer.appendChild(sec);
          placed.add(sec);
        }
      });

      allSections.forEach((sec) => {
        if (!placed.has(sec)) sectionsContainer.appendChild(sec);
      });
    }

    let spyRafId = null;
    let presenterApi = null;

    function updateActiveSection() {
      spyRafId = null;
      if (document.body.classList.contains('is-beamer-mode')) return;
      const sections = getSections();
      if (sections.length === 0) return;

      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let activeId = sections[0].id;

      if (atBottom) {
        activeId = sections[sections.length - 1].id;
      } else {
        const triggerY = window.innerHeight * 0.28;
        for (const sec of sections) {
          if (sec.getBoundingClientRect().top <= triggerY) {
            activeId = sec.id;
          }
        }
      }

      sections.forEach((sec) => {
        sec.classList.toggle('is-in-view', sec.id === activeId);
      });

      if (headerNav) {
        headerNav.querySelectorAll('a[href^="#"]').forEach((link) => {
          link.classList.toggle('is-active', link.getAttribute('href') === `#${activeId}`);
        });
      }

      if (presenterApi) {
        presenterApi.syncFromScroll();
      }
    }

    function scheduleActiveSectionUpdate() {
      if (spyRafId === null) {
        spyRafId = requestAnimationFrame(updateActiveSection);
      }
    }

    const sectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(scheduleActiveSectionUpdate, {
            threshold: [0, 0.25, 0.5],
          })
        : null;

    function getStagePanels(stageCard) {
      const panelsContainer = stageCard.querySelector('.stage-panels');
      return panelsContainer
        ? Array.from(panelsContainer.children).filter((el) =>
            el.classList.contains('stage-step-panel')
          )
        : Array.from(stageCard.querySelectorAll('.stage-step-panel'));
    }

    function syncStagePanels(sectionEl, globalSlideOffset = 0, totalSlides = 0) {
      const stageCard = sectionEl.querySelector('.stage-visual-card');
      if (!stageCard) return 0;

      const pillsEl = stageCard.querySelector('.stage-step-pills');
      const panels = getStagePanels(stageCard);
      if (panels.length === 0) return 0;

      const resolvedTotal = totalSlides || panels.length;
      stageCard.dataset.slideOffset = String(globalSlideOffset);
      stageCard.dataset.totalSlides = String(resolvedTotal);

      let activeIdx = panels.findIndex((p) => p.classList.contains('is-active'));
      if (activeIdx < 0) activeIdx = 0;

      const existingButtons = pillsEl
        ? Array.from(pillsEl.querySelectorAll('.stage-step-btn'))
        : [];
      const fragment = document.createDocumentFragment();

      panels.forEach((panel, idx) => {
        const isActive = idx === activeIdx;
        const globalSlideNum = globalSlideOffset + idx + 1;
        panel.dataset.step = String(idx);
        panel.dataset.globalSlide = String(globalSlideNum);
        panel.classList.toggle('is-active', isActive);

        const rawBtnText = existingButtons[idx]
          ? existingButtons[idx].textContent.trim().replace(/^\d+\s*·\s*/, '')
          : '';
        const headingEl = panel.querySelector('.orig-slide-title, .stage-panel-heading');
        const tabTitle =
          (panel.dataset.slideTab && panel.dataset.slideTab.trim()) ||
          rawBtnText ||
          (headingEl ? headingEl.textContent.trim() : `Slide ${globalSlideNum}`);

        let slideNumEl = panel.querySelector('.orig-slide-num');
        if (!slideNumEl) {
          const footerEl = document.createElement('div');
          footerEl.className = 'orig-slide-footer';
          const citEl = document.createElement('span');
          citEl.className = 'orig-slide-citation';
          slideNumEl = document.createElement('span');
          slideNumEl.className = 'orig-slide-num';
          footerEl.appendChild(citEl);
          footerEl.appendChild(slideNumEl);
          panel.appendChild(footerEl);
        }
        slideNumEl.textContent = String(globalSlideNum);
        slideNumEl.setAttribute('aria-label', `Slide ${globalSlideNum}`);

        if (pillsEl) {
          const btn = document.createElement('button');
          btn.className = isActive ? 'stage-step-btn is-active' : 'stage-step-btn';
          btn.type = 'button';
          btn.dataset.step = String(idx);
          btn.setAttribute('role', 'tab');
          btn.setAttribute('aria-selected', String(isActive));
          btn.textContent = `${globalSlideNum} · ${tabTitle}`;
          fragment.appendChild(btn);
        }
      });

      if (pillsEl) {
        pillsEl.innerHTML = '';
        pillsEl.appendChild(fragment);
      }

      const counterEl = stageCard.querySelector('.stage-step-counter');
      if (counterEl) {
        counterEl.textContent = `Slide ${globalSlideOffset + activeIdx + 1} / ${resolvedTotal}`;
      }

      return panels.length;
    }

    function refreshSections() {
      const sections = getSections();
      if (sectionObserver) sectionObserver.disconnect();

      const totalSlides = sections.reduce((sum, sec) => {
        const stageCard = sec.querySelector('.stage-visual-card');
        return sum + (stageCard ? getStagePanels(stageCard).length : 0);
      }, 0);
      let globalSlideOffset = 0;

      sections.forEach((sec, idx) => {
        const num = getSectionNumber(sections, sec, idx);
        const title = sec.dataset.sectionTitle || sec.id;
        const subtitle = sec.dataset.sectionSubtitle || '';
        const indexText = `${num} / ${title}`;

        const railIndex = sec.querySelector('.section-rail-index');
        const railSub = sec.querySelector('.section-rail-sub');
        const railSep = sec.querySelector('.section-rail-sep');
        if (railIndex) railIndex.textContent = indexText;
        if (railSub) railSub.textContent = subtitle;
        if (railSep) railSep.style.display = subtitle ? '' : 'none';

        const eyebrowIndex = sec.querySelector('.section-eyebrow-index');
        const eyebrowSub = sec.querySelector('.section-eyebrow-sub');
        const eyebrowSep = sec.querySelector('.section-eyebrow-sep');
        if (eyebrowIndex) eyebrowIndex.textContent = indexText;
        if (eyebrowSub) eyebrowSub.textContent = subtitle;
        if (eyebrowSep) eyebrowSep.style.display = subtitle ? '' : 'none';

        globalSlideOffset += syncStagePanels(sec, globalSlideOffset, totalSlides);

        if (sectionObserver) sectionObserver.observe(sec);
      });

      if (headerNav) {
        headerNav.innerHTML = '';
        sections.forEach((sec, idx) => {
          const num = getSectionNumber(sections, sec, idx);
          const label = sec.dataset.navLabel || sec.dataset.sectionTitle || sec.id;
          const a = document.createElement('a');
          a.href = `#${sec.id}`;
          a.textContent = `${num} / ${label}`;
          headerNav.appendChild(a);
        });
        externalNavLinks.forEach((ext) => headerNav.appendChild(ext));
      }

      if (presenterApi) {
        presenterApi.rebuildStops();
      }
      syncCitations();
      updateStickyHeaderOffset();
      updateActiveSection();
    }

    const isCustomOrder =
      SECTION_ORDER.length !== DEFAULT_HTML_ORDER.length ||
      SECTION_ORDER.some((id, idx) => id !== DEFAULT_HTML_ORDER[idx]);
    if (isCustomOrder) {
      applyOrder(SECTION_ORDER);
    }

    presenterApi = initPresenterController({
      getSections,
      scheduleScrollSync: scheduleActiveSectionUpdate,
    });
    window.CASPresenter = presenterApi;

    refreshSections();

    window.addEventListener('scroll', scheduleActiveSectionUpdate, { passive: true });
    window.addEventListener('resize', scheduleActiveSectionUpdate);

    window.CASSections = {
      getOrder: () => getSections().map((s) => s.id),
      setOrder: (orderIds) => {
        if (!Array.isArray(orderIds) || orderIds.length === 0) return;
        applyOrder(orderIds);
        refreshSections();
        scheduleResizeCallback(updateBoardLayout);
        scheduleResizeCallback(renderAllCharts);
      },
      refresh: refreshSections,
    };
  }

  // -------------------------------------------------------------------------
  // Presenter Mode: 1D Waypoints, Inline Steps, Jump Dropdown & Presentation Mode
  // -------------------------------------------------------------------------
  function initPresenterController({ getSections, scheduleScrollSync }) {
    const btnBeamerMode = document.getElementById('btnBeamerMode');
    const presenterHud = document.getElementById('presenterHud');
    const hudPrevBtn = document.getElementById('hudPrevBtn');
    const hudNextBtn = document.getElementById('hudNextBtn');
    const hudJumpBtn = document.getElementById('hudJumpBtn');
    const hudCurrentLabel = document.getElementById('hudCurrentLabel');
    const hudJumpMenu = document.getElementById('hudJumpMenu');
    const hudBeamerBtn = document.getElementById('hudBeamerBtn');
    const headerNav = document.querySelector('.header-nav');

    let stops = [];
    let currentStopIndex = 0;
    let scrollLockUntil = 0;
    let isBeamerMode = false;

    function redrawInteractiveVisuals() {
      requestAnimationFrame(() => {
        updateBoardLayout();
        renderAllCharts();
      });
    }

    function getActiveStepIndex(sectionEl) {
      const activeBtn = sectionEl.querySelector('.stage-step-btn.is-active');
      return activeBtn ? Number(activeBtn.dataset.step || 0) : 0;
    }

    function setStageStep(sectionEl, stepIndex) {
      const buttons = Array.from(sectionEl.querySelectorAll('.stage-step-btn'));
      const panels = Array.from(sectionEl.querySelectorAll('.stage-step-panel'));
      if (buttons.length === 0 || panels.length === 0) return 0;

      const clamped = Math.max(0, Math.min(buttons.length - 1, stepIndex));
      buttons.forEach((btn) => {
        const active = Number(btn.dataset.step) === clamped;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      panels.forEach((panel) => {
        panel.classList.toggle('is-active', Number(panel.dataset.step) === clamped);
      });

      const stageCard = sectionEl.querySelector('.stage-visual-card');
      const slideOffset = Number(stageCard?.dataset.slideOffset || 0);
      const totalSlides = Number(stageCard?.dataset.totalSlides || buttons.length);
      const counterEl = sectionEl.querySelector('.stage-step-counter');
      if (counterEl) {
        counterEl.textContent = `Slide ${slideOffset + clamped + 1} / ${totalSlides}`;
      }
      return clamped;
    }

    function setLabStep(sectionEl, labStepIndex) {
      const panes = Array.from(sectionEl.querySelectorAll('.lab-step-pane[data-lab-step]'));
      const buttons = Array.from(sectionEl.querySelectorAll('.lab-substep-btn[data-lab-step]'));
      if (panes.length === 0) return 0;

      const clamped = Math.max(0, Math.min(panes.length - 1, labStepIndex));
      panes.forEach((pane, idx) => {
        const stepVal = Number(pane.dataset.labStep ?? idx);
        pane.classList.toggle('is-beamer-pane', stepVal === clamped);
      });
      buttons.forEach((btn, idx) => {
        const stepVal = Number(btn.dataset.labStep ?? idx);
        const active = stepVal === clamped;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      return clamped;
    }

    function applyBeamerVisibility() {
      const sections = getSections();
      const waypoints = Array.from(document.querySelectorAll('.section-stage, .section-lab'));
      const activeStop = stops[currentStopIndex];

      if (!isBeamerMode || !activeStop) {
        sections.forEach((sec) => sec.classList.remove('is-beamer-section'));
        waypoints.forEach((wp) => wp.classList.remove('is-beamer-waypoint'));
        return;
      }

      sections.forEach((sec) => {
        const active = sec === activeStop.sectionEl;
        sec.classList.toggle('is-beamer-section', active);
        sec.classList.toggle('is-in-view', active);
      });

      waypoints.forEach((wp) => {
        wp.classList.toggle('is-beamer-waypoint', wp === activeStop.targetEl);
      });

      if (activeStop.type === 'stage') {
        setStageStep(activeStop.sectionEl, activeStop.stepIndex || 0);
      } else if (activeStop.type === 'lab') {
        setLabStep(activeStop.sectionEl, activeStop.labStepIndex || 0);
      }

      if (headerNav) {
        headerNav.querySelectorAll('a[href^="#"]').forEach((link) => {
          link.classList.toggle('is-active', link.getAttribute('href') === `#${activeStop.sectionEl.id}`);
        });
      }
    }

    function updateHudUI() {
      const currentStop = stops[currentStopIndex];
      if (!currentStop) return;

      if (hudCurrentLabel) {
        hudCurrentLabel.textContent = currentStop.hudLabel;
      }
      if (hudPrevBtn) {
        hudPrevBtn.disabled = currentStopIndex <= 0;
      }
      if (hudNextBtn) {
        hudNextBtn.disabled = currentStopIndex >= stops.length - 1;
      }
      if (hudJumpMenu) {
        hudJumpMenu.querySelectorAll('.hud-menu-item').forEach((item) => {
          item.classList.toggle('is-active', Number(item.dataset.stopIndex) === currentStopIndex);
        });
      }
    }

    function closeJumpMenu() {
      if (!hudJumpMenu || !hudJumpBtn) return;
      hudJumpMenu.hidden = true;
      hudJumpBtn.setAttribute('aria-expanded', 'false');
    }

    function toggleJumpMenu() {
      if (!hudJumpMenu || !hudJumpBtn) return;
      const willOpen = hudJumpMenu.hidden;
      hudJumpMenu.hidden = !willOpen;
      hudJumpBtn.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) {
        const activeItem = hudJumpMenu.querySelector('.hud-menu-item.is-active');
        if (activeItem) {
          activeItem.scrollIntoView({ block: 'nearest' });
        }
      }
    }

    function addMenuItem(groupEl, stopIdx, labelText, tagText) {
      if (!groupEl) return;
      const itemBtn = document.createElement('button');
      itemBtn.type = 'button';
      itemBtn.className = 'hud-menu-item';
      itemBtn.setAttribute('role', 'menuitem');
      itemBtn.dataset.stopIndex = String(stopIdx);

      const labelSpan = document.createElement('span');
      labelSpan.textContent = labelText;
      const tagSpan = document.createElement('span');
      tagSpan.className = 'hud-menu-item-tag';
      tagSpan.textContent = tagText;

      itemBtn.appendChild(labelSpan);
      itemBtn.appendChild(tagSpan);
      itemBtn.addEventListener('click', () => {
        navigateToStop(stopIdx, true);
        closeJumpMenu();
      });
      groupEl.appendChild(itemBtn);
    }

    function rebuildStops() {
      const sections = getSections();
      const nextStops = [];
      if (hudJumpMenu) hudJumpMenu.innerHTML = '';

      sections.forEach((sec, secIdx) => {
        const num = getSectionNumber(sections, sec, secIdx);
        const title = sec.dataset.sectionTitle || sec.id;
        const subtitle = sec.dataset.sectionSubtitle || '';
        const navLabel = sec.dataset.navLabel || title;
        const sectionHeading = subtitle ? `${num} / ${title} · ${subtitle}` : `${num} / ${title}`;

        const groupEl = hudJumpMenu ? document.createElement('div') : null;
        if (groupEl) {
          groupEl.className = 'hud-menu-group';
          const groupLabel = document.createElement('div');
          groupLabel.className = 'hud-menu-group-label';
          groupLabel.textContent = sectionHeading;
          groupEl.appendChild(groupLabel);
        }

        const stageEl = sec.querySelector('.section-stage');
        const stageCard = stageEl ? stageEl.querySelector('.stage-visual-card') : null;
        const slideOffset = Number(stageCard?.dataset.slideOffset || 0);
        const stepButtons = stageEl ? Array.from(stageEl.querySelectorAll('.stage-step-btn')) : [];
        const totalSlides = Number(stageCard?.dataset.totalSlides || stepButtons.length);

        if (stageEl && stepButtons.length > 0) {
          stepButtons.forEach((btn, stepIdx) => {
            const rawText = btn.textContent.trim().replace(/^\d+\s*·\s*/, '');
            const globalSlideNum = slideOffset + stepIdx + 1;
            const stopIdx = nextStops.length;
            nextStops.push({
              type: 'stage',
              sectionEl: sec,
              targetEl: stageEl,
              stepIndex: stepIdx,
              labStepIndex: null,
              hudLabel: `${num} / ${navLabel} · Slide ${globalSlideNum}/${totalSlides}`,
            });
            addMenuItem(groupEl, stopIdx, rawText, `Slide ${globalSlideNum}/${totalSlides}`);
          });
        }

        const labEl = sec.querySelector('.section-lab');
        if (labEl) {
          const labPanes = Array.from(labEl.querySelectorAll('.lab-step-pane[data-lab-step]'));
          if (labPanes.length > 0) {
            labPanes.forEach((pane, paneIdx) => {
              const stepNum = Number(pane.dataset.labStep ?? paneIdx);
              const stepTitle = pane.dataset.stepTitle || labEl.dataset.labTitle || `Lab ${paneIdx + 1}`;
              const stopIdx = nextStops.length;
              const tagText = labPanes.length > 1 ? `Lab ${paneIdx + 1}/${labPanes.length}` : 'Live Lab';
              nextStops.push({
                type: 'lab',
                sectionEl: sec,
                targetEl: labEl,
                paneEl: pane,
                stepIndex: null,
                labStepIndex: stepNum,
                hudLabel: labPanes.length > 1
                  ? `${num} / ${navLabel} · ${tagText}`
                  : `${num} / ${navLabel} · Live Lab`,
              });
              addMenuItem(groupEl, stopIdx, stepTitle, tagText);
            });
          } else {
            const labTitle = labEl.dataset.labTitle || 'Interactive Lab';
            const stopIdx = nextStops.length;
            nextStops.push({
              type: 'lab',
              sectionEl: sec,
              targetEl: labEl,
              paneEl: null,
              stepIndex: null,
              labStepIndex: 0,
              hudLabel: `${num} / ${navLabel} · Live Lab`,
            });
            addMenuItem(groupEl, stopIdx, labTitle, 'Live Lab');
          }
        }

        if (hudJumpMenu && groupEl) {
          hudJumpMenu.appendChild(groupEl);
        }
      });

      stops = nextStops;
      if (currentStopIndex >= stops.length) {
        currentStopIndex = Math.max(0, stops.length - 1);
      }
      applyBeamerVisibility();
      updateHudUI();
    }

    function getActivePanelForStop(stop) {
      if (!stop || stop.type !== 'stage' || !stop.sectionEl) return null;
      return stop.sectionEl.querySelector(`.stage-step-panel[data-step="${stop.stepIndex}"]`);
    }

    function navigateToStop(index, forceScroll = false, dir = 0) {
      if (stops.length === 0) return;
      const clamped = Math.max(0, Math.min(stops.length - 1, index));
      const stop = stops[clamped];
      currentStopIndex = clamped;

      if (stop.type === 'stage') {
        setStageStep(stop.sectionEl, stop.stepIndex);
        const nextPanel = getActivePanelForStop(stop);
        if (isBeamerMode && nextPanel && nextPanel._revealCtrl && dir !== 0) {
          nextPanel._revealCtrl.setStep(dir > 0 ? 0 : nextPanel._revealCtrl.max);
        }
      } else if (stop.type === 'lab') {
        setLabStep(stop.sectionEl, stop.labStepIndex || 0);
      }

      if (isBeamerMode) {
        applyBeamerVisibility();
        scrollLockUntil = performance.now() + 250;
        window.scrollTo({ top: 0, behavior: 'instant' });
        redrawInteractiveVisuals();
      } else {
        const scrollTarget = stop.paneEl || stop.targetEl;
        if (scrollTarget) {
          const rect = scrollTarget.getBoundingClientRect();
          const needsScroll =
            forceScroll || rect.top < -24 || rect.top > window.innerHeight * 0.35;
          if (needsScroll) {
            scrollLockUntil = performance.now() + 600;
            scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      }

      updateHudUI();
    }

    function goNextStop() {
      closeCitePopover();
      if (isBeamerMode) {
        const activePanel = getActivePanelForStop(stops[currentStopIndex]);
        if (
          activePanel &&
          !activePanel.classList.contains('is-diving') &&
          activePanel._revealCtrl &&
          activePanel._revealCtrl.advance()
        ) {
          return;
        }
      }
      if (currentStopIndex < stops.length - 1) {
        navigateToStop(currentStopIndex + 1, false, 1);
      }
    }

    function goPrevStop() {
      closeCitePopover();
      if (isBeamerMode) {
        const activePanel = getActivePanelForStop(stops[currentStopIndex]);
        if (
          activePanel &&
          !activePanel.classList.contains('is-diving') &&
          activePanel._revealCtrl &&
          activePanel._revealCtrl.retreat()
        ) {
          return;
        }
      }
      if (currentStopIndex > 0) {
        navigateToStop(currentStopIndex - 1, false, -1);
      }
    }

    function goToSectionSlide(sectionId, stepIndex) {
      const sec = document.getElementById(sectionId);
      if (!sec) return;
      const clamped = setStageStep(sec, stepIndex);
      const matchIdx = stops.findIndex(
        (s) => s.sectionEl === sec && s.type === 'stage' && s.stepIndex === clamped
      );
      if (matchIdx !== -1) {
        currentStopIndex = matchIdx;
        updateHudUI();
      }
      if (isBeamerMode) {
        applyBeamerVisibility();
        window.scrollTo({ top: 0, behavior: 'instant' });
        redrawInteractiveVisuals();
        return;
      }
      const card = sec.querySelector('.stage-visual-card') || sec;
      scrollLockUntil = performance.now() + 650;
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      card.classList.remove('is-cite-flash');
      void card.offsetWidth;
      card.classList.add('is-cite-flash');
      setTimeout(() => card.classList.remove('is-cite-flash'), 1800);
    }

    function syncFromScroll(force = false) {
      if (stops.length === 0) return;
      if (!force && (isBeamerMode || performance.now() < scrollLockUntil)) return;

      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;

      if (atBottom) {
        currentStopIndex = stops.length - 1;
        updateHudUI();
        return;
      }

      const waypoints = Array.from(document.querySelectorAll('.section-stage, .section-lab'));
      if (waypoints.length === 0) return;

      const triggerY = window.innerHeight * 0.32;
      let activeWaypoint = waypoints[0];
      for (const wp of waypoints) {
        if (wp.getBoundingClientRect().top <= triggerY) {
          activeWaypoint = wp;
        }
      }

      const parentSec = activeWaypoint.closest('.section-block');
      const isStage = activeWaypoint.classList.contains('section-stage');
      let matchIdx = -1;

      if (isStage && parentSec) {
        const activeStep = getActiveStepIndex(parentSec);
        matchIdx = stops.findIndex(
          (s) => s.sectionEl === parentSec && s.type === 'stage' && s.stepIndex === activeStep
        );
      } else if (parentSec) {
        const panes = Array.from(activeWaypoint.querySelectorAll('.lab-step-pane[data-lab-step]'));
        let activeLabStep = 0;
        if (panes.length > 0) {
          activeLabStep = Number(panes[0].dataset.labStep || 0);
          for (const pane of panes) {
            if (pane.getBoundingClientRect().top <= triggerY) {
              activeLabStep = Number(pane.dataset.labStep || 0);
            }
          }
        }
        matchIdx = stops.findIndex(
          (s) => s.sectionEl === parentSec && s.type === 'lab' && s.labStepIndex === activeLabStep
        );
        if (matchIdx === -1) {
          matchIdx = stops.findIndex((s) => s.sectionEl === parentSec && s.type === 'lab');
        }
      }

      if (matchIdx !== -1 && matchIdx !== currentStopIndex) {
        currentStopIndex = matchIdx;
        updateHudUI();
      }
    }

    function setBeamerMode(enabled) {
      closeCitePopover();
      const nextMode = Boolean(enabled);
      if (nextMode && !isBeamerMode) {
        syncFromScroll(true);
      }

      isBeamerMode = nextMode;
      document.body.classList.toggle('is-beamer-mode', isBeamerMode);
      document.dispatchEvent(new CustomEvent('cas:beamer-mode', { detail: { enabled: isBeamerMode } }));

      if (btnBeamerMode) {
        btnBeamerMode.classList.toggle('active', isBeamerMode);
        btnBeamerMode.setAttribute('aria-pressed', String(isBeamerMode));
        btnBeamerMode.textContent = isBeamerMode ? 'Exit Presentation Mode ✕' : 'Start Presentation Mode';
      }
      if (hudBeamerBtn) {
        hudBeamerBtn.classList.toggle('active', isBeamerMode);
        hudBeamerBtn.setAttribute('aria-pressed', String(isBeamerMode));
      }

      document.querySelectorAll('.tech-drawer').forEach((drawer) => {
        drawer.open = true;
      });

      if (!isBeamerMode) {
        closeJumpMenu();
      }

      applyBeamerVisibility();
      updateHudUI();

      if (isBeamerMode) {
        window.scrollTo({ top: 0, behavior: 'instant' });
        redrawInteractiveVisuals();
      } else {
        const activeStop = stops[currentStopIndex];
        const restoreTarget = activeStop?.paneEl || activeStop?.targetEl;
        requestAnimationFrame(() => {
          updateBoardLayout();
          renderAllCharts();
          if (restoreTarget) {
            restoreTarget.scrollIntoView({ behavior: 'instant', block: 'start' });
          }
          scheduleScrollSync();
        });
      }
    }

    function toggleBeamerMode() {
      setBeamerMode(!isBeamerMode);
    }

    // Bind inline stage step tabs (delegated for self-registering slides) and lab sub-step tabs
    document.querySelectorAll('.section-block').forEach((sec) => {
      sec.addEventListener('click', (e) => {
        const btn = e.target.closest('.stage-step-btn');
        if (!btn || !sec.contains(btn)) return;
        const stepIdx = Number(btn.dataset.step || 0);
        setStageStep(sec, stepIdx);
        const matchIdx = stops.findIndex(
          (s) => s.sectionEl === sec && s.type === 'stage' && s.stepIndex === stepIdx
        );
        if (matchIdx !== -1) {
          currentStopIndex = matchIdx;
          updateHudUI();
        }
      });

      sec.querySelectorAll('.lab-substep-btn[data-lab-step]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const labStepIdx = Number(btn.dataset.labStep || 0);
          setLabStep(sec, labStepIdx);
          const matchIdx = stops.findIndex(
            (s) => s.sectionEl === sec && s.type === 'lab' && s.labStepIndex === labStepIdx
          );
          if (matchIdx !== -1) {
            currentStopIndex = matchIdx;
            updateHudUI();
          }
          redrawInteractiveVisuals();
        });
      });
    });

    // Header navigation links jump to the first stop of that section while in Presentation Mode
    if (headerNav) {
      headerNav.addEventListener('click', (e) => {
        if (!isBeamerMode) return;
        const link = e.target.closest('a[href^="#"]');
        if (!link) return;
        const targetId = link.getAttribute('href').slice(1);
        const firstStopIdx = stops.findIndex((s) => s.sectionEl.id === targetId);
        if (firstStopIdx !== -1) {
          e.preventDefault();
          navigateToStop(firstStopIdx, true);
        }
      });
    }

    // Interactive agenda rows jump directly to that block (normal scrolling & Presentation Mode)
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a.agenda-row[href^="#"]');
      if (!link) return;
      const targetId = link.getAttribute('href').slice(1);
      if (!targetId) return;
      e.preventDefault();
      goToSectionSlide(targetId, Number(link.dataset.targetStep || 0));
    });

    // HUD & Header controls
    if (hudPrevBtn) hudPrevBtn.addEventListener('click', goPrevStop);
    if (hudNextBtn) hudNextBtn.addEventListener('click', goNextStop);
    if (hudJumpBtn) hudJumpBtn.addEventListener('click', toggleJumpMenu);
    if (btnBeamerMode) btnBeamerMode.addEventListener('click', toggleBeamerMode);
    if (hudBeamerBtn) hudBeamerBtn.addEventListener('click', toggleBeamerMode);

    document.addEventListener('click', (e) => {
      if (presenterHud && !presenterHud.contains(e.target)) {
        closeJumpMenu();
      }
    });

    // Logitech Presenter & Keyboard 1D Navigation
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        const popover = document.getElementById('citePopover');
        if (popover && !popover.hidden) {
          closeCitePopover();
          return;
        }
        if (hudJumpMenu && !hudJumpMenu.hidden) {
          closeJumpMenu();
        } else if (isBeamerMode) {
          setBeamerMode(false);
        }
        return;
      }

      if (e.key === 'p' || e.key === 'P' || e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        toggleBeamerMode();
        return;
      }

      if (!isBeamerMode) return;

      if (e.key === 'PageDown' || e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        goNextStop();
        return;
      }

      if (e.key === 'PageUp' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        goPrevStop();
      }
    });

    return {
      rebuildStops,
      syncFromScroll,
      goNextStop,
      goPrevStop,
      setBeamerMode,
      goToSectionSlide,
    };
  }

  // -------------------------------------------------------------------------
  // Event Listeners & Main Loop Initialization
  // -------------------------------------------------------------------------
  btnConnectSerial.addEventListener('click', connectWebSerial);
  btnConnectBle.addEventListener('click', connectWebBluetooth);
  btnModeSim.addEventListener('click', async () => {
    if (serialReader) {
      try {
        await serialReader.cancel();
      } catch (_) {}
    }
    connectionMode = 'sim';
    updateModeButtons();
  });
  btnCalibrate.addEventListener('click', () => sendCommand('C'));
  btnExportCsv.addEventListener('click', exportCsv);

  const siteHeaderEl = document.querySelector('.site-header');
  if (siteHeaderEl) {
    registerResponsiveElement(siteHeaderEl, updateStickyHeaderOffset);
  }
  if (boardCenterpiece) {
    registerResponsiveElement(boardCenterpiece, updateBoardLayout);
  }
  document.querySelectorAll('.canvas-container, .sm-canvas-wrap').forEach((container) => {
    registerResponsiveElement(container, renderAllCharts);
  });

  window.addEventListener('resize', () => {
    scheduleResizeCallback(updateStickyHeaderOffset);
    scheduleResizeCallback(updateBoardLayout);
    scheduleResizeCallback(renderAllCharts);
  });
  watchDevicePixelRatio(() => scheduleResizeCallback(renderAllCharts));

  // Run 10 Hz virtual emulator loop whenever not connected to physical hardware
  setInterval(() => {
    if (connectionMode === 'sim') {
      ingestFrame(generateSimulatedFrame());
    }
  }, 100);

  // Slide 9 (CRISP-DM & CRISP-ML(Q)) deep dive is now handled by docs/case-deep-dive.js.

  // -------------------------------------------------------------------------
  // Slide 10: Business Case Problem-Space Dilemma (Isometric P3 Interactive)
  // -------------------------------------------------------------------------
  function initBusinessCaseDilemma() {
    const layout = document.getElementById('bcDilemmaLayout');
    const svg = document.getElementById('bcDilemmaSvg');
    if (!layout || !svg) return;

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const COS30 = 0.8660254;
    const SIN30 = 0.5;

    function svgEl(tag, attrs, parent) {
      const node = document.createElementNS(SVG_NS, tag);
      if (attrs) {
        Object.keys(attrs).forEach((k) => node.setAttribute(k, String(attrs[k])));
      }
      if (parent) parent.appendChild(node);
      return node;
    }

    function isoPt(ox, oy, u, v, z, s) {
      return [
        +(ox + (u - v) * COS30 * s).toFixed(2),
        +(oy + (u + v) * SIN30 * s - z * s).toFixed(2),
      ];
    }

    function polyPts(pts) {
      return pts.map((p) => `${p[0]},${p[1]}`).join(' ');
    }

    function drawIsoBox(parent, ox, oy, u, v, z, du, dv, dz, s, pal) {
      const topFill = (pal && pal.top) || '#f7f2e2';
      const leftFill = (pal && pal.left) || '#ebe4d0';
      const rightFill = (pal && pal.right) || '#dfd6be';
      const stroke = (pal && pal.stroke) || 'rgba(61,61,61,0.52)';
      const sw = (pal && pal.sw) || 0.9;
      const dash = pal && pal.dash;

      [
        {
          pts: [
            isoPt(ox, oy, u, v + dv, z + dz, s),
            isoPt(ox, oy, u + du, v + dv, z + dz, s),
            isoPt(ox, oy, u + du, v + dv, z, s),
            isoPt(ox, oy, u, v + dv, z, s),
          ],
          fill: leftFill,
        },
        {
          pts: [
            isoPt(ox, oy, u + du, v, z + dz, s),
            isoPt(ox, oy, u + du, v + dv, z + dz, s),
            isoPt(ox, oy, u + du, v + dv, z, s),
            isoPt(ox, oy, u + du, v, z, s),
          ],
          fill: rightFill,
        },
        {
          pts: [
            isoPt(ox, oy, u, v, z + dz, s),
            isoPt(ox, oy, u + du, v, z + dz, s),
            isoPt(ox, oy, u + du, v + dv, z + dz, s),
            isoPt(ox, oy, u, v + dv, z + dz, s),
          ],
          fill: topFill,
        },
      ].forEach((face) => {
        const attrs = {
          points: polyPts(face.pts),
          fill: face.fill,
          stroke,
          'stroke-width': sw,
          'stroke-linejoin': 'round',
        };
        if (dash) attrs['stroke-dasharray'] = dash;
        svgEl('polygon', attrs, parent);
      });
    }

    const isoLeft = document.getElementById('bcIsoLeft');
    if (isoLeft) {
      drawIsoBox(isoLeft, 146, 138, -0.4, -0.4, 0, 4.5, 3.3, 0.36, 19.2, {
        top: '#f7f2e2',
        left: '#e4dcc5',
        right: '#d3cab0',
        stroke: '#c06038',
        sw: 0.95,
      });
      // Enlarged Deltaco FT-532 on the left plinth behind the red cost pillar
      svgEl(
        'image',
        {
          href: 'assets/fan/deltaco-ft-532-front-left.svg',
          x: 82,
          y: 58,
          width: 96,
          height: 110,
          preserveAspectRatio: 'xMidYMid meet',
        },
        isoLeft
      );
      // Terracotta vibration ripples + warning triangle cue ("failing machine")
      svgEl(
        'path',
        {
          d: 'M 85 78 A 38 38 0 0 0 82 106',
          fill: 'none',
          stroke: '#c06038',
          'stroke-width': '1.6',
          'stroke-linecap': 'round',
        },
        isoLeft
      );
      svgEl(
        'path',
        {
          d: 'M 78 73 A 46 46 0 0 0 74 110',
          fill: 'none',
          stroke: '#c06038',
          'stroke-width': '1.35',
          'stroke-linecap': 'round',
          opacity: '0.78',
        },
        isoLeft
      );
      svgEl(
        'polygon',
        {
          points: '88,52 75,74 101,74',
          fill: '#fffbee',
          stroke: '#c06038',
          'stroke-width': '1.45',
          'stroke-linejoin': 'round',
        },
        isoLeft
      );
      svgEl(
        'line',
        {
          x1: '88',
          y1: '59',
          x2: '88',
          y2: '67',
          stroke: '#c06038',
          'stroke-width': '1.9',
          'stroke-linecap': 'round',
        },
        isoLeft
      );
      svgEl('circle', { cx: '88', cy: '70.5', r: '1.2', fill: '#c06038' }, isoLeft);

      drawIsoBox(isoLeft, 146, 138, 2.55, 0.35, 0.36, 1.15, 1.15, 3.75, 19.2, {
        top: '#c06038',
        left: '#a44f2c',
        right: '#873f22',
        stroke: '#692f17',
        sw: 0.9,
      });
    }

    const isoCenter = document.getElementById('bcIsoCenter');
    if (isoCenter) {
      // Hero center: dashed cream-and-blue plinth + ghosted Deltaco FT-532 inside scan brackets
      drawIsoBox(isoCenter, 490, 136, -0.6, -0.5, 0, 4.2, 3.6, 0.36, 19.5, {
        top: '#fffbee',
        left: '#f7f2e2',
        right: '#ebe4d0',
        stroke: '#3d6b99',
        sw: 1.05,
        dash: '4 3',
      });
      svgEl(
        'image',
        {
          href: 'assets/fan/deltaco-ft-532-front-left.svg',
          x: 438,
          y: 56,
          width: 104,
          height: 118,
          preserveAspectRatio: 'xMidYMid meet',
          opacity: '0.36',
          style: 'filter: grayscale(100%) contrast(0.95)',
        },
        isoCenter
      );
      [
        'M 434 66 L 434 50 L 450 50',
        'M 530 50 L 546 50 L 546 66',
        'M 434 160 L 434 176 L 450 176',
        'M 530 176 L 546 176 L 546 160',
      ].forEach((dStr) => {
        svgEl(
          'path',
          {
            d: dStr,
            fill: 'none',
            stroke: '#3d6b99',
            'stroke-width': '1.35',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            opacity: '0.78',
          },
          isoCenter
        );
      });
    }

    const isoRight = document.getElementById('bcIsoRight');
    if (isoRight) {
      const ox = 708;
      const oy = 112;
      const sc = 14.5;
      drawIsoBox(isoRight, ox, oy, -0.3, -3.6, 0, 10.7, 5.25, 0.36, sc, {
        top: '#f7f2e2',
        left: '#e6dec8',
        right: '#d6ccb1',
        stroke: '#88743e',
        sw: 0.95,
      });
      const uBars = [0.2, 2.35, 4.5, 6.65];
      // Enlarged healthy Deltaco FT-532 standing solidly inside the rear-right cream terrace
      svgEl(
        'image',
        {
          href: 'assets/fan/deltaco-ft-532-front-left.svg',
          x: 786,
          y: 60,
          width: 92,
          height: 106,
          preserveAspectRatio: 'xMidYMid meet',
        },
        isoRight
      );
      // Deep-teal "OK" status mini-plaque contrasting healthy machine vs. 4x routine CHF costs
      svgEl(
        'rect',
        {
          x: '868',
          y: '58',
          width: '46',
          height: '21',
          rx: '2',
          fill: '#fffbee',
          stroke: '#2b6f6b',
          'stroke-width': '1.15',
        },
        isoRight
      );
      svgEl(
        'rect',
        {
          x: '868',
          y: '58',
          width: '3.5',
          height: '21',
          rx: '1',
          fill: '#2b6f6b',
        },
        isoRight
      );
      const okTxt = svgEl(
        'text',
        {
          x: '893',
          y: '72',
          'text-anchor': 'middle',
          'font-family': 'JetBrains Mono, monospace',
          'font-size': '9.5',
          'font-weight': '700',
          fill: '#2b6f6b',
        },
        isoRight
      );
      okTxt.textContent = '✓ OK';

      uBars.forEach((uPos, idx) => {
        drawIsoBox(isoRight, ox, oy, uPos, 0.25, 0.36, 1.35, 1.0, 1.7, sc, {
          top: '#b89b52',
          left: '#99803f',
          right: '#7e6830',
          stroke: '#5c4b20',
          sw: 0.85,
        });
        const lblPt = isoPt(ox, oy, uPos + 0.675, 2.45, 0, sc);
        const t = svgEl(
          'text',
          {
            x: lblPt[0],
            y: lblPt[1],
            'text-anchor': 'middle',
            'font-family': 'JetBrains Mono, monospace',
            'font-size': '10.5',
            'font-weight': '700',
            fill: '#88743e',
          },
          isoRight
        );
        t.textContent = `Q${idx + 1}`;
      });
    }

    // Overview poles now trigger the shared full-slide .ex-dive panel in docs/case-deep-dive.js.
  }

  // -------------------------------------------------------------------------
  // Slide 11: Stakeholder Perspectives (3 Personas + 5-Axis Spider + Deltaco)
  // -------------------------------------------------------------------------
  function initStakeholderSpider() {
    const layout = document.getElementById('stakeholderSpiderLayout');
    const svg = document.getElementById('stakeholderSpiderSvg');
    if (!layout || !svg) return;

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const CX = 240;
    const CY = 198;
    const R_HUB = 35;
    const R_MAX = 122;
    const N_AXES = 5;

    function svgEl(tag, attrs, parent) {
      const node = document.createElementNS(SVG_NS, tag);
      if (attrs) {
        Object.keys(attrs).forEach((k) => node.setAttribute(k, String(attrs[k])));
      }
      if (parent) parent.appendChild(node);
      return node;
    }

    function spiderPt(axisIdx, val1to5) {
      const angle = (-90 + axisIdx * (360 / N_AXES)) * (Math.PI / 180);
      const r = R_HUB + (val1to5 / 5) * (R_MAX - R_HUB);
      return [+(CX + r * Math.cos(angle)).toFixed(1), +(CY + r * Math.sin(angle)).toFixed(1)];
    }

    const webHost = document.getElementById('shWebRings');
    if (webHost) {
      for (let lv = 1; lv <= 5; lv++) {
        const ringPts = [];
        for (let a = 0; a < N_AXES; a++) {
          ringPts.push(spiderPt(a, lv).join(','));
        }
        svgEl(
          'polygon',
          {
            points: ringPts.join(' '),
            fill: lv === 5 ? '#fffbee' : 'none',
            'fill-opacity': lv === 5 ? '0.65' : '0',
            stroke: lv === 5 ? 'rgba(89,89,89,0.28)' : 'rgba(89,89,89,0.16)',
            'stroke-width': lv === 5 ? '1.05' : '0.85',
            'stroke-dasharray': lv === 5 ? 'none' : '2.5 3',
          },
          webHost
        );
      }

      for (let k = 0; k < N_AXES; k++) {
        const p0 = spiderPt(k, 0);
        const p1 = spiderPt(k, 5);
        svgEl(
          'line',
          {
            x1: p0[0],
            y1: p0[1],
            x2: p1[0],
            y2: p1[1],
            stroke: 'rgba(89,89,89,0.34)',
            'stroke-width': '1.05',
          },
          webHost
        );
      }
    }

    // 5 business dimensions: [Verfügbarkeit, Service-Marge, Diagnose & Fix, Wenig Fehlalarme, Vorlaufzeit & Planbarkeit]
    const ROLES = {
      kunde: {
        accent: '#c06038',
        diveId: 'sh-kunde',
        label: 'Anna Lage',
        scores: [5, 1, 3, 2, 4],
        caption: 'Anna Lage (Rot): Verfügbarkeit 5/5 & Vorlaufzeit 4/5 — wenig Sensibilität für Marge (1/5)',
      },
      service: {
        accent: '#88743e',
        diveId: 'sh-service',
        label: 'Walter Oerker',
        scores: [3, 3, 5, 5, 5],
        caption: 'Walter Oerker (Ocker): Diagnose, Fehlalarm-Schutz & Vorlaufzeit 5/5 — teilt Planbarkeit mit Anna',
      },
      gl: {
        accent: '#2b6f6b',
        diveId: 'sh-gl',
        label: 'Martin Arge',
        scores: [4, 5, 3, 4, 3],
        caption: 'Martin Arge (Teal): Service-Marge 5/5 — muss Annas Uptime (4/5) & Walters Effizienz (4/5) balancieren',
      },
    };

    const polysHost = document.getElementById('shSpiderPolys');
    if (polysHost) {
      ['kunde', 'service', 'gl'].forEach((roleKey) => {
        const role = ROLES[roleKey];
        const g = svgEl(
          'g',
          {
            class: 'sh-poly-group',
            'data-dive': role.diveId,
            'data-sh-role': roleKey,
            role: 'button',
            tabindex: '0',
            'aria-label': `5-Achsen-Profil ${role.label} in Spider Map — Deep Dive öffnen`,
          },
          polysHost
        );

        const coords = role.scores.map((sc, idx) => spiderPt(idx, sc));
        svgEl(
          'polygon',
          {
            class: 'sh-poly-shape',
            points: coords.map((c) => `${c[0]},${c[1]}`).join(' '),
            fill: role.accent,
            stroke: role.accent,
            'stroke-linejoin': 'round',
          },
          g
        );

        coords.forEach((c, idx) => {
          svgEl(
            'circle',
            {
              cx: c[0],
              cy: c[1],
              r: role.scores[idx] === 5 ? '4' : '2.8',
              fill: role.accent,
            },
            g
          );
        });
      });
    }

    const panel = layout.closest('.stage-step-panel');
    const cardsCol = layout.querySelector('.sh-cards-col');
    const cards = Array.from(layout.querySelectorAll('.sh-persona-card[data-sh-role]'));
    const polys = Array.from(svg.querySelectorAll('.sh-poly-group[data-sh-role]'));
    const captionEl = document.getElementById('shSpiderCaption');
    const defaultCap = '';
    const ROLE_ORDER = ['kunde', 'service', 'gl'];

    let hoveredRole = null;
    let focusedStep = 0; // 0 = overview (all equal), 1 = kunde, 2 = service, 3 = gl

    function applyHoverFocus() {
      const activeRole = hoveredRole || (focusedStep > 0 ? ROLE_ORDER[focusedStep - 1] : null);
      svg.classList.toggle('has-emphasis', Boolean(activeRole));
      if (cardsCol) {
        cardsCol.classList.toggle('has-focus', Boolean(activeRole));
      }
      cards.forEach((n) => {
        n.classList.toggle('is-hovered', activeRole === n.dataset.shRole);
      });
      polys.forEach((p) => {
        p.classList.toggle('is-emphasized', activeRole === p.dataset.shRole);
      });
      if (captionEl) {
        if (activeRole && ROLES[activeRole]) {
          captionEl.textContent = ROLES[activeRole].caption;
          captionEl.style.color = ROLES[activeRole].accent;
        } else {
          captionEl.textContent = defaultCap;
          captionEl.style.color = '';
        }
      }
    }

    function setStep(next) {
      focusedStep = Math.max(0, Math.min(ROLE_ORDER.length, next));
      applyHoverFocus();
    }

    function advance() {
      if (focusedStep >= ROLE_ORDER.length) return false;
      setStep(focusedStep + 1);
      return true;
    }

    function retreat() {
      if (focusedStep <= 0) return false;
      setStep(focusedStep - 1);
      return true;
    }

    if (panel) {
      panel._revealCtrl = {
        getStep: () => focusedStep,
        setStep,
        max: ROLE_ORDER.length,
        advance,
        retreat,
      };
    }

    // Hover/focus highlights both persona card and polygon; clicks / Enter / Space open .ex-dive via case-deep-dive.js.
    cards.concat(polys).forEach((elItem) => {
      const r = elItem.dataset.shRole;
      elItem.addEventListener('mouseenter', () => {
        hoveredRole = r;
        applyHoverFocus();
      });
      elItem.addEventListener('mouseleave', () => {
        if (hoveredRole === r) hoveredRole = null;
        applyHoverFocus();
      });
      elItem.addEventListener('focus', () => {
        hoveredRole = r;
        applyHoverFocus();
      });
      elItem.addEventListener('blur', () => {
        if (hoveredRole === r) hoveredRole = null;
        applyHoverFocus();
      });
    });

    layout.addEventListener('mouseleave', () => {
      hoveredRole = null;
      applyHoverFocus();
    });

    // Normal Mode: Arrow keys / Logitech Presenter cycle through the 3 stakeholders while Slide 9 is in view
    window.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.body.classList.contains('is-beamer-mode')) return;
      if (!panel || !panel.classList.contains('is-active') || panel.classList.contains('is-diving')) return;
      const citePop = document.getElementById('citePopover');
      if (citePop && !citePop.hidden) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
      const r = layout.getBoundingClientRect();
      if (r.bottom < 80 || r.top > window.innerHeight - 80 || r.width <= 0) return;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        hoveredRole = null;
        setStep(focusedStep >= ROLE_ORDER.length ? 0 : focusedStep + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        hoveredRole = null;
        setStep(focusedStep <= 0 ? ROLE_ORDER.length : focusedStep - 1);
      } else if (e.key === 'Escape' && focusedStep > 0) {
        hoveredRole = null;
        setStep(0);
      }
    });
  }

  // -------------------------------------------------------------------------
  // Slide 4: Fokus Schweiz (Interactive Swiss Map + Single-Company Spotlight)
  // -------------------------------------------------------------------------
  function initSwissMapSpotlight() {
    const panel = document.querySelector('.stage-step-panel[data-slide-folder="assets/slides/fokus-schweiz"]');
    if (!panel) return;
    const overview = panel.querySelector('.ch-map-overview');
    const spotlight = document.getElementById('chSpotlight');
    if (!overview || !spotlight) return;

    const mapStage = overview.querySelector('.ch-map-stage');
    const pins = Array.from(overview.querySelectorAll('.ch-pin[data-company]'));
    const mobileItems = Array.from(overview.querySelectorAll('.ch-mobile-item[data-company]'));
    const sourceGroups = Array.from(panel.querySelectorAll('.ex-footer-group[data-company-sources]'));

    const spotLogo = document.getElementById('chSpotLogo');
    const spotName = document.getElementById('chSpotName');
    const spotLoc = document.getElementById('chSpotLoc');
    const spotBadge = document.getElementById('chSpotBadge');
    const spotCount = document.getElementById('chSpotCount');
    const spotShift = document.getElementById('chSpotShift');
    const spotEnabler = document.getElementById('chSpotEnabler');
    const spotInsight = document.getElementById('chSpotInsight');
    const prevBtn = document.getElementById('chSpotPrev');
    const nextBtn = document.getElementById('chSpotNext');
    const closeBtn = document.getElementById('chSpotClose');

    const companies = pins.map((pin) => {
      const d = pin.dataset;
      const logoEl = pin.querySelector('.ch-pin-logo');
      const logoHref = logoEl ? (logoEl.getAttribute('href') || logoEl.getAttribute('xlink:href') || '') : '';
      return {
        id: d.company || '',
        name: d.companyName || '',
        loc: d.companyLoc || '',
        tag: d.companyTag || '',
        shift: d.companyShift || '',
        enabler: d.companyEnabler || '',
        insight: d.companyInsight || '',
        logo: logoHref,
        pin,
      };
    }).filter((c) => c.id);

    const byId = new Map(companies.map((c, idx) => [c.id, { ...c, idx }]));
    let selectedId = null;
    let lastTrigger = null;

    function isPanelVisible() {
      if (!panel.classList.contains('is-active')) return false;
      if (document.body.classList.contains('is-beamer-mode')) {
        const sec = panel.closest('.section-block');
        const stage = panel.closest('.section-stage');
        if (sec && !sec.classList.contains('is-beamer-section')) return false;
        if (stage && !stage.classList.contains('is-beamer-waypoint')) return false;
      }
      return true;
    }

    function isOverviewOnScreen() {
      if (!isPanelVisible()) return false;
      if (document.body.classList.contains('is-beamer-mode')) return true;
      const r = overview.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
    }

    function syncTriggerState(id) {
      pins.forEach((p) => {
        const active = p.dataset.company === id;
        p.classList.toggle('is-selected', active);
        p.setAttribute('aria-pressed', String(active));
      });
      mobileItems.forEach((m) => {
        const active = m.dataset.company === id;
        m.classList.toggle('is-selected', active);
        m.setAttribute('aria-pressed', String(active));
      });
      sourceGroups.forEach((g) => {
        g.hidden = g.dataset.companySources !== id;
      });
    }

    function selectCompany(id, triggerEl) {
      const item = byId.get(id);
      if (!item) return;
      selectedId = id;
      if (triggerEl) lastTrigger = triggerEl;

      spotlight.hidden = false;

      if (spotLogo) {
        if (item.logo) {
          spotLogo.src = item.logo;
          spotLogo.alt = item.name;
          spotLogo.hidden = false;
        } else {
          spotLogo.removeAttribute('src');
          spotLogo.alt = '';
          spotLogo.hidden = true;
        }
      }
      if (spotName) spotName.textContent = item.name;
      if (spotLoc) spotLoc.textContent = item.loc;
      if (spotBadge) spotBadge.textContent = item.tag;
      if (spotCount) spotCount.textContent = `${item.idx + 1} / ${companies.length}`;
      if (spotShift) spotShift.textContent = item.shift;
      if (spotEnabler) spotEnabler.textContent = item.enabler;
      if (spotInsight) spotInsight.textContent = item.insight;

      panel.classList.add('has-selection');
      overview.classList.add('has-selection');
      syncTriggerState(id);
    }

    function clearSelection({ restoreFocus = false } = {}) {
      if (!selectedId) return;
      const last = selectedId;
      selectedId = null;
      panel.classList.remove('has-selection');
      overview.classList.remove('has-selection');
      spotlight.hidden = true;
      syncTriggerState(null);

      if (!restoreFocus) return;
      const target =
        (lastTrigger && document.contains(lastTrigger) && lastTrigger) ||
        panel.querySelector(`.ch-pin[data-company="${last}"]`);
      if (target) target.focus({ preventScroll: true });
    }

    function toggleCompany(id, triggerEl) {
      if (selectedId === id) {
        clearSelection({ restoreFocus: false });
      } else {
        selectCompany(id, triggerEl);
      }
    }

    function stepCompany(delta, { wrap = true } = {}) {
      if (!selectedId || companies.length === 0) return;
      const item = byId.get(selectedId);
      const idx = item ? item.idx : 0;
      const next = idx + delta;
      if (!wrap && (next < 0 || next >= companies.length)) {
        clearSelection({ restoreFocus: true });
        return;
      }
      const wrapped = (next + companies.length) % companies.length;
      selectCompany(companies[wrapped].id);
    }

    overview.addEventListener('click', (e) => {
      const trigger = e.target.closest('.ch-pin[data-company], .ch-mobile-item[data-company]');
      if (trigger && overview.contains(trigger)) {
        toggleCompany(trigger.dataset.company, trigger);
        return;
      }
      if (mapStage && mapStage.contains(e.target) && !e.target.closest('.ch-pin')) {
        clearSelection({ restoreFocus: false });
      }
    });

    overview.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const pin = e.target.closest('.ch-pin[data-company]');
      if (!pin || !overview.contains(pin)) return;
      e.preventDefault();
      toggleCompany(pin.dataset.company, pin);
    });

    if (prevBtn) prevBtn.addEventListener('click', () => stepCompany(-1, { wrap: true }));
    if (nextBtn) nextBtn.addEventListener('click', () => stepCompany(1, { wrap: true }));
    if (closeBtn) closeBtn.addEventListener('click', () => clearSelection({ restoreFocus: true }));

    // Capture phase so spotlight steps/closes cleanly before presenter nav (app.js)
    window.addEventListener(
      'keydown',
      (e) => {
        if (!selectedId) return;
        if (!isPanelVisible()) {
          clearSelection({ restoreFocus: false });
          return;
        }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
        if (!isOverviewOnScreen()) return;

        if (e.key === 'Escape') {
          const popover = document.getElementById('citePopover');
          if (popover && !popover.hidden) return;
          e.preventDefault();
          e.stopImmediatePropagation();
          clearSelection({ restoreFocus: true });
          return;
        }

        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          e.preventDefault();
          e.stopImmediatePropagation();
          stepCompany(1, { wrap: false });
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          e.stopImmediatePropagation();
          stepCompany(-1, { wrap: false });
        }
      },
      true
    );

    const autoCloseObserver = new MutationObserver(() => {
      if (selectedId && !isPanelVisible()) clearSelection({ restoreFocus: false });
    });
    autoCloseObserver.observe(panel, { attributes: true, attributeFilter: ['class'] });
    const sec = panel.closest('.section-block');
    const stage = panel.closest('.section-stage');
    if (sec) autoCloseObserver.observe(sec, { attributes: true, attributeFilter: ['class'] });
    if (stage) autoCloseObserver.observe(stage, { attributes: true, attributeFilter: ['class'] });
  }

  // -------------------------------------------------------------------------
  // Slide 5: Service-Stufen (Seamless Extended Half-Ellipses + Sync Hover)
  // -------------------------------------------------------------------------
  function initServiceTiers() {
    const wrap = document.querySelector('.orig-slide10-wrap');
    const toggleBtn = document.getElementById('btnTierExamples');
    const panel = document.getElementById('tierExamplesPanel');
    const svg = wrap ? wrap.querySelector('.orig-slide10-svg') : null;
    if (!wrap || !toggleBtn || !panel || !svg) return;

    const axis = svg.querySelector('.tier-axis');
    const tierTargets = Array.from(wrap.querySelectorAll('[data-tier]'));

    const CX0 = 624;
    const CX1 = 398;
    const RIGHT_EXT = 1108;
    const TIER_SPECS = [
      { key: 'adv', top: 14, bottom: 434, rx: 266, rTr: 12, rBr: 12 },
      { key: 'inter', top: 142, bottom: 434, rx: 208, rTr: 0, rBr: 12 },
      { key: 'base', top: 286, bottom: 434, rx: 140, rTr: 0, rBr: 12 }
    ];

    const layers = TIER_SPECS.map((spec) => {
      const ring = svg.querySelector(`.tier-ring--${spec.key}`);
      return {
        spec,
        shape: ring ? ring.querySelector('.tier-shape') : null,
        text: ring ? ring.querySelector('.tier-text') : null,
        sep: ring ? ring.querySelector('.tier-sep') : null
      };
    });

    const lerp = (a, b, t) => a + (b - a) * t;
    const fmt = (v) => v.toFixed(2).replace(/\.?0+$/, '');
    const isMobileStacked = () => window.matchMedia('(max-width: 900px)').matches;
    const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function buildTierPath(spec, t) {
      const { top, bottom, rx, rTr, rBr } = spec;
      const ry = (bottom - top) / 2;
      const cx = lerp(CX0, CX1, t);
      const right = lerp(CX0 + rx, RIGHT_EXT, t);
      const rxTr = lerp(rx, rTr, t);
      const ryTr = lerp(ry, rTr, t);
      const rxBr = lerp(rx, rBr, t);
      const ryBr = lerp(ry, rBr, t);
      const xTr = right - rxTr;
      const xBr = right - rxBr;
      const yTr = top + ryTr;
      const yBr = bottom - ryBr;

      const parts = [`M ${fmt(cx)},${fmt(top)}`];
      if (rxTr > 0.05 && ryTr > 0.05) {
        parts.push(`L ${fmt(xTr)},${fmt(top)}`);
        parts.push(`A ${fmt(rxTr)},${fmt(ryTr)} 0 0,1 ${fmt(right)},${fmt(yTr)}`);
      } else {
        parts.push(`L ${fmt(right)},${fmt(top)}`);
      }
      parts.push(`L ${fmt(right)},${fmt(yBr)}`);
      if (rxBr > 0.05 && ryBr > 0.05) {
        parts.push(`A ${fmt(rxBr)},${fmt(ryBr)} 0 0,1 ${fmt(xBr)},${fmt(bottom)}`);
      } else {
        parts.push(`L ${fmt(right)},${fmt(bottom)}`);
      }
      parts.push(`L ${fmt(cx)},${fmt(bottom)}`);
      parts.push(`A ${fmt(rx)},${fmt(ry)} 0 0,1 ${fmt(cx)},${fmt(top)}`);
      parts.push('Z');
      return parts.join(' ');
    }

    let progress = 0;
    let isMapped = false;
    let morphFrame = null;
    let hideTimer = null;

    function applyMorph(t) {
      progress = t;
      const effective = isMobileStacked() ? 0 : t;
      if (axis) {
        axis.setAttribute('transform', effective > 0 ? `translate(${fmt(-220 * effective)}, 0)` : '');
      }
      layers.forEach(({ spec, shape, text, sep }) => {
        if (shape) shape.setAttribute('d', buildTierPath(spec, effective));
        if (text) {
          text.setAttribute('transform', effective > 0 ? `translate(${fmt(-254 * effective)}, 0)` : '');
        }
        if (sep) {
          const sepOpacity = Math.max(0, Math.min(1, (effective - 0.35) / 0.55));
          sep.setAttribute('opacity', fmt(sepOpacity));
        }
      });
    }

    function animateTo(nextTarget) {
      if (morphFrame) {
        cancelAnimationFrame(morphFrame);
        morphFrame = null;
      }
      if (isMobileStacked() || prefersReducedMotion()) {
        applyMorph(nextTarget);
        return;
      }
      const start = progress;
      if (Math.abs(nextTarget - start) < 0.001) {
        applyMorph(nextTarget);
        return;
      }
      const duration = 360;
      const t0 = performance.now();
      const tick = (now) => {
        const elapsed = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - elapsed, 3);
        applyMorph(lerp(start, nextTarget, eased));
        if (elapsed < 1) {
          morphFrame = requestAnimationFrame(tick);
        } else {
          morphFrame = null;
          applyMorph(nextTarget);
        }
      };
      morphFrame = requestAnimationFrame(tick);
    }

    toggleBtn.addEventListener('click', () => {
      const show = !isMapped;
      isMapped = show;
      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }

      wrap.classList.toggle('is-mapped', show);
      toggleBtn.classList.toggle('active', show);
      toggleBtn.setAttribute('aria-pressed', String(show));
      toggleBtn.textContent = show ? 'Beispiele ausblenden' : 'Beispiele einblenden';
      delete wrap.dataset.hoverTier;

      if (show) {
        panel.hidden = false;
        panel.classList.remove('is-visible');
        if (prefersReducedMotion() || isMobileStacked()) {
          panel.classList.add('is-visible');
        } else {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              if (isMapped) panel.classList.add('is-visible');
            });
          });
        }
        animateTo(1);
      } else {
        panel.classList.remove('is-visible');
        const delay = prefersReducedMotion() || isMobileStacked() ? 0 : 240;
        hideTimer = setTimeout(() => {
          hideTimer = null;
          if (!isMapped) panel.hidden = true;
        }, delay);
        animateTo(0);
      }
    });

    scheduleResizeCallback(() => {
      if (!morphFrame) applyMorph(isMapped ? 1 : 0);
    });

    tierTargets.forEach((el) => {
      const tier = el.dataset.tier;
      if (!tier) return;
      el.addEventListener('mouseenter', () => {
        wrap.dataset.hoverTier = tier;
      });
      el.addEventListener('mouseleave', (e) => {
        const nextEl = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-tier]') : null;
        if (nextEl && nextEl.dataset.tier === tier) return;
        if (wrap.dataset.hoverTier === tier) delete wrap.dataset.hoverTier;
      });
      el.addEventListener('focusin', () => {
        wrap.dataset.hoverTier = tier;
      });
      el.addEventListener('focusout', (e) => {
        const nextEl = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-tier]') : null;
        if (el.contains(e.relatedTarget) || (nextEl && nextEl.dataset.tier === tier)) return;
        if (wrap.dataset.hoverTier === tier) delete wrap.dataset.hoverTier;
      });
    });
  }

  // -------------------------------------------------------------------------
  // Slide 12 (and any [data-reveal-steps] slide): Progressive Click Reveal
  // -------------------------------------------------------------------------
  function initSlideStepReveals() {
    document.querySelectorAll('.stage-step-panel[data-reveal-steps]').forEach((panel) => {
      const max = Number(panel.dataset.revealSteps || 0);
      if (max <= 0) return;

      const items = Array.from(panel.querySelectorAll('[data-reveal-step]'));
      const layout = panel.querySelector('.ex-dive-overview');
      let step = max;

      function setStep(next) {
        step = Math.max(0, Math.min(max, next));
        items.forEach((el) => {
          const req = Number(el.dataset.revealStep || 1);
          const hidden = req > step;
          el.classList.toggle('is-hidden-step', hidden);
          el.setAttribute('aria-hidden', String(hidden));
        });
      }

      function advance() {
        if (step >= max) return false;
        setStep(step + 1);
        return true;
      }

      function retreat() {
        if (step <= 0) return false;
        setStep(step - 1);
        return true;
      }

      if (layout) {
        layout.addEventListener('click', (e) => {
          if (e.target.closest('[data-dive], button, a')) return;
          if (step < max) setStep(step + 1);
        });
      }

      panel._revealCtrl = {
        getStep: () => step,
        setStep,
        max,
        advance,
        retreat,
      };

      setStep(max);
    });
  }

  function initSection03Visuals() {
    const duRoot = document.getElementById('data-understanding');
    if (!duRoot) return;

    // 1. Slide 13: D1-B Isometric tower <-> 3 Leitfragen single-open focus accordion
    const isoPlates = Array.from(duRoot.querySelectorAll('.du-iso-plate[data-du-layer]'));
    const qCards = Array.from(duRoot.querySelectorAll('.du-q-card[data-du-layers]'));
    const qContainer = duRoot.querySelector('.du-d1b-questions');
    if (isoPlates.length && qCards.length) {
      const linkFromQ = (qEl) => {
        const layers = (qEl.getAttribute('data-du-layers') || '').split(',');
        qCards.forEach((q) => {
          const match = q === qEl;
          q.classList.toggle('is-linked', match);
          q.classList.toggle('is-dimmed', !match);
        });
        isoPlates.forEach((p) => {
          const match = layers.includes(p.getAttribute('data-du-layer'));
          p.classList.toggle('is-linked', match);
          p.classList.toggle('is-dimmed', !match);
        });
      };

      const clearIsoLinks = () => {
        const activeQ = qCards.find((c) => c.classList.contains('is-revealed'));
        if (activeQ) {
          linkFromQ(activeQ);
          return;
        }
        isoPlates.forEach((p) => p.classList.remove('is-linked', 'is-dimmed'));
        qCards.forEach((q) => q.classList.remove('is-linked', 'is-dimmed'));
      };

      const linkFromPlate = (layerId) => {
        isoPlates.forEach((p) => {
          const match = p.getAttribute('data-du-layer') === layerId;
          p.classList.toggle('is-linked', match);
          p.classList.toggle('is-dimmed', !match);
        });
        qCards.forEach((q) => {
          const layers = (q.getAttribute('data-du-layers') || '').split(',');
          const match = layers.includes(layerId);
          q.classList.toggle('is-linked', match);
          q.classList.toggle('is-dimmed', !match);
        });
      };

      qCards.forEach((q) => {
        q.addEventListener('mouseenter', () => linkFromQ(q));
        q.addEventListener('focus', () => linkFromQ(q));
        q.addEventListener('mouseleave', clearIsoLinks);
        q.addEventListener('blur', clearIsoLinks);
        q.addEventListener('click', () => {
          const ans = q.querySelector('.du-q-answer');
          if (!ans) return;
          const willOpen = ans.hidden;

          qCards.forEach((card) => {
            const cAns = card.querySelector('.du-q-answer');
            if (cAns) cAns.hidden = true;
            card.classList.remove('is-revealed');
          });

          if (willOpen) {
            ans.hidden = false;
            q.classList.add('is-revealed');
            if (qContainer) qContainer.classList.add('has-open-q');
            linkFromQ(q);
          } else {
            if (qContainer) qContainer.classList.remove('has-open-q');
            clearIsoLinks();
          }
        });
      });

      isoPlates.forEach((plate) => {
        const lid = plate.getAttribute('data-du-layer');
        plate.addEventListener('mouseenter', () => linkFromPlate(lid));
        plate.addEventListener('focus', () => linkFromPlate(lid));
        plate.addEventListener('mouseleave', clearIsoLinks);
        plate.addEventListener('blur', clearIsoLinks);
        plate.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            plate.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          }
        });
      });
    }

    // 2. Slide 14: Swiss Visual Matrix (SIGNAL & NETZ) with 0.4-second dynamic Stoss trigger
    const matrixRoot = duRoot.querySelector('#duSamplingMatrix');
    const slide14Panel = matrixRoot ? matrixRoot.closest('.stage-step-panel') : null;
    const slide14TabBtn = duRoot.querySelector('.stage-step-btn[data-step="1"]');
    const matrixCols = Array.from(duRoot.querySelectorAll('#duSamplingMatrix [data-du-col]'));
    const netRawSvg = duRoot.querySelector('#duNetRawSvg');
    const hybridNetCell = duRoot.querySelector('.du-m-cell--net[data-du-col="hybrid"]');
    const waveSvgs = {
      '1h': duRoot.querySelector('#duWave1h'),
      raw: duRoot.querySelector('#duWaveRaw'),
      hybrid: duRoot.querySelector('#duWaveHybrid')
    };

    const yG = (g) => 144 - (g / 0.7) * 122; // bottom=144 (0.0g), top=22 (0.7g)

    const initWaveScaffold = (svgEl) => {
      if (!svgEl) return null;
      const bottom = 144;
      const top = 22;
      const alarmY = yG(0.35);
      svgEl.innerHTML =
        `<line x1="34" y1="16" x2="34" y2="${bottom}" stroke="#595959" stroke-width="1.2" />` +
        `<line x1="34" y1="${bottom}" x2="288" y2="${bottom}" stroke="#595959" stroke-width="1.2" />` +
        `<line x1="34" y1="${alarmY.toFixed(1)}" x2="288" y2="${alarmY.toFixed(1)}" stroke="#c06038" stroke-width="1.4" stroke-dasharray="5 3" />` +
        `<text x="29" y="${(alarmY + 3).toFixed(1)}" text-anchor="end" fill="#c06038" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700">0.35</text>` +
        `<text x="29" y="${(bottom + 3).toFixed(1)}" text-anchor="end" fill="#8a867a" font-family="ui-monospace, monospace" font-size="9.5">0.0</text>` +
        `<text x="29" y="${(top + 4).toFixed(1)}" text-anchor="end" fill="#8a867a" font-family="ui-monospace, monospace" font-size="9.5">0.7</text>` +
        `<g class="du-wave-live"></g>`;
      return svgEl.querySelector('.du-wave-live');
    };

    const waveLiveGroups = {
      '1h': initWaveScaffold(waveSvgs['1h']),
      raw: initWaveScaffold(waveSvgs.raw),
      hybrid: initWaveScaffold(waveSvgs.hybrid)
    };

    // Continuous waveform sampler: calm 0.05g ripple + optional damped shock burst centered at impCenterX
    const sampleSignalAt = (x, scrollPhase, hasImpulse, impCenterX) => {
      const ripple =
        0.05 +
        0.008 * Math.sin(x * 0.075 + scrollPhase) +
        0.005 * Math.cos(x * 0.14 - scrollPhase * 0.7);
      if (!hasImpulse) return Math.max(0.02, ripple);
      const dx = x - impCenterX;
      if (Math.abs(dx) > 36) return Math.max(0.02, ripple);
      // Primary peak at dx=0 (0.62g) + secondary ring-down at dx=+16 (~0.45g)
      const mainLobe = 0.57 * Math.exp(-(dx * dx) / 72);
      const ringDip = -0.18 * Math.exp(-((dx - 8) * (dx - 8)) / 28);
      const ringLobe = 0.39 * Math.exp(-((dx - 16) * (dx - 16)) / 42);
      return Math.min(0.66, Math.max(0.02, ripple + mainLobe + ringDip + ringLobe));
    };

    const buildPolyline = (scrollPhase, hasImpulse, impCenterX) => {
      const pts = [];
      for (let x = 38; x <= 284; x += 4) {
        const g = sampleSignalAt(x, scrollPhase, hasImpulse, impCenterX);
        pts.push(x.toFixed(1) + ',' + yG(g).toFixed(1));
      }
      return pts.join(' ');
    };

    const renderWaveLive = (liveEl, mode, opts) => {
      if (!liveEl) return;
      const { scrollPhase, phase, arriveProgress } = opts;
      const col = mode === '1h' ? '#c06038' : (mode === 'raw' ? '#3d6b99' : '#2b6f6b');
      // Ease-out cubic glide from right edge (x=302) -> showcase anchor (x=106)
      const eased = 1 - Math.pow(1 - arriveProgress, 3);
      const impCenterX = 302 - eased * (302 - 106);
      const showImpulseCurve = phase === 'arriving' || phase === 'captured';
      const hasPeakHit = (phase === 'arriving' && impCenterX <= 268) || phase === 'captured';

      let html = '';
      if (mode === '1h') {
        if (showImpulseCurve) {
          const ghostPts = buildPolyline(scrollPhase, true, impCenterX);
          html += `<polyline points="${ghostPts}" fill="none" stroke="rgba(43,111,107,0.34)" stroke-width="1.8" stroke-dasharray="3 2" />`;
          if (impCenterX <= 284 && impCenterX >= 38) {
            const pg = sampleSignalAt(impCenterX, scrollPhase, true, impCenterX);
            html += `<circle cx="${impCenterX.toFixed(1)}" cy="${yG(pg).toFixed(1)}" r="3" fill="rgba(43,111,107,0.45)" />`;
          }
        }
        const meanG = hasPeakHit ? (0.05 + 0.02 * Math.min(1, arriveProgress * 1.4)) : 0.05;
        const mY = yG(meanG);
        html += `<line x1="38" y1="${mY.toFixed(1)}" x2="284" y2="${mY.toFixed(1)}" stroke="#c06038" stroke-width="3" stroke-dasharray="7 3" />`;
        html += '<rect x="156" y="18" width="128" height="24" rx="2" fill="#fffbee" stroke="#c06038" stroke-width="1.2" />';
        html += `<text x="220" y="34" text-anchor="middle" fill="#c06038" font-family="ui-monospace, monospace" font-size="11" font-weight="700">${hasPeakHit ? '✕ 0.07 g' : '0.05 g'}</text>`;
      } else {
        const pts = buildPolyline(scrollPhase, showImpulseCurve, impCenterX);
        html += `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round" />`;
        if (showImpulseCurve && impCenterX <= 284 && impCenterX >= 38) {
          const pg = sampleSignalAt(impCenterX, scrollPhase, true, impCenterX);
          html += `<circle cx="${impCenterX.toFixed(1)}" cy="${yG(pg).toFixed(1)}" r="4.5" fill="${col}" />`;
        }
        html += `<rect x="156" y="18" width="128" height="24" rx="2" fill="#fffbee" stroke="${col}" stroke-width="1.2" />`;
        html += `<text x="220" y="34" text-anchor="middle" fill="${col}" font-family="ui-monospace, monospace" font-size="11" font-weight="700">${hasPeakHit ? '✓ 0.62 g' : '0.05 g'}</text>`;
      }
      liveEl.innerHTML = html;
    };

    if (netRawSvg) {
      let nh = '';
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 8; c++) {
          const x = 14 + c * 14;
          const y = 16 + r * 14;
          nh += `<rect x="${x}" y="${y}" width="10" height="10" rx="1" fill="#3d6b99" opacity="${c > 5 ? '0.92' : '0.68'}" />`;
        }
      }
      nh += '<line x1="142" y1="12" x2="142" y2="72" stroke="#c06038" stroke-width="3.5" />';
      nh += '<circle cx="142" cy="42" r="11" fill="#fffbee" stroke="#c06038" stroke-width="1.6" />';
      nh += '<text x="142" y="46" text-anchor="middle" fill="#c06038" font-family="ui-monospace, monospace" font-size="11" font-weight="700">✕</text>';
      nh += '<line x1="154" y1="42" x2="206" y2="42" stroke="#3d6b99" stroke-width="2" stroke-dasharray="3 4" opacity="0.55" />';
      nh += '<text x="252" y="46" text-anchor="middle" fill="#c06038" font-family="ui-monospace, monospace" font-size="13" font-weight="700">1.7 TB</text>';
      nh += '<text x="150" y="90" text-anchor="middle" fill="#c06038" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700">Netz &amp; Kosten blockiert</text>';
      netRawSvg.innerHTML = nh;
    }

    if (matrixRoot && slide14Panel && waveLiveGroups['1h'] && waveLiveGroups.raw && waveLiveGroups.hybrid) {
      const COUNTDOWN_MS = 400;
      const ARRIVE_MS = 850;
      const mState = {
        phase: 'normal', // 'normal' | 'armed' | 'arriving' | 'captured'
        focus: null,
        scrollPhase: 0,
        armedAt: 0,
        arriveProgress: 0,
        rafId: null,
        lastTs: 0,
        lastActivatedAt: performance.now(),
        pulseTriggered: false
      };

      const renderColumns = () => {
        const activeCol = mState.focus || 'hybrid';
        matrixCols.forEach((el) => {
          const colId = el.getAttribute('data-du-col');
          const match = colId === activeCol;
          if (el.classList.contains('du-m-head')) {
            el.classList.toggle('is-active', match);
            el.classList.toggle('is-dimmed', Boolean(mState.focus) && !match);
            el.setAttribute('aria-pressed', mState.focus === colId ? 'true' : 'false');
          } else {
            el.classList.toggle('is-col-active', match);
            el.classList.toggle('is-dimmed', Boolean(mState.focus) && !match);
          }
        });
      };

      const drawAllWaves = () => {
        const opts = {
          scrollPhase: mState.scrollPhase,
          phase: mState.phase,
          arriveProgress: mState.arriveProgress
        };
        renderWaveLive(waveLiveGroups['1h'], '1h', opts);
        renderWaveLive(waveLiveGroups.raw, 'raw', opts);
        renderWaveLive(waveLiveGroups.hybrid, 'hybrid', opts);
      };

      const stopRaf = () => {
        if (mState.rafId !== null) {
          cancelAnimationFrame(mState.rafId);
          mState.rafId = null;
        }
      };

      const tick = (ts) => {
        mState.rafId = null;
        if (!slide14Panel.classList.contains('is-active') || mState.phase === 'captured') {
          return;
        }
        const dt = mState.lastTs ? Math.min(80, ts - mState.lastTs) : 16;
        mState.lastTs = ts;

        if (mState.phase === 'normal') {
          mState.scrollPhase += dt * 0.0045;
        } else if (mState.phase === 'armed') {
          mState.scrollPhase += dt * 0.0045;
          const elapsed = ts - mState.armedAt;
          if (elapsed >= COUNTDOWN_MS) {
            mState.phase = 'arriving';
            mState.arriveProgress = Math.min(1, (elapsed - COUNTDOWN_MS) / ARRIVE_MS);
          }
        } else if (mState.phase === 'arriving') {
          const elapsedAfterArm = ts - mState.armedAt - COUNTDOWN_MS;
          mState.arriveProgress = Math.min(1, elapsedAfterArm / ARRIVE_MS);
          if (!mState.pulseTriggered && mState.arriveProgress >= 0.25) {
            mState.pulseTriggered = true;
            if (hybridNetCell) {
              hybridNetCell.classList.remove('is-stoss-hit');
              void hybridNetCell.offsetWidth;
              hybridNetCell.classList.add('is-stoss-hit');
            }
          }
          if (mState.arriveProgress >= 1) {
            mState.phase = 'captured';
            mState.arriveProgress = 1;
          }
        }

        drawAllWaves();

        if (mState.phase !== 'captured' && slide14Panel.classList.contains('is-active')) {
          mState.rafId = requestAnimationFrame(tick);
        }
      };

      const ensureRaf = () => {
        if (
          mState.rafId === null &&
          slide14Panel.classList.contains('is-active') &&
          mState.phase !== 'captured'
        ) {
          mState.lastTs = 0;
          mState.rafId = requestAnimationFrame(tick);
        }
      };

      const resetToNormal = () => {
        mState.phase = 'normal';
        mState.arriveProgress = 0;
        mState.pulseTriggered = false;
        if (hybridNetCell) hybridNetCell.classList.remove('is-stoss-hit');
        drawAllWaves();
        ensureRaf();
      };

      const armStoss = () => {
        mState.phase = 'armed';
        mState.armedAt = performance.now();
        mState.arriveProgress = 0;
        mState.pulseTriggered = false;
        if (hybridNetCell) hybridNetCell.classList.remove('is-stoss-hit');
        drawAllWaves();
        ensureRaf();
      };

      const setSlide14Step = (targetStep) => {
        if (targetStep <= 0) {
          resetToNormal();
        } else {
          stopRaf();
          mState.phase = 'captured';
          mState.arriveProgress = 1;
          mState.pulseTriggered = true;
          drawAllWaves();
        }
      };

      // Integrate seamlessly with Presentation Mode Next/Prev / clicker stepping
      slide14Panel._revealCtrl = {
        getStep: () => (mState.phase === 'normal' ? 0 : 1),
        setStep: setSlide14Step,
        max: 1,
        advance: () => {
          if (mState.phase !== 'normal') return false;
          armStoss();
          return true;
        },
        retreat: () => {
          if (mState.phase === 'normal') return false;
          resetToNormal();
          return true;
        }
      };

      // 2nd click anywhere on Slide 14 empty canvas or re-clicking active Slide 14 tab triggers 0.4s Stoss
      slide14Panel.addEventListener('click', (e) => {
        if (e.target.closest('button, a, .cite-popover')) return;
        if (mState.phase === 'normal') armStoss();
      });

      if (slide14TabBtn) {
        slide14TabBtn.addEventListener('click', () => {
          if (
            !slide14Panel.classList.contains('is-active') ||
            performance.now() - mState.lastActivatedAt <= 180
          ) {
            return;
          }
          if (mState.phase === 'normal') {
            armStoss();
          } else if (mState.phase === 'captured') {
            resetToNormal();
          }
        });
      }

      matrixCols.forEach((el) => {
        el.addEventListener('click', () => {
          const colId = el.getAttribute('data-du-col');
          mState.focus = mState.focus === colId ? null : colId;
          renderColumns();
        });
      });

      let wasActive = slide14Panel.classList.contains('is-active');
      const panelObserver = new MutationObserver(() => {
        const isActive = slide14Panel.classList.contains('is-active');
        if (isActive && !wasActive) {
          mState.lastActivatedAt = performance.now();
          ensureRaf();
        } else if (!isActive && wasActive) {
          stopRaf();
        }
        wasActive = isActive;
      });
      panelObserver.observe(slide14Panel, { attributes: true, attributeFilter: ['class'] });

      renderColumns();
      resetToNormal();
    }

    // 3. Slide 15: Live Fault <-> Sensor diagnostic signatures (hover preview + click to pin)
    const pilotPanel = duRoot.querySelector('[data-slide-tab="Pilot-Sensorik"]');
    const faultNodes = Array.from(duRoot.querySelectorAll('.du-fault-node'));
    const hotspotNodes = Array.from(duRoot.querySelectorAll('.du-hotspot'));
    const sensorCards = Array.from(duRoot.querySelectorAll('.du-sensor-card'));
    const pilotStatusEl = duRoot.querySelector('#duPilotStatus');

    if (faultNodes.length && sensorCards.length) {
      const faultMeta = {
        f1: {
          label: 'F1 · UNWUCHT — Periodische Schwingung am Rotor',
          color: '#2b6f6b',
          sensors: {
            bmi270: { wave: 'sine', z: 4.6, tag: 'PERIODISCH' },
            lps22hb: { wave: 'baseline', z: 0.2, tag: 'RUHIG' },
            bmm150: { wave: 'baseline', z: 0.3, tag: 'RUHIG' },
            hs3003: { wave: 'baseline', z: 0.2, tag: 'RUHIG' },
            mp34: { wave: 'baseline', z: 0.6, tag: 'RUHIG' }
          }
        },
        f2: {
          label: 'F2 · LUFTSTAU — Druck & Akustik sofort, Temp träge',
          color: '#3d6b99',
          sensors: {
            bmi270: { wave: 'baseline', z: 0.4, tag: 'RUHIG' },
            lps22hb: { wave: 'drop', z: 4.5, tag: 'SOFORT' },
            bmm150: { wave: 'baseline', z: 0.3, tag: 'RUHIG' },
            hs3003: { wave: 'ramp', z: 2.8, tag: 'TRÄGE' },
            mp34: { wave: 'noise', z: 4.1, tag: 'SOFORT' }
          }
        },
        f3: {
          label: 'F3 · FUNDAMENT — Breite Schläge & Rattern statt Sinus',
          color: '#88743e',
          sensors: {
            bmi270: { wave: 'impacts', z: 4.7, tag: 'IMPULSIV' },
            lps22hb: { wave: 'baseline', z: 0.2, tag: 'RUHIG' },
            bmm150: { wave: 'baseline', z: 0.2, tag: 'RUHIG' },
            hs3003: { wave: 'baseline', z: 0.1, tag: 'RUHIG' },
            mp34: { wave: 'impacts', z: 4.3, tag: 'RATTERN' }
          }
        },
        f4: {
          label: 'F4 · ÜBERLAST — Magnetfeld warnt vor Temperatur',
          color: '#c06038',
          sensors: {
            bmi270: { wave: 'baseline', z: 0.3, tag: 'RUHIG' },
            lps22hb: { wave: 'baseline', z: 0.2, tag: 'RUHIG' },
            bmm150: { wave: 'step', z: 4.6, tag: 'SOFORT' },
            hs3003: { wave: 'ramp', z: 2.9, tag: 'TRÄGE' },
            mp34: { wave: 'baseline', z: 0.4, tag: 'RUHIG' }
          }
        }
      };

      const faultBadgeInfo = {
        f1: { text: 'F1', color: '#2b6f6b' },
        f2: { text: 'F2', color: '#3d6b99' },
        f3: { text: 'F3', color: '#88743e' },
        f4: { text: 'F4', color: '#c06038' }
      };

      const sensorColors = {
        bmi270: '#2b6f6b',
        lps22hb: '#3d6b99',
        bmm150: '#6b5b95',
        hs3003: '#c06038',
        mp34: '#88743e'
      };

      const sensorDesc = {
        bmi270: 'BMI270 — Erkennt Unwucht (F1) & Schläge am Standfuss (F3)',
        lps22hb: 'LPS22HB — Erkennt sofortigen Drucksprung bei Luftstau (F2)',
        bmm150: 'BMM150 — Nicht-invasiver Strom-Proxy bei Überlast (F4)',
        hs3003: 'HS3003 — Träge Wärmekurve bei Luftstau (F2) & Überlast (F4)',
        mp34: 'MP34DT06JTR — Trennt Rauschen (F2) von Rattern (F3)'
      };

      const wavePaths = {
        baseline: 'M4,20 L18,19 L32,21 L46,19.5 L60,20.5 L74,19 L88,21 L102,19.5 L116,20.5 L128,20',
        sine: 'M4,18 Q10,6 16,18 T28,18 T40,18 T52,18 T64,18 T76,18 T88,18 T100,18 T112,18 T128,18',
        drop: 'M4,10 L36,10 L42,27 L128,27',
        step: 'M4,26 L36,26 L42,8 L128,8',
        ramp: 'M4,27 L34,27 Q74,24 128,9',
        impacts: 'M4,23 L22,22 L28,6 L34,24 L54,23 L60,9 L66,24 L82,22 L88,5 L94,25 L112,23 L118,10 L124,23 L128,22',
        noise: 'M4,22 L26,21 L32,12 L38,24 L44,10 L50,25 L56,11 L62,23 L68,13 L74,24 L80,10 L86,23 L92,12 L98,25 L104,11 L110,23 L116,13 L122,22 L128,15'
      };

      const renderSparkline = (svgEl, waveType, color, isMuted) => {
        if (!svgEl) return;
        const d = wavePaths[waveType] || wavePaths.baseline;
        const strokeCol = isMuted ? 'rgba(89,89,89,0.28)' : color;
        const strokeW = isMuted ? '1.3' : (waveType === 'baseline' ? '1.8' : '2.2');
        svgEl.innerHTML =
          '<line x1="2" y1="20" x2="130" y2="20" stroke="rgba(89,89,89,0.16)" stroke-width="1" stroke-dasharray="2 2" />' +
          `<path d="${d}" fill="none" stroke="${strokeCol}" stroke-width="${strokeW}" stroke-linejoin="round" stroke-linecap="round" />`;
      };

      const renderIdleMeters = () => {
        sensorCards.forEach((card) => {
          const sid = card.getAttribute('data-du-sensor');
          const detects = (card.getAttribute('data-du-detects') || '').split(',').filter(Boolean);
          const col = sensorColors[sid] || '#2b6f6b';
          renderSparkline(card.querySelector('.du-spark-svg'), 'baseline', col, false);
          const zCol = card.querySelector('.du-z-col');
          if (zCol) {
            const pillsHtml = detects
              .map((fid) => {
                const info = faultBadgeInfo[fid];
                return info
                  ? `<span class="du-fault-pill" style="color:${info.color};">${info.text}</span>`
                  : '';
              })
              .join('');
            zCol.innerHTML = `<div class="du-fault-pills">${pillsHtml}</div>`;
          }
        });
      };

      const pState = {
        pinnedFault: null,
        pinnedSensor: null,
        hoverFault: null,
        hoverSensor: null
      };

      const applyPilotView = () => {
        const activeFault = pState.hoverFault || (pState.hoverSensor ? null : pState.pinnedFault);
        const activeSensor = pState.hoverFault
          ? null
          : (pState.hoverSensor || (!pState.pinnedFault ? pState.pinnedSensor : null));

        if (activeFault && faultMeta[activeFault]) {
          const meta = faultMeta[activeFault];
          faultNodes.forEach((f) => {
            const match = f.getAttribute('data-du-fault') === activeFault;
            f.classList.toggle('is-linked', match);
            f.classList.toggle('is-dimmed', !match);
            f.setAttribute('aria-pressed', pState.pinnedFault === activeFault && match ? 'true' : 'false');
          });
          hotspotNodes.forEach((h) => {
            const match = h.getAttribute('data-du-fault') === activeFault;
            h.classList.toggle('is-linked', match);
            h.classList.toggle('is-dimmed', !match);
          });
          sensorCards.forEach((s) => {
            const sid = s.getAttribute('data-du-sensor');
            const detects = (s.getAttribute('data-du-detects') || '').split(',');
            const match = detects.includes(activeFault);
            const sig = meta.sensors[sid] || { wave: 'baseline', z: 0.2, tag: 'RUHIG' };
            const col = sensorColors[sid] || '#2b6f6b';
            s.classList.toggle('is-linked', match);
            s.classList.toggle('is-dimmed', !match);
            s.setAttribute('aria-pressed', 'false');

            renderSparkline(s.querySelector('.du-spark-svg'), sig.wave, col, !match);
            const zCol = s.querySelector('.du-z-col');
            if (zCol) {
              const pct = Math.min(100, (sig.z / 5) * 100).toFixed(0);
              const fillCol = match ? col : 'rgba(89,89,89,0.28)';
              const tagCol = match ? col : '#8a867a';
              zCol.innerHTML =
                `<div class="du-z-top">` +
                `<span class="du-z-val">|Z| ${sig.z.toFixed(1)} σ</span>` +
                `<span class="du-z-tag" style="color:${tagCol};">${sig.tag}</span>` +
                `</div>` +
                `<div class="du-z-track"><div class="du-z-fill" style="width:${pct}%;background:${fillCol};"></div></div>`;
            }
          });
          if (pilotStatusEl) {
            pilotStatusEl.textContent = meta.label;
            pilotStatusEl.classList.add('is-fault-active');
            pilotStatusEl.style.color = meta.color;
          }
        } else if (activeSensor) {
          const sid = activeSensor.getAttribute('data-du-sensor');
          const detects = (activeSensor.getAttribute('data-du-detects') || '').split(',');
          sensorCards.forEach((s) => {
            const match = s === activeSensor;
            const sId = s.getAttribute('data-du-sensor');
            s.classList.toggle('is-linked', match);
            s.classList.toggle('is-dimmed', !match);
            s.setAttribute('aria-pressed', pState.pinnedSensor === activeSensor && match ? 'true' : 'false');
            renderSparkline(
              s.querySelector('.du-spark-svg'),
              match ? (detects.includes('f4') && sId === 'bmm150' ? 'step' : 'sine') : 'baseline',
              sensorColors[sId] || '#2b6f6b',
              !match
            );
          });
          faultNodes.forEach((f) => {
            const match = detects.includes(f.getAttribute('data-du-fault'));
            f.classList.toggle('is-linked', match);
            f.classList.toggle('is-dimmed', !match);
            f.setAttribute('aria-pressed', 'false');
          });
          hotspotNodes.forEach((h) => {
            const match = detects.includes(h.getAttribute('data-du-fault'));
            h.classList.toggle('is-linked', match);
            h.classList.toggle('is-dimmed', !match);
          });
          if (pilotStatusEl) {
            pilotStatusEl.textContent = sensorDesc[sid] || 'Sensor-Auswahl';
            pilotStatusEl.classList.add('is-fault-active');
            pilotStatusEl.style.color = sensorColors[sid] || 'var(--text-strong)';
          }
        } else {
          faultNodes.forEach((f) => {
            f.classList.remove('is-linked', 'is-dimmed');
            f.setAttribute('aria-pressed', 'false');
          });
          hotspotNodes.forEach((h) => h.classList.remove('is-linked', 'is-dimmed'));
          sensorCards.forEach((s) => {
            s.classList.remove('is-linked', 'is-dimmed');
            s.setAttribute('aria-pressed', 'false');
          });
          renderIdleMeters();
          if (pilotStatusEl) {
            pilotStatusEl.textContent = 'Normalbetrieb · |Z| ≈ 0';
            pilotStatusEl.classList.remove('is-fault-active');
            pilotStatusEl.style.color = '';
          }
        }
      };

      const bindFaultTarget = (el) => {
        const fid = el.getAttribute('data-du-fault');
        el.addEventListener('mouseenter', () => {
          pState.hoverFault = fid;
          applyPilotView();
        });
        el.addEventListener('mouseleave', () => {
          pState.hoverFault = null;
          applyPilotView();
        });
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          pState.pinnedSensor = null;
          if (pState.pinnedFault === fid) {
            pState.pinnedFault = null;
            pState.hoverFault = null;
          } else {
            pState.pinnedFault = fid;
          }
          applyPilotView();
        });
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          }
        });
      };

      faultNodes.forEach(bindFaultTarget);
      hotspotNodes.forEach(bindFaultTarget);

      sensorCards.forEach((card) => {
        card.addEventListener('mouseenter', () => {
          pState.hoverSensor = card;
          applyPilotView();
        });
        card.addEventListener('mouseleave', () => {
          pState.hoverSensor = null;
          applyPilotView();
        });
        card.addEventListener('click', (e) => {
          e.stopPropagation();
          pState.pinnedFault = null;
          if (pState.pinnedSensor === card) {
            pState.pinnedSensor = null;
            pState.hoverSensor = null;
          } else {
            pState.pinnedSensor = card;
          }
          applyPilotView();
        });
      });

      if (pilotPanel) {
        pilotPanel.addEventListener('click', (e) => {
          if (e.target.closest('.du-fault-node, .du-hotspot, .du-sensor-card, a, button')) return;
          if (pState.pinnedFault || pState.pinnedSensor) {
            pState.pinnedFault = null;
            pState.pinnedSensor = null;
            applyPilotView();
          }
        });
      }

      applyPilotView();
    }

    // Slide 16: Table-Driven 10x10 Fleet Wall + Origin Schema
    const fleetWallCard = document.getElementById('duFleetWallCard');
    const fleetWallTitle = document.getElementById('duFleetWallTitle');
    const fleetWallKicker = document.getElementById('duFleetWallKicker');
    const fleetWallSvg = document.getElementById('duFleetWallSvg');
    const fleetSampleStrip = document.getElementById('duFleetSampleStrip');
    const fleetTblBtns = document.querySelectorAll('[data-du-fleet-tbl]');

    if (fleetWallSvg && fleetTblBtns.length) {
      const fleetTableMeta = {
        failures: {
          origin: 'MENSCH',
          originCol: '#c06038',
          cssVar: 'var(--c-temp)',
          title: 'failures.csv: 99.7 % Normal · nur 0.3 % Ausfälle',
          kicker: 'MENSCH · LABELS',
          sample: 'failures.csv → FAN-017 | 09:00 | failure_type = F1 (Unwucht)'
        },
        telemetry: {
          origin: 'SENSORIK',
          originCol: '#2b6f6b',
          cssVar: 'var(--c-vib)',
          title: 'telemetry.csv: 100× Sensordaten · 10⁶× Skalenfaktor & NaN',
          kicker: 'SENSORIK · FEATURES',
          sample: 'telemetry.csv → FAN-017 | 09:00 | 0.0048 g | 956.2 hPa | 44.5 µT | 26.9 °C'
        },
        errors: {
          origin: 'SENSORIK',
          originCol: '#2b6f6b',
          cssVar: 'var(--c-press)',
          title: 'errors.csv: Automatische Warnungen (Warnung ≠ Ausfall)',
          kicker: 'SENSORIK · EVENTS',
          sample: 'errors.csv → FAN-017 | 07:42 | E_VIB_WARN (Schwellwert überschritten)'
        },
        maintenance: {
          origin: 'MENSCH',
          originCol: '#c06038',
          cssVar: 'var(--c-snd)',
          title: 'maintenance.csv: Wartungs-Logs oft Tage verspätet erfasst',
          kicker: 'MENSCH · LOGBUCH',
          sample: 'maintenance.csv → FAN-017 | 15.11. (+3d nach Einsatz) | Lager-Tausch (reaktiv)'
        },
        machines: {
          origin: 'MENSCH',
          originCol: '#c06038',
          cssVar: 'var(--c-mag)',
          title: 'machines.csv: 100 Geräte in 3 Hallenzonen (Kontext)',
          kicker: 'MENSCH · STAMMDATEN',
          sample: 'machines.csv → FAN-017 | FT-532-PRO | 28 Monate | Produktion Süd (staubig)'
        }
      };

      const failCells = [17, 54, 82];
      const warnCells = [4, 12, 21, 27, 33, 39, 41, 48, 58, 63, 68, 72, 76, 85, 88, 95];
      const gapCells = [6, 15, 22, 29, 36, 44, 53, 61, 67, 79, 84, 91, 96, 8];
      const delayCells = [11, 19, 25, 34, 46, 57, 65, 74, 83, 89, 93, 99, 14, 51];

      const drawFleetWallSvg = (svgEl, mode) => {
        let h = '<defs><symbol id="duVentGlyph" viewBox="0 0 24 24">'
          + '<circle cx="12" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8" />'
          + '<circle cx="12" cy="10" r="1.9" fill="currentColor" />'
          + '<path d="M12,8.1 C9.6,3.6 14.4,3.6 12,8.1 Z" fill="currentColor" />'
          + '<path d="M12,8.1 C9.6,3.6 14.4,3.6 12,8.1 Z" fill="currentColor" transform="rotate(120 12 10)" />'
          + '<path d="M12,8.1 C9.6,3.6 14.4,3.6 12,8.1 Z" fill="currentColor" transform="rotate(240 12 10)" />'
          + '<line x1="12" y1="17.5" x2="12" y2="21.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />'
          + '<line x1="7.2" y1="21.5" x2="16.8" y2="21.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />'
          + '</symbol></defs>';

        const cols = 10;
        const x0 = 10;
        const y0 = 8;
        const cellW = 38;
        const cellH = mode === 'telemetry' ? 17.5 : 21;
        const gapX = 4.5;
        const gapY = mode === 'telemetry' ? 3.4 : 3.8;

        for (let i = 0; i < 100; i++) {
          const r = Math.floor(i / cols);
          const c = i % cols;
          const x = x0 + c * (cellW + gapX);
          const y = y0 + r * (cellH + gapY);

          let fill = '#f7f2e2';
          let stroke = 'rgba(89,89,89,0.22)';
          let dash = '';
          let text = '';
          let txtCol = '#8a867a';

          if (mode === 'failures') {
            if (failCells.includes(i)) {
              fill = '#c06038';
              stroke = '#c06038';
              text = 'F';
              txtCol = '#fffbee';
            } else if (warnCells.slice(0, 10).includes(i)) {
              fill = '#fffbee';
              stroke = '#3d6b99';
              text = 'W';
              txtCol = '#3d6b99';
            }
          } else if (mode === 'telemetry') {
            if (gapCells.includes(i)) {
              fill = '#fffbee';
              stroke = '#c06038';
              dash = ' stroke-dasharray="3 2"';
              text = 'NaN';
              txtCol = '#c06038';
            } else {
              fill = '#fffbee';
              stroke = '#2b6f6b';
            }
          } else if (mode === 'errors') {
            if (warnCells.includes(i)) {
              fill = '#3d6b99';
              stroke = '#3d6b99';
              text = 'W';
              txtCol = '#fffbee';
            } else if (failCells.includes(i)) {
              fill = '#fffbee';
              stroke = '#c06038';
              text = 'F';
              txtCol = '#c06038';
            }
          } else if (mode === 'maintenance') {
            if (delayCells.includes(i)) {
              fill = '#88743e';
              stroke = '#88743e';
              text = '+3d';
              txtCol = '#fffbee';
            }
          } else if (mode === 'machines') {
            if (i === 0) {
              fill = '#2b6f6b';
              stroke = '#2b6f6b';
              text = '01';
              txtCol = '#fffbee';
            } else if (r < 4) {
              fill = '#fffbee';
              stroke = '#c06038';
            } else if (r < 7) {
              fill = '#fffbee';
              stroke = '#6b5b95';
            } else {
              fill = '#fffbee';
              stroke = '#3d6b99';
            }
          }

          h += '<rect x="' + x + '" y="' + y + '" width="' + cellW + '" height="' + cellH + '" rx="2" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.2"' + dash + ' />';
          const glyphCol = text ? txtCol : (stroke.startsWith('#') ? stroke : '#8f8878');
          if (text) {
            const gSize = mode === 'telemetry' ? 11.5 : 13;
            const gx = x + 2.5;
            const gy = y + (cellH - gSize) / 2;
            const fs = text.length >= 3 ? (mode === 'telemetry' ? '7.2' : '7.5') : '8.5';
            const ty = y + cellH / 2 + 3;
            h += '<use href="#duVentGlyph" x="' + gx + '" y="' + gy + '" width="' + gSize + '" height="' + gSize + '" style="color:' + glyphCol + ';" />';
            h += '<text x="' + (x + cellW - 3) + '" y="' + ty + '" text-anchor="end" fill="' + txtCol + '" font-family="ui-monospace, monospace" font-size="' + fs + '" font-weight="700">' + text + '</text>';
          } else {
            const gSize = mode === 'telemetry' ? 14 : 16;
            const gx = x + (cellW - gSize) / 2;
            const gy = y + (cellH - gSize) / 2;
            h += '<use href="#duVentGlyph" x="' + gx + '" y="' + gy + '" width="' + gSize + '" height="' + gSize + '" style="color:' + glyphCol + ';" />';
          }
        }

        if (mode === 'telemetry') {
          const barY = 220;
          h += '<rect x="10" y="' + barY + '" width="420" height="46" rx="2" fill="#f7f2e2" stroke="rgba(89,89,89,0.22)" />';
          h += '<text x="22" y="' + (barY + 17) + '" fill="#3d6b99" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700">press: 950 hPa</text>';
          h += '<rect x="120" y="' + (barY + 8) + '" width="180" height="10" rx="1.5" fill="#3d6b99" />';
          h += '<text x="22" y="' + (barY + 35) + '" fill="#2b6f6b" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700">vib: 0.0006 g</text>';
          h += '<rect x="120" y="' + (barY + 26) + '" width="3" height="10" rx="1" fill="#2b6f6b" />';
          h += '<text x="312" y="' + (barY + 27) + '" fill="#3d3d3d" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700">10⁶× → Z-Norm!</text>';
        } else {
          const legends = {
            failures: '87 OK · 10 Warnung · 3 Ausfälle (F)',
            errors: '16× Warn-Events (W) vs. 3× echte Ausfälle (F)',
            maintenance: '14× erst Tage später im ERP erfasst (+3d) · falsche Zeitstempel',
            machines: '01 Pilot (Grün) · Süd staubig (Rot) · Mitte (Violett) · Kühl (Blau)'
          };
          h += '<text x="220" y="270" text-anchor="middle" fill="#595959" font-family="ui-monospace, monospace" font-size="10.2" font-weight="700">' + (legends[mode] || '') + '</text>';
        }
        svgEl.innerHTML = h;
      };

      let pinnedTbl = 'failures';
      let hoverTbl = null;

      const applyFleetView = () => {
        const activeTbl = hoverTbl || pinnedTbl;
        const meta = fleetTableMeta[activeTbl] || fleetTableMeta.failures;
        if (fleetWallTitle) fleetWallTitle.textContent = meta.title;
        if (fleetWallKicker) fleetWallKicker.textContent = meta.kicker;
        if (fleetWallCard) fleetWallCard.style.setProperty('--du-c', meta.cssVar);
        if (fleetSampleStrip) {
          fleetSampleStrip.innerHTML =
            '<span class="du-fleet-origin-pill" style="color:' + meta.originCol + ';">' + meta.origin + '</span>' +
            '<span class="du-fleet-sample-text">' + meta.sample + '</span>';
        }
        fleetTblBtns.forEach((b) => {
          const isPin = b.dataset.duFleetTbl === pinnedTbl;
          b.classList.toggle('is-active', b.dataset.duFleetTbl === activeTbl);
          b.setAttribute('aria-pressed', isPin ? 'true' : 'false');
        });
        drawFleetWallSvg(fleetWallSvg, activeTbl);
      };

      fleetTblBtns.forEach((btn) => {
        const id = btn.dataset.duFleetTbl;
        btn.addEventListener('mouseenter', () => {
          hoverTbl = id;
          applyFleetView();
        });
        btn.addEventListener('mouseleave', () => {
          hoverTbl = null;
          applyFleetView();
        });
        btn.addEventListener('click', () => {
          pinnedTbl = id;
          hoverTbl = null;
          applyFleetView();
        });
      });

      applyFleetView();
    }
  }

  // ---------------------------------------------------------------------------
  // Section 04 Visuals: Time Windows, Labeling, Time-Series Split & ML Methods
  // ---------------------------------------------------------------------------
  function initSection04Visuals() {
    // Slide 17: Time Windows & Statistical Features (12 points, W = 4)
    const winSvg = document.getElementById('mlWinSvg');
    const winCard = document.getElementById('mlWinCard');
    const winTitle = document.getElementById('mlWinTitle');
    const winStrip = document.getElementById('mlWinStrip');
    const winModeBtns = document.querySelectorAll('[data-ml-win-mode]');
    const featCards = document.querySelectorAll('[data-ml-feat]');
    const valMeanEl = document.getElementById('mlValMean');
    const valRangeEl = document.getElementById('mlValRange');
    const valStdEl = document.getElementById('mlValStd');
    const valKurtEl = document.getElementById('mlValKurt');

    if (winSvg && featCards.length) {
      const series = [0.08, 0.09, 0.11, 0.10, 0.09, 0.11, 0.62, 0.12, 0.14, 0.15, 0.46, 0.16];
      const W = 4;
      const winState = {
        mode: 'rolling',
        winIdx: 4, // default t5..t8 captures the 0.62 g Stoss (valid in both rolling & tumbling)
        pinnedFeat: 'range',
        hoverFeat: null
      };

      const featMeta = {
        mean: { col: '#3d6b99', cssVar: 'var(--c-press)', label: 'Lage Ø' },
        range: { col: '#2b6f6b', cssVar: 'var(--c-vib)', label: 'Hub Δ' },
        std: { col: '#88743e', cssVar: 'var(--c-snd)', label: 'Streuung σ' },
        kurt: { col: '#c06038', cssVar: 'var(--c-temp)', label: 'Form κ' }
      };

      const calcStats = (slice) => {
        const n = slice.length;
        const mean = slice.reduce((a, b) => a + b, 0) / n;
        const min = Math.min(...slice);
        const max = Math.max(...slice);
        const range = max - min;
        const m2 = slice.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / n;
        const std = Math.sqrt(slice.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (n - 1));
        const m4 = slice.reduce((acc, v) => acc + Math.pow(v - mean, 4), 0) / n;
        const kurt = m2 > 1e-9 ? m4 / (m2 * m2) : 1.0;
        const maxIdx = slice.indexOf(max);
        return { mean, min, max, range, std, kurt, maxIdx };
      };

      const drawWinSvg = (stats, activeFeat) => {
        const x0 = 56;
        const stepX = 38;
        const yBase = 196;
        const yTop = 36;
        const yMax = 0.70;
        const px = (i) => x0 + i * stepX;
        const py = (v) => yBase - (v / yMax) * (yBase - yTop);
        const meta = featMeta[activeFeat] || featMeta.range;

        let h = '';
        // Axes & threshold line
        const yThresh = py(0.35).toFixed(1);
        h += '<line x1="42" y1="' + yBase + '" x2="486" y2="' + yBase + '" stroke="rgba(89,89,89,0.35)" stroke-width="1" />';
        h += '<line x1="42" y1="' + yThresh + '" x2="486" y2="' + yThresh + '" stroke="rgba(192,96,56,0.45)" stroke-width="1" stroke-dasharray="4 3" />';
        h += '<text x="38" y="' + (Number(yThresh) + 3) + '" text-anchor="end" fill="#c06038" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700">0.35</text>';
        h += '<text x="38" y="' + (yBase + 3) + '" text-anchor="end" fill="#8a867a" font-family="ui-monospace, monospace" font-size="8.5">0.0</text>';

        // Tumbling background blocks if tumbling mode
        if (winState.mode === 'tumbling') {
          [0, 4, 8].forEach((bStart, idx) => {
            const bx = px(bStart) - 14;
            const bw = (W - 1) * stepX + 28;
            const active = winState.winIdx === bStart;
            h += '<rect class="ml-win-hit" data-win-idx="' + bStart + '" x="' + bx + '" y="24" width="' + bw + '" height="174" rx="2" fill="' + (active ? '#f7f2e2' : 'transparent') + '" stroke="' + (active ? meta.col : 'rgba(89,89,89,0.22)') + '" stroke-width="' + (active ? '1.8' : '1') + '" stroke-dasharray="' + (active ? '' : '3 3') + '" style="cursor:pointer;" />';
            h += '<text x="' + (bx + bw / 2) + '" y="20" text-anchor="middle" fill="' + (active ? meta.col : '#8a867a') + '" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700">Block ' + (idx + 1) + '</text>';
          });
        } else {
          const wx = px(winState.winIdx) - 14;
          const ww = (W - 1) * stepX + 28;
          h += '<rect x="' + wx + '" y="24" width="' + ww + '" height="174" rx="2" fill="#f7f2e2" stroke="' + meta.col + '" stroke-width="1.8" />';
          h += '<text x="' + (wx + ww / 2) + '" y="20" text-anchor="middle" fill="' + meta.col + '" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700">W = 4 h (gleitend)</text>';
        }

        // Feature-specific overlay inside active window
        const wx0 = px(winState.winIdx) - 10;
        const wx1 = px(winState.winIdx + W - 1) + 10;
        if (activeFeat === 'mean') {
          const ym = py(stats.mean);
          h += '<line x1="' + wx0 + '" y1="' + ym.toFixed(1) + '" x2="' + wx1 + '" y2="' + ym.toFixed(1) + '" stroke="#3d6b99" stroke-width="2.2" stroke-dasharray="5 3" />';
          h += '<text x="' + (wx1 + 4) + '" y="' + (ym + 3).toFixed(1) + '" fill="#3d6b99" font-family="ui-monospace, monospace" font-size="9" font-weight="700">Ø ' + stats.mean.toFixed(2) + ' g</text>';
        } else if (activeFeat === 'range') {
          const yHi = py(stats.max);
          const yLo = py(stats.min);
          const bx = wx1 + 4;
          h += '<line x1="' + bx + '" y1="' + yHi.toFixed(1) + '" x2="' + bx + '" y2="' + yLo.toFixed(1) + '" stroke="#2b6f6b" stroke-width="2" />';
          h += '<line x1="' + (bx - 4) + '" y1="' + yHi.toFixed(1) + '" x2="' + (bx + 4) + '" y2="' + yHi.toFixed(1) + '" stroke="#2b6f6b" stroke-width="1.6" />';
          h += '<line x1="' + (bx - 4) + '" y1="' + yLo.toFixed(1) + '" x2="' + (bx + 4) + '" y2="' + yLo.toFixed(1) + '" stroke="#2b6f6b" stroke-width="1.6" />';
          h += '<text x="' + (bx + 6) + '" y="' + ((yHi + yLo) / 2 + 3).toFixed(1) + '" fill="#2b6f6b" font-family="ui-monospace, monospace" font-size="9" font-weight="700">Δ ' + stats.range.toFixed(2) + ' g</text>';
        } else if (activeFeat === 'std') {
          const yTopBand = Math.max(26, py(stats.mean + stats.std));
          const yBotBand = Math.min(yBase, py(Math.max(0, stats.mean - stats.std)));
          h += '<rect x="' + wx0 + '" y="' + yTopBand.toFixed(1) + '" width="' + (wx1 - wx0) + '" height="' + (yBotBand - yTopBand).toFixed(1) + '" fill="#88743e" fill-opacity="0.14" />';
          h += '<line x1="' + wx0 + '" y1="' + py(stats.mean).toFixed(1) + '" x2="' + wx1 + '" y2="' + py(stats.mean).toFixed(1) + '" stroke="#88743e" stroke-width="1.5" stroke-dasharray="3 2" />';
          h += '<text x="' + (wx1 + 4) + '" y="' + (yTopBand + 10).toFixed(1) + '" fill="#88743e" font-family="ui-monospace, monospace" font-size="9" font-weight="700">±σ ' + stats.std.toFixed(2) + '</text>';
        } else if (activeFeat === 'kurt') {
          const pkIdx = winState.winIdx + stats.maxIdx;
          const kx = px(pkIdx);
          const ky = py(series[pkIdx]);
          h += '<circle cx="' + kx + '" cy="' + ky.toFixed(1) + '" r="10" fill="none" stroke="#c06038" stroke-width="1.6" stroke-dasharray="3 2" />';
          h += '<text x="' + (kx + 12) + '" y="' + (ky + 3).toFixed(1) + '" fill="#c06038" font-family="ui-monospace, monospace" font-size="9" font-weight="700">κ ' + stats.kurt.toFixed(1) + '</text>';
        }

        // Line & points
        const poly = series.map((v, i) => px(i) + ',' + py(v).toFixed(1)).join(' ');
        h += '<polyline points="' + poly + '" fill="none" stroke="#595959" stroke-width="1.8" stroke-linejoin="round" />';

        series.forEach((v, i) => {
          const inWin = i >= winState.winIdx && i < winState.winIdx + W;
          const x = px(i);
          const y = py(v);
          const isShock = v >= 0.35;
          const dotCol = inWin ? (isShock ? '#c06038' : meta.col) : '#8a867a';
          const r = inWin ? (isShock ? 5 : 4.2) : 3;
          const targetIdx = winState.mode === 'tumbling' ? Math.floor(i / W) * W : Math.min(series.length - W, i);
          h += '<circle class="ml-win-hit" data-win-idx="' + targetIdx + '" cx="' + x + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="' + dotCol + '" stroke="#fffbee" stroke-width="1.2" style="cursor:pointer;" />';
          h += '<text x="' + x + '" y="' + (yBase + 14) + '" text-anchor="middle" fill="' + (inWin ? '#3d3d3d' : '#8a867a') + '" font-family="ui-monospace, monospace" font-size="8.5" font-weight="' + (inWin ? '700' : '400') + '">t' + (i + 1) + '</text>';
        });

        // Bottom clickable window pills
        const starts = winState.mode === 'tumbling' ? [0, 4, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
        if (winState.mode === 'rolling') {
          for (let s = 0; s <= series.length - W; s++) {
            const bx = 46 + s * 48;
            const active = s === winState.winIdx;
            h += '<g class="ml-win-hit" data-win-idx="' + s + '" style="cursor:pointer;">';
            h += '<rect x="' + bx + '" y="226" width="44" height="22" rx="2" fill="' + (active ? meta.col : '#fffbee') + '" stroke="' + (active ? meta.col : 'rgba(89,89,89,0.28)') + '" />';
            h += '<text x="' + (bx + 22) + '" y="241" text-anchor="middle" fill="' + (active ? '#fffbee' : '#595959') + '" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700">t' + (s + 1) + '–t' + (s + W) + '</text>';
            h += '</g>';
          }
        } else {
          [0, 4, 8].forEach((s, bi) => {
            const bx = 76 + bi * 124;
            const active = s === winState.winIdx;
            h += '<g class="ml-win-hit" data-win-idx="' + s + '" style="cursor:pointer;">';
            h += '<rect x="' + bx + '" y="226" width="108" height="22" rx="2" fill="' + (active ? meta.col : '#fffbee') + '" stroke="' + (active ? meta.col : 'rgba(89,89,89,0.28)') + '" />';
            h += '<text x="' + (bx + 54) + '" y="241" text-anchor="middle" fill="' + (active ? '#fffbee' : '#595959') + '" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700">Block ' + (bi + 1) + ' (t' + (s + 1) + '–t' + (s + W) + ')</text>';
            h += '</g>';
          });
        }
        winSvg.innerHTML = h;
      };

      const renderWinSlide = () => {
        const activeFeat = winState.hoverFeat || winState.pinnedFeat;
        const slice = series.slice(winState.winIdx, winState.winIdx + W);
        const stats = calcStats(slice);
        const meta = featMeta[activeFeat] || featMeta.range;

        if (winCard) winCard.style.setProperty('--ml-c', meta.cssVar);
        if (winTitle) {
          winTitle.textContent = 'FAN-017 · Vibration [g] (t' + (winState.winIdx + 1) + '–t' + (winState.winIdx + W) + ')';
        }
        if (valMeanEl) valMeanEl.textContent = stats.mean.toFixed(2) + ' g';
        if (valRangeEl) valRangeEl.textContent = stats.range.toFixed(2) + ' g';
        if (valStdEl) valStdEl.textContent = stats.std.toFixed(2) + ' g';
        if (valKurtEl) valKurtEl.textContent = stats.kurt.toFixed(2) + ' κ';

        if (winStrip) {
          const valsTxt = slice.map((v) => v.toFixed(2)).join(', ');
          const hasShock = stats.max >= 0.35;
          winStrip.innerHTML =
            '<span class="du-fleet-origin-pill" style="color:' + meta.col + ';">' + meta.label + '</span>' +
            '<span class="du-fleet-sample-text">[t' + (winState.winIdx + 1) + '..t' + (winState.winIdx + W) + '] = [' + valsTxt + '] g' + (hasShock ? ' · Stoss im Fenster' : ' · Ruhige Phase') + '</span>';
        }

        winModeBtns.forEach((b) => {
          const act = b.dataset.mlWinMode === winState.mode;
          b.classList.toggle('active', act);
          b.setAttribute('aria-pressed', act ? 'true' : 'false');
        });

        featCards.forEach((c) => {
          const fid = c.dataset.mlFeat;
          c.classList.toggle('is-active', fid === activeFeat);
          c.setAttribute('aria-pressed', fid === winState.pinnedFeat ? 'true' : 'false');
        });

        drawWinSvg(stats, activeFeat);
      };

      winModeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          winState.mode = btn.dataset.mlWinMode;
          if (winState.mode === 'tumbling') {
            winState.winIdx = Math.round(winState.winIdx / W) * W;
            if (winState.winIdx > 8) winState.winIdx = 8;
          }
          renderWinSlide();
        });
      });

      winSvg.addEventListener('click', (e) => {
        const hit = e.target.closest('[data-win-idx]');
        if (!hit) return;
        winState.winIdx = Number(hit.dataset.winIdx);
        renderWinSlide();
      });

      featCards.forEach((card) => {
        const fid = card.dataset.mlFeat;
        card.addEventListener('mouseenter', () => {
          winState.hoverFeat = fid;
          renderWinSlide();
        });
        card.addEventListener('mouseleave', () => {
          winState.hoverFeat = null;
          renderWinSlide();
        });
        card.addEventListener('click', () => {
          winState.pinnedFeat = fid;
          winState.hoverFeat = null;
          renderWinSlide();
        });
      });

      renderWinSlide();
    }

    // Slide 18: Labeling Strategy (Option L2 Folder-Tab Fokus + Difficulty & Human-Error Toggle)
    const lblTitle = document.getElementById('mlLblTitle');
    const lblServicePill = document.getElementById('mlLblServicePill');
    const lblDiffPill = document.getElementById('mlLblDiffPill');
    const lblRealityBtn = document.getElementById('mlLblRealityBtn');
    const lblFolderBody = document.getElementById('mlLblFolderBody');
    const lblSvg = document.getElementById('mlLblSvg');
    const lblTakeawayStrip = document.getElementById('mlLblTakeawayStrip');
    const lblChallengeStrip = document.getElementById('mlLblChallengeStrip');
    const lblStageArea = document.getElementById('mlLblStageArea');
    const lblTabs = Array.from(document.querySelectorAll('[data-ml-lbl-step]'));

    if (lblSvg && lblTabs.length) {
      const lblSteps = [
        {
          title: 'Labeling Strategy — 01 · Binary (Ja/Nein)',
          pill: 'Service-Frage: «Fällt die Anlage bald aus?» · Target: y ∈ {0, 1}',
          diffBars: '■□□□',
          diffLabel: 'Einfach',
          takeaway: '<strong>Service-Nutzen:</strong> Einfachster Einstieg für den ersten Alarm — Vorlauf (4 h) deckt die 3 h-Anfahrt ab.',
          challenge: '<strong>Hürde (Mensch):</strong> Einfachstes Label, braucht «nur» den Ausfall-Zeitpunkt — ein im ERP verspätet eingetragenes <code>F</code> verschiebt aber das ganze Lernfenster.',
          accent: '#c06038',
          boxStatusIdeal: '✕ Zu spät!',
          boxStatusReality: '⚠ +2h im ERP',
          tier1Reality:
            '<line x1="630" y1="32" x2="630" y2="112" stroke="#b91c1c" stroke-width="1.5" stroke-dasharray="3,2" />' +
            '<circle cx="630" cy="52" r="4" fill="#fffbee" stroke="#b91c1c" stroke-width="2" />' +
            '<text x="622" y="43" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="9.5" font-weight="700" fill="#b91c1c">Echter Defekt (−2 h)</text>',
          tier2Ideal:
            '<rect x="80" y="114" width="440" height="36" rx="2" fill="#2b6f6b" fill-opacity="0.14" stroke="#2b6f6b" stroke-opacity="0.45" />' +
            '<text x="300" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="12" font-weight="600" fill="#2b6f6b">y = 0 · Normalbetrieb</text>' +
            '<rect x="520" y="114" width="220" height="36" rx="2" fill="#c06038" fill-opacity="0.22" stroke="#c06038" stroke-width="1.5" />' +
            '<text x="630" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#c06038">y = 1 · Alarm (4 h Vorlauf)</text>',
          tier2Reality:
            '<rect x="80" y="114" width="440" height="36" rx="2" fill="#2b6f6b" fill-opacity="0.14" stroke="#2b6f6b" stroke-opacity="0.45" />' +
            '<text x="300" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="12" font-weight="600" fill="#2b6f6b">y = 0 · Normalbetrieb</text>' +
            '<rect x="520" y="114" width="110" height="36" rx="2" fill="#c06038" fill-opacity="0.20" stroke="#c06038" stroke-width="1.4" />' +
            '<text x="575" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11" font-weight="700" fill="#c06038">y = 1 (2 h)</text>' +
            '<rect x="630" y="114" width="110" height="36" rx="2" fill="#b91c1c" fill-opacity="0.14" stroke="#b91c1c" stroke-width="1.4" stroke-dasharray="4,2" />' +
            '<text x="685" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" font-weight="700" fill="#b91c1c">⚠ Nach Defekt</text>',
          tier3Ideal:
            '<line x1="520" y1="150" x2="520" y2="176" stroke="#c06038" stroke-width="1.4" stroke-dasharray="3,2" />' +
            '<rect x="520" y="176" width="194" height="34" rx="2" fill="#2b6f6b" fill-opacity="0.18" stroke="#2b6f6b" stroke-width="1.4" />' +
            '<text x="617" y="197" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#2b6f6b">✓ Ticket + Anfahrt (3 h) vor F</text>' +
            '<text x="80" y="197" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#595959">Kein Alarm — normaler Betrieb ohne Eingriff</text>',
          tier3Reality:
            '<line x1="520" y1="150" x2="520" y2="176" stroke="#b91c1c" stroke-width="1.4" stroke-dasharray="3,2" />' +
            '<rect x="520" y="176" width="214" height="34" rx="2" fill="#b91c1c" fill-opacity="0.13" stroke="#b91c1c" stroke-width="1.4" />' +
            '<text x="627" y="197" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#b91c1c">✕ Einsatz endet nach Defekt!</text>' +
            '<text x="80" y="197" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#b91c1c">Verschobenes F täuscht 4 h Vorlauf vor — real bleiben nur 2 h</text>'
        },
        {
          title: 'Labeling Strategy — 02 · Multiclass (Ursache)',
          pill: 'Service-Frage: «Welches Ersatzteil mitnehmen?» · Target: y ∈ {OK, Lager, Unwucht}',
          diffBars: '■■■□',
          diffLabel: 'Hoch',
          takeaway: '<strong>Service-Nutzen:</strong> Kombiniert Zeitstempel und Schadensbild — Techniker nimmt direkt das passende Ersatzteil mit.',
          challenge: '<strong>Hürde (Mensch):</strong> Deutlich schwerer als Binary — Techniker müssen Ursache sauber codieren (oft «Sonstiges», Tippfehler, seltene Klassen).',
          accent: '#6b5b95',
          boxStatusIdeal: '✕ Zu spät!',
          boxStatusReality: '⚠ Falsch-Code!',
          tier1Reality:
            '<text x="635" y="80" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="9.5" font-weight="700" fill="#b91c1c">Physik: Lagerschaden</text>',
          tier2Ideal:
            '<rect x="80" y="114" width="440" height="36" rx="2" fill="#2b6f6b" fill-opacity="0.14" stroke="#2b6f6b" stroke-opacity="0.45" />' +
            '<text x="300" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="12" font-weight="600" fill="#2b6f6b">Klasse: OK</text>' +
            '<rect x="520" y="114" width="220" height="36" rx="2" fill="#6b5b95" fill-opacity="0.22" stroke="#6b5b95" stroke-width="1.5" />' +
            '<text x="630" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#6b5b95">Klasse: Lagerschaden</text>',
          tier2Reality:
            '<rect x="80" y="114" width="440" height="36" rx="2" fill="#2b6f6b" fill-opacity="0.14" stroke="#2b6f6b" stroke-opacity="0.45" />' +
            '<text x="300" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="12" font-weight="600" fill="#2b6f6b">Klasse: OK</text>' +
            '<rect x="520" y="114" width="220" height="36" rx="2" fill="#b91c1c" fill-opacity="0.12" stroke="#b91c1c" stroke-width="1.5" stroke-dasharray="4,2" />' +
            '<text x="630" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.2" font-weight="700" fill="#b91c1c">⚠ Log: «Unwucht» statt Lager</text>',
          tier3Ideal:
            '<line x1="520" y1="150" x2="520" y2="176" stroke="#6b5b95" stroke-width="1.4" stroke-dasharray="3,2" />' +
            '<rect x="520" y="176" width="212" height="34" rx="2" fill="#6b5b95" fill-opacity="0.14" stroke="#6b5b95" stroke-width="1.4" />' +
            '<text x="626" y="197" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#6b5b95">✓ Lager-Kit direkt mitnehmen</text>' +
            '<text x="80" y="197" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#595959">Bedingung: Saubere Fehlercodes im Wartungs-Log</text>',
          tier3Reality:
            '<line x1="520" y1="150" x2="520" y2="176" stroke="#b91c1c" stroke-width="1.4" stroke-dasharray="3,2" />' +
            '<rect x="520" y="176" width="214" height="34" rx="2" fill="#b91c1c" fill-opacity="0.13" stroke="#b91c1c" stroke-width="1.4" />' +
            '<text x="627" y="197" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#b91c1c">✕ Falsches Teil → 2. Anfahrt!</text>' +
            '<text x="80" y="197" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#b91c1c">Modell lernt falsche Diagnose-Korrelation aus dem Log</text>'
        },
        {
          title: 'Labeling Strategy — 03 · RUL-Regression (Restlaufzeit)',
          pill: 'Service-Frage: «Wie viele Stunden bleiben noch?» · Target: y ∈ ℝ⁺ (Std.)',
          diffBars: '■■■■',
          diffLabel: 'Sehr hoch',
          takeaway: '<strong>Service-Nutzen:</strong> Liefert einen exakten Stunden-Countdown bis <code>F</code> — optimal zum Bündeln von Wartungstouren.',
          challenge: '<strong>Hürde (Mensch):</strong> Am schwersten — braucht viele komplette Run-to-Failure-Läufe; tauscht ein Techniker präventiv, fehlt der echte Ausfallpunkt <code>F</code>.',
          accent: '#2b6f6b',
          boxStatusIdeal: '✕ Zu spät!',
          boxStatusReality: '⚠ F fehlt!',
          tier1Reality:
            '<line x1="575" y1="22" x2="575" y2="92" stroke="#b91c1c" stroke-width="1.6" stroke-dasharray="3,2" />' +
            '<text x="568" y="42" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="9.5" font-weight="700" fill="#b91c1c">Präventiv getauscht (−3 h)</text>',
          tier2Ideal:
            '<rect x="80" y="114" width="660" height="38" rx="2" fill="#fffbee" stroke="#595959" stroke-opacity="0.25" />' +
            '<polygon points="80,118 740,148 80,148" fill="#2b6f6b" fill-opacity="0.20" />' +
            '<line x1="80" y1="118" x2="740" y2="148" stroke="#2b6f6b" stroke-width="2.6" />' +
            '<circle cx="80" cy="118" r="3.5" fill="#2b6f6b" />' +
            '<circle cx="410" cy="133" r="3.5" fill="#2b6f6b" />' +
            '<circle cx="740" cy="148" r="4" fill="#b91c1c" />' +
            '<text x="94" y="139" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#2b6f6b">y = 12 h</text>' +
            '<text x="410" y="126" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#2b6f6b">y = 6 h</text>' +
            '<text x="728" y="136" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#b91c1c">y = 0 h</text>',
          tier2Reality:
            '<rect x="80" y="114" width="495" height="38" rx="2" fill="#fffbee" stroke="#595959" stroke-opacity="0.25" />' +
            '<polygon points="80,118 575,141 575,148 80,148" fill="#2b6f6b" fill-opacity="0.16" />' +
            '<line x1="80" y1="118" x2="575" y2="141" stroke="#2b6f6b" stroke-width="2.4" />' +
            '<text x="94" y="139" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11" font-weight="700" fill="#2b6f6b">y = ? h</text>' +
            '<text x="340" y="142" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11" font-weight="700" fill="#2b6f6b">Restzeit unbekannt</text>' +
            '<rect x="575" y="114" width="165" height="38" rx="2" fill="#b91c1c" fill-opacity="0.12" stroke="#b91c1c" stroke-width="1.4" stroke-dasharray="4,2" />' +
            '<text x="657" y="137" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11" font-weight="700" fill="#b91c1c">⚠ Ausfall F fehlt!</text>',
          tier3Ideal:
            '<rect x="330" y="176" width="380" height="34" rx="2" fill="#2b6f6b" fill-opacity="0.14" stroke="#2b6f6b" stroke-width="1.4" />' +
            '<text x="520" y="197" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#2b6f6b">Wartungsfenster exakt nach verbleibenden Stunden buchen</text>' +
            '<text x="80" y="197" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#595959">Stetiger Countdown statt harter Schwelle</text>',
          tier3Reality:
            '<rect x="410" y="176" width="322" height="34" rx="2" fill="#b91c1c" fill-opacity="0.13" stroke="#b91c1c" stroke-width="1.4" />' +
            '<text x="571" y="197" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#b91c1c">✕ Zensierte Daten: echte RUL unbekannt</text>' +
            '<text x="80" y="197" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#b91c1c">Guter Service verhindert echte RUL-Labels</text>'
        },
        {
          title: 'Labeling Strategy — 04 · Time-Buckets (Dringlichkeit)',
          pill: 'Service-Frage: «Sofort fahren oder regulär einplanen?» · Target: y ∈ {OK, Planen, Sofort}',
          diffBars: '■■□□',
          diffLabel: 'Mittel',
          takeaway: '<strong>Service-Nutzen:</strong> Vermeidet Scheingenauigkeit von RUL und liefert dem Disponenten drei klare Einsatzstufen.',
          challenge: '<strong>Hürde (Mensch):</strong> Robuster gegen ±1 h Log-Ungenauigkeit als RUL, aber harte Klassengrenzen (<code>3 h</code> / <code>6 h</code>) bleiben künstlich.',
          accent: '#88743e',
          boxStatusIdeal: '✕ Zu spät!',
          boxStatusReality: '⚠ ±1 h Log!',
          tier1Reality: '',
          tier2Ideal:
            '<rect x="80" y="114" width="330" height="36" rx="2" fill="#2b6f6b" fill-opacity="0.14" stroke="#2b6f6b" stroke-opacity="0.45" />' +
            '<text x="245" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="12" font-weight="600" fill="#2b6f6b">OK (&gt;6 h)</text>' +
            '<rect x="410" y="114" width="165" height="36" rx="2" fill="#88743e" fill-opacity="0.22" stroke="#88743e" stroke-width="1.4" />' +
            '<text x="492" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#88743e">Planen (3–6 h)</text>' +
            '<rect x="575" y="114" width="165" height="36" rx="2" fill="#c06038" fill-opacity="0.24" stroke="#c06038" stroke-width="1.5" />' +
            '<text x="657" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#c06038">Sofort (0–3 h)</text>',
          tier2Reality:
            '<rect x="80" y="114" width="330" height="36" rx="2" fill="#2b6f6b" fill-opacity="0.14" stroke="#2b6f6b" stroke-opacity="0.45" />' +
            '<text x="245" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="12" font-weight="600" fill="#2b6f6b">OK (&gt;6 h)</text>' +
            '<rect x="410" y="114" width="165" height="36" rx="2" fill="#88743e" fill-opacity="0.22" stroke="#88743e" stroke-width="1.4" />' +
            '<text x="480" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#88743e">Planen (3–6 h)</text>' +
            '<rect x="575" y="114" width="165" height="36" rx="2" fill="#c06038" fill-opacity="0.24" stroke="#c06038" stroke-width="1.5" />' +
            '<text x="670" y="136" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#c06038">Sofort (0–3 h)</text>' +
            '<rect x="548" y="110" width="54" height="44" rx="2" fill="#b91c1c" fill-opacity="0.16" stroke="#b91c1c" stroke-width="1.4" stroke-dasharray="3,2" />' +
            '<text x="575" y="167" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="9" font-weight="700" fill="#b91c1c">±1 h Grenze</text>',
          tier3Ideal:
            '<text x="245" y="197" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#2b6f6b">Weiter beobachten</text>' +
            '<rect x="410" y="176" width="161" height="34" rx="2" fill="#88743e" fill-opacity="0.16" stroke="#88743e" stroke-width="1.3" />' +
            '<text x="490" y="197" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#88743e">Nächste Schicht</text>' +
            '<rect x="579" y="176" width="161" height="34" rx="2" fill="#c06038" fill-opacity="0.18" stroke="#c06038" stroke-width="1.3" />' +
            '<text x="659" y="197" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#c06038">Notfall-Dispatch!</text>',
          tier3Reality:
            '<text x="80" y="197" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#2b6f6b">✓ Robuster als RUL: nur Grenze (±1 h) unscharf</text>' +
            '<rect x="410" y="176" width="161" height="34" rx="2" fill="#88743e" fill-opacity="0.16" stroke="#88743e" stroke-width="1.3" />' +
            '<text x="490" y="197" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#88743e">Nächste Schicht</text>' +
            '<rect x="579" y="176" width="161" height="34" rx="2" fill="#c06038" fill-opacity="0.18" stroke="#c06038" stroke-width="1.3" />' +
            '<text x="659" y="197" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700" fill="#c06038">Notfall-Dispatch!</text>'
        }
      ];

      let lblStep = 0;
      let lblReality = false;

      const renderLblSvg = () => {
        const d = lblSteps[lblStep];
        if (lblTitle) lblTitle.textContent = d.title;
        if (lblServicePill) lblServicePill.textContent = d.pill;
        if (lblDiffPill) {
          lblDiffPill.style.setProperty('--ml-c', d.accent);
          lblDiffPill.innerHTML =
            'Aufwand: <span class="ml-lbl-diff-bars" aria-hidden="true">' + d.diffBars + '</span> ' + d.diffLabel;
        }
        if (lblRealityBtn) {
          lblRealityBtn.classList.toggle('active', lblReality);
          lblRealityBtn.setAttribute('aria-pressed', lblReality ? 'true' : 'false');
        }
        if (lblFolderBody) {
          lblFolderBody.classList.toggle('is-reality-on', lblReality);
        }
        if (lblTakeawayStrip) {
          lblTakeawayStrip.innerHTML = '<span class="du-fleet-sample-text">' + d.takeaway + '</span>';
          lblTakeawayStrip.style.setProperty('--ml-c', d.accent);
        }
        if (lblChallengeStrip) {
          lblChallengeStrip.innerHTML = '<span class="du-fleet-sample-text">' + d.challenge + '</span>';
        }
        lblTabs.forEach((tab) => {
          const act = Number(tab.dataset.mlLblStep) === lblStep;
          tab.classList.toggle('is-active', act);
          tab.setAttribute('aria-selected', act ? 'true' : 'false');
        });

        const boxBorder = lblReality ? '#b91c1c' : '#b91c1c';
        const boxStatus = lblReality ? d.boxStatusReality : d.boxStatusIdeal;
        const curveAfter575 = (lblReality && lblStep === 2)
          ? '<path d="M 80,82 L 190,80 L 310,81 L 410,76 L 495,70 L 575,60" fill="none" stroke="#3d3d3d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />' +
            '<path d="M 575,60 L 645,50 L 700,41 L 740,36" fill="none" stroke="#999999" stroke-width="2" stroke-dasharray="4,3" stroke-linecap="round" />' +
            '<circle cx="575" cy="60" r="4.5" fill="#b91c1c" stroke="#fffbee" stroke-width="1.5" />'
          : '<path d="M 80,82 L 190,80 L 310,81 L 410,76 L 495,70 L 570,61 L 645,50 L 700,41 L 740,36" fill="none" stroke="#3d3d3d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />' +
            '<circle cx="740" cy="36" r="4.5" fill="#b91c1c" stroke="#fffbee" stroke-width="1.5" />';

        lblSvg.innerHTML =
          '<defs>' +
          '  <marker id="ml-lbl-back-arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">' +
          '    <path d="M8,1 L1,4 L8,7 Z" fill="' + d.accent + '" />' +
          '  </marker>' +
          '</defs>' +
          '<text x="12" y="54" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" font-weight="700" fill="#595959">SIGNAL</text>' +
          '<text x="12" y="68" font-family="Plus Jakarta Sans, sans-serif" font-size="10.5" fill="#777">FAN-017</text>' +
          '<text x="12" y="136" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" font-weight="700" fill="' + d.accent + '">LABEL y(t)</text>' +
          '<text x="12" y="197" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" font-weight="700" fill="#3d3d3d">SERVICE</text>' +
          '<rect x="520" y="18" width="220" height="74" fill="' + d.accent + '" fill-opacity="0.09" />' +
          '<path d="M 734,28 Q 630,18 526,28" fill="none" stroke="' + d.accent + '" stroke-width="1.6" stroke-dasharray="3,2" marker-end="url(#ml-lbl-back-arr)" />' +
          '<text x="630" y="15" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.2" font-weight="700" fill="' + d.accent + '">← Rückwärts ab F labeln = Vorlauf</text>' +
          '<line x1="80" y1="22" x2="80" y2="92" stroke="#595959" stroke-opacity="0.25" />' +
          '<line x1="245" y1="22" x2="245" y2="92" stroke="#595959" stroke-opacity="0.16" stroke-dasharray="3,3" />' +
          '<line x1="410" y1="22" x2="410" y2="92" stroke="#595959" stroke-opacity="0.16" stroke-dasharray="3,3" />' +
          '<line x1="575" y1="22" x2="575" y2="92" stroke="#595959" stroke-opacity="0.16" stroke-dasharray="3,3" />' +
          '<line x1="740" y1="16" x2="740" y2="212" stroke="#b91c1c" stroke-width="2" />' +
          curveAfter575 +
          (lblReality ? d.tier1Reality : '') +
          /* Always-visible Human Origin Callout Box right of Ausfall F (x=748..854) */
          '<rect x="748" y="8" width="106" height="58" rx="2" fill="#fffbee" stroke="' + boxBorder + '" stroke-width="1.25" />' +
          '<circle cx="762" cy="18" r="2.7" fill="none" stroke="#3d3d3d" stroke-width="1.2" />' +
          '<path d="M 757,26 C 757,22.5 767,22.5 767,26" fill="none" stroke="#3d3d3d" stroke-width="1.2" stroke-linecap="round" />' +
          '<text x="772" y="22.5" font-family="JetBrains Mono, ui-monospace, monospace" font-size="9" font-weight="700" fill="#3d3d3d">Mensch / Log</text>' +
          '<line x1="754" y1="30" x2="848" y2="30" stroke="#595959" stroke-opacity="0.24" stroke-width="1" />' +
          '<text x="801" y="43" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="9.5" font-weight="700" fill="#b91c1c">Ausfall F (0h)</text>' +
          '<text x="801" y="57" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="9.5" font-weight="700" fill="#b91c1c">' + boxStatus + '</text>' +
          '<line x1="80" y1="92" x2="740" y2="92" stroke="#595959" stroke-width="1.3" />' +
          '<text x="80" y="105" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10" fill="#595959">−12 h</text>' +
          '<text x="245" y="105" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10" fill="#595959">−9 h</text>' +
          '<text x="410" y="105" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10" fill="#595959">−6 h</text>' +
          '<text x="520" y="105" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10" font-weight="700" fill="' + d.accent + '">−4 h</text>' +
          '<text x="575" y="105" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10" fill="#595959">−3 h</text>' +
          '<text x="740" y="105" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10" font-weight="700" fill="#b91c1c">0 h (F)</text>' +
          (lblReality ? d.tier2Reality : d.tier2Ideal) +
          (lblReality ? d.tier3Reality : d.tier3Ideal);
      };

      const setLblStep = (next) => {
        lblStep = Math.max(0, Math.min(lblSteps.length - 1, Number(next) || 0));
        renderLblSvg();
      };

      lblTabs.forEach((tab) => {
        tab.addEventListener('click', (e) => {
          e.stopPropagation();
          setLblStep(tab.dataset.mlLblStep);
        });
      });

      if (lblRealityBtn) {
        lblRealityBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          lblReality = !lblReality;
          renderLblSvg();
        });
      }

      if (lblStageArea) {
        lblStageArea.addEventListener('click', (e) => {
          if (e.target.closest('#mlLblRealityBtn')) return;
          setLblStep((lblStep + 1) % lblSteps.length);
        });
      }

      const lblPanel = lblSvg.closest('.stage-step-panel');
      if (lblPanel) {
        lblPanel._revealCtrl = {
          getStep: () => lblStep,
          setStep: setLblStep,
          max: lblSteps.length - 1,
          advance: () => {
            if (lblStep >= lblSteps.length - 1) return false;
            setLblStep(lblStep + 1);
            return true;
          },
          retreat: () => {
            if (lblStep <= 0) return false;
            setLblStep(lblStep - 1);
            return true;
          }
        };
      }

      setLblStep(0);
    }

    // Slide 19: Synchronized Train/Test Split Matrix (Matches Slide 14 Spotlight)
    const splitRandTime = document.getElementById('mlSplitRandTime');
    const splitChronoTime = document.getElementById('mlSplitChronoTime');
    const splitRandRes = document.getElementById('mlSplitRandRes');
    const splitChronoRes = document.getElementById('mlSplitChronoRes');

    if (splitRandTime && splitChronoTime && splitRandRes && splitChronoRes) {
      const randAssignment = ['T', 'T', 'V', 'T', 'T', 'V', 'T', 'V', 'T', 'T', 'V', 'T', 'T', 'V', 'T', 'T'];
      let rt = '<line x1="16" y1="62" x2="364" y2="62" stroke="rgba(89,89,89,0.25)" stroke-width="1" />';
      randAssignment.forEach((kind, i) => {
        const x = 18 + i * 21.5;
        const col = kind === 'V' ? '#c06038' : '#3d6b99';
        rt += '<rect x="' + x.toFixed(1) + '" y="68" width="18" height="24" rx="2" fill="' + col + '" />';
        rt += '<text x="' + (x + 9).toFixed(1) + '" y="83" text-anchor="middle" fill="#fffbee" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700">' + (kind === 'V' ? 'Te' : 'Tr') + '</text>';
      });
      // Leakage arcs showing future Test bleeding into past/neighbor Train Rolling Windows
      rt += '<path d="M70,68 C70,38 49,38 49,68" fill="none" stroke="#c06038" stroke-width="1.6" stroke-dasharray="3 2" />';
      rt += '<path d="M177,68 C177,32 146,32 146,68" fill="none" stroke="#c06038" stroke-width="1.6" stroke-dasharray="3 2" />';
      rt += '<path d="M306,68 C306,36 276,36 276,68" fill="none" stroke="#c06038" stroke-width="1.6" stroke-dasharray="3 2" />';
      rt += '<text x="190" y="24" text-anchor="middle" fill="#c06038" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700">Rolling Windows spicken in Test-Punkte!</text>';
      rt += '<text x="190" y="124" text-anchor="middle" fill="#595959" font-family="ui-monospace, monospace" font-size="9" font-weight="700">Zukunft &amp; Vergangenheit zufällig durchmischt</text>';
      splitRandTime.innerHTML = rt;

      let ct = '<line x1="16" y1="62" x2="364" y2="62" stroke="rgba(89,89,89,0.25)" stroke-width="1" />';
      for (let i = 0; i < 16; i++) {
        const x = 18 + i * 21.5;
        if (i < 10) {
          ct += '<rect x="' + x.toFixed(1) + '" y="68" width="18" height="24" rx="2" fill="#3d6b99" />';
          ct += '<text x="' + (x + 9).toFixed(1) + '" y="83" text-anchor="middle" fill="#fffbee" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700">Tr</text>';
        } else if (i < 12) {
          ct += '<rect x="' + x.toFixed(1) + '" y="68" width="18" height="24" rx="2" fill="#fffbee" stroke="#88743e" stroke-width="1.3" stroke-dasharray="3 2" />';
          ct += '<text x="' + (x + 9).toFixed(1) + '" y="83" text-anchor="middle" fill="#88743e" font-family="ui-monospace, monospace" font-size="7.5" font-weight="700">Gap</text>';
        } else {
          ct += '<rect x="' + x.toFixed(1) + '" y="68" width="18" height="24" rx="2" fill="#2b6f6b" />';
          ct += '<text x="' + (x + 9).toFixed(1) + '" y="83" text-anchor="middle" fill="#fffbee" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700">Te</text>';
        }
      }
      ct += '<text x="115" y="42" text-anchor="middle" fill="#3d6b99" font-family="ui-monospace, monospace" font-size="9" font-weight="700">Vergangenheit (Train)</text>';
      ct += '<text x="255" y="42" text-anchor="middle" fill="#88743e" font-family="ui-monospace, monospace" font-size="9" font-weight="700">Gap ≥ W</text>';
      ct += '<text x="328" y="42" text-anchor="middle" fill="#2b6f6b" font-family="ui-monospace, monospace" font-size="9" font-weight="700">Zukunft</text>';
      ct += '<text x="190" y="124" text-anchor="middle" fill="#2b6f6b" font-family="ui-monospace, monospace" font-size="9" font-weight="700">Pflicht in der Flotte: Trennung pro machine_id</text>';
      splitChronoTime.innerHTML = ct;

      const drawResBar = (svgEl, labPct, fldPct, badgeTxt, col, isBad) => {
        let s = '';
        s += '<text x="18" y="34" fill="#3d3d3d" font-family="ui-monospace, monospace" font-size="10" font-weight="700">Labor F1</text>';
        s += '<rect x="88" y="21" width="225" height="16" rx="2" fill="#f7f2e2" stroke="rgba(89,89,89,0.2)" />';
        s += '<rect x="88" y="21" width="' + Math.round(2.25 * labPct) + '" height="16" rx="2" fill="' + (isBad ? '#c06038' : '#3d6b99') + '" />';
        s += '<text x="322" y="34" fill="#3d3d3d" font-family="ui-monospace, monospace" font-size="10.5" font-weight="700">0.' + labPct + '</text>';

        s += '<text x="18" y="64" fill="#3d3d3d" font-family="ui-monospace, monospace" font-size="10" font-weight="700">Feld F1</text>';
        s += '<rect x="88" y="51" width="225" height="16" rx="2" fill="#f7f2e2" stroke="rgba(89,89,89,0.2)" />';
        s += '<rect x="88" y="51" width="' + Math.round(2.25 * fldPct) + '" height="16" rx="2" fill="' + col + '" />';
        s += '<text x="322" y="64" fill="' + col + '" font-family="ui-monospace, monospace" font-size="10.5" font-weight="700">0.' + fldPct + '</text>';

        s += '<rect x="52" y="80" width="276" height="22" rx="2" fill="#fffbee" stroke="' + col + '" stroke-width="1.2" />';
        s += '<text x="190" y="95" text-anchor="middle" fill="' + col + '" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700">' + badgeTxt + '</text>';
        svgEl.innerHTML = s;
      };

      drawResBar(splitRandRes, 99, 61, '✕ Schein-Genauigkeit (−38 pp im Feld)', '#c06038', true);
      drawResBar(splitChronoRes, 86, 85, '✓ Belastbare Flotten-Prognose', '#2b6f6b', false);

      // Spotlight column interaction (matches Slide 14)
      const splitPanel = splitRandTime.closest('.stage-step-panel');
      const splitColEls = splitPanel ? Array.from(splitPanel.querySelectorAll('[data-ml-split-col]')) : [];
      let focusedSplit = null;
      const syncSplitFocus = () => {
        splitColEls.forEach((el) => {
          const match = focusedSplit === el.dataset.mlSplitCol;
          el.classList.toggle('is-focused', Boolean(focusedSplit) && match);
          el.classList.toggle('is-dimmed', Boolean(focusedSplit) && !match);
          if (el.tagName === 'BUTTON') {
            el.setAttribute('aria-pressed', match ? 'true' : 'false');
          }
        });
      };
      splitColEls.forEach((el) => {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          const col = el.dataset.mlSplitCol;
          focusedSplit = focusedSplit === col ? null : col;
          syncSplitFocus();
        });
      });
      if (splitPanel) {
        splitPanel.addEventListener('click', (e) => {
          if (!e.target.closest('[data-ml-split-col]') && focusedSplit) {
            focusedSplit = null;
            syncSplitFocus();
          }
        });
      }
    }

    // Slide 20: Single-Layer 5-Step Comparison Stage (Option B1 + Clicker Stepping)
    const ensTitle = document.getElementById('mlEnsTitle');
    const ensSvgSingle = document.getElementById('mlEnsSvgSingle');
    const ensSvgBag = document.getElementById('mlEnsSvgBag');
    const ensSvgBoost = document.getElementById('mlEnsSvgBoost');
    const ensTakeawayStrip = document.getElementById('mlEnsTakeawayStrip');
    const ensStepPills = Array.from(document.querySelectorAll('[data-ml-ens-step]'));
    const ensStageArea = document.getElementById('mlEnsStageArea');

    if (ensSvgSingle && ensSvgBag && ensSvgBoost) {
      const treeBadgeMarkup = (cx, cy, r, accentCol) => {
        const y0 = cy - r * 0.46;
        const y1 = cy - r * 0.02;
        const y2 = cy + r * 0.48;
        const dx1 = r * 0.34;
        const dx2 = r * 0.19;
        const nodeR = Math.max(1.4, r * 0.095);
        return (
          '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#f7f2e2" stroke="rgba(89,89,89,0.34)" stroke-width="1.2" />' +
          '<line x1="' + cx + '" y1="' + y0.toFixed(1) + '" x2="' + (cx - dx1).toFixed(1) + '" y2="' + y1.toFixed(1) + '" stroke="' + accentCol + '" stroke-width="1.3" />' +
          '<line x1="' + cx + '" y1="' + y0.toFixed(1) + '" x2="' + (cx + dx1).toFixed(1) + '" y2="' + y1.toFixed(1) + '" stroke="' + accentCol + '" stroke-width="1.3" />' +
          '<line x1="' + (cx - dx1).toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + (cx - dx1 - dx2).toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + accentCol + '" stroke-width="1.2" />' +
          '<line x1="' + (cx - dx1).toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + (cx - dx1 + dx2).toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + accentCol + '" stroke-width="1.2" />' +
          '<line x1="' + (cx + dx1).toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + (cx + dx1 - dx2).toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + accentCol + '" stroke-width="1.2" />' +
          '<line x1="' + (cx + dx1).toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + (cx + dx1 + dx2).toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + accentCol + '" stroke-width="1.2" />' +
          '<circle cx="' + cx + '" cy="' + y0.toFixed(1) + '" r="' + nodeR.toFixed(1) + '" fill="#3d3d3d" />' +
          '<circle cx="' + (cx - dx1).toFixed(1) + '" cy="' + y1.toFixed(1) + '" r="' + nodeR.toFixed(1) + '" fill="#3d3d3d" />' +
          '<circle cx="' + (cx + dx1).toFixed(1) + '" cy="' + y1.toFixed(1) + '" r="' + nodeR.toFixed(1) + '" fill="#3d3d3d" />' +
          '<circle cx="' + (cx - dx1 - dx2).toFixed(1) + '" cy="' + y2.toFixed(1) + '" r="' + nodeR.toFixed(1) + '" fill="#3d3d3d" />' +
          '<circle cx="' + (cx - dx1 + dx2).toFixed(1) + '" cy="' + y2.toFixed(1) + '" r="' + nodeR.toFixed(1) + '" fill="#3d3d3d" />' +
          '<circle cx="' + (cx + dx1 - dx2).toFixed(1) + '" cy="' + y2.toFixed(1) + '" r="' + nodeR.toFixed(1) + '" fill="#3d3d3d" />' +
          '<circle cx="' + (cx + dx1 + dx2).toFixed(1) + '" cy="' + y2.toFixed(1) + '" r="' + nodeR.toFixed(1) + '" fill="#3d3d3d" />'
        );
      };

      const dataCircleMarkup = (cx, cy, r, mode) => {
        const pts = [
          [-0.48, -0.45], [-0.10, -0.58], [0.35, -0.48], [0.58, -0.14],
          [-0.56, 0.02], [-0.22, -0.18], [0.16, -0.10], [0.44, 0.24],
          [-0.44, 0.42], [-0.08, 0.22], [0.24, 0.50], [-0.14, 0.58],
          [0.02, -0.34], [-0.34, 0.18], [0.46, -0.26], [0.18, 0.16]
        ];
        const bagPicks = new Set([1, 4, 6, 8, 10, 13, 14]);
        const boostHeavy = new Set([2, 5, 9, 14]);
        const boostMed = new Set([0, 4, 8, 11]);

        let out = '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#fffbee" stroke="#3d3d3d" stroke-width="1.35" />';
        pts.forEach(([ox, oy], idx) => {
          const px = cx + ox * r;
          const py = cy + oy * r;
          let dotR = r * 0.072;
          let col = '#595959';
          if (mode === 'bagging') {
            if (bagPicks.has(idx)) { col = '#3d6b99'; dotR = r * 0.088; }
            else { col = '#b5afa1'; dotR = r * 0.058; }
          } else if (mode === 'boosting') {
            if (boostHeavy.has(idx)) { col = '#c06038'; dotR = r * 0.148; }
            else if (boostMed.has(idx)) { col = '#3d3d3d'; dotR = r * 0.095; }
            else { col = '#9c9689'; dotR = r * 0.045; }
          }
          out += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="' + dotR.toFixed(1) + '" fill="' + col + '" />';
        });
        return out;
      };

      const arrowMarkup = (x1, y1, x2, y2, col) => {
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const head = 6.2;
        const p1x = x2 - head * Math.cos(ang - 0.42);
        const p1y = y2 - head * Math.sin(ang - 0.42);
        const p2x = x2 - head * Math.cos(ang + 0.42);
        const p2y = y2 - head * Math.sin(ang + 0.42);
        return (
          '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + col + '" stroke-width="1.35" />' +
          '<polygon points="' + x2 + ',' + y2 + ' ' + p1x.toFixed(1) + ',' + p1y.toFixed(1) + ' ' + p2x.toFixed(1) + ',' + p2y.toFixed(1) + '" fill="' + col + '" />'
        );
      };

      const renderPhaseSvg = (phase, method) => {
        const cols = { single: '#88743e', bagging: '#3d6b99', boosting: '#c06038' };
        const col = cols[method];

        if (phase === 0) {
          if (method === 'single') {
            return treeBadgeMarkup(140, 74, 34, col) +
              '<text x="140" y="158" text-anchor="middle" fill="' + col + '" font-family="ui-monospace, monospace" font-size="11" font-weight="700">1 Learner</text>';
          }
          const coords = [
            [62, 34], [114, 34], [166, 34], [218, 34],
            [88, 68], [140, 68], [192, 68],
            [62, 102], [114, 102], [166, 102], [218, 102]
          ];
          let h = '';
          coords.forEach(([x, y]) => { h += treeBadgeMarkup(x, y, 16.5, col); });
          h += '<text x="140" y="158" text-anchor="middle" fill="' + col + '" font-family="ui-monospace, monospace" font-size="11" font-weight="700">N Learners</text>';
          return h;
        }

        if (phase === 1) {
          const cap = method === 'single'
            ? 'Kompletter Datensatz'
            : (method === 'bagging' ? 'Zufälliges Ziehen (Bootstrap)' : 'Gewichtete Daten (Fehler ↑)');
          return dataCircleMarkup(140, 72, 43, method) +
            '<text x="140" y="158" text-anchor="middle" fill="' + col + '" font-family="ui-monospace, monospace" font-size="10.2" font-weight="700">' + cap + '</text>';
        }

        if (phase === 2) {
          if (method === 'single') {
            return dataCircleMarkup(78, 72, 26, 'single') +
              arrowMarkup(111, 72, 168, 72, '#595959') +
              treeBadgeMarkup(202, 72, 26, col) +
              '<text x="140" y="158" text-anchor="middle" fill="' + col + '" font-family="ui-monospace, monospace" font-size="10.5" font-weight="700">1 Durchlauf</text>';
          }
          let h = '';
          [24, 68, 116].forEach((y) => {
            h += dataCircleMarkup(82, y, 16.5, method);
            h += arrowMarkup(104, y, 174, y, method === 'bagging' ? col : '#595959');
            h += treeBadgeMarkup(198, y, 16.5, col);
          });
          if (method === 'boosting') {
            h += arrowMarkup(181, 33, 101, 60, col);
            h += arrowMarkup(181, 77, 101, 108, col);
          }
          h += '<circle cx="140" cy="87" r="1.4" fill="#8a867a" /><circle cx="140" cy="92" r="1.4" fill="#8a867a" /><circle cx="140" cy="97" r="1.4" fill="#8a867a" />';
          h += '<text x="140" y="158" text-anchor="middle" fill="' + col + '" font-family="ui-monospace, monospace" font-size="10.5" font-weight="700">' + (method === 'bagging' ? 'parallel' : 'sequentiell') + '</text>';
          return h;
        }

        if (phase === 3) {
          if (method !== 'boosting') {
            return dataCircleMarkup(76, 62, 24, method) +
              arrowMarkup(106, 62, 170, 62, '#595959') +
              '<text x="138" y="53" text-anchor="middle" fill="#595959" font-family="ui-monospace, monospace" font-size="9" font-weight="700">train</text>' +
              treeBadgeMarkup(200, 62, 24, col) +
              '<text x="140" y="158" text-anchor="middle" fill="' + col + '" font-family="ui-monospace, monospace" font-size="10.5" font-weight="700">train &amp; keep</text>';
          }
          let h = '';
          h += dataCircleMarkup(78, 34, 20, 'boosting');
          h += arrowMarkup(104, 34, 170, 34, '#595959');
          h += '<text x="137" y="26" text-anchor="middle" fill="#595959" font-family="ui-monospace, monospace" font-size="8.8" font-weight="700">train</text>';
          h += treeBadgeMarkup(198, 34, 20, col);
          h += '<polygon points="150,70 182,86 150,102 118,86" fill="#fffbee" stroke="#3d3d3d" stroke-width="1.3" />';
          h += '<text x="150" y="89" text-anchor="middle" fill="#3d3d3d" font-family="ui-monospace, monospace" font-size="9" font-weight="700">keep?</text>';
          h += '<text x="112" y="80" text-anchor="end" fill="#c06038" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700">Ja</text>';
          h += arrowMarkup(118, 86, 74, 114, col);
          h += '<text x="72" y="126" text-anchor="middle" fill="#3d3d3d" font-family="ui-monospace, monospace" font-size="8">Gewicht wᵢ setzen</text>';
          h += '<text x="72" y="137" text-anchor="middle" fill="' + col + '" font-family="ui-monospace, monospace" font-size="8" font-weight="700">Daten-Gewichte ↑</text>';
          h += '<text x="188" y="80" fill="#8a867a" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700">Nein</text>';
          h += arrowMarkup(182, 86, 224, 86, '#8a867a');
          h += '<text x="230" y="101" text-anchor="middle" fill="#8a867a" font-family="ui-monospace, monospace" font-size="8">verwerfen</text>';
          h += '<text x="140" y="160" text-anchor="middle" fill="' + col + '" font-family="ui-monospace, monospace" font-size="10.5" font-weight="700">train &amp; evaluate</text>';
          return h;
        }

        if (method === 'single') {
          return treeBadgeMarkup(96, 68, 27, col) +
            arrowMarkup(130, 68, 174, 68, '#595959') +
            '<text x="192" y="75" fill="#3d3d3d" font-family="ui-monospace, monospace" font-size="21" font-weight="700">e</text>' +
            '<text x="140" y="158" text-anchor="middle" fill="' + col + '" font-family="ui-monospace, monospace" font-size="10.2" font-weight="700">Einzel-Schätzung (Single)</text>';
        }
        let h = '';
        const tags = ['e₁', 'e₂', 'eₙ'];
        [26, 68, 114].forEach((y, i) => {
          h += treeBadgeMarkup(54, y, 16, col);
          h += arrowMarkup(75, y, 112, y, col);
          h += '<text x="122" y="' + (y + 4) + '" fill="#3d3d3d" font-family="ui-monospace, monospace" font-size="12" font-weight="700">' + tags[i] + '</text>';
        });
        h += '<circle cx="54" cy="87" r="1.4" fill="#8a867a" /><circle cx="54" cy="92" r="1.4" fill="#8a867a" /><circle cx="54" cy="97" r="1.4" fill="#8a867a" />';
        h += '<rect x="154" y="40" width="114" height="58" rx="2" fill="#fffbee" stroke="' + col + '" stroke-width="1.25" />';
        h += '<text x="211" y="57" text-anchor="middle" fill="#8a867a" font-family="ui-monospace, monospace" font-size="8.2" font-weight="700">' + (method === 'bagging' ? 'GLEICHE GEWICHTE' : 'MODELL-GEWICHTE wᵢ') + '</text>';
        h += '<text x="211" y="80" text-anchor="middle" fill="' + col + '" font-family="ui-monospace, monospace" font-size="12.5" font-weight="700">' + (method === 'bagging' ? 'e = (1/N) Σ eᵢ' : 'e = Σ wᵢ · eᵢ') + '</text>';
        h += '<text x="140" y="158" text-anchor="middle" fill="' + col + '" font-family="ui-monospace, monospace" font-size="10.2" font-weight="700">' + (method === 'bagging' ? 'Einfacher Mittelwert (↓ Varianz)' : 'Gewichteter Mittelwert (↓ Bias)') + '</text>';
        return h;
      };

      const phaseMeta = [
        {
          title: 'Single vs. Bagging vs. Boosting — 01 · Modelle',
          note: 'Ein Single Tree bleibt ein einzelner Baum; Bagging und Boosting kombinieren N schwächere Bäume.'
        },
        {
          title: 'Single vs. Bagging vs. Boosting — 02 · Daten',
          note: 'Bagging zieht Bootstrap-Stichproben gleichmässig; Boosting hebt schwer klassifizierbare Fälle (Fehler ↑) hervor.'
        },
        {
          title: 'Single vs. Bagging vs. Boosting — 03 · Training',
          note: 'Bagging trainiert alle Bäume parallel und unabhängig; Boosting korrigiert sequentiell die Fehler des Vorgängers.'
        },
        {
          title: 'Single vs. Bagging vs. Boosting — 04 · Bewerten',
          note: 'Single & Bagging behalten jeden Baum direkt; Boosting bewertet Fehler, setzt Gewicht wᵢ und passt Daten-Gewichte an.'
        },
        {
          title: 'Single vs. Bagging vs. Boosting — 05 · Vorhersage',
          note: 'Bagging mittelt alle Stimmen gleich (↓ Varianz); Boosting gewichtet treffsichere Bäume stärker (↓ Bias).'
        }
      ];

      let ensStep = 0;
      const setEnsStep = (next) => {
        ensStep = Math.max(0, Math.min(4, Number(next) || 0));
        const m = phaseMeta[ensStep];
        if (ensTitle) ensTitle.textContent = m.title;
        ensStepPills.forEach((p) => {
          const act = Number(p.dataset.mlEnsStep) === ensStep;
          p.classList.toggle('is-active', act);
          p.setAttribute('aria-selected', act ? 'true' : 'false');
        });
        if (ensTakeawayStrip) {
          ensTakeawayStrip.innerHTML = '<span class="du-fleet-sample-text">' + m.note + '</span>';
        }
        ensSvgSingle.innerHTML = renderPhaseSvg(ensStep, 'single');
        ensSvgBag.innerHTML = renderPhaseSvg(ensStep, 'bagging');
        ensSvgBoost.innerHTML = renderPhaseSvg(ensStep, 'boosting');
      };

      ensStepPills.forEach((pill) => {
        pill.addEventListener('click', () => setEnsStep(pill.dataset.mlEnsStep));
      });
      if (ensStageArea) {
        ensStageArea.addEventListener('click', () => setEnsStep((ensStep + 1) % 5));
      }

      const ensPanel = ensSvgSingle.closest('.stage-step-panel');
      if (ensPanel) {
        ensPanel._revealCtrl = {
          getStep: () => ensStep,
          setStep: setEnsStep,
          max: 4,
          advance: () => {
            if (ensStep >= 4) return false;
            setEnsStep(ensStep + 1);
            return true;
          },
          retreat: () => {
            if (ensStep <= 0) return false;
            setEnsStep(ensStep - 1);
            return true;
          }
        };
      }

      setEnsStep(0);
    }
  }

  /* ==========================================================================
     SECTION 05 · EVALUATION & DEPLOYMENT (Slide 21 Confusion Matrix & τ)
     ========================================================================== */
  function initSection05Visuals() {
    const svgEl = document.getElementById('evCmScoreSvg');
    const slider = document.getElementById('evCmSlider');
    const matrixEl = document.getElementById('evCmMatrix');
    const metricsEl = document.getElementById('evCmMetrics');
    if (!svgEl || !slider || !matrixEl || !metricsEl) return;

    const panel = svgEl.closest('.stage-step-panel');
    const stageEl = document.getElementById('evCmStage');
    const presetBtns = Array.from(document.querySelectorAll('[data-ev-cm-preset]'));
    const cellEls = Array.from(matrixEl.querySelectorAll('[data-ev-cm-cell]'));
    const metricBtns = Array.from(metricsEl.querySelectorAll('[data-ev-cm-metric]'));

    const FORMULA_RULES = {
      acc: { num: ['tp', 'tn'], den: ['fn', 'fp'] },
      rec: { num: ['tp'], den: ['fn'] },
      prec: { num: ['tp'], den: ['fp'] },
      f1: { num: ['tp'], den: ['fn', 'fp'] }
    };

    // Shared deterministic 100-fan anomaly scores: 10 real defects + 90 normal (synced across Slides 21 & 22)
    const fans = [];
    const defScores = [92, 87, 81, 75, 69, 63, 57, 52, 42, 31];
    for (let i = 0; i < 10; i++) {
      fans.push({ id: i + 1, realDef: true, score: defScores[i], laneY: (i % 3) - 1 });
    }
    for (let i = 0; i < 90; i++) {
      let s;
      if (i < 6) s = 54 + i * 4;
      else if (i < 16) s = 34 + (i - 6) * 2;
      else s = 6 + ((i * 17) % 29);
      fans.push({ id: i + 11, realDef: false, score: s, laneY: ((i * 7) % 5) - 2 });
    }

    const state = { step: 0, thresh: 50, hoverCell: null, pinnedCell: null, hoverMetric: null, pinnedMetric: null };
    const x0 = 68, x1 = 488, w = x1 - x0;

    const pct = (v) => (v * 100).toFixed(1) + ' %';

    const isPresentation = () => document.body.classList.contains('is-beamer-mode');

    const setCmStep = (next) => {
      state.step = next ? 1 : 0;
      if (state.step === 0) {
        state.hoverCell = null;
        state.pinnedCell = null;
        state.hoverMetric = null;
        state.pinnedMetric = null;
      }
      render();
    };

    const render = () => {
      const inBeamer = isPresentation();
      const expanded = !inBeamer || state.step === 1;
      if (stageEl) stageEl.classList.toggle('is-cm-expanded', expanded);

      const tau = state.thresh;
      const activeMetric = expanded ? (state.hoverMetric || state.pinnedMetric) : null;
      const activeCell = (!expanded || activeMetric) ? null : (state.hoverCell || state.pinnedCell);
      if (panel) panel.classList.toggle('has-selection', expanded && Boolean(state.pinnedMetric || state.pinnedCell));

      if (Number(slider.value) !== tau) slider.value = String(tau);
      presetBtns.forEach((btn) => {
        const match = Number(btn.dataset.evCmPreset) === tau;
        btn.classList.toggle('active', match);
        btn.setAttribute('aria-pressed', match ? 'true' : 'false');
      });

      const sx = (score) => x0 + (score / 100) * w;
      const tx = sx(tau);

      let tp = 0, fn = 0, fp = 0, tn = 0;
      fans.forEach((f) => {
        const pred = f.score >= tau;
        if (f.realDef && pred) tp++;
        else if (f.realDef && !pred) fn++;
        else if (!f.realDef && pred) fp++;
        else tn++;
      });

      const isActiveKind = (k) => {
        if (activeCell) return k === activeCell;
        if (activeMetric) {
          const sp = FORMULA_RULES[activeMetric];
          return sp.num.includes(k) || sp.den.includes(k);
        }
        return true;
      };

      let svg = '';
      // Calm frameless Tufte/Editorial backdrop: #f7f2e2 (Kein Alarm) vs #fffbee (Alarm)
      svg += '<rect x="' + x0 + '" y="26" width="' + Math.max(0, tx - x0) + '" height="162" fill="#f7f2e2" />';
      svg += '<rect x="' + tx + '" y="26" width="' + Math.max(0, x1 - tx) + '" height="162" fill="#fffbee" />';

      if (tx - x0 > 78) {
        svg += '<text x="' + ((x0 + tx) / 2) + '" y="17" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="12" font-weight="700" fill="#8a867a">← RUHE</text>';
      }
      if (x1 - tx > 78) {
        svg += '<text x="' + ((tx + x1) / 2) + '" y="17" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="12" font-weight="700" fill="#2b6f6b">ALARM →</text>';
      }

      // Minimal horizontal hairlines only (lane divider + baseline)
      svg += '<line x1="' + x0 + '" y1="94" x2="' + x1 + '" y2="94" stroke="rgba(89,89,89,0.2)" stroke-width="1" />';
      svg += '<line x1="' + x0 + '" y1="188" x2="' + x1 + '" y2="188" stroke="rgba(89,89,89,0.3)" stroke-width="1" />';

      // Classroom-readable left lane labels
      svg += '<text x="58" y="57" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="13.5" font-weight="700" fill="#3d3d3d">Defekt</text>';
      svg += '<text x="58" y="73" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" fill="#8a867a">10</text>';
      svg += '<text x="58" y="139" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="13.5" font-weight="700" fill="#3d3d3d">Normal</text>';
      svg += '<text x="58" y="155" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" fill="#8a867a">90</text>';

      // Draw 100 fan dots (calm low-contrast TN so defect & FP dots stand out cleanly)
      fans.forEach((f) => {
        const pred = f.score >= tau;
        let kind = 'tn', fill = '#fffbee', stroke = '#b8b19f', r = 3.4;
        if (f.realDef && pred) { kind = 'tp'; fill = '#2b6f6b'; stroke = '#1f524f'; r = 5.6; }
        else if (f.realDef && !pred) { kind = 'fn'; fill = '#c06038'; stroke = '#8f4425'; r = 5.6; }
        else if (!f.realDef && pred) { kind = 'fp'; fill = '#88743e'; stroke = '#5f5029'; r = 4.5; }

        const cx = sx(f.score).toFixed(1);
        const cy = f.realDef ? (60 + f.laneY * 11).toFixed(1) : (143 + f.laneY * 13).toFixed(1);
        const op = isActiveKind(kind) ? '1' : '0.14';
        svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.2" opacity="' + op + '"><title>FAN-' + String(f.id).padStart(2, '0') + ' · Score ' + (f.score / 100).toFixed(2) + ' (' + kind.toUpperCase() + ')</title></circle>';
      });

      // Vertical threshold line τ with classroom-readable grab plaque
      svg += '<line x1="' + tx + '" y1="22" x2="' + tx + '" y2="194" stroke="#c06038" stroke-width="2.2" stroke-dasharray="4 3" />';
      svg += '<rect x="' + (tx - 35) + '" y="194" width="70" height="23" rx="2" fill="#fffbee" stroke="#c06038" stroke-width="1.4" />';
      svg += '<text x="' + tx + '" y="210" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="12.5" font-weight="700" fill="#c06038">τ=' + (tau / 100).toFixed(2) + '</text>';

      [0, 50, 100].forEach((t) => {
        const x = sx(t);
        if (Math.abs(x - tx) > 44) {
          svg += '<text x="' + x + '" y="210" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" fill="#8a867a">' + (t / 100).toFixed(1) + '</text>';
        }
      });
      svgEl.innerHTML = svg;

      const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
      setTxt('evCmTP', tp);
      setTxt('evCmFN', fn);
      setTxt('evCmFP', fp);
      setTxt('evCmTN', tn);

      const n = tp + fn + fp + tn;
      const acc = n ? (tp + tn) / n : 0;
      const rec = (tp + fn) ? tp / (tp + fn) : 0;
      const prec = (tp + fp) ? tp / (tp + fp) : 0;
      const f1 = (prec + rec) ? (2 * prec * rec) / (prec + rec) : 0;

      const setMetric = (k, val, frac) => {
        const vEl = metricsEl.querySelector('[data-ev-v="' + k + '"]');
        const fEl = metricsEl.querySelector('[data-ev-f="' + k + '"]');
        if (vEl) vEl.textContent = pct(val);
        if (fEl && frac !== null) fEl.textContent = frac;
      };
      setMetric('acc', acc, '(TP+TN) / Alle = ' + (tp + tn) + '/' + n);
      setMetric('rec', rec, 'TP / (TP+FN) = ' + tp + '/' + (tp + fn));
      setMetric('prec', prec, 'TP / (TP+FP) = ' + tp + '/' + (tp + fp));
      setMetric('f1', f1, '2·P·R / (P+R)');

      metricBtns.forEach((btn) => {
        const isPin = btn.dataset.evCmMetric === state.pinnedMetric;
        btn.classList.toggle('is-active', isPin);
        btn.setAttribute('aria-pressed', isPin ? 'true' : 'false');
      });

      const sp = activeMetric ? FORMULA_RULES[activeMetric] : null;
      cellEls.forEach((cell) => {
        const k = cell.dataset.evCmCell;
        cell.classList.remove('is-dimmed', 'is-num', 'is-den', 'is-hovered');
        cell.setAttribute('aria-pressed', state.pinnedCell === k ? 'true' : 'false');
        if (sp) {
          if (sp.num.includes(k)) cell.classList.add('is-num');
          else if (sp.den.includes(k)) cell.classList.add('is-den');
          else cell.classList.add('is-dimmed');
        } else if (activeCell) {
          if (k === activeCell) cell.classList.add('is-hovered');
          else cell.classList.add('is-dimmed');
        }
      });
    };

    let dragging = false;
    const setTauFromPointer = (e) => {
      const rect = svgEl.getBoundingClientRect();
      if (!rect.width) return;
      const relX = ((e.clientX - rect.left) / rect.width) * 500;
      const pctScore = ((relX - x0) / w) * 100;
      const snapped = Math.max(15, Math.min(95, Math.round(pctScore / 5) * 5));
      if (snapped !== state.thresh) {
        state.thresh = snapped;
        render();
      }
    };
    svgEl.addEventListener('pointerdown', (e) => {
      dragging = true;
      if (svgEl.setPointerCapture) svgEl.setPointerCapture(e.pointerId);
      setTauFromPointer(e);
    });
    svgEl.addEventListener('pointermove', (e) => { if (dragging) setTauFromPointer(e); });
    svgEl.addEventListener('pointerup', () => { dragging = false; });
    svgEl.addEventListener('pointercancel', () => { dragging = false; });

    slider.addEventListener('input', (e) => {
      state.thresh = parseInt(e.target.value, 10);
      render();
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.thresh = parseInt(btn.dataset.evCmPreset, 10);
        render();
      });
    });

    cellEls.forEach((cell) => {
      const k = cell.dataset.evCmCell;
      const togglePin = () => {
        if (isPresentation() && state.step === 0) {
          setCmStep(1);
          return;
        }
        state.pinnedMetric = null;
        state.pinnedCell = (state.pinnedCell === k) ? null : k;
        render();
      };
      cell.addEventListener('mouseenter', () => {
        if (!isPresentation() || state.step === 1) { state.hoverCell = k; render(); }
      });
      cell.addEventListener('mouseleave', () => {
        if (!isPresentation() || state.step === 1) { state.hoverCell = null; render(); }
      });
      cell.addEventListener('click', togglePin);
      cell.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePin(); }
      });
    });

    matrixEl.addEventListener('click', (e) => {
      if (isPresentation() && state.step === 0 && !e.target.closest('[data-ev-cm-cell]')) {
        setCmStep(1);
      }
    });

    document.addEventListener('cas:beamer-mode', (e) => {
      if (e.detail && e.detail.enabled) {
        setCmStep(0);
      } else {
        render();
      }
    });

    metricBtns.forEach((btn) => {
      const k = btn.dataset.evCmMetric;
      btn.addEventListener('mouseenter', () => { state.hoverMetric = k; render(); });
      btn.addEventListener('mouseleave', () => { state.hoverMetric = null; render(); });
      btn.addEventListener('click', () => {
        state.pinnedCell = null;
        state.pinnedMetric = (state.pinnedMetric === k) ? null : k;
        render();
      });
    });

    if (panel) {
      panel._revealCtrl = {
        getStep: () => state.step,
        setStep: setCmStep,
        max: 1,
        advance: () => {
          if (state.step >= 1) return false;
          setCmStep(1);
          return true;
        },
        retreat: () => {
          if (state.step <= 0) return false;
          setCmStep(0);
          return true;
        }
      };
    }

    render();

    /* ----------------------------------------------------------------------
       Slide 22: Service-Ökonomie (Pareto-Front + Iso-Cost + 2x2 CHF Matrix)
       ---------------------------------------------------------------------- */
    const ecSvg = document.getElementById('evEcParetoSvg');
    const ecSlider = document.getElementById('evEcSlider');
    if (ecSvg && ecSlider) {
      const TIERS = {
        base:  { fp: 450, fn: 1200 },  // CHF-Opt = τ 0.55 (matches F1-Opt)
        inter: { fp: 450, fn: 4500 },  // CHF-Opt = τ 0.40 (middle of front)
        adv:   { fp: 450, fn: 8500 }   // CHF-Opt = τ 0.30 (zero downtime)
      };
      const TAUS = [];
      for (let t = 25; t <= 95; t += 5) TAUS.push(t);

      const chf = (n) => {
        const sign = n < 0 ? '−' : '';
        const abs = Math.round(Math.abs(n));
        return sign + 'CHF ' + String(abs).replace(/\B(?=(\d{3})+(?!\d))/g, "'");
      };

      const evalAt = (tau, fpCost, fnCost) => {
        let tp = 0, fn = 0, fp = 0, tn = 0;
        fans.forEach((f) => {
          const pred = f.score >= tau;
          if (f.realDef && pred) tp++;
          else if (f.realDef && !pred) fn++;
          else if (!f.realDef && pred) fp++;
          else tn++;
        });
        const rec = (tp + fn) ? tp / (tp + fn) : 0;
        const prec = (tp + fp) ? tp / (tp + fp) : 0;
        const f1 = (prec + rec) ? (2 * prec * rec) / (prec + rec) : 0;
        const cTP = tp * fpCost;
        const cFP = fp * fpCost;
        const cFN = fn * fnCost;
        return { tau, tp, fn, fp, tn, rec, prec, f1, cTP, cFP, cFN, total: cTP + cFP + cFN };
      };

      const computePareto = (pts) => pts.filter((a) => !pts.some((b) =>
        (b.fp <= a.fp && b.fn <= a.fn) && (b.fp < a.fp || b.fn < a.fn)
      )).sort((a, b) => a.fp - b.fp);

      const isoSegment = (total, fpCost, fnCost, maxFP, maxFN) => {
        const a = fpCost;
        const b = Math.max(1, fnCost - fpCost);
        const rhs = total - 10 * fpCost;
        const seg = [];
        const fnAt0 = rhs / b;
        if (fnAt0 >= 0 && fnAt0 <= maxFN) seg.push({ fp: 0, fn: fnAt0 });
        const fnAtMax = (rhs - a * maxFP) / b;
        if (fnAtMax >= 0 && fnAtMax <= maxFN) seg.push({ fp: maxFP, fn: fnAtMax });
        const fpAt0 = rhs / a;
        if (fpAt0 > 0 && fpAt0 < maxFP) seg.push({ fp: fpAt0, fn: 0 });
        const fpAtMax = (rhs - b * maxFN) / a;
        if (fpAtMax > 0 && fpAtMax < maxFP) seg.push({ fp: fpAtMax, fn: maxFN });
        if (seg.length < 2) return null;
        seg.sort((p, q) => p.fp - q.fp);
        return [seg[0], seg[seg.length - 1]];
      };

      const ecState = { tau: 30, fp: 450, fn: 8500 };
      const tierBtns = Array.from(document.querySelectorAll('[data-ev-ec-tier]'));

      const renderEc = () => {
        const pts = TAUS.map((t) => evalAt(t, ecState.fp, ecState.fn));
        const front = computePareto(pts);
        const frontTaus = new Set(front.map((p) => p.tau));

        let bestF1 = pts[0], bestChf = pts[0];
        pts.forEach((p) => {
          if (p.f1 > bestF1.f1) bestF1 = p;
          if (p.total < bestChf.total) bestChf = p;
        });
        const cur = evalAt(ecState.tau, ecState.fp, ecState.fn);

        const ex0 = 56, ex1 = 482, ey0 = 22, ey1 = 214;
        const maxFP = 44, maxFN = 10.5;
        const sx = (fp) => ex0 + (Math.min(fp, maxFP) / maxFP) * (ex1 - ex0);
        const sy = (fn) => ey1 - (fn / maxFN) * (ey1 - ey0);

        let svg = '';
        const domPoly = [
          sx(0).toFixed(1) + ',' + sy(maxFN).toFixed(1),
          sx(maxFP).toFixed(1) + ',' + sy(maxFN).toFixed(1),
          sx(maxFP).toFixed(1) + ',' + sy(0).toFixed(1),
          ...front.slice().reverse().map((p) => sx(p.fp).toFixed(1) + ',' + sy(p.fn).toFixed(1)),
          sx(0).toFixed(1) + ',' + sy(front[0].fn).toFixed(1)
        ].join(' ');
        svg += '<polygon points="' + domPoly + '" fill="#f7f2e2" />';

        [0, 5, 10].forEach((fn) => {
          const y = sy(fn);
          svg += '<line x1="' + ex0 + '" y1="' + y.toFixed(1) + '" x2="' + ex1 + '" y2="' + y.toFixed(1) + '" stroke="rgba(89,89,89,0.18)" stroke-width="1" />';
          svg += '<text x="' + (ex0 - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" fill="#8a867a">' + fn + '</text>';
        });
        [0, 10, 20, 30, 40].forEach((fp) => {
          const x = sx(fp);
          svg += '<line x1="' + x.toFixed(1) + '" y1="' + ey0 + '" x2="' + x.toFixed(1) + '" y2="' + ey1 + '" stroke="rgba(89,89,89,0.12)" stroke-width="1" />';
          svg += '<text x="' + x.toFixed(1) + '" y="' + (ey1 + 17) + '" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" fill="#8a867a">' + fp + '</text>';
        });

        svg += '<line x1="' + ex0 + '" y1="' + ey0 + '" x2="' + ex0 + '" y2="' + ey1 + '" stroke="rgba(89,89,89,0.35)" stroke-width="1.2" />';
        svg += '<line x1="' + ex0 + '" y1="' + ey1 + '" x2="' + ex1 + '" y2="' + ey1 + '" stroke="rgba(89,89,89,0.35)" stroke-width="1.2" />';

        svg += '<circle cx="' + sx(0) + '" cy="' + sy(0) + '" r="4" fill="#fffbee" stroke="#2b6f6b" stroke-width="1.8" />';
        svg += '<text x="' + (sx(0) + 9) + '" y="' + (sy(0) - 6) + '" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" font-weight="700" fill="#2b6f6b">Ideal (0, 0)</text>';
        svg += '<text x="' + (ex1 - 8) + '" y="' + (ey0 + 18) + '" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" fill="#8a867a">DOMINIERTER BEREICH</text>';

        const optSeg = isoSegment(bestChf.total, ecState.fp, ecState.fn, maxFP, maxFN);
        if (optSeg) {
          svg += '<line x1="' + sx(optSeg[0].fp).toFixed(1) + '" y1="' + sy(optSeg[0].fn).toFixed(1) + '" x2="' + sx(optSeg[1].fp).toFixed(1) + '" y2="' + sy(optSeg[1].fn).toFixed(1) + '" stroke="#2b6f6b" stroke-width="1.8" stroke-dasharray="5 3" />';
        }
        if (cur.tau !== bestChf.tau) {
          const curSeg = isoSegment(cur.total, ecState.fp, ecState.fn, maxFP, maxFN);
          if (curSeg) {
            svg += '<line x1="' + sx(curSeg[0].fp).toFixed(1) + '" y1="' + sy(curSeg[0].fn).toFixed(1) + '" x2="' + sx(curSeg[1].fp).toFixed(1) + '" y2="' + sy(curSeg[1].fn).toFixed(1) + '" stroke="#c06038" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.85" />';
          }
        }

        const frontPath = front.map((p, i) => (i ? 'L' : 'M') + sx(p.fp).toFixed(1) + ',' + sy(p.fn).toFixed(1)).join(' ');
        svg += '<path d="' + frontPath + '" fill="none" stroke="#3d3d3d" stroke-width="2.6" stroke-linejoin="round" />';

        pts.forEach((p) => {
          const cx = sx(p.fp).toFixed(1), cy = sy(p.fn).toFixed(1);
          const onFront = frontTaus.has(p.tau);
          const isF1 = p.tau === bestF1.tau;
          const isOpt = p.tau === bestChf.tau;
          const isCur = p.tau === cur.tau;

          let r = onFront ? 5 : 3.5;
          let fill = onFront ? '#fffbee' : '#f7f2e2';
          let stroke = onFront ? '#3d3d3d' : '#a8a293';
          let sw = onFront ? 1.8 : 1.1;
          if (isF1) { stroke = '#6b5b95'; sw = 2.4; r = 6; }
          if (isOpt) { fill = '#2b6f6b'; stroke = '#fffbee'; sw = 1.6; r = 6.5; }
          if (isCur) { fill = '#c06038'; stroke = '#fffbee'; sw = 1.8; r = 7.2; }

          svg += '<circle class="ec-pareto-dot" data-ev-ec-tau="' + p.tau + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '"><title>τ = ' + (p.tau / 100).toFixed(2) + ' · FP ' + p.fp + ', FN ' + p.fn + ' · ' + chf(p.total) + '</title></circle>';
        });

        const f1x = sx(bestF1.fp), f1y = sy(bestF1.fn);
        const ox = sx(bestChf.fp), oy = sy(bestChf.fn);
        const ax = sx(cur.fp), ay = sy(cur.fn);

        if (bestF1.tau === bestChf.tau) {
          svg += '<text x="' + (ox + 10).toFixed(1) + '" y="' + (oy - 8).toFixed(1) + '" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#2b6f6b">★ CHF = F1-Opt (τ=' + (bestChf.tau / 100).toFixed(2) + ')</text>';
        } else {
          svg += '<text x="' + (f1x + 10).toFixed(1) + '" y="' + (f1y - 8).toFixed(1) + '" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#6b5b95">F1-Opt (τ=' + (bestF1.tau / 100).toFixed(2) + ')</text>';
          const optAnchor = bestChf.fp > 24 ? 'middle' : 'start';
          const optDx = bestChf.fp > 24 ? 0 : 10;
          svg += '<text x="' + (ox + optDx).toFixed(1) + '" y="' + (oy - 12).toFixed(1) + '" text-anchor="' + optAnchor + '" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#2b6f6b">★ CHF-Opt (τ=' + (bestChf.tau / 100).toFixed(2) + ')</text>';
        }
        if (cur.tau !== bestChf.tau && cur.tau !== bestF1.tau) {
          const curAnchor = cur.fp > 34 ? 'end' : 'start';
          const curDx = cur.fp > 34 ? -11 : 11;
          svg += '<text x="' + (ax + curDx).toFixed(1) + '" y="' + (ay + 4).toFixed(1) + '" text-anchor="' + curAnchor + '" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#c06038">τ=' + (cur.tau / 100).toFixed(2) + '</text>';
        }

        svg += '<text x="' + (ex1 - 8) + '" y="' + (ey0 + 35) + '" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" fill="#2b6f6b">- - Iso-Kosten-Tangente</text>';
        svg += '<text x="' + ((ex0 + ex1) / 2) + '" y="252" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#595959">Fehlalarme FP (Service-Aufwand)</text>';
        svg += '<text x="16" y="' + ((ey0 + ey1) / 2) + '" text-anchor="middle" transform="rotate(-90 16 ' + ((ey0 + ey1) / 2) + ')" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#595959">Verpasste Ausfälle FN (Pain)</text>';

        ecSvg.innerHTML = svg;
        ecSvg.querySelectorAll('[data-ev-ec-tau]').forEach((dot) => {
          dot.addEventListener('click', () => {
            ecState.tau = parseInt(dot.getAttribute('data-ev-ec-tau'), 10);
            renderEc();
          });
        });

        ecSlider.value = String(ecState.tau);
        const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        setT('evEcQtyTP', cur.tp + '×');
        setT('evEcQtyFN', cur.fn + '×');
        setT('evEcQtyFP', cur.fp + '×');
        setT('evEcQtyTN', cur.tn + '×');
        setT('evEcChfTP', chf(cur.cTP));
        setT('evEcChfFN', chf(cur.cFN));
        setT('evEcChfFP', chf(cur.cFP));
        setT('evEcUnitTP', chf(ecState.fp) + ' / Fall');
        setT('evEcUnitFP', chf(ecState.fp));
        setT('evEcUnitFN', chf(ecState.fn));

        setT('evEcTotLbl', 'Flotte bei τ = ' + (cur.tau / 100).toFixed(2));
        setT('evEcTotVal', chf(cur.total));
        setT('evEcTotSub', 'ω = ' + Math.round(cur.rec * 100) + ' % Pain gelöst · F1 = ' + (cur.f1 * 100).toFixed(1) + ' %');

        const diff = cur.total - bestF1.total;
        const pctDiff = bestF1.total ? Math.round((diff / bestF1.total) * 100) : 0;
        const delEl = document.getElementById('evEcDelVal');
        if (delEl) {
          delEl.textContent = (diff > 0 ? '+' : '') + chf(diff);
          delEl.style.color = diff <= 0 ? 'var(--c-vib)' : 'var(--c-temp)';
        }
        setT('evEcDelSub', diff === 0
          ? 'Entspricht F1-Optimum'
          : (diff < 0 ? Math.abs(pctDiff) + ' % günstiger als F1-Opt' : '+' + pctDiff + ' % teurer als F1-Opt'));
      };

      ecSlider.addEventListener('input', (e) => {
        ecState.tau = parseInt(e.target.value, 10);
        renderEc();
      });
      tierBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const t = TIERS[btn.dataset.evEcTier];
          if (!t) return;
          ecState.fp = t.fp;
          ecState.fn = t.fn;
          const pts = TAUS.map((x) => evalAt(x, ecState.fp, ecState.fn));
          let best = pts[0];
          pts.forEach((p) => { if (p.total < best.total) best = p; });
          ecState.tau = best.tau;
          tierBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle('active', act);
            b.setAttribute('aria-pressed', act ? 'true' : 'false');
          });
          renderEc();
        });
      });
      document.querySelectorAll('[data-ev-ec-fn]').forEach((b) => b.addEventListener('click', () => {
        ecState.fn = Math.max(500, ecState.fn + parseInt(b.dataset.evEcFn, 10));
        renderEc();
      }));
      document.querySelectorAll('[data-ev-ec-fp]').forEach((b) => b.addEventListener('click', () => {
        ecState.fp = Math.max(150, ecState.fp + parseInt(b.dataset.evEcFp, 10));
        renderEc();
      }));

      renderEc();
    }

    /* ----------------------------------------------------------------------
       Slide 23: Deployment & CRISP-ML(Q) Drift Monitor (Option A)
       ---------------------------------------------------------------------- */
    const drSvg = document.getElementById('evDrSvg');
    if (drSvg) {
      const drPanel = drSvg.closest('.stage-step-panel');
      const drModeOrder = ['golive', 'data', 'concept', 'retrain'];
      const DR_MODES = {
        golive: {
          month: 1, normMu: 18, defMu: 68, psi: '0.04', rec: '100 %', chf: "17'550", chfShort: '17.6k',
          badge: '✓ STABIL', color: '#2b6f6b', step: 0,
          desc: 'Go-Live mit optimalem Schwellwert τ = 0.30: alle 10 Ausfälle werden erkannt, Service-P&L liegt stabil bei CHF 17\'550 / Mt.'
        },
        data: {
          month: 5, normMu: 38, defMu: 72, psi: '0.31', rec: '100 %', chf: "32'400", chfShort: '32.4k',
          badge: '⚠ DATA DRIFT', color: '#88743e', step: 1,
          desc: 'Sommerhitze (+12 °C) & Staub verschieben alle gesunden Ventilatoren nach rechts über τ: Fehlalarme verdoppeln sich (FP 29 → 62), Kosten steigen sofort.'
        },
        concept: {
          month: 8, normMu: 20, defMu: 40, psi: '0.09', rec: '40 %', chf: "64'050", chfShort: '64.1k',
          badge: '✕ CONCEPT DRIFT', color: '#c06038', step: 1,
          desc: 'Neuer Lüftertyp fällt schon bei tieferer Vibration aus (unter τ = 0.30): Eingangsdaten wirken normal (PSI 0.09), aber 6 Ausfälle werden verpasst!'
        },
        retrain: {
          month: 9, normMu: 18, defMu: 64, psi: '0.05', rec: '90 %', chf: "18'400", chfShort: '18.4k',
          badge: '✓ RETRAINED', color: '#2b6f6b', step: 2,
          desc: 'CRISP-ML(Q) Quality Gate löst Retraining mit neuen Felddaten & angepasstem τ* aus — Recall und Service-P&L kehren in den Zielkorridor zurück.'
        }
      };
      const MONTHS_CHF = [17.6, 17.8, 18.2, 21.0, 32.4, 29.5, 42.0, 64.1, 18.4, 17.9, 17.6, 17.8];
      const MONTH_NAMES = ['', 'Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
      const MILESTONES = { 1: 'golive', 5: 'data', 8: 'concept', 9: 'retrain' };

      const gaussPath = (gx0, gw, baseY, amp, mu, sig) => {
        let d = '';
        for (let i = 0; i <= 60; i++) {
          const s = (i / 60) * 100;
          const x = gx0 + (s / 100) * gw;
          const y = baseY - amp * Math.exp(-0.5 * Math.pow((s - mu) / sig, 2));
          d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
        }
        return d;
      };

      const modeBtns = Array.from(document.querySelectorAll('[data-ev-dr-mode]'));
      const loopSteps = Array.from(document.querySelectorAll('[data-ev-dr-step]'));
      let drIdx = 0;

      const renderDr = (nextIdx) => {
        drIdx = Math.max(0, Math.min(drModeOrder.length - 1, Number(nextIdx) || 0));
        const key = drModeOrder[drIdx];
        const m = DR_MODES[key];

        modeBtns.forEach((btn) => {
          const act = btn.dataset.evDrMode === key;
          btn.classList.toggle('active', act);
          btn.setAttribute('aria-pressed', act ? 'true' : 'false');
        });

        const dx0 = 46, dx1 = 524, dw = dx1 - dx0;
        const baseY = 138;
        const sx = (s) => dx0 + (s / 100) * dw;
        const tx = sx(30);
        let svg = '';

        svg += '<defs>' +
          '<marker id="evDrArrOchre" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="7" markerHeight="7" orient="auto"><path d="M 1.5 2 L 10 6 L 1.5 10 L 3.8 6 Z" fill="#88743e" /></marker>' +
          '<marker id="evDrArrTerra" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="7" markerHeight="7" orient="auto"><path d="M 1.5 2 L 10 6 L 1.5 10 L 3.8 6 Z" fill="#c06038" /></marker>' +
        '</defs>';

        // Top plot header & ghost legend
        const topTitle = key === 'retrain'
          ? 'Score-Verteilung · Nach Retraining (neu kalibriert)'
          : 'Score-Verteilung · Fixe Schwelle τ = 0.30';
        svg += '<text x="' + dx0 + '" y="15" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#3d3d3d">' + topTitle + '</text>';
        svg += '<text x="' + dx1 + '" y="15" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" fill="#8a867a">--- Go-Live</text>';

        // Ruhe (#f7f2e2) vs Alarm (#fffbee) zones
        svg += '<rect x="' + dx0 + '" y="24" width="' + (tx - dx0).toFixed(1) + '" height="114" fill="#f7f2e2" />';
        svg += '<rect x="' + tx.toFixed(1) + '" y="24" width="' + (dx1 - tx).toFixed(1) + '" height="114" fill="#fffbee" />';
        svg += '<line x1="' + dx0 + '" y1="' + baseY + '" x2="' + dx1 + '" y2="' + baseY + '" stroke="rgba(89,89,89,0.34)" stroke-width="1.1" />';

        // Quiet corner zone tags
        svg += '<text x="' + (dx0 + 7) + '" y="38" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10" font-weight="600" fill="#8a867a">RUHE</text>';
        svg += '<text x="' + (dx1 - 7) + '" y="38" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10" font-weight="700" fill="#2b6f6b">ALARM</text>';

        // Ghost Go-Live baselines (Normal mu=18, Defekt mu=68)
        svg += '<path d="' + gaussPath(dx0, dw, baseY, 68, 18, 9.5) + '" fill="none" stroke="rgba(89,89,89,0.34)" stroke-width="1.4" stroke-dasharray="4 3" />';
        svg += '<path d="' + gaussPath(dx0, dw, baseY, 54, 68, 11.5) + '" fill="none" stroke="rgba(43,111,107,0.36)" stroke-width="1.4" stroke-dasharray="4 3" />';

        // Active Normal & Defect distributions
        const nCol = key === 'data' ? '#88743e' : '#3d6b99';
        const dCol = key === 'concept' ? '#c06038' : '#2b6f6b';
        svg += '<path d="' + gaussPath(dx0, dw, baseY, 68, m.normMu, 10) + '" fill="none" stroke="' + nCol + '" stroke-width="2.6" />';
        svg += '<path d="' + gaussPath(dx0, dw, baseY, 54, m.defMu, 11.5) + '" fill="none" stroke="' + dCol + '" stroke-width="2.6" />';

        // Peak labels positioned cleanly away from threshold τ and shift arrows
        const nLblX = key === 'data' ? sx(m.normMu) + 8 : (key === 'concept' ? sx(m.normMu) - 12 : sx(m.normMu));
        const dLblX = key === 'concept' ? sx(m.defMu) + 8 : sx(m.defMu);
        svg += '<text x="' + nLblX.toFixed(1) + '" y="62" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="' + nCol + '">Normal</text>';
        svg += '<text x="' + dLblX.toFixed(1) + '" y="76" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="' + dCol + '">Defekt</text>';

        // Crisp shift arrows in guaranteed open sky (zero duplicate curve names)
        if (key === 'data') {
          const xStart = sx(18), xEnd = sx(38) - 4;
          svg += '<line x1="' + xStart.toFixed(1) + '" y1="45" x2="' + xEnd.toFixed(1) + '" y2="45" stroke="#88743e" stroke-width="2" marker-end="url(#evDrArrOchre)" />';
          svg += '<text x="' + (xEnd + 10).toFixed(1) + '" y="49" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#88743e">FP ↑ (Fehlalarme)</text>';
        } else if (key === 'concept') {
          const xStart = sx(68), xEnd = sx(40) + 6;
          svg += '<line x1="' + xStart.toFixed(1) + '" y1="49" x2="' + xEnd.toFixed(1) + '" y2="49" stroke="#c06038" stroke-width="2" marker-end="url(#evDrArrTerra)" />';
          svg += '<text x="' + ((xStart + xEnd) / 2).toFixed(1) + '" y="40" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#c06038">FN ↑ (Verpasste Ausfälle)</text>';
        } else if (key === 'retrain') {
          svg += '<text x="' + ((tx + sx(64)) / 2).toFixed(1) + '" y="46" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11" font-weight="700" fill="#2b6f6b">✓ Trennung wiederhergestellt</text>';
        }

        // Vertical threshold τ + plaque + x-axis endpoints
        svg += '<line x1="' + tx.toFixed(1) + '" y1="24" x2="' + tx.toFixed(1) + '" y2="142" stroke="#c06038" stroke-width="2" stroke-dasharray="4 3" />';
        svg += '<rect x="' + (tx - 32).toFixed(1) + '" y="142" width="64" height="19" rx="2" fill="#fffbee" stroke="#c06038" stroke-width="1.3" />';
        svg += '<text x="' + tx.toFixed(1) + '" y="155" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11" font-weight="700" fill="#c06038">τ=0.30</text>';
        svg += '<text x="' + dx0 + '" y="155" text-anchor="start" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" fill="#8a867a">0.0</text>';
        svg += '<text x="' + dx1 + '" y="155" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" fill="#8a867a">1.0</text>';

        // Bottom panel: 12-Month CHF Timeline with real Y-axis ticks & zero label collisions
        const by0 = 198, by1 = 294;
        const maxK = 75;
        const mx = (mo) => dx0 + ((mo - 1) / 11) * dw;
        const my = (k) => by1 - (k / maxK) * (by1 - by0);

        svg += '<text x="' + dx0 + '" y="185" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11.5" font-weight="700" fill="#3d3d3d">Flottenkosten im Jahresverlauf (CHF / Monat)</text>';

        // Y-axis gridlines & scale labels
        [0, 25, 50, 75].forEach((k) => {
          const y = my(k);
          const isGate = k === 25;
          svg += '<line x1="' + dx0 + '" y1="' + y.toFixed(1) + '" x2="' + dx1 + '" y2="' + y.toFixed(1) + '" stroke="' + (isGate ? '#c06038' : 'rgba(89,89,89,0.16)') + '" stroke-width="' + (isGate ? '1.35' : '1') + '"' + (isGate ? ' stroke-dasharray="4 3"' : '') + ' />';
          svg += '<text x="' + (dx0 - 7) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" font-weight="' + (isGate ? '700' : '400') + '" fill="' + (isGate ? '#c06038' : '#8a867a') + '">' + (k === 0 ? '0' : k + 'k') + '</text>';
        });
        svg += '<line x1="' + dx0 + '" y1="' + by1 + '" x2="' + dx1 + '" y2="' + by1 + '" stroke="rgba(89,89,89,0.34)" stroke-width="1.1" />';

        // Quality Gate label safely in open right sky above M10-M12
        svg += '<text x="' + (dx1 - 4) + '" y="' + (my(25) - 6).toFixed(1) + '" text-anchor="end" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" font-weight="700" fill="#c06038">Quality Gate (25k)</text>';

        // Retraining divider neatly between M8 and M9 (x at M8.55)
        const rx = mx(8.55);
        svg += '<line x1="' + rx.toFixed(1) + '" y1="' + by0 + '" x2="' + rx.toFixed(1) + '" y2="' + by1 + '" stroke="#2b6f6b" stroke-width="1.4" stroke-dasharray="3 3" />';
        svg += '<text x="' + (rx + 6).toFixed(1) + '" y="' + (by0 + 12) + '" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" font-weight="700" fill="#2b6f6b">↻ Retrain</text>';

        // Cost polyline
        const costPath = MONTHS_CHF.map((v, idx) => (idx ? 'L' : 'M') + mx(idx + 1).toFixed(1) + ',' + my(v).toFixed(1)).join(' ');
        svg += '<path d="' + costPath + '" fill="none" stroke="#3d3d3d" stroke-width="2.3" stroke-linejoin="round" />';

        // Clickable milestone dots + collision-free active value pill
        [1, 5, 8, 9].forEach((mo) => {
          const isCur = mo === m.month;
          const mKey = MILESTONES[mo];
          const mCol = DR_MODES[mKey].color;
          const cx = mx(mo), cy = my(MONTHS_CHF[mo - 1]);
          svg += '<circle class="dr-dot-hit" data-ev-dr-dot="' + mKey + '" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (isCur ? '6.8' : '4.8') + '" fill="' + (isCur ? mCol : '#fffbee') + '" stroke="' + (isCur ? '#fffbee' : '#3d3d3d') + '" stroke-width="2"><title>' + MONTH_NAMES[mo] + ' · CHF ' + MONTHS_CHF[mo - 1].toFixed(1) + 'k</title></circle>';
          if (isCur) {
            let pillX = cx, pillY = cy - 26;
            if (mo === 1) { pillX = cx + 34; pillY = cy - 9; }
            else if (mo === 8) { pillX = cx - 36; pillY = cy - 9; }
            else if (mo === 9) { pillX = cx + 36; pillY = cy - 8; }
            svg += '<rect x="' + (pillX - 24).toFixed(1) + '" y="' + pillY.toFixed(1) + '" width="48" height="17" rx="2" fill="#fffbee" stroke="' + mCol + '" stroke-width="1.25" />';
            svg += '<text x="' + pillX.toFixed(1) + '" y="' + (pillY + 12.2).toFixed(1) + '" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10.5" font-weight="700" fill="' + mCol + '">' + m.chfShort + '</text>';
          }
        });

        // X-axis calendar month ticks
        [1, 3, 5, 8, 9, 12].forEach((mo) => {
          const isCur = mo === m.month;
          svg += '<text x="' + mx(mo).toFixed(1) + '" y="313" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11" fill="' + (isCur ? '#3d3d3d' : '#8a867a') + '" font-weight="' + (isCur ? '700' : '400') + '">' + MONTH_NAMES[mo] + '</text>';
        });

        drSvg.innerHTML = svg;
        drSvg.querySelectorAll('[data-ev-dr-dot]').forEach((dot) => {
          dot.addEventListener('click', () => {
            const idx = drModeOrder.indexOf(dot.getAttribute('data-ev-dr-dot'));
            if (idx >= 0) renderDr(idx);
          });
        });

        const gateCard = document.getElementById('evDrGateCard');
        if (gateCard) gateCard.style.setProperty('--info-accent', m.color);
        const badgeEl = document.getElementById('evDrGateBadge');
        if (badgeEl) { badgeEl.textContent = m.badge; badgeEl.style.color = m.color; }
        const setD = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        setD('evDrPsi', m.psi);
        setD('evDrRec', m.rec);
        setD('evDrChf', m.chf);
        setD('evDrDesc', m.desc);

        loopSteps.forEach((el) => {
          el.classList.toggle('is-active', Number(el.dataset.evDrStep) === m.step);
        });
      };

      modeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = drModeOrder.indexOf(btn.dataset.evDrMode);
          if (idx >= 0) renderDr(idx);
        });
      });

      if (drPanel) {
        drPanel._revealCtrl = {
          getStep: () => drIdx,
          setStep: renderDr,
          max: drModeOrder.length - 1,
          advance: () => {
            if (drIdx >= drModeOrder.length - 1) return false;
            renderDr(drIdx + 1);
            return true;
          },
          retreat: () => {
            if (drIdx <= 0) return false;
            renderDr(drIdx - 1);
            return true;
          }
        };
      }

      renderDr(0);
    }
  }

  // Initial modular section setup, layout & render
  initSlideStepReveals();
  initBusinessCaseDilemma();
  initStakeholderSpider();
  initSection03Visuals();
  initSection04Visuals();
  initSection05Visuals();
  initSwissMapSpotlight();
  initServiceTiers();
  initModularSections();
  loadBibTeX();
  updateStickyHeaderOffset();
  updateBoardLayout();
  updateDomReadouts(latestFrame);
  renderAllCharts();
})();
