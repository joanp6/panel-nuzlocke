// Lee una partida (.sav) de Pokémon Quetzal 0.9.x. Solo lectura.
// Formato según la documentación pública de savDex (github.com/LirouVictor/quetzal_pkhex).
import { readFileSync } from 'node:fs';

const SECTOR = 0x1000, FIRMA = 0x08012025, TAMANO = 0x20000;
const tabla = (f) => { try { return JSON.parse(readFileSync(new URL(`./datos/${f}`, import.meta.url))); } catch { return {}; } };
const ESPECIES = tabla('especies.json'), MOVIMIENTOS = tabla('movimientos.json');

function texto(b, ini, largo) {
  const raros = { 0x00: ' ', 0x01: 'À', 0x02: 'Á', 0x05: 'È', 0x06: 'É', 0x0D: 'Ò', 0x0E: 'Ó', 0x12: 'Ú', 0x14: 'Ñ', 0x16: 'à', 0x17: 'á', 0x19: 'ç', 0x1A: 'è', 0x1B: 'é', 0x22: 'ò', 0x23: 'ó', 0x27: 'ú', 0x29: 'ñ', 0x2D: '&', 0x51: '¿', 0x52: '¡', 0x5A: 'Í', 0x6F: 'í', 0xAB: '!', 0xAC: '?', 0xAD: '.', 0xAE: '-', 0xB4: '’', 0xB5: '♂', 0xB6: '♀', 0xB8: ',', 0xBA: '/' };
  let s = '';
  for (let i = 0; i < largo; i++) {
    const c = b[ini + i];
    if (c === 0xFF) break;
    if (c >= 0xBB && c <= 0xD4) s += String.fromCharCode(65 + c - 0xBB);
    else if (c >= 0xD5 && c <= 0xEE) s += String.fromCharCode(97 + c - 0xD5);
    else if (c >= 0xA1 && c <= 0xAA) s += c - 0xA1;
    else s += raros[c] ?? '?';
  }
  return s.trim();
}

const bits = (b, ini, n) => { let v = 0; for (let i = 0; i < n; i++) if (b[(ini + i) >> 3] >> ((ini + i) & 7) & 1) v += 2 ** i; return v; };
const cuenta = (b, ini, n) => { let c = 0; for (let i = 0; i < n; i++) c += bits(b, ini + i, 1); return c; };
const especie = (id) => ESPECIES[id]?.[0] ?? `Especie n.º ${id}`;
const tipos = (id) => ESPECIES[id]?.[1] ?? [];

function nivel(exp) { // Quetzal usa la misma curva (Medium Slow) para todas las especies
  let n = 1;
  while (n < 100 && 1.2 * (n + 1) ** 3 - 15 * (n + 1) ** 2 + 100 * (n + 1) - 140 <= exp) n++;
  return n;
}

function suma(v, o) {
  let s = 0;
  for (let i = 0; i < 0xFF4; i += 4) s = (s + v.getUint32(o + i, true)) >>> 0;
  return ((s >>> 16) + (s & 0xFFFF)) & 0xFFFF;
}

function ranuraActiva(v) {
  const validas = [0, 1].map((r) => {
    const sec = {}; let indice = -1, rota = false;
    for (let i = 0; i < 16; i++) {
      const o = (r * 16 + i) * SECTOR;
      if (v.getUint32(o + 0xFF8, true) !== FIRMA) continue;
      sec[v.getUint16(o + 0xFF4, true)] = o;
      indice = Math.max(indice, v.getUint32(o + 0xFFC, true));
      if (suma(v, o) !== v.getUint16(o + 0xFF6, true)) rota = true;
    }
    return { sec, indice, rota };
  }).filter((r) => [0, 1, 4, 14, 15].every((id) => r.sec[id] !== undefined));
  validas.sort((a, b) => a.rota - b.rota || b.indice - a.indice);
  return validas[0];
}

// El PC guarda cada Pokémon en 38, 31 o 21 bytes según el idioma: gana el que da más registros coherentes.
const FORMATOS = [{ t: 38, mote: 28, ps: true, cajas: 37 }, { t: 31, mote: 21, cajas: 45 }, { t: 21, cajas: 67 }];
function leerPC(b, sec) {
  const pc = Buffer.concat(Array.from({ length: 11 }, (_, i) => sec[i + 5]).filter((o) => o !== undefined).map((o) => b.subarray(o, o + 0xF80)));
  const lecturas = FORMATOS.map((f) => {
    const lista = []; let puntos = 0;
    for (let i = 0; i < f.cajas * 30; i++) {
      const r = pc.subarray(0x461 + i * f.t, 0x461 + (i + 1) * f.t);
      if (r.length < f.t || !r.some((x) => x)) continue;
      const id = bits(r, 0, 11), exp = bits(r, 21, 17) * 10;
      const movs = [48, 58, 68, 78].map((k) => bits(r, k, 10));
      const bien = id > 0 && id <= 1528 && exp <= 1059860 && movs.every((m) => m <= 848) && movs[0] > 0 && bits(r, 161, 5) <= 24 && bits(r, 166, 2) <= 2;
      puntos += bien ? 1 : -1;
      if (bien) lista.push({ caja: Math.floor(i / 30) + 1, especie: especie(id), mote: f.mote ? texto(r, f.mote, 10) : '', nivel: nivel(exp), brilla: !!bits(r, 44, 1), ps: f.ps ? bits(r, 168, 16) : null });
    }
    return { lista, puntos };
  });
  return lecturas.reduce((a, x) => (x.puntos > a.puntos ? x : a)).lista;
}

export function leerPartida(datos) {
  const b = Buffer.from(datos);
  if (b.length < TAMANO) throw new Error('El archivo es demasiado pequeño para ser una partida de Quetzal.');
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const act = ranuraActiva(v);
  if (!act) throw new Error('No parece una partida de Quetzal.');
  const [s0, s1, s4] = [act.sec[0], act.sec[1], act.sec[4]];
  const conRegiones = b.toString('latin1', s4 + 0xA8, s4 + 0xAB) === 'REG';
  const mapa = b[s1 + 0x474];
  const equipo = [];
  for (let i = 0; i < Math.min(b[s1 + 0x6A4], 6); i++) {
    const r = s1 + 0x6A8 + i * 0x68, id = v.getUint16(r + 0x28, true);
    equipo.push({
      especie: especie(id), tipos: tipos(id), mote: texto(b, r + 8, 10), nivel: b[r + 0x58], brilla: !!(b[r + 0x13] & 8),
      ps: v.getUint16(r + 0x23, true), psMax: v.getUint16(r + 0x5A, true),
      movimientos: [0, 1, 2, 3].map((k) => v.getUint16(r + 0x34 + 2 * k, true)).filter(Boolean).map((m) => MOVIMIENTOS[m] ?? `Mov. n.º ${m}`),
    });
  }
  return {
    entrenador: texto(b, s0, 7),
    segundos: v.getUint16(s0 + 0x10, true) * 3600 + b[s0 + 0x14] * 60 + b[s0 + 0x15],
    dinero: (v.getUint32(s1 + 0x918, true) ^ v.getUint32(s0 + 0x2C, true)) >>> 0,
    region: conRegiones && mapa >= 36 && mapa <= 39 ? 'Kanto' : conRegiones && (mapa === 34 || mapa === 35) ? 'Johto' : 'Hoenn',
    medallas: {
      Kanto: conRegiones ? cuenta(b, (s4 + 0x2CC) * 8, 8) : 0,
      Johto: conRegiones ? cuenta(b, (s4 + 0xE2) * 8 + 2, 8) : 0,
      Hoenn: cuenta(b, (s1 + 0x14F) * 8 + 7, 8),
    },
    contador: act.indice,
    equipo,
    pc: leerPC(b, act.sec),
  };
}
