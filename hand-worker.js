// Classic worker because the MediaPipe WASM loader uses importScripts.
let detector;
import('./hand-detector.js')
  .then(module => module.createHandDetector())
  .then(ready => {
    detector = ready;
    self.postMessage({ type: 'ready' });
  })
  .catch(() => self.postMessage({ type: 'error' }));

self.onmessage = ({ data: { frame, timestamp } }) => {
  try {
    const pose = detector.read(frame, timestamp);
    self.postMessage({ type: 'pose', pose, timestamp });
  } catch {
    self.postMessage({ type: 'error' });
  } finally {
    frame.close();
  }
};
