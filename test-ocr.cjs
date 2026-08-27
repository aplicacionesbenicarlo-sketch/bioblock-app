const Tesseract = require('tesseract.js');

async function testOcr() {
  const result = await Tesseract.recognize(
    'C:/Users/PC/.gemini/antigravity/brain/21363897-82ab-44bd-ae61-8362a0f5053b/.user_uploaded/media_1787668135328.jpg',
    'spa'
  );
  const text = result.data.text;
  console.log("=== RAW OCR TEXT ===");
  console.log(text);
  console.log("====================");
  
  // Regex to find all numbers before "kg" (or common OCR mistakes for kg like k9, k6)
  const kgMatches = [...text.matchAll(/(\d+[.,]?\d*)\s*k[gq96]/gi)];
  console.log("Found matches:", kgMatches.map(m => m[1]));
}

testOcr();
