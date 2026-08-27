const Tesseract = require('tesseract.js');

async function testOcr() {
  const result = await Tesseract.recognize(
    'C:/Users/PC/.gemini/antigravity/brain/21363897-82ab-44bd-ae61-8362a0f5053b/.user_uploaded/media_1787674288273.png',
    'spa'
  );
  const text = result.data.text;
  console.log("=== RAW OCR TEXT ===");
  console.log(text);
  console.log("====================");
  
  const kgMatches = [...text.matchAll(/(\d+[.,]?\d*)\s*k[gq96]/gi)];
  console.log("Found matches:", kgMatches.map(m => m[1]));
}

testOcr();
