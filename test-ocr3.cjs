const Tesseract = require('tesseract.js');

async function testOcr() {
  console.log("Running OCR on new image...");
  const result = await Tesseract.recognize(
    'C:/Users/PC/.gemini/antigravity/brain/21363897-82ab-44bd-ae61-8362a0f5053b/.user_uploaded/media_1787688235611.jpg',
    'spa'
  );
  const text = result.data.text;
  console.log("=== RAW OCR TEXT ===");
  console.log(text);
  console.log("====================");
  
  const textSinEspacios = text.replace(/\s+/g, '').toUpperCase();
  const kgMatches = [...textSinEspacios.matchAll(/(\d+[.,]?\d*)K[GQK96]/g)];
  let bestWeight = 0;

  if (kgMatches.length > 0) {
    const weights = kgMatches.map(m => parseFloat(m[1].replace(',', '.'))).filter(w => !isNaN(w) && w >= 100);
    console.log("Valid weights from kg match:", weights);
    if (weights.length > 0) {
      bestWeight = Math.min(...weights);
    }
  }

  console.log("Best weight:", bestWeight);
}

testOcr();
