import { FilesetResolver, GestureRecognizer } from './vendor/hand-tracking-0.10.21/vision_bundle.mjs';
import { prefix, edits, handBytes, suffix } from './hand-classifier-v1.js';
import { measureGesture } from './hand-gestures.js';

const assets = new URL('./vendor/hand-tracking-0.10.21', import.meta.url).href;
const decode = base64 => Uint8Array.from(atob(base64), c => c.charCodeAt(0));

// The official recognizer embeds the hand model already cached by the site.
// Restore its ten ZIP header bytes and add the gesture classifier around it.
async function loadModel() {
  const response = await fetch(assets + '/hand_landmarker.task');
  if (!response.ok) throw new Error('Hand model is unavailable');
  const hands = new Uint8Array(await response.arrayBuffer());
  if (hands.length !== handBytes) throw new Error('Unexpected hand model size');
  for (const [offset, previous, next] of edits) {
    if (hands[offset] !== previous) throw new Error('Incompatible hand model');
    hands[offset] = next;
  }
  const start = decode(prefix), end = decode(suffix);
  const model = new Uint8Array(start.length + hands.length + end.length);
  model.set(start);
  model.set(hands, start.length);
  model.set(end, start.length + hands.length);
  return model;
}

export async function createHandDetector() {
  const [files, model] = await Promise.all([FilesetResolver.forVisionTasks(assets), loadModel()]);
  const detector = await GestureRecognizer.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: model, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numHands: 1,
    minHandDetectionConfidence: 0.6,
    minHandPresenceConfidence: 0.6,
    minTrackingConfidence: 0.55
  });
  return {
    read(image, timestamp) {
      const result = detector.recognizeForVideo(image, timestamp);
      const points = result.landmarks[0], world = result.worldLandmarks[0];
      if (!points || !world) return null;
      const pose = measureGesture(points, world, result.gestures[0]?.[0],
        image.videoWidth || image.width, image.videoHeight || image.height);
      if (!pose || !Number.isFinite(pose.span)) return null;
      const palmX = (points[0].x + points[5].x + points[9].x + points[13].x + points[17].x) / 5;
      const palmY = (points[0].y + points[5].y + points[9].y + points[13].y + points[17].y) / 5;
      return { ...pose, palmX, palmY, wrist: points[0], thumb: points[4], index: points[8], middle: points[12],
               side: result.handedness[0]?.[0]?.categoryName };
    },
    close() { detector.close(); }
  };
}
