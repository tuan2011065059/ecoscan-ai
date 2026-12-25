require('dotenv').config();
const express = require('express');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');

const app = express();
const PORT = process.env.PORT || 3000;

// Tăng giới hạn nhận dữ liệu để nhận được ảnh Base64 từ camera/upload
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Khởi tạo Gemini API (tự động đọc GEMINI_API_KEY từ file .env)
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// API 1: Phân loại rác thải bằng hình ảnh
app.post('/api/scan-waste', async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'Không nhận được ảnh.' });
    }

    const prompt = `Bạn là chuyên gia môi trường của dự án EcoScan AI dành cho học sinh.
Hãy nhìn vào bức ảnh này và trả về DUY NHẤT một chuỗi JSON (không kèm markdown \`\`\`json) theo đúng định dạng sau:
{
  "item": "Tên vật thể/rác thải nhận diện được (tiếng Việt)",
  "category": "Chọn 1 trong 4 loại: Rác tái chế | Rác hữu cơ | Rác vô cơ | Rác nguy hại",
  "binColor": "Màu thùng rác gợi ý (ví dụ: Xanh lá, Vàng, Đỏ, Xám)",
  "recyclable": true hoặc false,
  "decomposeTime": "Thời gian phân hủy ước tính trong tự nhiên",
  "tips": [
    "Cách xử lý hoặc tái chế sáng tạo 1",
    "Cách xử lý hoặc tái chế sáng tạo 2",
    "Cách xử lý hoặc tái chế sáng tạo 3"
  ],
  "funFact": "1 sự thật thú vị hoặc lời khuyên ngắn gọn bảo vệ môi trường"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [
        {
          inlineData: {
            data: imageBase64,
            mimeType: mimeType || 'image/jpeg',
          },
        },
        prompt,
      ],
    });

    const rawText = response.text.replace(/```json|```/g, '').trim();
    const result = JSON.parse(rawText);
    res.json(result);
  } catch (error) {
    console.error('Lỗi Gemini API:', error);
    res.status(500).json({ error: 'Không thể phân tích ảnh lúc này. Hãy kiểm tra lại API Key hoặc kết nối mạng.' });
  }
});

// API 2: Tư vấn giảm dấu chân Carbon
app.post('/api/carbon-advice', async (req, res) => {
  try {
    const { totalCo2, details } = req.body;
    const prompt = `Một học sinh có mức phát thải CO2 ước tính là ${totalCo2} kg CO2/tháng từ các thói quen sau: ${details}.
Hãy đóng vai trợ lý EcoScan AI, đưa ra lời nhận xét ngắn gọn (2 câu) và đúng 3 thử thách sống xanh thực tế cho tuần tới để giảm lượng CO2 này. Trả lời bằng tiếng Việt, thân thiện, trình bày bằng HTML đơn giản (<ul><li>...</li></ul>).`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
    });

    res.json({ advice: response.text });
  } catch (error) {
    console.error('Lỗi Carbon API:', error);
    res.status(500).json({ error: 'Lỗi khi tạo lời khuyên AI.' });
  }
});

app.listen(PORT, () => {
  console.log(`EcoScan AI đang chạy tại: http://localhost:${PORT}`);
});