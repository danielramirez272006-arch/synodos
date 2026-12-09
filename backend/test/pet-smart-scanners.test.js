const test = require('node:test');
const assert = require('node:assert/strict');
const petSmartScanners = require('../src/services/pet-smart-scanners-service');

test('PetSmartScanners — 1. scanFoodSafety detecta alimento tóxico (chocolate) con respaldo local', async () => {
  const res = await petSmartScanners.scanFoodSafety({
    foodText: 'chocolate oscuro',
    species: 'perro',
    lang: 'en',
  });
  assert.equal(res.verdict, 'toxico');
  assert.equal(res.species, 'perro');
  assert.ok(res.summary.length > 10);
});

test('PetSmartScanners — 2. scanFoodSafety rechaza entrada vacía con status 400', async () => {
  await assert.rejects(
    () => petSmartScanners.scanFoodSafety({ foodText: '', imageBase64: '' }),
    (err) => err && err.status === 400
  );
});

test('PetSmartScanners — 3. scanVaccineCard exige foto válida (status 400 si falta)', async () => {
  await assert.rejects(
    () => petSmartScanners.scanVaccineCard({ imageBase64: '' }),
    (err) => err && err.status === 400
  );
});

test('PetSmartScanners — 4. generateOutingPlan devuelve itinerario estructurado en Costa Rica', async () => {
  const res = await petSmartScanners.generateOutingPlan({
    zone: 'Barrio Escalante',
    timeSlot: 'Tarde (3:30 PM)',
    budgetCrc: '₡15.000',
    species: 'perro',
    lang: 'fr',
  });
  assert.ok(res && typeof res === 'object');
  assert.ok(res.title || res.stops || res.summary);
});

test('PetSmartScanners — 5. matchLostPet exige foto o descripción (status 400 si vacío)', async () => {
  await assert.rejects(
    () => petSmartScanners.matchLostPet({ imageBase64: '', description: '' }),
    (err) => err && err.status === 400
  );
});

test('PetSmartScanners — 6. scanReceipt exige foto de factura (status 400 si vacío)', async () => {
  await assert.rejects(
    () => petSmartScanners.scanReceipt({ imageBase64: '' }),
    (err) => err && err.status === 400
  );
});

test('PetSmartScanners — 7. _langDirective genera instrucción para los 10 idiomas soportados', () => {
  for (const lang of ['es', 'en', 'pt', 'fr', 'de', 'it', 'ja', 'ko', 'zh', 'ru']) {
    const dir = petSmartScanners._langDirective(lang);
    assert.ok(dir.includes('IDIOMA OBLIGATORIO'), `Faltó directiva para ${lang}`);
  }
});
