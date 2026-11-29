// horarios5.js — Las cuentas de "Mis horarios" de a 5 minutos (sin pantalla).
// Es el mismo truco que en tiza con core/: la lógica va aparte, así se puede probar sola
// (con `node --test`) y la página solo se ocupa de dibujar.
//
// Dos formas de guardar la semana:
//   g = la grilla vieja: 6 días × 32 casilleros de media hora (7 a 23 h) = 192 dígitos.
//       Cada dígito: 0 libre, 1..8 escuela de la lista, 9 ocupado sin escuela.
//   b = los tramos exactos: [[día, inicio, fin, escuela], …]
//       día 0 = lunes … 5 = sábado; inicio y fin en minutos desde las 0:00 (450 = 7:30);
//       escuela 1..8 o 9. Es el mismo formato que tiza le manda al bot desde la 8b.
// La que manda es b. La grilla se usa solo para pintar rápido.
(function (raiz) {
  const INICIO = 7 * 60, FIN = 23 * 60, PASO = 5, BLOQUES = 32, DIAS = 6;

  // 450 → "07:30"
  function hm(min) {
    return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
  }

  // Ordena por día y por hora (para mostrar y para comparar).
  function ordenar(bloques) {
    return bloques.slice().sort((x, y) => x.d - y.d || x.a - y.a || x.b - y.b);
  }

  // Grilla (192 números) → tramos. Casilleros seguidos de la misma escuela forman un tramo.
  function desdeGrilla(g) {
    const t = [];
    for (let d = 0; d < DIAS; d++) {
      let i = 0;
      while (i < BLOQUES) {
        const v = g[d * BLOQUES + i];
        if (!v) { i++; continue; }
        let j = i;
        while (j < BLOQUES && g[d * BLOQUES + j] === v) j++;
        t.push({ d, v, a: INICIO + i * 30, b: INICIO + j * 30 });
        i = j;
      }
    }
    return t;
  }

  // Tramos → grilla, para pintarla. Un casillero de media hora toma la escuela que más
  // minutos ocupa adentro (07:30–08:10 pinta 7:30 entero y también 8:00, aunque sean 10 min).
  function aGrilla(bloques) {
    const g = new Array(DIAS * BLOQUES).fill(0);
    const ocupa = new Array(DIAS * BLOQUES).fill(0);   // cuántos minutos tiene el que ganó
    bloques.forEach(x => {
      for (let i = 0; i < BLOQUES; i++) {
        const c0 = INICIO + i * 30, c1 = c0 + 30;
        const m = Math.min(c1, x.b) - Math.max(c0, x.a);   // minutos en común
        const k = x.d * BLOQUES + i;
        if (m > 0 && m > ocupa[k]) { g[k] = x.v; ocupa[k] = m; }
      }
    });
    return g;
  }

  // Lo que llega en el link (b) → tramos limpios. Lo que no tiene sentido se descarta
  // (nunca confiar en datos que vienen de afuera, aunque los mande nuestro bot).
  function desdeB(b, cantEscuelas) {
    if (!Array.isArray(b)) return null;
    const t = [];
    b.forEach(f => {
      if (!Array.isArray(f) || f.length !== 4 || !f.every(Number.isInteger)) return;
      const [d, a, fin, v] = f;
      if (d < 0 || d >= DIAS || a < INICIO || fin > FIN || a >= fin) return;
      if (v !== 9 && (v < 1 || v > cantEscuelas)) return;
      t.push({ d, a, b: fin, v });
    });
    return ordenar(t);
  }

  // Tramos → lo que se manda al bot.
  function aB(bloques) {
    return ordenar(bloques).map(x => [x.d, x.a, x.b, x.v]);
  }

  // Después de pintar: los días que se tocaron se rehacen desde la grilla (quedan de media
  // hora); los otros conservan sus minutos exactos. Es la misma regla "día por día" que
  // usa tiza cuando le llega solo la grilla (mantener_dias_exactos, Fase 8b).
  function rehacerDias(bloques, g, diasTocados) {
    const toc = new Set(diasTocados);
    const quedan = bloques.filter(x => !toc.has(x.d));
    const nuevos = desdeGrilla(g).filter(x => toc.has(x.d));
    return ordenar(quedan.concat(nuevos));
  }

  // Al quitar la escuela número k (1..8): sus tramos se van y las de abajo suben un lugar
  // (la 3 pasa a ser la 2), igual que hace la grilla vieja.
  function quitarEscuela(bloques, k) {
    return bloques.filter(x => x.v !== k).map(x => (x.v > k && x.v !== 9 ? Object.assign({}, x, { v: x.v - 1 }) : x));
  }

  // Revisa la semana como lo hace tiza (validar_semana): de 7 a 23, de a 5 minutos,
  // que termine después de empezar y que no se pise con otro del mismo día.
  // Devuelve una lista de textos; vacía = todo bien.
  const NOMBRE = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  function revisar(bloques) {
    const prob = [];
    const t = ordenar(bloques);
    t.forEach(x => {
      const txt = `${NOMBRE[x.d]} ${hm(x.a)}–${hm(x.b)}`;
      if (x.a % PASO || x.b % PASO) prob.push(`${txt}: las horas van de a ${PASO} minutos.`);
      if (x.a < INICIO || x.b > FIN) prob.push(`${txt}: tiene que estar entre las 07:00 y las 23:00.`);
      if (x.b <= x.a) prob.push(`${txt}: termina antes de empezar.`);
    });
    for (let k = 1; k < t.length; k++) {
      const p = t[k - 1], x = t[k];
      if (p.d === x.d && x.a < p.b)
        prob.push(`${NOMBRE[x.d]} ${hm(x.a)}–${hm(x.b)} se pisa con ${hm(p.a)}–${hm(p.b)}.`);
    }
    return prob;
  }

  // Minutos de la semana (para "X módulos por semana"; 1 módulo = 1 hora = 60 min).
  function minutosTotales(bloques) { return bloques.reduce((s, x) => s + (x.b - x.a), 0); }

  const H5 = { INICIO, FIN, PASO, BLOQUES, DIAS, hm, ordenar, desdeGrilla, aGrilla, desdeB, aB,
    rehacerDias, quitarEscuela, revisar, minutosTotales };
  if (typeof module !== 'undefined' && module.exports) module.exports = H5;   // en node (pruebas)
  else raiz.H5 = H5;                                                         // en la página
})(this);
