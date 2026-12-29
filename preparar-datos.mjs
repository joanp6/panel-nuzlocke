// Descarga los nombres de especies, tipos y movimientos. Se ejecuta al construir la imagen.
import { mkdirSync, writeFileSync } from 'node:fs';
const API = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
const QUETZAL = 'https://raw.githubusercontent.com/LirouVictor/quetzal_pkhex/388b15b0f6c18905345dc444297521a75508aa61/src/data/quetzal.json';
const baja = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} en ${u}`); return r.text(); };
const csv = async (f) => (await baja(API + f)).trim().split('\n').slice(1).map((l) => l.split(','));
const ES = '7', EN = '9';
const nombres = (filas) => { const m = {}; for (const [id, idioma, n] of filas) if (idioma === ES || (idioma === EN && !m[id])) m[id] = n; return m; };
const T = nombres(await csv('type_names.csv'));
const especies = {}, tiposDe = {};
for (const [p, t] of await csv('pokemon_types.csv')) (tiposDe[p] ??= []).push(T[t]);
const nEsp = nombres((await csv('pokemon_species_names.csv')));
for (let i = 1; i <= 898; i++) especies[i] = [nEsp[i], tiposDe[i] ?? []];
try { // A partir de la 899, Quetzal numera a su manera
  const q = JSON.parse(await baja(QUETZAL));
  for (const [id, e] of Object.entries(q.species)) especies[id] = [e[8] && !e[0].includes(e[8]) ? `${e[0]} (${e[8]})` : e[0], e[1].map((t) => T[t])];
} catch (e) { console.warn('Sin nombres propios de Quetzal; se verán como números:', e.message); }
mkdirSync('datos', { recursive: true });
writeFileSync('datos/especies.json', JSON.stringify(especies));
writeFileSync('datos/movimientos.json', JSON.stringify(nombres(await csv('move_names.csv'))));
console.log(`${Object.keys(especies).length} especies preparadas`);
