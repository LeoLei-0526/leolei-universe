import { createHandPointer } from './hand-pointer.js';
import { createBackHold, createGestureGate, heldZoomFactor, isZoomGesture } from './hand-gestures.js';

(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const toggle = byId('hand-toggle'), panel = byId('hand-panel'), status = byId('hand-status');
  const help = byId('hand-help'), preview = byId('hand-view'), video = byId('hand-video');
  const secondTip = byId('hand-thumb'), index = byId('hand-index');
  const card = byId('star-card'), article = card.querySelector('.card-scroll'), directory = byId('project-directory');
  const about = byId('about-universe'), leaveStar = byId('leave-star'), mainNav = toggle.parentElement;
  const settings = byId('settings'), closeAbout = byId('close-about');
  let session = null;
  let mainInitialization = Promise.resolve();
  const pointer = createHandPointer(byId('hand-cursor'), button => {
    const run = session;
    if (!run) return;
    run.selecting = true;
    try { button.click(); } finally { run.selecting = false; }
  });
  function showToggle() {
    if (!toggle.dataset.sceneReady) return;
    const parent = !about.hidden ? about : card.hidden ? mainNav : leaveStar.parentElement;
    if (toggle.parentElement !== parent) {
      if (parent === about) closeAbout.after(toggle);
      else parent.insertBefore(toggle, card.hidden ? null : leaveStar);
    }
    toggle.hidden = false;
  }
  showToggle();
  window.addEventListener('universe:ready', showToggle);

  function setStatus(text) {
    if (status.textContent !== text) status.textContent = text;
  }

  function idleHint(skyHint = '请举起一只手') {
    if (!about.hidden) return '竖起拇指 1 秒返回';
    if (!card.hidden) return '剪刀手上下阅读 · 竖拇指返回';
    return directory.hidden ? skyHint : '剪刀手滑目录 · 竖拇指返回';
  }

  function backControl() {
    const photo = document.querySelector('.photo-lightbox[open] .photo-close');
    if (photo) return photo;
    if (!settings.hidden) return byId('close-settings');
    if (!card.hidden) return article.querySelector('.album-zoom[aria-pressed="true"]') || leaveStar;
    if (document.body.classList.contains('immersive')) return byId('immersive');
    if (!about.hidden) return closeAbout;
    if (!directory.hidden) return byId('project-list-toggle');
    return document.body.dataset.level === 'region' ? byId('back-universe') : null;
  }

  function workScroller() {
    if (!card.hidden) {
      const lightbox = document.querySelector('.photo-lightbox[open]');
      if (lightbox) return lightbox;
      const stage = article.querySelector('.album-stage.is-zoomed');
      return stage && stage.scrollHeight > stage.clientHeight + 1 ? stage : article;
    }
    return !directory.hidden && about.hidden ? directory : null;
  }

  function releaseHand(run) {
    if (isZoomGesture(run.hand?.action)) window.dispatchEvent(new Event('universe:hand-zoom-end'));
    run.hand = null;
  }

  function stop(message = '', detail = '') {
    const run = session;
    session = null;
    pointer.reset();
    panel.removeAttribute('data-tracking');
    if (run) {
      releaseHand(run);
      cancelAnimationFrame(run.animation);
      clearTimeout(run.workerTimeout);
      run.worker?.terminate();
      run.stream?.getTracks().forEach(track => track.stop());
      run.detector?.close();
    }
    video.pause();
    video.srcObject = null;
    preview.hidden = secondTip.hidden = index.hidden = true;
    toggle.setAttribute('aria-pressed', 'false');
    panel.hidden = !message;
    setStatus(message);
    help.textContent = detail;
  }

  function mark(element, point) {
    element.hidden = false;
    element.style.left = (100 * (1 - point.x)) + '%';
    element.style.top = (100 * point.y) + '%';
  }

  function applyPose(run, pose, timestamp) {
    const raised = pose?.mode === 'back';
    const paused = run.contacts.size || timestamp < (run.manualUntil || 0) || (!settings.hidden && !raised);
    if (paused) run.gate.reset();
    const mode = paused ? null : run.gate.update(pose, timestamp);
    const back = mode === 'back' ? backControl() : null;
    const step = run.backHold(raised, back, timestamp);
    if (paused) {
      pointer.reset();
      releaseHand(run);
      secondTip.hidden = index.hidden = true;
      setStatus(settings.hidden ? idleHint() : '调节氛围中 · 竖拇指返回');
      return;
    }
    if (!pose) {
      releaseHand(run);
      pointer.reset(run.gate.active === 'point');
      secondTip.hidden = index.hidden = true;
      setStatus(idleHint());
      return;
    }
    mark(secondTip, pose.mode === 'pan' ? pose.middle : pose.thumb);
    mark(index, pose.index);
    if (!mode) {
      releaseHand(run);
      if (run.gate.active === 'point' && pose.mode === 'neutral') pointer.pause();
      else pointer.reset(run.gate.active === 'point');
      setStatus(pose.small ? '手靠近镜头一点' : idleHint(pose.zoomPaused ? '半开暂停 · 保持当前大小' : '手势待命'));
      return;
    }
    if (mode === 'point') {
      releaseHand(run);
      setStatus(!about.hidden ? '指向返回按钮，停留 1 秒' : '食指选择 · 停留 1 秒');
      pointer.update(pose.index, timestamp);
      return;
    }
    pointer.reset();
    if (mode === 'back') {
      releaseHand(run);
      if (step === 'activate') back.click();
      if (!back) setStatus('已在宇宙首页');
      else if (step === 'holding') setStatus('保持竖拇指 · 即将返回');
      else setStatus('已返回一层 · 放下拇指可再返回');
      return;
    }
    moveView(run, mode, pose, timestamp);
  }

  function holdZoom(run, mode, timestamp) {
    setStatus(mode === 'zoom-in' ? '张开 · 持续放大' : '并拢 · 持续缩小');
    const hand = run.hand;
    if (hand?.action !== mode) {
      releaseHand(run);
      run.hand = { action: mode, started: timestamp, time: timestamp };
      return;
    }
    const factor = heldZoomFactor(mode, hand.time - hand.started, timestamp - hand.started);
    hand.time = timestamp;
    window.dispatchEvent(new CustomEvent('universe:hand-zoom', { detail: { factor, held: true } }));
  }

  function moveView(run, mode, pose, timestamp) {
    const scroller = workScroller();
    if (!about.hidden || (scroller && mode !== 'pan')) {
      releaseHand(run);
      setStatus(idleHint());
      return;
    }
    if (isZoomGesture(mode)) {
      holdZoom(run, mode, timestamp);
      return;
    }
    if (scroller && scroller.scrollHeight <= scroller.clientHeight + 1) {
      releaseHand(run);
      setStatus(scroller === directory ? '目录已全部显示' : '当前内容已全部显示');
      return;
    }
    const action = scroller ? 'scroll' : 'pan';
    const value = scroller ? pose.palmY : 1 - pose.palmX;
    if (scroller) {
      setStatus(scroller === directory ? '剪刀手 · 上下滑目录' : '剪刀手 · 上下阅读');
    } else setStatus('剪刀手 · 左右移动');
    const hand = run.hand;
    if (!hand || action !== hand.action || hand.scroller !== scroller) {
      releaseHand(run);
      run.hand = { action, scroller, anchor: value, smooth: value, time: timestamp };
      return;
    }
    const weight = 1 - Math.exp(-(timestamp - hand.time) / 85);
    hand.time = timestamp;
    // Measure displacement from the acquired hand. A stationary hand also stops a long document.
    hand.smooth += weight * (value - hand.smooth);
    const delta = hand.smooth - hand.anchor;
    const travel = Math.abs(delta) - 0.012;
    if (travel < 0.002) return;
    const step = Math.sign(delta) * Math.min(0.14, travel);
    hand.anchor += step;
    if (scroller) {
      const pixels = step * scroller.clientHeight * 3, before = scroller.scrollTop;
      scroller.scrollTop += pixels;
      // At the edge of an enlarged album sheet, continue reading its enclosing article.
      if (scroller !== article && article.contains(scroller)) {
        const remainder = pixels - (scroller.scrollTop - before);
        if (Math.abs(remainder) > 1) article.scrollTop += remainder;
      }
    } else window.dispatchEvent(new CustomEvent('universe:hand-pan', { detail: { dx: 1.5 * step } }));
  }

  function schedule(run) {
    if (session === run) run.animation = requestAnimationFrame(time => sample(run, time));
  }

  async function sample(run, timestamp) {
    if (session !== run) return;
    const worker = run.worker;
    // Decode only new frames, with at most one inference or bitmap transfer in flight.
    if (video.readyState < 2 || video.currentTime === run.videoTime ||
        timestamp - run.frameTime < (worker ? 65 : 110)) {
      schedule(run);
      return;
    }
    run.videoTime = video.currentTime;
    run.frameTime = timestamp;
    try {
      if (worker) {
        const frame = await createImageBitmap(video);
        if (session !== run || run.worker !== worker) { frame.close(); return; }
        try {
          worker.postMessage({ frame, timestamp }, [frame]);
        } catch (error) {
          frame.close();
          throw error;
        }
        return;
      }
      applyPose(run, run.detector.read(video, timestamp), timestamp);
      schedule(run);
    } catch {
      if (session !== run) return;
      if (worker && run.worker === worker) useMainThread(run);
      else if (!worker) stop('手势识别已中断', '可以再次点「手势控制」，或用鼠标、触屏继续探索。');
    }
  }

  function startFrames(run) {
    help.textContent = '拇指和食指控制缩放\n并拢保持，持续缩小\n张开保持，持续放大\n半开或放下手即停\n剪刀手平移或滚动\n食指停留 1 秒选中\n竖起拇指 1 秒返回';
    panel.setAttribute('data-tracking', '');
    setStatus(idleHint());
    schedule(run);
  }

  async function useMainThread(run) {
    clearTimeout(run.workerTimeout);
    cancelAnimationFrame(run.animation);
    run.worker?.terminate();
    run.worker = null;
    releaseHand(run);
    run.gate.reset();
    pointer.reset();
    setStatus('正在准备手势识别');
    // The WASM loader uses globals. Serialize starts if the visitor quickly closes and reopens.
    const loading = mainInitialization.then(async () => {
      if (session !== run) return null;
      const { createHandDetector } = await import('./hand-detector.js');
      return session === run ? createHandDetector() : null;
    });
    mainInitialization = loading.then(() => {}, () => {});
    try {
      const detector = await loading;
      if (session !== run) { detector?.close(); return; }
      run.detector = detector;
      startFrames(run);
    } catch {
      if (session === run) stop('未能启动手势识别', '请刷新后重试，或使用支持 WebGL 的新版浏览器。');
    }
  }

  function startDetector(run) {
    if (window.Worker && window.OffscreenCanvas && window.createImageBitmap) {
      try {
        const worker = new Worker('./hand-worker.js');
        run.worker = worker;
        const fallback = () => {
          if (session === run && run.worker === worker) useMainThread(run);
        };
        run.workerTimeout = setTimeout(fallback, 20000);
        worker.onerror = event => { event.preventDefault(); fallback(); };
        worker.onmessage = ({ data }) => {
          if (session !== run || run.worker !== worker) return;
          if (data.type === 'ready') {
            clearTimeout(run.workerTimeout);
            startFrames(run);
          } else if (data.type === 'pose') {
            applyPose(run, data.pose, data.timestamp);
            schedule(run);
          } else fallback();
        };
        return;
      } catch { /* Use the camera element directly on browsers without worker vision support. */ }
    }
    useMainThread(run);
  }

  function cameraFailure(error) {
    if (['NotAllowedError', 'SecurityError'].includes(error.name))
      return ['摄像头权限未开启', '在浏览器的网站权限中允许摄像头，再点「手势控制」。'];
    if (['NotFoundError', 'OverconstrainedError'].includes(error.name))
      return ['未找到可用摄像头', '可以连接摄像头后重试，或用滚轮、触屏双指缩放。'];
    if (error.name === 'NotReadableError')
      return ['摄像头暂时无法使用', '请检查摄像头是否被其他应用占用，再点「手势控制」。'];
    return ['无法打开摄像头', '请检查设备的摄像头设置，再点「手势控制」。'];
  }

  async function start() {
    if (!window.isSecureContext) {
      stop('当前地址无法使用摄像头', '请通过 HTTPS 访问，或在这台电脑上打开本地预览。');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      stop('此浏览器无法使用摄像头', '可以用系统浏览器打开本页，或用滚轮、触屏双指缩放。');
      return;
    }
    const run = { frameTime: -Infinity, videoTime: -1, contacts: new Set(),
      gate: createGestureGate(), backHold: createBackHold() };
    session = run;
    toggle.setAttribute('aria-pressed', 'true');
    panel.hidden = false;
    setStatus('请允许使用摄像头');
    help.textContent = '摄像头画面只在这台设备上识别。';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'user' }, width: { ideal: 640 }, height: { ideal: 480 },
                 frameRate: { ideal: 20, max: 24 } }
      });
      if (session !== run) { stream.getTracks().forEach(track => track.stop()); return; }
      run.stream = stream;
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (session === run) stop('摄像头连接已断开', '重新连接后，再点「手势控制」。');
      }, { once: true });
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      if (session !== run) return;
      preview.hidden = false;
      setStatus('正在准备手势识别');
      startDetector(run);
    } catch (error) {
      if (session === run) stop(...cameraFailure(error));
    }
  }

  video.addEventListener('resize', () => {
    if (video.videoHeight) preview.style.setProperty('--hand-ratio', video.videoWidth / video.videoHeight);
  });
  toggle.addEventListener('click', () => { if (session) stop(); else start(); });
  byId('hand-close').addEventListener('click', () => {
    stop();
    const back = about.hidden ? toggle : closeAbout;
    back.focus({ preventScroll: true });
  });
  function dismiss() { if (!panel.hidden) stop(); }
  window.addEventListener('pagehide', dismiss);
  for (const event of ['galaxy:focus', 'galaxy:leave', 'universe:heart-open', 'universe:heart-close']) window.addEventListener(event, () => {
    showToggle();
    if (!session) return;
    releaseHand(session);
    if (!session.selecting) { session.gate.reset(); pointer.reset(); }
    if (panel.hasAttribute('data-tracking')) setStatus(idleHint());
  });
  function interruptAim(event) {
    if (!session || !event.isTrusted) return;
    if (event.type === 'pointerdown') session.contacts.add(event.pointerId);
    if (event.type === 'pointerup' || event.type === 'pointercancel') session.contacts.delete(event.pointerId);
    releaseHand(session);
    session.gate.reset();
    session.manualUntil = performance.now() + 400;
    pointer.reset();
  }
  for (const event of ['pointerdown', 'pointerup', 'pointercancel', 'wheel', 'keydown']) {
    document.addEventListener(event, interruptAim, { capture: true, passive: true });
  }
  window.addEventListener('blur', () => {
    if (session) { session.contacts.clear(); releaseHand(session); session.gate.reset(); pointer.reset(); }
  });
  window.addEventListener('resize', () => {
    if (session) { releaseHand(session); session.gate.reset(); pointer.reset(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) dismiss(); });
  byId('universe').addEventListener('webglcontextlost', dismiss, true);
})();
