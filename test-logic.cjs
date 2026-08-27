const text = `a a A Za
e A
== CIF B 12353702 Ea
-—— Mr Z >
- Fecha: 14/08/26 + E A
- Hora: 09:59:36 . xa
E. E
DAN ONOMBRE: BroBeO AZ
> Matricula: ............. E - 7
ZA Enpresa: E... a
- £soMucia: a a - -—
60: Mi O

RI ñ A 2
E me
ALA 470 kg RA
OPRECIO: 1.00 euros > de
ME A

ADA`;

const textSinEspacios = text.replace(/\s+/g, '').toUpperCase();
const kgMatches = [...textSinEspacios.matchAll(/(\d+[.,]?\d*)K[GQK96]/g)];
let bestWeight = 0;

if (kgMatches.length > 0) {
  const weights = kgMatches.map(m => parseFloat(m[1].replace(',', '.'))).filter(w => !isNaN(w) && w >= 100);
  console.log("Filtered Weights:", weights);
  if (weights.length > 0) {
    bestWeight = weights[weights.length - 1];
  }
}
console.log("Best weight (kg logic):", bestWeight);

if (bestWeight === 0) {
  const matchNeto = textSinEspacios.match(/NET[O0][^0-9]*(\d+[.,]?\d*)/);
  if (matchNeto && matchNeto[1]) {
    const val = parseFloat(matchNeto[1].replace(',', '.'));
    if (!isNaN(val) && val >= 100) bestWeight = val;
  }
}

if (bestWeight === 0) {
    const numbers = [...textSinEspacios.matchAll(/(\d{3,})/g)];
    if (numbers.length > 0) {
        const weights = numbers.map(m => parseFloat(m[1])).filter(w => w >= 100);
        if (weights.length > 0) {
            bestWeight = Math.min(...weights);
        }
    }
}
console.log("Final bestWeight:", bestWeight);
