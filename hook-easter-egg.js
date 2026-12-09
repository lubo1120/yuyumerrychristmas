// 拾光圣诞 · 自定义手势彩蛋：食指弯成勾 -> 显示「打不打瓦？」
// 复用页面已有摄像头画面与本地 MediaPipe 模型，不额外占用摄像头。
const TEXT = '打不打瓦？';
const HOLD_FRAMES = 4;       // 连续识别到勾才触发，避免误触
const COOLDOWN_MS = 4000;    // 两次触发间隔
const DISPLAY_MS = 5000;     // 大字显示时长

const style = document.createElement('style');
style.textContent = `
#hook-easter-egg{position:fixed;left:50%;top:42%;transform:translate(-50%,-50%) scale(.82);z-index:9999;pointer-events:none;font-size:clamp(40px,8vw,120px);font-weight:800;letter-spacing:.08em;white-space:nowrap;color:#d6f1ff;text-shadow:0 0 16px #7cc9ff,0 0 42px #2e8fe0,0 0 88px #164a8c;opacity:0;transition:opacity .45s ease,transform .45s ease}
#hook-easter-egg.show{opacity:1;transform:translate(-50%,-50%) scale(1)}
`;
document.head.appendChild(style);

let overlay = null;
let hideTimer = null;
let lastTrigger = 0;
let hookFrames = 0;
let lastVideoTime = -1;

function showText() {
  if (overlay) return;
  overlay = document.createElement('div');
  overlay.id = 'hook-easter-egg';
  overlay.textContent = TEXT;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay && overlay.classList.add('show'));
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hideText, DISPLAY_MS);
}

function hideText() {
  if (!overlay) return;
  overlay.classList.remove('show');
  const node = overlay;
  overlay = null;
  setTimeout(() => node.remove(), 600);
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function angleAt(vertex, a, b) {
  const v1x = a.x - vertex.x, v1y = a.y - vertex.y;
  const v2x = b.x - vertex.x, v2y = b.y - vertex.y;
  const dot = v1x * v2x + v1y * v2y;
  const len = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y) || 1;
  return Math.acos(Math.max(-1, Math.min(1, dot / len))) * 180 / Math.PI;
}

// 食指的指尖(8)弯回掌指关节(5)附近，且在指节(6)处明显弯曲
function isHook(lm) {
  const palm = dist(lm[0], lm[9]) || 1;
  const tipToMcp = dist(lm[8], lm[5]) / palm;
  const tipToPip = dist(lm[8], lm[6]) / palm;
  const bend = angleAt(lm[6], lm[5], lm[8]);
  return tipToMcp < 1.0 && tipToPip < 0.62 && bend < 78;
}

async function start() {
  const video = document.getElementById('video');
  if (!video) return;

  const { FilesetResolver, HandLandmarker } = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/vision_bundle.min.mjs');
  const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm');
  const options = (delegate) => ({
    baseOptions: {
      modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
      delegate
    },
    runningMode: 'VIDEO',
    numHands: 2
  });
  let landmarker;
  try {
    landmarker = await HandLandmarker.createFromOptions(vision, options('GPU'));
  } catch {
    landmarker = await HandLandmarker.createFromOptions(vision, options('CPU'));
  }

  function tick() {
    if (video.readyState >= 2 && video.videoWidth > 0 && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      try {
        const result = landmarker.detectForVideo(video, performance.now());
        const hooked = (result.landmarks || []).some(isHook);
        hookFrames = hooked ? hookFrames + 1 : 0;
        const now = performance.now();
        if (hookFrames >= HOLD_FRAMES && now - lastTrigger > COOLDOWN_MS) {
          lastTrigger = now;
          hookFrames = 0;
          showText();
        }
      } catch (err) {
        // 摄像头尚未就绪时忽略，下一帧重试
      }
    }
    requestAnimationFrame(tick);
  }
  tick();
}

// 调试入口：?hooktest=1 可直接预览触发效果
if (new URLSearchParams(location.search).get('hooktest') === '1') {
  setTimeout(showText, 900);
} else {
  start().catch((err) => console.warn('[hook-easter-egg] 初始化失败：', err));
}
