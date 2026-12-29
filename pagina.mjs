const ZONA = process.env.TZ || 'Europe/Madrid';
const e = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const COLOR = { Normal: '#8a8a78', Fuego: '#d9622b', Agua: '#3f78d8', Planta: '#4d9a3a', Eléctrico: '#b98900', Hielo: '#3a9a9a', Lucha: '#b3342d', Veneno: '#93408f', Tierra: '#a5802f', Volador: '#7a68c8', Psíquico: '#d43f70', Bicho: '#7d8a1c', Roca: '#8d7b30', Fantasma: '#64518a', Dragón: '#5a35d6', Siniestro: '#5d4a3d', Acero: '#6d6d8a', Hada: '#c2608a' };
const fecha = (s) => new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(s * 1000);
const tiempo = (s) => `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, '0')} min`;
const hace = (s) => { const m = Math.max(0, Math.floor(Date.now() / 60000 - s / 60)); return m < 1 ? 'ahora mismo' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.floor(m / 60)} h` : `hace ${Math.floor(m / 1440)} d`; };
const nombre = (p) => `${p.brilla ? '★ ' : ''}${e(p.especie)}${p.mote && p.mote.toLowerCase() !== p.especie.toLowerCase() ? ` <i>«${e(p.mote)}»</i>` : ''}`;

const pokemon = (p) => {
  const pct = p.psMax ? Math.min(100, Math.round((p.ps / p.psMax) * 100)) : 0;
  return `<li class="mon${p.ps ? '' : ' ko'}"><div class="fila"><b>${nombre(p)}</b><span>Nv. ${p.nivel}</span></div>
<div class="tipos">${p.tipos.map((t) => `<span style="background:${COLOR[t] ?? '#666'}">${e(t)}</span>`).join('')}</div>
<div class="barra"><i class="${pct > 50 ? '' : pct > 20 ? 'med' : 'baj'}" style="width:${pct}%"></i></div><small>${p.ps ? `${p.ps}/${p.psMax} PS` : 'Debilitado'}</small>
<p>${p.movimientos.map(e).join(' · ')}</p></li>`;
};

function tarjeta(j) {
  const g = j.guardados[0];
  if (!g) return `<section><header><h2>${e(j.nombre)}</h2></header><p class="vacio">Todavía no ha llegado ninguna partida suya. Aparecerá la próxima vez que guarde con JUGAR.bat.</p></section>`;
  const p = g.partida, cajas = Object.groupBy(p.pc, (x) => x.caja);
  return `<section><header><h2>${e(j.nombre)}</h2><span>Guardó ${hace(g.fecha)}</span></header>
${g.aviso ? `<p class="aviso">⚠️ ${e(g.aviso)}</p>` : ''}
${p.region !== 'Kanto' ? `<p class="aviso">⚠️ Está en ${p.region}, fuera de Kanto.</p>` : ''}
<dl><div><dt>Medallas de Kanto</dt><dd>${p.medallas.Kanto}<small>/8</small></dd></div><div><dt>Tiempo de juego</dt><dd>${tiempo(p.segundos)}</dd></div><div><dt>Dinero</dt><dd>${p.dinero.toLocaleString('es-ES')} ₽</dd></div><div><dt>En el PC</dt><dd>${p.pc.length}</dd></div></dl>
<h3>Equipo</h3><ul class="equipo">${p.equipo.map(pokemon).join('') || '<li class="vacio">Sin Pokémon todavía.</li>'}</ul>
${p.pc.length ? `<details><summary>Ver el PC (${p.pc.length})</summary>${Object.entries(cajas).map(([c, l]) => `<h4>Caja ${c}</h4><p class="pc">${l.map((x) => `<span>${nombre(x)} <small>Nv. ${x.nivel}</small></span>`).join('')}</p>`).join('')}</details>` : ''}
<h3>Últimos guardados</h3><ol>${j.guardados.map((x) => `<li><span>${x.aviso ? '⚠️ ' : ''}${fecha(x.fecha)}<small>${tiempo(x.partida.segundos)} · ${x.partida.medallas.Kanto} medallas</small></span><a href="/partida/${j.id}/${x.clave}.sav">Descargar</a></li>`).join('')}</ol></section>`;
}

export const pagina = (jugadores) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="60"><title>POKE27 · Nuzlocke</title><style>
:root{color-scheme:light dark;--f:#eef1ea;--t:#1d2a22;--s:#5a685f;--c:#fff;--l:#d3dacf;--a:#1f6b46;--av:#fff0c9;--avt:#5c4200}
@media(prefers-color-scheme:dark){:root{--f:#111813;--t:#e6ede7;--s:#9baa9f;--c:#1a231d;--l:#2d3a31;--a:#7fd3a4;--av:#3d3110;--avt:#ffe2a0}}
*{box-sizing:border-box;margin:0}body{background:var(--f);color:var(--t);font:16px/1.45 system-ui,sans-serif;padding:20px 16px 40px}
main,.cab{max-width:1240px;margin:auto}.cab{margin-bottom:18px}h1{font-size:1.6rem;letter-spacing:-.02em}.cab p,small,header span,dt{color:var(--s)}a{color:var(--a)}
main{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));align-items:start}
section{background:var(--c);border:1px solid var(--l);border-radius:14px;padding:18px;min-width:0}header{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}h2{font-size:1.3rem}h3{font-size:1rem;margin:20px 0 8px}h4{font-size:.9rem;margin:12px 0 6px}
.aviso{background:var(--av);color:var(--avt);padding:9px 12px;border-radius:9px;margin-top:10px;font-size:.93rem}.vacio{color:var(--s);margin-top:10px}
dl{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px}dt{font-size:.85rem}dd{font-size:1.25rem;font-weight:650;font-variant-numeric:tabular-nums}
ul,ol{list-style:none;padding:0}.equipo{display:grid;gap:8px}.mon{border:1px solid var(--l);border-radius:10px;padding:10px 12px}.mon p{font-size:.87rem;color:var(--s);margin-top:4px}.ko{opacity:.65}.ko b{text-decoration:line-through}.fila{display:flex;justify-content:space-between;gap:8px}.fila span{white-space:nowrap}
.tipos{display:flex;gap:5px;margin:5px 0 7px}.tipos span{color:#fff;font-size:.75rem;font-weight:600;padding:1px 8px;border-radius:9px}.barra{height:6px;border-radius:3px;background:var(--l);overflow:hidden}.barra i{display:block;height:100%;background:#3f9d5f}.barra .med{background:#d39b1d}.barra .baj{background:#cf4336}
summary{cursor:pointer;margin-top:14px;color:var(--a);min-height:32px}.pc{display:flex;flex-wrap:wrap;gap:6px}.pc span{border:1px solid var(--l);border-radius:8px;padding:2px 8px;font-size:.88rem}
ol li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 0;border-top:1px solid var(--l)}ol small{display:block}ol a{padding:8px 0}
</style></head><body><div class="cab"><h1>POKE27</h1><p>Cada partida, tal como estaba en su último guardado. Para más detalle, descarga el archivo y ábrelo en <a href="https://savdex.pages.dev/" rel="noreferrer">savDex</a>.</p></div><main>${jugadores.map(tarjeta).join('')}</main></body></html>`;
