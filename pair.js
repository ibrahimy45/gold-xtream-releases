import { API } from './config.js';
import { encryptPayload } from './core.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.hash.slice(1));
const sid = params.get('i') || '';
const spub = params.get('k') || '';
// Bağlantıdaki gizli bilgiyi adres çubuğundan ve geçmişten kaldır.
if (location.hash) history.replaceState(null, '', location.pathname);

function say(msg, good) {
  const m = $('msg');
  m.textContent = msg;
  m.className = good ? 'ok' : 'err';
}

function setType(t) {
  $('xt').hidden = t !== 'x';
  $('mt').hidden = t !== 'm';
}

if (!/^[A-Za-z0-9_-]{22}$/.test(sid) || !/^[A-Za-z0-9_-]{87}$/.test(spub)) {
  $('form').hidden = true;
  say('Bağlantı eksik ya da bozuk. TV/telefondaki uygulamadan yeni bir QR kod ya da bağlantı oluşturun.', false);
}

$('type').addEventListener('change', (e) => setType(e.target.value));
setType($('type').value);

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const t = $('type').value;
  const name = $('name').value.trim().slice(0, 40);
  let payload;
  if (t === 'x') {
    const s = $('server').value.trim();
    const u = $('user').value.trim();
    const p = $('pass').value.trim();
    if (!/^https?:\/\/[^\s]+$/i.test(s) || !u || !p) return say('Sunucu adresi (http://... ), kullanıcı adı ve şifre gerekli.', false);
    payload = { v: 1, t: 'x', n: name, s, u, p };
  } else {
    const url = $('url').value.trim();
    if (!/^https?:\/\/[^\s]+$/i.test(url)) return say('M3U adresi http:// ya da https:// ile başlamalı.', false);
    payload = { v: 1, t: 'm', n: name, url };
  }
  $('send').disabled = true;
  say('Şifreleniyor ve gönderiliyor…', true);
  try {
    const pkt = await encryptPayload(crypto, sid, spub, payload);
    const r = await fetch(API + '/api/p/' + sid, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pkt),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (r.ok) {
      $('form').reset();
      $('form').hidden = true;
      say('Gönderildi. TV/telefondaki uygulamada onay penceresi çıkacak. Bu sayfayı kapatabilirsiniz.', true);
    } else if (r.status === 404) {
      say('Oturumun süresi dolmuş. Uygulamadan yeni bir QR kod oluşturun.', false);
    } else if (r.status === 409) {
      say('Bu bağlantı ile zaten bir kaynak gönderilmiş.', false);
    } else {
      say('Gönderilemedi (hata ' + r.status + ').', false);
    }
  } catch (err) {
    say('Gönderilemedi. İnternet bağlantınızı kontrol edin.', false);
  }
  $('send').disabled = false;
});
