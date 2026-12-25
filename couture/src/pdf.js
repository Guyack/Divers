// Générateur PDF minimal : traits et textes, cotes en cm depuis le coin haut gauche.
const PT = 72 / 2.54;
const n = (v) => String(+v.toFixed(3));
const latin = (s) => s.replace(/[\u202f\u00a0]/g, ' ').replace(/’/g, "'").replace(/[^\x20-\xff]/g, '?').replace(/[\\()]/g, '\\$&');

export function creerPdf() {
  const pages = [];
  return {
    page(l, h) {
      const o = [], X = (x) => n(x * PT), Y = (y) => n((h - y) * PT);
      const page = {
        ligne(pts, { epaisseur = 0.03, tirets, ferme, gris = 0, couleur } = {}) {
          o.push(`${n(epaisseur * PT)} w ${couleur ? `${couleur.map(n).join(' ')} RG` : `${n(gris)} G`} [${(tirets ?? []).map((t) => n(t * PT)).join(' ')}] 0 d`);
          o.push(pts.map((p, i) => `${X(p[0])} ${Y(p[1])} ${i ? 'l' : 'm'}`).join(' ') + (ferme ? ' s' : ' S'));
        },
        texte(x, y, s, corps, angle = 0, couleur) { // corps : hauteur des capitales en cm
          const a = (angle * Math.PI) / 180, c = n(Math.cos(a)), t = Math.sin(a);
          o.push(`${couleur ? `q ${couleur.map(n).join(' ')} rg ` : ''}BT /F ${n(corps * PT * 1.4)} Tf ${c} ${n(t)} ${n(-t)} ${c} ${X(x)} ${Y(y)} Tm (${latin(s)}) Tj ET${couleur ? ' Q' : ''}`);
        },
        decoupe(x, y, a, b, dessin) {
          o.push(`q ${X(x)} ${Y(y + b)} ${n(a * PT)} ${n(b * PT)} re W n`);
          dessin();
          o.push('Q');
        },
      };
      pages.push({ l, h, o });
      return page;
    },
    octets() {
      const obj = ['<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>',
        `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + 2 * i} 0 R`).join(' ')}] >>`,
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
      pages.forEach((p, i) => {
        const flux = '1 J 1 j\n' + p.o.join('\n');
        obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(p.l * PT)} ${n(p.h * PT)}] /Resources << /Font << /F 3 0 R >> >> /Contents ${5 + 2 * i} 0 R >>`);
        obj.push(`<< /Length ${flux.length} >>\nstream\n${flux}\nendstream`);
      });
      let s = '%PDF-1.4\n';
      const pos = obj.map((o, i) => { const p = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
      const x = s.length;
      s += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n` + pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')
        + `trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
      return Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
    },
  };
}
