// The model supplies a gesture name and 21 landmarks. A pinch has no built-in class.
export function measureGesture(points, world, category, width, height) {
  const dist = (a, b) => Math.hypot(world[a].x - world[b].x, world[a].y - world[b].y, world[a].z - world[b].z);
  const pixels = (a, b) => Math.hypot((points[a].x - points[b].x) * width, (points[a].y - points[b].y) * height);
  const palmWidth = dist(5, 17);
  const palm = (dist(0, 9) + palmWidth) / 2;
  const palmPixels = (pixels(0, 9) + pixels(5, 17)) / 2;
  if (!(palm > 0.01 && palmWidth > 0 && palmPixels > 0)) return null;
  const gap = pixels(4, 8) / palmPixels, depthGap = dist(4, 8) / palm;
  const span = 0.55 * depthGap + 0.45 * gap;
  if (palmPixels < Math.max(10, Math.min(width, height) * 0.035))
    return { mode: 'neutral', span, small: true };

  const fingers = [5, 9, 13, 17].map(base => {
    const reach = dist(base, base + 3), bones = dist(base, base + 1) + dist(base + 1, base + 2) + dist(base + 2, base + 3);
    return { straight: reach / bones, radial: dist(0, base + 3) / dist(0, base + 1), reach: reach / palm };
  });
  const [index, middle, ring, pinky] = fingers;
  const others = fingers.slice(1);
  const curled = f => f.radial < 1.02 && f.straight < 0.91;
  const extended = f => f.straight > 0.86 && f.radial > 1.10 && f.reach > 0.58;
  const curledOthers = others.filter(curled).length;
  const thumbSide = dist(4, 5) / palm, thumbMiddle = dist(4, 9) / palm;
  const named = category?.score >= 0.52 ? category.categoryName : 'None';
  const neutral = { mode: 'neutral', span };

  if (named === 'Thumb_Up') {
    const raised = (points[2].y - points[4].y) * height > palmPixels * 0.34 &&
      (points[5].y - points[4].y) * height > palmPixels * 0.42 && dist(2, 4) > palm * 0.55;
    const folded = [5, 9, 13, 17].every((base, i) =>
      pixels(0, base + 3) < 1.12 * pixels(0, base + 1) &&
      (!extended(fingers[i]) || pixels(base, base + 3) < palmPixels * 0.48));
    return raised && folded ? { mode: 'back', span } : neutral;
  }
  if (['Closed_Fist', 'Thumb_Down', 'ILoveYou'].includes(named)) return neutral;
  const compact = curled(index) && curledOthers >= 2 && fingers.every(f => f.radial < 1.05);
  if (compact && thumbSide < 0.94 && thumbMiddle < 0.86) return neutral;

  // Two separated fingertips plus folded outer fingers distinguish a V from a point or an opening pinch.
  // The geometry also works when a sideways V has no canned model label.
  const extendedIndex = extended(index);
  const foldedBack = (f, base) => (f.radial < 1.12 && f.straight < 0.93) ||
    (f.reach < 0.62 && pixels(base, base + 3) < palmPixels * 0.34);
  const ringFolded = foldedBack(ring, 13), pinkyFolded = foldedBack(pinky, 17);
  const visibleFingers = Math.min(pixels(5, 8), pixels(9, 12)) > palmPixels * 0.42;
  const splitTips = pixels(8, 12) > palmPixels * 0.30 && gap > 0.46;
  const looksLikeV = (named === 'Victory' && (ringFolded || pinkyFolded)) ||
    (named === 'None' && ringFolded && pinkyFolded);
  if (looksLikeV && extendedIndex && extended(middle) && visibleFingers && splitTips)
    return { mode: 'pan', span };
  if (named === 'Victory') return neutral;

  const pinchOutsideFist = index.reach > 0.46 && (curledOthers < 2 || index.radial > 0.95);
  const flat = fingers.every(f => f.straight > 0.93 && f.radial > 1.18);
  // In a shallow pinch the index can look almost straight. Require agreement in both views.
  const shallowContact = named !== 'Open_Palm' && gap < 0.28 && depthGap < 0.50;
  const middleFolded = middle.radial < 1.08 || pixels(0, 12) < 0.90 * pixels(0, 10);
  const pinching = pinchOutsideFist && (!flat || shallowContact) &&
    !(named === 'Pointing_Up' && extendedIndex && curledOthers >= 2);
  if (pinching && gap < 0.36 && depthGap < 0.94) return { mode: 'zoom-out', span };

  // A pointing index also has a large tip gap. An open thumb reaches out past the index knuckle.
  const thumbOutside = ['x', 'y', 'z'].reduce((sum, axis) => sum +
    (world[4][axis] - world[5][axis]) * (world[5][axis] - world[17][axis]), 0) / (palmWidth * palm);
  const acrossX = (points[5].x - points[17].x) * width, acrossY = (points[5].y - points[17].y) * height;
  const projectedThumb = ((points[4].x - points[5].x) * width * acrossX +
    (points[4].y - points[5].y) * height * acrossY) / (Math.max(1, Math.hypot(acrossX, acrossY)) * palmPixels);
  const twoFingers = middleFolded && ringFolded && pinkyFolded;
  // A sideways L can look shorter in model depth while its index is clearly extended in the image.
  const visibleIndex = index.reach > 0.79 && (extendedIndex || (index.straight > 0.84 &&
    pixels(5, 8) > 0.75 * palmPixels && pixels(0, 8) > 1.10 * pixels(0, 6)));
  const spreadHand = visibleIndex && (twoFingers || named === 'Open_Palm' || projectedThumb > 0.60);
  const thumbThreshold = named === 'Pointing_Up' ? 0.65 : twoFingers ? 0.30 : 0.53;
  const spreadThumb = spreadHand && thumbOutside > thumbThreshold;
  if (spreadThumb && gap > (twoFingers ? 0.94 : 1.12) && span > (twoFingers ? 0.84 : 1.02))
    return { mode: 'zoom-in', span };

  // A curved index can face the camera edge-on while the visitor holds the gap halfway open.
  const halfOpen = index.reach > 0.46 && gap >= 0.36 && gap <= 1.12 &&
    (thumbOutside > 0.10 || (!extendedIndex && index.straight > 0.60));
  if (halfOpen && gap >= 0.44 && gap <= 0.84) return { ...neutral, zoomPaused: true };
  const otherFingersFolded = others.every(f => f.radial < 1.16);
  if (extendedIndex && depthGap > 0.53 && curledOthers >= 2 && middleFolded &&
      (named === 'Pointing_Up' || (otherFingersFolded && thumbSide < 0.93 && thumbMiddle < 0.94)))
    return { mode: 'point', span };

  // Keep a confirmed direction across small landmark fluctuations. The intervening gap always stops it.
  if (pinching && gap < 0.44 && depthGap < 1.02) return { ...neutral, retainZoom: 'zoom-out' };
  if (spreadHand && thumbOutside > thumbThreshold - 0.08 &&
      gap > (twoFingers ? 0.84 : 1.00) && span > (twoFingers ? 0.76 : 0.91))
    return { ...neutral, retainZoom: 'zoom-in' };
  if (halfOpen) return { ...neutral, zoomPaused: true };
  return neutral;
}

export const isZoomGesture = mode => mode === 'zoom-in' || mode === 'zoom-out';

function dragComponent(delta) {
  const travel = Math.abs(delta) - 0.012;
  return travel < 0.002 ? 0 : Math.sign(delta) * travel;
}

export function createHandDrag(x, y, time) {
  let anchorX = x, anchorY = y, smoothX = x, smoothY = y;
  return function move(nextX, nextY, nextTime) {
    if (nextTime <= time) return null;
    const weight = 1 - Math.exp(-(nextTime - time) / 85);
    time = nextTime;
    smoothX += weight * (nextX - smoothX);
    smoothY += weight * (nextY - smoothY);
    // Ignore small tremors on either axis, and cap a diagonal step at the same length as a straight one.
    const dx = dragComponent(smoothX - anchorX), dy = dragComponent(smoothY - anchorY);
    const length = Math.hypot(dx, dy);
    if (!length) return null;
    const scale = Math.min(1, 0.14 / length);
    const stepX = dx * scale, stepY = dy * scale;
    anchorX += stepX;
    anchorY += stepY;
    return { dx: stepX, dy: stepY };
  };
}

// Integrated log speed: short holds start at 0.32/s, reaching a steady 0.80/s after one second.
// Differences give the same scale change for the same hold time at different camera frame rates.
function zoomTravel(milliseconds) {
  const seconds = milliseconds / 1000, ramp = Math.min(seconds, 1);
  return 0.32 * ramp + 0.24 * ramp * ramp + 0.80 * Math.max(0, seconds - 1);
}

export function heldZoomFactor(mode, previousMs, currentMs) {
  if (!isZoomGesture(mode) || currentMs <= previousMs) return 1;
  const travel = zoomTravel(currentMs) - zoomTravel(previousMs);
  return Math.exp(mode === 'zoom-in' ? -travel : travel);
}

// The gesture gate first confirms the pose. Dwell on the same control before navigating,
// and require a real release so a held thumb cannot close the next layer.
export function createBackHold() {
  let control = null, started = 0, lastSample = -Infinity, releasedAt = null, fired = false;
  return function update(raised, nextControl, time) {
    if (raised) releasedAt = null;
    else {
      releasedAt ??= time;
      if (time - releasedAt >= 400) fired = false;
    }
    if (time - lastSample > 600) control = null;
    lastSample = time;
    if (!raised || !nextControl) { control = null; return 'idle'; }
    if (fired) return 'latched';
    if (control !== nextControl) { control = nextControl; started = time; }
    if (time - started < 850) return 'holding';
    fired = true;
    return 'activate';
  };
}

export function createGestureGate() {
  let active, pending, count, since, lastSupport, lastSeen, wrist, side, missedFrame;
  function reset() {
    active = pending = wrist = side = null;
    count = 0;
    missedFrame = false;
    since = lastSeen = lastSupport = -Infinity;
  }
  reset();

  function update(pose, time) {
    if (!pose) {
      pending = null;
      count = 0;
      missedFrame = true;
      if (time - lastSeen > 200) reset();
      return null;
    }
    const shift = wrist ? Math.hypot(pose.wrist.x - wrist.x, pose.wrist.y - wrist.y) : 0;
    const gap = time - lastSeen;
    if (gap > 600 || (missedFrame && gap > 200) || shift > 0.30 ||
        (shift > 0.15 && side && pose.side && side !== pose.side)) reset();
    // A slow device can deliver two good samples far apart. Expire on an observed interruption.
    if (active && (missedFrame || lastSeen > lastSupport) && time - lastSupport > 270) active = null;
    missedFrame = false;
    wrist = pose.wrist;
    side = pose.side;
    lastSeen = time;

    let wanted = pose.mode === 'neutral' ? null : pose.mode;
    if (!wanted && active && pose.retainZoom === active) wanted = active;
    if (wanted && wanted === active) {
      lastSupport = time;
      pending = null;
      count = 0;
      return active;
    }
    if (!wanted) { pending = null; count = 0; return null; }
    if (wanted !== pending) { pending = wanted; since = time; count = 0; }
    count++;
    // While a transition is unresolved neither the previous nor the proposed action is emitted.
    if (count < 3 || time - since < (active ? 220 : 160)) return null;
    active = wanted;
    lastSupport = time;
    pending = null;
    count = 0;
    return active;
  }
  return { update, reset, get active() { return active; } };
}
