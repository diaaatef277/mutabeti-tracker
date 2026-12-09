/* PIN screen-lock UI: lock screen, settings box, idle timers (ES module). localStorage keys unchanged. */
import { KEY, $ } from './util.js';
import { PINK, hex, hashPin, verifyPin, migratePin, pinRec } from './lock.js';
import { mountLock, unmountLock } from './lock-react.js';

export function createLockUI(D) {
  const { X, toast, render } = D;
  let lockedAt = 0, fails = (() => { try { return Math.min(4, Math.max(0, parseInt(localStorage.getItem(PINK + '_f'), 10) || 0)); } catch (e) { return 0; } })(); let blockUntil = (() => { try { return +localStorage.getItem(PINK + '_bu') || 0; } catch (e) { return 0; } })();
  function eraseConfirm(lockEl, onYes) {
    if (lockEl.querySelector('#lockdlg')) return;
    const box = document.createElement('div'); box.id = 'lockdlg'; box.className = 'lockdlg';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.innerHTML = `<div class="lockdlg-b"><h3>⚠️ ${X('تأكيد', 'Confirm')}</h3><p>${X('لو نسيت الرقم الحل الوحيد إنك تمسح كل بيانات التطبيق من الجهاز ده (وتستورد نسخة احتياطية بعدها). تمسح؟', 'If you forgot the PIN the only way in is to erase all app data on this device (then import a backup). Erase?')}</p><div class="big-btns"><button class="btn bad" id="lockdlg-y">${X('امسح البيانات', 'Erase data')}</button><button class="btn" id="lockdlg-n">${X('إلغاء', 'Cancel')}</button></div></div>`;
    lockEl.appendChild(box);
    const y = box.querySelector('#lockdlg-y'), n = box.querySelector('#lockdlg-n');
    if (y) { y.onclick = () => { box.remove(); onYes(); }; try { y.focus(); } catch (e) { } }
    if (n) n.onclick = () => box.remove();
  }
  function showLock() {
    if (document.getElementById('lock')) return; document.body.classList.add('locked');
    const d = document.createElement('div'); d.id = 'lock';
    const lockModel = { title: X('التطبيق مقفول', 'App locked'), ph: X('اكتب الرقم السري', 'Enter your PIN'), unlock: X('فتح', 'Unlock'), forgot: X('نسيت الرقم؟', 'Forgot PIN?') };
    if (window.React && window.ReactDOM && window.htm) mountLock(d, lockModel); else d.innerHTML = `<div class="lockbox"><div style="font-size:42px">🔒</div><h2>${X('التطبيق مقفول', 'App locked')}</h2><input id="lockin" type="password" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="${X('اكتب الرقم السري', 'Enter your PIN')}"><div id="lockmsg" class="muted" style="min-height:20px"></div><button class="btn pri" id="lockgo">${X('فتح', 'Unlock')}</button><p><button class="btn sm" id="lockforgot">${X('نسيت الرقم؟', 'Forgot PIN?')}</button></p></div>`;
    document.body.appendChild(d); const inp = d.querySelector('#lockin'); setTimeout(() => inp.focus(), 50);
    const go = async () => { const m = d.querySelector('#lockmsg'); if (Date.now() < blockUntil) { m.textContent = X('استنى شوية وحاول تاني', 'Wait a moment and retry'); return; } const r = pinRec(); if (!r) { unmountLock(); d.remove(); document.body.classList.remove('locked'); return; } let verified = false; try { const v = await verifyPin(inp.value, r); verified = v.ok; if (verified && v.legacy) await migratePin(r, inp.value); } catch (err) { m.textContent = X('القفل الآمن غير متاح في هذا المتصفح. افتح التطبيق عبر HTTPS أو متصفح حديث.', 'Secure PIN support is unavailable. Open the app over HTTPS in a modern browser.'); return; } if (verified) { fails = 0; try { localStorage.removeItem(PINK + '_f'); } catch (e) { } unmountLock(); d.remove(); document.body.classList.remove('locked'); pinTouch(); pinScheduleLock(); } else { fails++; try { localStorage.setItem(PINK + '_f', String(fails)); } catch (e) { } inp.value = ''; m.textContent = X('الرقم غلط', 'Wrong PIN'); if (fails >= 5) { blockUntil = Date.now() + 30000; try { localStorage.setItem(PINK + '_bu', String(blockUntil)); localStorage.removeItem(PINK + '_f'); } catch (e) { } fails = 0; m.textContent = X('محاولات كتير، استنى ٣٠ ثانية', 'Too many tries, wait 30 seconds'); } } };
    d.querySelector('#lockgo').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
    d.querySelector('#lockforgot').onclick = () => eraseConfirm(d, () => { try { localStorage.removeItem(PINK); localStorage.removeItem(KEY); localStorage.removeItem(KEY + '_sbmeta'); } catch (e) { } location.reload(); });
  }
  function lockSettingsBox() {
    const has = !!pinRec();
    return `<h2>🔒 ${X('قفل التطبيق', 'App lock')}</h2><div class="box"><p class="pinlab"><b>${X('قفل شاشة، مش تشفير', 'Screen lock, not encryption')}</b></p><p class="muted">${X('رقم سري بيتطلب عند فتح التطبيق، وبعد ما تسيبه ٥ دقايق أو أكتر. القفل بيمنع حد يفتح التطبيق من غير الرقم، بس مش بيشفّر البيانات: البيانات محفوظة في المتصفح، وأي حد بيدخل على جهازك ويستخدم أدوات المتصفح يقدر يوصلها من غير الرقم. قفل شاشة الموبايل نفسه هو الحماية الأقوى. ولو نسيت الرقم، لازم تمسح البيانات.', "A PIN is asked for when the app opens, and again after you have been away for 5 minutes or more. The lock stops someone opening the app without the PIN, but it does not encrypt the data: the data is kept in the browser, and anyone who gets into your device and uses the browser's developer tools can read it without the PIN. Your phone's own screen lock is the stronger protection. If you forget the PIN, the data has to be erased.")}</p>
    <div class="fld"><label>${has ? X('رقم جديد (٤ إلى ١٢ رقم)', 'New PIN (4 to 12 digits)') : X('الرقم السري (٤ إلى ١٢ رقم)', 'PIN (4 to 12 digits)')}</label><input id="pin1" type="password" inputmode="numeric" maxlength="12" autocomplete="off"></div>
    <div class="fld"><label>${X('أكّد الرقم', 'Confirm PIN')}</label><input id="pin2" type="password" inputmode="numeric" maxlength="12" autocomplete="off"></div>
    ${has ? `<div class="fld"><label>${X('الرقم الحالي', 'Current PIN')}</label><input id="pin0" type="password" inputmode="numeric" maxlength="12" autocomplete="off"></div>` : ''}
    <p class="muted pinhint">${X('٦ أرقام أو أكتر أأمن من ٤. القفل بيبطّأ المحاولات على التطبيق، لكنه مش حماية من التخمين لو حد أخد نسخة من بيانات المتصفح.', "Six digits or more is safer than four. The lock slows attempts inside the app, but it is not protection against guessing if someone copies the browser's data.")}</p>
    <div class="big-btns"><button class="btn pri" data-mx="pinset">${has ? X('تغيير الرقم', 'Change PIN') : X('تفعيل القفل', 'Turn on lock')}</button>${has ? `<button class="btn bad" data-mx="pinoff">${X('إلغاء القفل', 'Turn off lock')}</button>` : ''}</div></div>`;
  }
  async function pinSet() {
    const r = pinRec(), p1 = $('#pin1').value, p2 = $('#pin2').value;
    if (r) { let v; try { v = await verifyPin(($('#pin0') || {}).value || '', r); } catch (e) { toast(X('التشفير الآمن غير متاح في هذا المتصفح', 'Secure crypto is unavailable in this browser')); return; } if (!v.ok) { toast(X('الرقم الحالي غلط', 'Current PIN is wrong')); return; } }
    if (!/^\d{4,12}$/.test(p1)) { toast(X('الرقم لازم يكون ٤ لـ ١٢ رقم', 'PIN must be 4 to 12 digits')); return; } if (p1 !== p2) { toast(X('الرقمين مش متطابقين', 'PINs do not match')); return; }
    let salt, h; try { salt = hex(crypto.getRandomValues(new Uint8Array(16))); h = await hashPin(p1, salt); } catch (e) { toast(X('القفل الآمن يحتاج متصفح حديث واتصال HTTPS', 'Secure PIN requires a modern browser and HTTPS')); return; } localStorage.setItem(PINK, JSON.stringify({ salt, h })); toast(p1.length < 6 ? X('اتفعّل القفل. ٤ أرقام سهلة التخمين، ٦ أو أكتر أأمن.', 'Lock is on. Four digits are easy to guess; six or more is safer.') : X('اتفعّل القفل', 'Lock is on')); pinTouch(); render(); pinScheduleLock();
  }
  async function pinOff() { const r = pinRec(); if (!r) return; let v; try { v = await verifyPin(($('#pin0') || {}).value || '', r); } catch (e) { toast(X('التشفير الآمن غير متاح في هذا المتصفح', 'Secure crypto is unavailable in this browser')); return; } if (!v.ok) { toast(X('اكتب الرقم الحالي صح', 'Enter the current PIN')); return; } localStorage.removeItem(PINK); toast(X('اتلغى القفل', 'Lock is off')); render(); }
  const PTS = PINK + '_ts', AWAY = 300000;
  const pinTouch = () => { if (document.getElementById('lock')) return; try { localStorage.setItem(PTS, String(Date.now())); } catch (e) { } };
  const pinAway = () => { try { const t = +localStorage.getItem(PTS) || 0; return !t || Date.now() - t >= AWAY; } catch (e) { return true; } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { lockedAt = Date.now(); pinTouch(); clearTimeout(pinIdleTimer); } else if (pinRec() && pinAway()) showLock(); else { pinTouch(); pinScheduleLock(); } });
  window.addEventListener('pagehide', () => { pinTouch(); clearTimeout(pinIdleTimer); });
  let pinIdleTimer = null;
  function pinScheduleLock() { clearTimeout(pinIdleTimer); if (!pinRec() || document.hidden || document.getElementById('lock')) return; pinIdleTimer = setTimeout(() => { if (pinRec() && !document.hidden) showLock(); }, AWAY); }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { if (pinRec()) { pinTouch(); pinScheduleLock(); } }, { passive: true }));
  return { showLock, lockSettingsBox, pinSet, pinOff, pinTouch, pinAway, pinScheduleLock };
}
