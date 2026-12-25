// 1. Chuyển đổi giữa các Tab
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

// 2. Xử lý Camera & Tải ảnh phân loại rác
const video = document.getElementById('camera-stream');
const imgPreview = document.getElementById('image-preview');
const placeholder = document.getElementById('placeholder-text');
const canvas = document.getElementById('capture-canvas');
const btnStartCam = document.getElementById('btn-start-cam');
const btnCapture = document.getElementById('btn-capture');
const fileUpload = document.getElementById('file-upload');

let stream = null;

btnStartCam.addEventListener('click', async () => {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    video.srcObject = stream;
    video.hidden = false;
    imgPreview.hidden = true;
    placeholder.hidden = true;
    btnCapture.disabled = false;
  } catch (err) {
    alert('Không thể mở Camera. Bạn hãy cấp quyền camera hoặc dùng nút "Tải ảnh lên" nhé!');
  }
});

btnCapture.addEventListener('click', () => {
  if (!stream) return;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  imgPreview.src = dataUrl;
  imgPreview.hidden = false;
  video.hidden = true;

  const base64Data = dataUrl.split(',')[1];
  analyzeWaste(base64Data, 'image/jpeg');
});

fileUpload.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    imgPreview.src = reader.result;
    imgPreview.hidden = false;
    video.hidden = true;
    placeholder.hidden = true;
    const base64Data = reader.result.split(',')[1];
    analyzeWaste(base64Data, file.type);
  };
  reader.readAsDataURL(file);
});

async function analyzeWaste(imageBase64, mimeType) {
  const loading = document.getElementById('scan-loading');
  const empty = document.getElementById('scan-empty');
  const resultBox = document.getElementById('scan-result');

  empty.hidden = true;
  resultBox.hidden = true;
  loading.hidden = false;

  try {
    const res = await fetch('/api/scan-waste', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64, mimeType })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Lỗi máy chủ');

    document.getElementById('res-item').textContent = data.item;
    document.getElementById('res-category').textContent = data.category;
    document.getElementById('res-bin').textContent = data.binColor;
    document.getElementById('res-time').textContent = data.decomposeTime;
    document.getElementById('res-fact').textContent = data.funFact;

    const tipsList = document.getElementById('res-tips');
    tipsList.innerHTML = '';
    data.tips.forEach(tip => {
      const li = document.createElement('li');
      li.textContent = tip;
      tipsList.appendChild(li);
    });

    loading.hidden = true;
    resultBox.hidden = false;
  } catch (err) {
    loading.hidden = true;
    empty.hidden = false;
    empty.textContent = '❌ Lỗi: ' + err.message;
  }
}

// 3. Xử lý Biểu đồ Dấu chân Carbon & Tư vấn AI
let carbonChart = null;

document.getElementById('carbon-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const plastic = Number(document.getElementById('in-plastic').value) || 0;
  const vehicle = Number(document.getElementById('in-vehicle').value) || 0;
  const ac = Number(document.getElementById('in-ac').value) || 0;
  const meat = Number(document.getElementById('in-meat').value) || 0;

  // Hệ số ước tính quy đổi ra kg CO2 / tháng
  const co2Plastic = Math.round(plastic * 4 * 0.08 * 10) / 10;
  const co2Vehicle = Math.round(vehicle * 4 * 1.5 * 10) / 10;
  const co2Ac = Math.round(ac * 30 * 0.55 * 10) / 10;
  const co2Meat = Math.round(meat * 4 * 2.5 * 10) / 10;
  const total = Math.round((co2Plastic + co2Vehicle + co2Ac + co2Meat) * 10) / 10;

  document.getElementById('total-co2').textContent = total;

  const ctx = document.getElementById('carbon-chart').getContext('2d');
  if (carbonChart) carbonChart.destroy();
  carbonChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Đồ nhựa', 'Đi lại', 'Điều hòa', 'Thịt đỏ'],
      datasets: [{
        data: [co2Plastic, co2Vehicle, co2Ac, co2Meat],
        backgroundColor: ['#f59e0b', '#3b82f6', '#8b5cf6', '#ef4444']
      }]
    },
    options: { responsive: true, maintainAspectRatio: false }
  });

  const adviceBox = document.getElementById('ai-advice-box');
  const adviceContent = document.getElementById('ai-advice-content');
  adviceBox.hidden = false;
  adviceContent.innerHTML = '<em>EcoScan AI đang phân tích thói quen của bạn...</em>';

  try {
    const details = `${plastic} chai nhựa/tuần, ${vehicle} ngày đi xe máy/ô tô mỗi tuần, ${ac} giờ điều hòa/ngày, ${meat} bữa thịt đỏ/tuần`;
    const res = await fetch('/api/carbon-advice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ totalCo2: total, details })
    });
    const data = await res.json();
    adviceContent.innerHTML = data.advice || 'Không nhận được lời khuyên.';
  } catch (err) {
    adviceContent.innerHTML = 'Lỗi kết nối AI khi tạo lời khuyên.';
  }
});