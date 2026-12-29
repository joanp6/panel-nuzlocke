// Panel del Nuzlocke: recibe las partidas de la caja negra y guarda las 3 últimas de cada jugador.
import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { leerPartida } from './partida.mjs';
import { pagina } from './pagina.mjs';

const MAX_GUARDADOS = 3, MAX_BYTES = 200 * 1024, MIN_CLAVE = 16;
const DATOS = process.env.DATOS ?? './guardados';
const PUERTO = Number(process.env.PORT ?? 3000);
const CLAVE_WEB = process.env.CLAVE_WEB ?? '';

// JUGADOR_1 = nombre y CLAVE_1 = su clave de subida; igual con 2, 3...
const jugadores = [];
for (let i = 1; process.env[`JUGADOR_${i}`]; i++) jugadores.push({ id: String(i), nombre: process.env[`JUGADOR_${i}`], clave: process.env[`CLAVE_${i}`] ?? '' });
const claves = [CLAVE_WEB, ...jugadores.map((j) => j.clave)];
if (!jugadores.length || claves.some((c) => c.length < MIN_CLAVE) || new Set(claves).size !== claves.length) {
  console.error(`Faltan jugadores o claves. Cada clave debe ser distinta y tener al menos ${MIN_CLAVE} caracteres.`);
  process.exit(1);
}

const huella = (x) => createHash('sha256').update(x).digest();
const igual = (a, b) => timingSafeEqual(huella(a), huella(b));
const carpeta = (id) => join(DATOS, id);
const indice = (id) => join(carpeta(id), 'indice.json');
const leer = (id) => { try { return JSON.parse(readFileSync(indice(id), 'utf8')); } catch { return { contador: -1, segundos: 0, guardados: [] }; } };

function guardar(jugador, datos, fecha) {
  const partida = leerPartida(datos);
  const estado = leer(jugador.id);
  const sha = huella(datos).toString('hex');
  if (estado.guardados[0]?.sha === sha) return 'repetido';
  // El juego suma 1 a su contador en cada guardado: si no avanza, se ha restaurado o editado el archivo.
  const aviso = partida.contador < estado.contador ? 'Es una partida anterior a la última recibida: se ha restaurado una copia o se ha empezado de nuevo.'
    : partida.contador === estado.contador ? 'Ha cambiado sin guardar desde el juego: puede estar editada.'
    : partida.segundos < estado.segundos ? 'Tiene menos tiempo de juego que la anterior.' : null;
  const clave = `${Date.now()}`;
  mkdirSync(carpeta(jugador.id), { recursive: true });
  writeFileSync(join(carpeta(jugador.id), `${clave}.sav`), datos);
  const todos = [{ clave, fecha, sha, aviso, partida }, ...estado.guardados];
  const nuevo = { contador: partida.contador, segundos: partida.segundos, guardados: todos.slice(0, MAX_GUARDADOS) };
  writeFileSync(`${indice(jugador.id)}.tmp`, JSON.stringify(nuevo));
  renameSync(`${indice(jugador.id)}.tmp`, indice(jugador.id));
  for (const g of todos.slice(MAX_GUARDADOS)) rmSync(join(carpeta(jugador.id), `${g.clave}.sav`), { force: true });
  return aviso ? 'aviso' : 'guardado';
}

function recibir(req) {
  return new Promise((ok, mal) => {
    const trozos = []; let n = 0;
    req.on('data', (t) => { n += t.length; if (n > MAX_BYTES) { mal(Object.assign(new Error('Archivo demasiado grande.'), { codigo: 413 })); req.destroy(); } else trozos.push(t); });
    req.on('end', () => ok(Buffer.concat(trozos)));
    req.on('error', mal);
  });
}

const cabeceras = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'" };
const responder = (res, codigo, tipo, cuerpo, extra = {}) => res.writeHead(codigo, { ...cabeceras, 'Content-Type': tipo, ...extra }).end(cuerpo);
const json = (res, codigo, x) => responder(res, codigo, 'application/json; charset=utf-8', JSON.stringify(x));

// Freno a quien pruebe claves: 20 fallos por dirección cada 10 minutos.
const fallos = new Map();
setInterval(() => fallos.clear(), 600_000).unref();
const origen = (req) => (req.headers['x-forwarded-for'] ?? '').split(',').pop().trim() || req.socket.remoteAddress;

createServer(async (req, res) => {
  try {
    const ruta = new URL(req.url, 'http://x').pathname;
    if (ruta === '/salud') return json(res, 200, { ok: true });
    const ip = origen(req);
    if ((fallos.get(ip) ?? 0) >= 20) return json(res, 429, { error: 'Demasiados intentos. Espera 10 minutos.' });
    const [esquema, credencial = ''] = (req.headers.authorization ?? '').split(' ');

    if (ruta === '/api/guardado' && req.method === 'POST') {
      const jugador = esquema === 'Bearer' && jugadores.find((j) => igual(j.clave, credencial));
      if (!jugador) { fallos.set(ip, (fallos.get(ip) ?? 0) + 1); return json(res, 401, { error: 'Clave incorrecta.' }); }
      const datos = await recibir(req);
      const ahora = Math.floor(Date.now() / 1000), dicha = Number(req.headers['x-fecha']);
      const fecha = dicha > ahora - 30 * 86400 && dicha <= ahora + 60 ? dicha : ahora;
      try { return json(res, 200, { resultado: guardar(jugador, datos, fecha) }); }
      catch (e) { if (e.code) throw e; return json(res, 422, { error: e.message }); }
    }

    const dada = esquema === 'Basic' ? Buffer.from(credencial, 'base64').toString().split(':').slice(1).join(':') : '';
    if (!igual(dada, CLAVE_WEB)) {
      if (dada) fallos.set(ip, (fallos.get(ip) ?? 0) + 1);
      return responder(res, 401, 'text/plain; charset=utf-8', 'Hace falta la clave del grupo.', { 'WWW-Authenticate': 'Basic realm="Nuzlocke", charset="UTF-8"' });
    }
    if (req.method !== 'GET') return json(res, 405, { error: 'Método no permitido.' });
    if (ruta === '/') return responder(res, 200, 'text/html; charset=utf-8', pagina(jugadores.map((j) => ({ id: j.id, nombre: j.nombre, guardados: leer(j.id).guardados }))));
    const [, id, clave] = ruta.match(/^\/partida\/(\d+)\/(\d+)\.sav$/) ?? [];
    const jugador = jugadores.find((j) => j.id === id);
    if (jugador && leer(id).guardados.some((g) => g.clave === clave)) {
      return responder(res, 200, 'application/octet-stream', readFileSync(join(carpeta(id), `${clave}.sav`)), { 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(`${jugador.nombre}-${clave}.sav`)}` });
    }
    return json(res, 404, { error: 'No existe.' });
  } catch (e) {
    console.error(e.message);
    if (!res.headersSent && !res.destroyed) json(res, e.codigo ?? 500, { error: e.codigo ? e.message : 'Error interno.' });
  }
}).listen(PUERTO, () => console.log(`Panel en el puerto ${PUERTO} para ${jugadores.map((j) => j.nombre).join(', ')}`));
