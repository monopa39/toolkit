// ========== 공통 부채꼴 함수 ==========
function describeSector(cx, cy, r1, r2, startAngle, endAngle) {
  const startInner = polarToCartesian(cx, cy, r1, endAngle);
  const endInner = polarToCartesian(cx, cy, r1, startAngle);
  const startOuter = polarToCartesian(cx, cy, r2, endAngle);
  const endOuter = polarToCartesian(cx, cy, r2, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return [
    "M", startInner.x, startInner.y,
    "A", r1, r1, 0, largeArcFlag, 0, endInner.x, endInner.y,
    "L", endOuter.x, endOuter.y,
    "A", r2, r2, 0, largeArcFlag, 1, startOuter.x, startOuter.y,
    "Z"
  ].join(" ");
}
function polarToCartesian(cx, cy, r, angle) {
  var rad = (angle-90) * Math.PI / 180;
  return {
    x: cx + (r * Math.cos(rad)),
    y: cy + (r * Math.sin(rad))
  };
}

// ====== 게이지 파라미터 ======
const COUNT = 80;      // 바깥쪽(분 단위) 조각 개수
const GAP = 0.7;
const START = 0;     // 12시(위)에서 시작!
const SPAN = 360;      // 360도 전체
const R1 = 160;
const R2 = 240;

const COUNT_SEC = 60;       // 안쪽(초 단위) 조각
const START_SEC = 0;      // 12시(위)에서 시작!
const SPAN_SEC = 360;
const R1_SEC = 130;
const R2_SEC = 154;

// ----- 빨간 초 게이지(부드러운 애니) -----
const ARC_SEC_START = 0;
const ARC_SEC_SPAN = 360;
const ARC_SEC_R1 = 125;
const ARC_SEC_R2 = 115;

const SEC_LIMIT = 99*60+59;

// ====== 엘리먼트
const sectors = document.getElementById('sectors');
const sectorsSec = document.getElementById('sectors-sec');
const secondArc = document.getElementById('second-arc');
const timerText = document.getElementById('timer');
const toggleBtn = document.getElementById('toggle-btn');
const resetBtn = document.getElementById('reset-btn');
const settimeBtn = document.getElementById('settime-btn');
const modalBg = document.getElementById('modal-bg');
const inputMin = document.getElementById('input-min');
const inputSec = document.getElementById('input-sec');
const modalOk = document.getElementById('modal-ok');
const modalCancel = document.getElementById('modal-cancel');

// ========== 타이머 변수
let TOTAL_SEC = 25 * 60;
let remain = TOTAL_SEC;
let running = false;
let startedAt = null;      // 타이머 시작 시각 (Date.now())
let pausedAt = null;       // 일시정지 시각
let lastTickSec = null;    // 마지막 tick에서의 remain

// ========== 게이지 렌더
function drawGauge(remain, realNow = false) {
  // 바깥쪽(분 게이지) - 시계방향, 12시
  sectors.innerHTML = '';
  for(let i=0; i<COUNT; i++) {
    const j = COUNT - 1 - i;  // 시계방향 동기화
    const anglePer = SPAN / COUNT;
    const gapHalf = GAP/2;
    const a0 = START + j*anglePer + gapHalf;
    const a1 = START + (j+1)*anglePer - gapHalf;
    let color = (i < Math.ceil(remain*COUNT/TOTAL_SEC)) ? "#222" : "#ff1313ff";
    let opacity = 0.91;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute('d', describeSector(350, 240, R1, R2, a0, a1));
    path.setAttribute('fill', color);
    path.setAttribute('opacity', opacity);
    sectors.appendChild(path);
  }

  // 안쪽(초 게이지, 60칸) - 시계방향, 12시
  sectorsSec.innerHTML = '';
  let secGone = TOTAL_SEC - remain;
  // 실시간일 땐 초를 소숫점까지 구해서 동기화!
  if(realNow && running && startedAt !== null){
    const now = Date.now();
    secGone = (now - startedAt) / 1000;
  }
  const secNow = Math.floor(secGone % 60);
  for(let i=0; i<COUNT_SEC; i++) {
    const anglePer = SPAN_SEC / COUNT_SEC;
    const gapHalf = 1/2;
    const a0 = START_SEC + i*anglePer + gapHalf;
    const a1 = START_SEC + (i+1)*anglePer - gapHalf;
    let color = (i <= secNow) ? "#8dff13ff" : "#222";
    let opacity = (i <= secNow) ? 0.96 : 0.60;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute('d', describeSector(350, 240, R1_SEC, R2_SEC, a0, a1));
    path.setAttribute('fill', color);
    path.setAttribute('opacity', opacity);
    sectorsSec.appendChild(path);
  }

  // 시간 표시 (분:초)
  const m = Math.floor(remain / 60);
  const s = remain % 60;
  timerText.textContent = `${m.toString().padStart(2,"0")}:${s.toString().padStart(2,"0")}`;
}

// ========== 초 게이지(부드럽게, 진짜 실시간 기준) ==========
function drawSecondArc(progress) {
  secondArc.innerHTML = '';
  const endAngle = ARC_SEC_START + ARC_SEC_SPAN * progress;
  if(progress > 0) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute('d', describeSector(350, 240, ARC_SEC_R1, ARC_SEC_R2, ARC_SEC_START, endAngle));
    path.setAttribute('fill', "#ff3235");
    path.setAttribute('opacity', 0.93);
    secondArc.appendChild(path);
  }
}

// ========== 메인 타이머, 완벽 동기화 방식 ==========
function runTimer() {
  if (!running) return;
  const now = Date.now();
  let elapsed = Math.floor((now - startedAt) / 1000);
  remain = Math.max(0, TOTAL_SEC - elapsed);

  // 부드러운 초 애니메이션
  let secFrac = ((now - startedAt) / 1000) % 1; // 0~1 사이
  drawGauge(remain, true); // 실시간으로 진행!
  drawSecondArc(secFrac);

  // 종료
  if(remain <= 0){
    running = false;
    toggleBtn.textContent = "Start";
    drawSecondArc(0);
    return;
  }

  requestAnimationFrame(runTimer);
}

function startTimer() {
  if(running) return;
  running = true;
  toggleBtn.textContent = "Pause";
  // 일시정지 후 재시작시 보정
  if(pausedAt !== null){
    startedAt += (Date.now() - pausedAt);
    pausedAt = null;
  } else {
    startedAt = Date.now();
  }
  requestAnimationFrame(runTimer);
}

function pauseTimer() {
  running = false;
  toggleBtn.textContent = "Start";
  pausedAt = Date.now();
  drawSecondArc(0);
}

function resetTimer() {
  running = false;
  pausedAt = null;
  startedAt = null;
  remain = TOTAL_SEC;
  toggleBtn.textContent = "Start";
  drawGauge(remain);
  drawSecondArc(0);
}

// ====== 팝업창(모달) 컨트롤 ======
function showModal() {
  inputMin.value = Math.floor(TOTAL_SEC / 60);
  inputSec.value = TOTAL_SEC % 60;
  modalBg.style.display = "flex";
  inputMin.focus();
}
function hideModal() {
  modalBg.style.display = "none";
}

modalOk.onclick = function() {
  let min = parseInt(inputMin.value) || 0;
  let sec = parseInt(inputSec.value) || 0;
  if(min < 0) min = 0;
  if(min > 99) min = 99;
  if(sec < 0) sec = 0;
  if(sec > 59) sec = 59;
  const total = Math.min(SEC_LIMIT, min * 60 + sec);
  if(total < 1) return;
  TOTAL_SEC = total;
  resetTimer();
  hideModal();
};
modalCancel.onclick = hideModal;
modalBg.onclick = function(e){ if(e.target === modalBg) hideModal(); }

toggleBtn.onclick = function() {
  if(running) pauseTimer();
  else startTimer();
}
resetBtn.onclick = function() { resetTimer(); }
settimeBtn.onclick = function() { showModal(); }

inputMin.onkeydown = inputSec.onkeydown = function(e){
  if(e.key === "Enter") modalOk.onclick();
}

// ========== 초기화 ==========
drawGauge(remain);
drawSecondArc(0);