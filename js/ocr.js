/* Receipt photo OCR via Tesseract.js (ES module). Network engine URL and SRI unchanged. */
import { $ } from './util.js';
import { parseText } from './parse.js';
import { phDecode } from './photos.js';

export function createOcr(D) {
  const { X, toast, render, newDraft, mx } = D;
  const TESS_SRI = 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F';
  function loadScript(src) { return new Promise((res, rej) => { if (window.Tesseract) return res(); const s = document.createElement('script'); s.src = src; s.crossOrigin = 'anonymous'; if (TESS_SRI) s.integrity = TESS_SRI; s.onload = res; s.onerror = () => rej(new Error('load')); document.head.appendChild(s); }); }
  async function prepImage(file) {
    const bmp = await phDecode(file); const sc = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)); const w = Math.round(bmp.width * sc), h = Math.round(bmp.height * sc);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d'); cx.drawImage(bmp, 0, 0, w, h);
    const id = cx.getImageData(0, 0, w, h), a = id.data; for (let i = 0; i < a.length; i += 4) { let g = a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11; g = Math.max(0, Math.min(255, (g - 128) * 1.4 + 128)); a[i] = a[i + 1] = a[i + 2] = g; } cx.putImageData(id, 0, 0);
    return new Promise(r => cv.toBlob(r, 'image/png'));
  }
  async function runOcr(file) {
    const st = $('#mx-st'); const t0 = Date.now(); const say = t => { mx.st = t; const s2 = $('#mx-st'); if (s2) s2.textContent = t; };
    if (!navigator.onLine) { say(X('مفيش إنترنت: القراءة بالكاميرا مش هتشتغل. استخدم لصق الأصناف أو JSON.', 'No internet: camera reading cannot run. Use paste or JSON instead.')); return; }
    try {
      say(X('بنحمّل محرك القراءة…', 'Loading the reading engine…')); await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
      say(X('بنجهّز الصورة…', 'Preparing the image…')); const blob = await prepImage(file);
      const res = await window.Tesseract.recognize(blob, 'ara+eng', { logger: m => { if (m.status) say((m.status === 'recognizing text' ? X('بنقرأ النص ', 'Reading text ') : X('تحميل: ', 'Loading: ') + m.status + ' ') + Math.round((m.progress || 0) * 100) + '%'); } });
      const text = (res && res.data && res.data.text) || ''; mx.pasteTxt = text; const r = parseText(text);
      say(X('خلصت القراءة في ', 'Done in ') + Math.round((Date.now() - t0) / 1000) + X(' ثانية. لقينا ', ' s. Found ') + r.items.length + X(' صنف، راجعهم تحت.', ' items, review them below.'));
      if (!r.items.length) { toast(X('مقدرتش أطلّع أصناف واضحة، عدّل النص في الخانة وحلّله', 'No clear items found. Edit the text and parse it again.')); mx.tab = 'scan'; render(); return; }
      newDraft(r, 'ocr');
    } catch (err) { say(X('فشلت القراءة (غالباً النت أو تحميل المحرك). استخدم لصق الأصناف أو JSON.', 'Reading failed (probably the network or engine download). Use paste or JSON instead.')); }
  }
  return { runOcr };
}
