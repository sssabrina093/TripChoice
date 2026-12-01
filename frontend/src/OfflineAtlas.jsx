import React, { useEffect, useRef, useState } from 'react';
import countries from 'world-atlas/countries-110m.json';
import { feature } from 'topojson-client';
const project = ([lon, lat]) => [(lon + 180) * 2, 180 - Math.max(-90, Math.min(90, lat)) * 2];

function ringPath(ring) {
    let previous;
    return ring.map((point, i) => {
        let [x, y] = project(point);
        if (i) x += 720 * Math.round((previous - x) / 720);
        previous = x; return (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2);
    }).join('') + 'Z';
}
const labels = [['North Atlantic', -38, 30], ['South Atlantic', -28, -25], ['Pacific Ocean', -135, 1], ['Indian Ocean', 75, -22], ['Canada', -104, 57], ['United States', -100, 38], ['Mexico', -102, 24], ['Brazil', -52, -10], ['Argentina', -65, -40], ['Algeria', 3, 28], ['Nigeria', 8, 9], ['South Africa', 25, -30], ['France', 2, 47], ['Russia', 95, 58], ['China', 104, 35], ['India', 79, 22], ['Japan', 139, 37], ['Australia', 134, -25]];
const shapes = feature(countries, countries.objects.countries).features.map(f => {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    return { name: f.properties.name, d: polys.map(poly => poly.map(ringPath).join('')).join('') };
});
export default function OfflineAtlas({ lat, lon, zoom, pin }) {
    const host = useRef(null), drag = useRef(null), [view, set] = useState({ x: 360, y: 180, k: 1 });
    useEffect(() => { const [x, y] = project([lon, lat]); set({ x, y, k: zoom > 4 ? 3 : 1 }); }, [lon, lat, zoom]);
    useEffect(() => { const el = host.current; function wheel(e) { e.preventDefault(); const b = el.getBoundingClientRect(), dx = (e.clientX - b.left - b.width / 2) * 720 / b.width, dy = (e.clientY - b.top - b.height / 2) * 720 / b.width; set(v => { const k = Math.max(.8, Math.min(16, v.k * Math.exp(-e.deltaY * .002))); return { k, x: v.x + dx * (1 / v.k - 1 / k), y: v.y + dy * (1 / v.k - 1 / k) } }) } el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel) }, []);
    const [px, py] = project([lon, lat]); return <div className="offlineAtlas"><svg ref={host} role="img" aria-label="Offline world map" viewBox="0 0 720 360" preserveAspectRatio="xMidYMid slice" onPointerDown={e => { drag.current = [e.clientX, e.clientY]; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerUp={() => drag.current = null} onPointerCancel={() => drag.current = null} onPointerMove={e => { if (!drag.current) return; const [x, y] = drag.current; drag.current = [e.clientX, e.clientY]; const dx = e.clientX - x, dy = e.clientY - y, unit = 1 / Math.max(host.current.clientWidth / 720, host.current.clientHeight / 360); set(v => ({ ...v, x: v.x - dx * unit / v.k, y: Math.max(0, Math.min(360, v.y - dy * unit / v.k)) })) }}>
        <g transform={`translate(360 180) scale(${view.k}) translate(${-((view.x % 720 + 720) % 720)} ${-view.y})`}>{[-720, 0, 720].map(offset => <g key={offset} transform={`translate(${offset} 0)`}>{shapes.map(s => <path key={s.name} d={s.d} fill="#f1ecd9" stroke="#b4aa96" strokeWidth=".45" fillRule="evenodd"><title>{s.name}</title></path>)}{labels.map(([name, lng, latitude]) => { const [x, y] = project([lng, latitude]); return <text key={name} x={x} y={y} textAnchor="middle" pointerEvents="none" fontSize={6 / view.k} fill="#43576a" stroke="#ffffffb0" strokeWidth={1.5 / view.k} paintOrder="stroke">{name}</text> })}{pin && <circle cx={px} cy={py} r={4 / view.k} fill="#dc573d" />}</g>)}</g></svg><div className="offlineZoom">{[2, .5].map(n => <button key={n} aria-label={n > 1 ? 'Zoom in' : 'Zoom out'} onClick={() => set(v => ({ ...v, k: Math.max(.8, Math.min(16, v.k * n)) }))}>{n > 1 ? '+' : '−'}</button>)}</div><small>Offline world map · Natural Earth</small></div>
}