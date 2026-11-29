// Pruebas de horarios5.js. Se corren con:  node --test   (parado en la carpeta v3)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./horarios5.js');

// Ayuda: arma una grilla vacía y pinta casilleros (día, desde el casillero i, cuántos, escuela)
function grilla(...pintadas) {
  const g = new Array(192).fill(0);
  pintadas.forEach(([d, i, n, v]) => { for (let k = 0; k < n; k++) g[d * 32 + i + k] = v; });
  return g;
}

test('hm escribe la hora con dos dígitos', () => {
  assert.equal(H.hm(450), '07:30');
  assert.equal(H.hm(1380), '23:00');
});

test('desdeGrilla junta casilleros seguidos de la misma escuela', () => {
  // lunes 7:30 a 9:00 escuela 1 (casilleros 1, 2, 3) y 9:00 a 9:30 escuela 2
  const t = H.desdeGrilla(grilla([0, 1, 3, 1], [0, 4, 1, 2]));
  assert.deepEqual(t, [{ d: 0, v: 1, a: 450, b: 540 }, { d: 0, v: 2, a: 540, b: 570 }]);
});

test('aGrilla: cada casillero toma la escuela que más minutos ocupa', () => {
  // 07:30–08:10 (esc 1) y 08:10–08:50 (esc 2): el casillero de 8:00 tiene 10 min de la 1 y 20 de la 2
  const g = H.aGrilla([{ d: 0, a: 450, b: 490, v: 1 }, { d: 0, a: 490, b: 530, v: 2 }]);
  assert.equal(g[1], 1);   // 7:30
  assert.equal(g[2], 2);   // 8:00 → gana la 2
  assert.equal(g[3], 2);   // 8:30
  assert.equal(g[4], 0);   // 9:00 libre
});

test('desdeB descarta lo que no tiene sentido', () => {
  const t = H.desdeB([
    [1, 450, 490, 1],      // bien
    [6, 450, 490, 1],      // día 6 no existe
    [1, 400, 490, 1],      // antes de las 7
    [1, 500, 490, 1],      // termina antes de empezar
    [1, 600, 640, 5],      // escuela 5 pero hay solo 2
    [1, 700, 740, 9],      // sin escuela: vale
    'basura', [1, 2, 3],
  ], 2);
  assert.deepEqual(t, [{ d: 1, a: 450, b: 490, v: 1 }, { d: 1, a: 700, b: 740, v: 9 }]);
  assert.equal(H.desdeB('no es lista', 2), null);
});

test('aB y desdeB son ida y vuelta', () => {
  const b = [[0, 450, 490, 1], [3, 920, 980, 2]];
  assert.deepEqual(H.aB(H.desdeB(b, 2)), b);
});

test('rehacerDias: el día pintado queda de media hora, los otros conservan los minutos', () => {
  const antes = [{ d: 1, a: 450, b: 490, v: 1 }, { d: 3, a: 920, b: 980, v: 1 }];   // mar 07:30–08:10, jue 15:20–16:20
  const g = H.aGrilla(antes);
  g[32 + 10] = 1;                                   // pinta el martes 12:00
  const despues = H.rehacerDias(antes, g, [1]);
  assert.deepEqual(despues, [
    { d: 1, v: 1, a: 450, b: 510 },                 // martes redondeado a 7:30–8:30
    { d: 1, v: 1, a: 720, b: 750 },                 // martes 12:00–12:30 nuevo
    { d: 3, a: 920, b: 980, v: 1 },                 // jueves exacto, sin tocar
  ]);
});

test('quitarEscuela borra sus tramos y corre los números', () => {
  const t = H.quitarEscuela([{ d: 0, a: 450, b: 490, v: 1 }, { d: 0, a: 500, b: 540, v: 2 }, { d: 0, a: 600, b: 640, v: 9 }], 1);
  assert.deepEqual(t, [{ d: 0, a: 500, b: 540, v: 1 }, { d: 0, a: 600, b: 640, v: 9 }]);
});

test('revisar encuentra lo mismo que tiza', () => {
  assert.deepEqual(H.revisar([{ d: 0, a: 450, b: 490, v: 1 }, { d: 0, a: 490, b: 530, v: 2 }]), []);   // pegados: vale
  const p = H.revisar([{ d: 0, a: 452, b: 490, v: 1 }, { d: 0, a: 480, b: 530, v: 2 }, { d: 2, a: 600, b: 600, v: 1 }]);
  assert.equal(p.length, 3);
  assert.match(p[0], /de a 5 minutos/);
  assert.match(p[1], /termina antes de empezar/);
  assert.match(p[2], /se pisa con 07:32–08:10/);
});

test('minutosTotales suma la semana', () => {
  assert.equal(H.minutosTotales([{ d: 0, a: 450, b: 490, v: 1 }, { d: 1, a: 450, b: 530, v: 1 }]), 120);
});
