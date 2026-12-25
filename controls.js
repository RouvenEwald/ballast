'use strict';
/* Linker Daumen schiebt nach links und rechts (rollt um das Rohr), rechts liegen vier Knöpfe. Dazu Tastatur für den PC. */
const GEFUEHL = { sanft: 92, normal: 66, direkt: 46 };   /* Weg in Pixeln bis zum vollen Ausschlag */

class Lenkung {
  constructor(el) {
    this.el = el; this.w = GEFUEHL.normal; this.id = null; this.x0 = this.x = 0; this.key = {}; this.an = false; this.ro = this.mi = false;
    const z = el.lenk, kn = el.knopf = el.lenk.querySelector('i');
    const setz = () => { const d = this.id == null ? 0 : clamp(this.x - this.x0, -this.w, this.w); kn.style.transform = `translateX(${d}px)`; };
    z.addEventListener('pointerdown', e => { if (this.id != null) return; e.preventDefault(); this.id = e.pointerId; this.x0 = this.x = e.clientX; try { z.setPointerCapture(e.pointerId); } catch (_) {} z.classList.add('an'); z.style.setProperty('--x', e.clientX - z.getBoundingClientRect().left + 'px'); z.style.setProperty('--y', e.clientY - z.getBoundingClientRect().top + 'px'); setz(); });
    z.addEventListener('pointermove', e => { if (e.pointerId !== this.id) return; this.x = e.clientX; const u = this.x - this.x0; if (Math.abs(u) > this.w * 1.15) this.x0 = this.x - Math.sign(u) * this.w * 1.15; setz(); });
    const los = e => { if (e.pointerId !== this.id) return; this.id = null; z.classList.remove('an'); setz(); }; z.addEventListener('pointerup', los); z.addEventListener('pointercancel', los);
    this.halt = {}; for (const [k, b] of [['la', el.laser], ['br', el.bremse]]) { const p = new Set(), ab = e => { p.delete(e.pointerId); this.halt[k] = p.size > 0; b.classList.toggle('an', this.halt[k]); }; b.addEventListener('pointerdown', e => { e.preventDefault(); p.add(e.pointerId); try { b.setPointerCapture(e.pointerId); } catch (_) {} this.halt[k] = true; b.classList.add('an'); }); b.addEventListener('pointerup', ab); b.addEventListener('pointercancel', ab); }
    el.rakete.addEventListener('pointerdown', e => { e.preventDefault(); this.ro = true; }); el.mine.addEventListener('pointerdown', e => { e.preventDefault(); this.mi = true; });
    for (const b of [z, el.laser, el.bremse, el.rakete, el.mine]) for (const t of ['touchstart', 'touchmove', 'contextmenu', 'dblclick']) b.addEventListener(t, e => e.preventDefault(), { passive: false });
    addEventListener('keydown', e => { if (!this.an || e.repeat) { if (this.an && /^(Arrow|Space)/.test(e.code)) e.preventDefault(); return; } this.key[e.code] = true; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.code === 'KeyM' || e.code === 'AltLeft' || e.code === 'KeyE') this.ro = true; if (e.code === 'KeyN' || e.code === 'KeyQ') this.mi = true; });
    addEventListener('keyup', e => { delete this.key[e.code]; }); addEventListener('blur', () => { this.key = {}; });
  }
  start() { this.an = true; this.ro = this.mi = false; this.key = {}; } stop() { this.an = false; }
  lies(ein) {
    const k = this.key; let x = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0);
    if (this.id != null) { const u = (this.x - this.x0) / this.w, a = Math.abs(u); x = a < 0.07 ? 0 : Math.sign(u) * Math.pow(Math.min(1, (a - 0.07) / 0.93), 1.25); }
    ein.x = x; ein.br = !!(this.halt.br || k.ArrowDown || k.KeyS); ein.la = !!(this.halt.la || k.Space || k.ShiftLeft || k.ShiftRight); if (this.ro) { ein.ro = true; this.ro = false; } if (this.mi) { ein.mi = true; this.mi = false; }
  }
}
