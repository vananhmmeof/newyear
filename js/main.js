(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = $('sky');
  const ctx = canvas.getContext('2d');
  const COLORS = ['#ffd27a', '#ff6b8b', '#6ee7ff', '#a78bfa', '#7dffa8', '#ffffff'];
  const MAX_PARTICLES = 900;
  const rand = (min, max) => min + Math.random() * (max - min);

  let width = 0;
  let height = 0;
  let rockets = [];
  let particles = [];
  let stars = [];
  let autoMode = false;
  let lastFrame = 0;
  let nextLaunch = 800;

  /* ---------- Âm thanh (tự tạo bằng Web Audio, không cần file) ---------- */
  let audio = null;
  let soundOn = false;

  function boom() {
    if (!soundOn || !audio) return;
    const length = Math.floor(audio.sampleRate * 0.6);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.value = rand(500, 1200);
    gain.gain.value = 0.25;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start();
  }

  /* ---------- Pháo hoa ---------- */
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    stars = Array.from({ length: Math.min(90, Math.floor(width / 12)) }, () => ({
      x: rand(0, width), y: rand(0, height), r: rand(0.4, 1.4), phase: rand(0, 6.28)
    }));
    }

  function launch(x = rand(width * 0.1, width * 0.9), targetY = rand(height * 0.12, height * 0.5)) {
    if (rockets.length > 12) return;
    rockets.push({ x, y: height, targetY, color: COLORS[Math.floor(rand(0, COLORS.length))] });
  }

  function explode({ x, y, color }) {
    const count = Math.min(width < 600 ? 45 : 80, MAX_PARTICLES - particles.length);
    const power = rand(2.5, 5);
    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2);
      const speed = Math.sqrt(Math.random()) * power;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, decay: rand(0.008, 0.018), color });
    }
    boom();
  }

  function drawStars(time) {
    ctx.fillStyle = '#fff';
    for (const star of stars) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time / 900 + star.phase);
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function dot(x, y, radius, color, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function frame(time) {
    requestAnimationFrame(frame);
    const dt = Math.min((time - lastFrame) / 16.67, 3);
    lastFrame = time;
    ctx.clearRect(0, 0, width, height);
    drawStars(reduced.matches ? 0 : time);

    nextLaunch -= dt * 16.67;
    // Giảm chuyển động: không tự bắn, chỉ bắn khi người dùng yêu cầu
    if (nextLaunch <= 0 && (autoMode || !reduced.matches)) {
      launch();
      nextLaunch = autoMode ? rand(250, 600) : rand(1800, 3500);
    }

    rockets = rockets.filter((rocket) => {
      rocket.y -= 9 * dt;
      dot(rocket.x, rocket.y, 2.5, rocket.color, 1);
      dot(rocket.x, rocket.y + 10, 1.5, rocket.color, 0.4);
      if (rocket.y > rocket.targetY) return true;
      explode(rocket);
      return false;
    });

    particles = particles.filter((p) => {
      p.vx *= 0.985 ** dt;
      p.vy = p.vy * 0.985 ** dt + 0.04 * dt; // trọng lực
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= p.decay * dt;
      if (p.life <= 0) return false;
      dot(p.x, p.y, 2, p.color, p.life);
      dot(p.x - p.vx * 2, p.y - p.vy * 2, 1.2, p.color, p.life * 0.4);
      return true;
    });
    ctx.globalAlpha = 1;
  }

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);

  /* ---------- Nút bấm ---------- */
  document.addEventListener('click', (event) => {
    if (event.target.closest('a, button')) return;
    launch(event.clientX, event.clientY);
  });

  const soundBtn = $('soundBtn');
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) {
    soundBtn.disabled = true;
    soundBtn.textContent = '🔇 Không hỗ trợ âm thanh';
  }
  soundBtn.addEventListener('click', () => {
    audio = audio || new AudioCtor();
    audio.resume();
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.textContent = soundOn ? '🔊 Âm thanh: bật' : '🔇 Âm thanh: tắt';
    boom();
  });

  const autoBtn = $('autoBtn');
  autoBtn.addEventListener('click', () => {
    autoMode = !autoMode;
    nextLaunch = 0;
    autoBtn.setAttribute('aria-pressed', String(autoMode));
    autoBtn.textContent = autoMode ? '🎆 Bắn liên tục: bật' : '🎆 Bắn liên tục: tắt';
  });

  $('finaleBtn').addEventListener('click', () => {
    for (let i = 0; i < 6; i++) setTimeout(() => launch(), i * 180);
  });

  const WISHES = [
    'Chúc Van Anh làm bài VSAT trơn như chuyển động không ma sát.',
    'Chúc mỗi ngày học của bạn đều có gia tốc dương.',
    'Mong đề thi rơi đúng tần số riêng của bạn: cộng hưởng cực đại!',
    'Chúc bạn giữ được quán tính chăm chỉ suốt cả năm.',
    'Mong niềm vui của bạn là dao động không tắt dần.',
    'Chúc sai số chỉ nằm trong phòng thí nghiệm, không nằm trong bài thi.',
    'Mong bạn luôn là nguồn sáng, chẳng cần phản xạ ánh sáng của ai.',
    'Chúc sức khỏe của bạn được bảo toàn như năng lượng trong hệ kín.'
  ];
  let lastWish = -1;
  $('wishBtn').addEventListener('click', () => {
    let index;
    do { index = Math.floor(Math.random() * WISHES.length); } while (index === lastWish);
    lastWish = index;
    $('randomWish').textContent = WISHES[index];
    launch();
  });

  /* ---------- Đồng hồ: mốc 00:00 ngày 01/01/2027 giờ Việt Nam ---------- */
  const NEW_YEAR = Date.parse('2027-01-01T00:00:00+07:00');
  let timer = null;

  function tick() {
    const left = NEW_YEAR - Date.now();
    if (left <= 0) {
      clearInterval(timer);
      $('clockTitle').textContent = 'Chào năm mới 2027! 🎉';
      $('clockMessage').textContent = 'Giao thừa đã điểm. Chúc Van Anh bắt đầu năm mới thật rực rỡ!';
      $('physicsFact').textContent = 'Trạng thái hiện tại: t > 0, hành trình 2027 đã khởi động.';
      document.querySelector('.units').hidden = true;
      return;
    }
    const total = Math.ceil(left / 1000);
    const parts = { d: Math.floor(total / 86400), h: Math.floor(total / 3600) % 24, m: Math.floor(total / 60) % 60, s: total % 60 };
    for (const [id, value] of Object.entries(parts)) $(id).textContent = String(value).padStart(2, '0');
    $('physicsFact').textContent = `Ánh sáng sẽ đi thêm khoảng ${(total * 299792).toLocaleString('vi-VN')} km trước khi sang năm mới.`;
  }
  timer = setInterval(tick, 1000);
  tick();

  /* ---------- Hiện nội dung khi cuộn ---------- */
  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add('js');
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('show');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12 });
    document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
  }
})();
