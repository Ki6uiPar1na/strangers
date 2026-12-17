// Turns a User-Agent (plus the optional model reported by Chrome's client hints) into a readable
// description such as "Samsung SM-A525F · Android 14 · Chrome 131". Brand detection from model codes is
// best-effort: it is right for most phones sold in Bangladesh, but unknown codes show as the raw model.

const BRANDS = [
  [/^(SM-|GT-|SCH-|SHV-|SGH-|SC-|SCV|Galaxy)/i, 'Samsung'],
  [/^(Redmi|POCO|Xiaomi|MI[ -]|MIX|M\d{4}[A-Z]\d|\d{5,7}[A-Z]{2,}[A-Z0-9]*$)/i, 'Xiaomi'],
  [/^(RMX|realme)/i, 'Realme'],
  [/^(CPH|PH[A-Z]M|OPPO|PCA|PCD|PBA|PBB|PDC|PEC|PDS)/i, 'Oppo'],
  [/^(vivo|V\d{4}|PD\d{4})/i, 'Vivo'],
  [/^(IN\d{4}|KB\d{4}|LE\d{4}|NE\d{4}|OnePlus|HD\d{4}|GM\d{4}|BE\d{4}|DN\d{4}|EB\d{4})/i, 'OnePlus'],
  [/^(TECNO|Tecno)/, 'Tecno'],
  [/^(Infinix|X\d{3,4}[A-Z]?$)/i, 'Infinix'],
  [/^(itel)/i, 'itel'],
  [/^(HUAWEI|[A-Z]{3}-[AL]\d{2}|[A-Z]{3}-NX\d)/, 'Huawei'],
  [/^(HONOR)/i, 'Honor'],
  [/^(Pixel)/i, 'Google'],
  [/^(moto|XT\d{4})/i, 'Motorola'],
  [/^(Nokia|TA-\d{4})/i, 'Nokia'],
  [/^(SO-|XQ-|Sony|[A-Z]\d{4}$)/i, 'Sony'],
  [/^(Symphony|Walton|Primo|Lava|Micromax)/i, null],
  [/^(LG-|LM-)/i, 'LG'],
  [/^(ASUS|ZenFone|ROG)/i, 'Asus'],
];

function brandFromModel(model) {
  if (!model) return null;
  for (const [re, brand] of BRANDS) {
    if (re.test(model)) return brand || model.split(/[ -]/)[0];
  }
  return null;
}

function browserFrom(ua) {
  const m =
    ua.match(/(SamsungBrowser)\/([\d.]+)/) ||
    ua.match(/(EdgA?|Edg)\/([\d.]+)/) ||
    ua.match(/(OPR|OPiOS)\/([\d.]+)/) ||
    ua.match(/(UCBrowser)\/([\d.]+)/) ||
    ua.match(/(Firefox|FxiOS)\/([\d.]+)/) ||
    ua.match(/(CriOS|Chrome)\/([\d.]+)/) ||
    (/Safari\//.test(ua) && ua.match(/(Version)\/([\d.]+)/));
  if (!m) return null;
  const names = { Edg: 'Edge', EdgA: 'Edge', OPR: 'Opera', OPiOS: 'Opera', FxiOS: 'Firefox', CriOS: 'Chrome', Version: 'Safari' };
  const major = m[2].split('.')[0];
  return `${names[m[1]] || m[1].replace('SamsungBrowser', 'Samsung Internet').replace('UCBrowser', 'UC Browser')} ${major}`;
}

function describeDevice(userAgent, clientModel) {
  const ua = String(userAgent || '');
  const hint = String(clientModel || '').replace(/^"|"$/g, '').trim();
  const out = { brand: null, model: null, os: null, type: 'Unknown', browser: browserFrom(ua), label: 'Unknown device' };
  if (!ua && !hint) return out;

  let m;
  if ((m = ua.match(/Android ([\d.]+)(?:;\s*([^;)]*?))?(?:\s+Build\/[^;)]*)?[;)]/))) {
    out.os = `Android ${m[1].split('.')[0]}`;
    let model = hint || (m[2] || '').trim();
    if (/^(K|Android|Mobile|wv|U|)$/.test(model)) model = hint || '';
    out.model = model || null;
    out.brand = brandFromModel(model);
    out.type = /Mobile/.test(ua) ? 'Phone' : 'Tablet';
  } else if ((m = ua.match(/\b(iPhone|iPad|iPod)\b.*?OS ([\d_]+)/))) {
    out.brand = 'Apple';
    out.model = m[1];
    out.os = `iOS ${m[2].split('_')[0]}`;
    out.type = m[1] === 'iPad' ? 'Tablet' : 'Phone';
  } else if (/Windows NT/.test(ua)) {
    out.os = 'Windows'; out.type = 'Computer';
  } else if (/Macintosh|Mac OS X/.test(ua)) {
    out.brand = 'Apple'; out.os = 'macOS'; out.type = 'Computer';
  } else if (/CrOS/.test(ua)) {
    out.os = 'ChromeOS'; out.type = 'Computer';
  } else if (/Linux|X11/.test(ua)) {
    out.os = 'Linux'; out.type = 'Computer';
  }

  const modelHasBrand = out.brand && out.model && out.model.toLowerCase().startsWith(out.brand.toLowerCase());
  const device = (modelHasBrand ? out.model : [out.brand, out.model].filter(Boolean).join(' '));
  out.label = [device || out.type, out.os, out.browser].filter(Boolean).join(' · ') || 'Unknown device';
  return out;
}

module.exports = { describeDevice, brandFromModel };
