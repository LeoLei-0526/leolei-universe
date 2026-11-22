const markers = '.star-target,.region-target,#universe-heart';
const sceneButtons = markers + ',.category-nav [data-region],#nav-work,#nav-about,#back-universe,' +
  '#category-toggle,#project-list-toggle,#start-explore,#restore-region';
const clamp01 = value => Math.max(0, Math.min(1, value));

function targetAt(x, y) {
  if (document.body.classList.contains('travelling') || !document.getElementById('settings').hidden ||
      document.querySelector('dialog[open]')) return null;
  const hit = document.elementFromPoint(x, y);
  if (!hit) return null;
  const button = hit.closest('button:not(:disabled)');
  // Use the public navigation in the frontmost view, including the existing card and directory actions.
  if (!document.getElementById('star-card').hidden)
    return button?.matches('#leave-star,#previous-project,#next-project') ? button : null;
  if (!document.getElementById('about-universe').hidden)
    return button?.matches('#close-about,#about-explore') ? button : null;
  if (!document.getElementById('project-directory').hidden)
    return button?.matches('#project-directory button[data-project],#project-list-toggle') ? button : null;
  if (button) return button.matches(sceneButtons) ? button : null;
  if (!hit.closest('#universe,#star-targets,#region-targets')) return null;

  // Give small stars a little tolerance. An occluded star cannot be chosen through a panel.
  let closest = null, radius = innerWidth < 650 ? 30 : 38;
  for (const marker of document.querySelectorAll(markers)) {
    if (marker.hidden) continue;
    const box = marker.getBoundingClientRect(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    const distance = Math.hypot(x - cx, y - cy);
    if (distance < radius && marker.contains(document.elementFromPoint(cx, cy))) {
      closest = marker;
      radius = distance;
    }
  }
  return closest;
}

export function createHandPointer(cursor, select) {
  const label = cursor.querySelector('span');
  let position = null, dwell = null, lock = null;

  function clearTarget() {
    if (dwell) dwell.button.removeAttribute('data-hand-target');
    dwell = null;
    label.textContent = '';
    cursor.style.setProperty('--dwell', '0deg');
  }

  function reset(keepLock = false) {
    if (dwell) clearTarget();
    position = null;
    if (!keepLock) lock = null;
    cursor.hidden = true;
  }

  function pause() {
    if (position) position.paused = true;
  }

  function update(tip, time) {
    // Mirror the front-camera preview and leave a margin so screen edges are reachable.
    const x = clamp01((0.84 - tip.x) / 0.68) * (innerWidth - 1);
    const y = clamp01((tip.y - 0.14) / 0.66) * (innerHeight - 1);
    if (!position || time - position.time > 600 || (position.paused && time - position.time > 320)) {
      clearTarget();
      position = { x, y, time };
    } else if (position.paused && dwell) {
      dwell.started += time - position.time;
    }
    position.paused = false;
    const weight = 1 - Math.exp(-(time - position.time) / 55);
    position.x += (x - position.x) * weight;
    position.y += (y - position.y) * weight;
    position.time = time;
    cursor.hidden = false;
    cursor.style.left = position.x + 'px';
    cursor.style.top = position.y + 'px';
    cursor.classList.toggle('hand-label-left', position.x > innerWidth * 0.5);
    cursor.classList.toggle('hand-label-above', position.y > innerHeight - 65);
    window.dispatchEvent(new Event('universe:hand-aim'));

    // A new scene can appear under a stationary finger. Require a fresh aim after each activation.
    if (lock && (time - lock.time < 450 || Math.hypot(x - lock.x, y - lock.y) < 42)) return;
    lock = null;
    const button = targetAt(position.x, position.y);
    if (!button) { if (dwell) clearTarget(); return; }
    const tolerance = Math.max(18, Math.min(30, innerWidth * 0.022));
    if (button !== dwell?.button || Math.hypot(x - dwell.x, y - dwell.y) > tolerance) {
      clearTarget();
      dwell = { button, x, y, started: time };
      button.setAttribute('data-hand-target', '');
      label.textContent = (button.querySelector('strong')?.textContent || button.getAttribute('aria-label') ||
        button.textContent).trim();
    }
    const progress = Math.min(1, (time - dwell.started) / 1000);
    cursor.style.setProperty('--dwell', (progress * 360) + 'deg');
    if (progress === 1) {
      clearTarget();
      lock = { x, y, time };
      select(button);
    }
  }
  return { update, pause, reset };
}
