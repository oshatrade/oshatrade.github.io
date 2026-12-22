(function(){
  var KEY = 'osha-cart-v1';
  /* one cart, two languages: the page's lang decides every word app.js writes */
  var EN = (document.documentElement.getAttribute('lang') || 'ar').indexOf('en') === 0;
  function S(ar, en){ return EN ? en : ar; }
  var WA  = '201015777945';

  function read(){
    try { var v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; }
    catch(e){ return []; }
  }
  function write(items){
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch(e){}
    paintBadge(items);
  }
  function count(items){
    return (items||read()).reduce(function(n,i){ return n + (parseInt(i.qty,10)||0); }, 0);
  }
  function paintBadge(items){
    var n = count(items);
    document.querySelectorAll('.cart-count').forEach(function(el){
      el.textContent = n;
      el.setAttribute('data-n', String(n));
    });
  }
  function add(item, qty){
    qty = Math.max(1, parseInt(qty,10)||1);
    var items = read();
    var found = items.filter(function(i){ return i.model === item.model; })[0];
    if (found) { found.qty = (parseInt(found.qty,10)||0) + qty; }
    else { items.push({model:item.model, name:item.name||'', brand:item.brand||'', img:item.img||'', url:item.url||'', qty:qty}); }
    write(items);
    toast('اتضاف للسلة: ' + item.model);
  }
  function setQty(model, qty){
    var items = read();
    qty = parseInt(qty,10)||0;
    items = items.map(function(i){ if(i.model===model){ i.qty = Math.max(1, qty); } return i; });
    write(items);
  }
  function remove(model){
    write(read().filter(function(i){ return i.model !== model; }));
  }
  var tmr;
  function toast(msg){
    var el = document.querySelector('.toast');
    if(!el){ el = document.createElement('div'); el.className='toast'; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add('show');
    clearTimeout(tmr); tmr = setTimeout(function(){ el.classList.remove('show'); }, 2200);
  }

  /* ---------- analytics ---------- */
  function track(name, params){
    try { if(typeof gtag === 'function') gtag('event', name, params || {}); } catch(e){}
  }
  function payKey(){
    var v = fields().pay;
    if(!v) return 'cash';
    if(v.indexOf('فودافون') > -1) return 'vodafone_cash';
    if(v.indexOf('إنستا') > -1) return 'instapay';
    return 'cash';
  }

  /* add-to-cart buttons anywhere */
  document.addEventListener('click', function(ev){
    var b = ev.target.closest('[data-add]');
    if(!b) return;
    ev.preventDefault();
    var item;
    try { item = JSON.parse(b.getAttribute('data-add')); } catch(e){ return; }
    var qtyEl = document.getElementById('qty');
    add(item, qtyEl ? qtyEl.value : 1);
    track('add_to_cart', { item_id: item.model, item_name: item.name || '' });
  });

  /* ---------- cart page ---------- */
  function renderCart(){
    var list = document.getElementById('cart-list');
    if(!list) return;
    var items = read();
    var summary = document.getElementById('cart-summary');
    var empty = document.getElementById('cart-empty');
    var wrapEl = document.getElementById('cart-body');

    if(!items.length){
      if(wrapEl) wrapEl.style.display = 'none';
      if(empty) empty.style.display = 'block';
      return;
    }
    if(wrapEl) wrapEl.style.display = '';
    if(empty) empty.style.display = 'none';

    list.innerHTML = items.map(function(i){
      var glyph = '<span class="thumb-ph"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="14" width="40" height="24" rx="4"/><path d="M16 14l3-4h10l3 4"/><circle cx="24" cy="26" r="7"/></svg></span>';
      var thumb = glyph + (i.img ? '<img class="' + (i.blend ? 'blend' : '') + '" src="' + i.img + '" alt="" onerror="this.remove()">' : '');
      var unit = priceOf(i), line = unit ? fmt(unit * (parseInt(i.qty,10)||1)) : S('عند الطلب','On request');
      return '<div class="cart-row">' +
        '<div class="cart-thumb">' + thumb + '</div>' +
        '<div><div class="cart-title">' + i.model + '</div>' +
          '<div class="cart-sub">' + (i.name || '') + (i.brand ? ' — ' + i.brand : '') + '</div>' +
          '<div class="cart-price">' + (unit ? fmt(unit) + S(' ج.م للقطعة',' EGP each') : S('السعر عند الطلب','Price on request')) + S(' · الإجمالي: ',' · Total: ') + line + '</div></div>' +
        '<div class="cart-controls">' +
          '<div class="qty"><button type="button" data-dec="' + i.model + '">−</button>' +
          '<input type="text" inputmode="numeric" value="' + i.qty + '" data-qty="' + i.model + '">' +
          '<button type="button" data-inc="' + i.model + '">+</button></div>' +
          '<button type="button" class="rm" data-rm="' + i.model + '" title="' + S('احذف','Remove') + '">✕</button>' +
        '</div></div>';
    }).join('');

    var totalQty = count(items);
    var set = function(id, v){ var el = document.getElementById(id); if(el) el.textContent = v; };
    set('sum-models', items.length);
    set('sum-qty', totalQty);
    var total = items.reduce(function(a, i){ return a + (priceOf(i) ? priceOf(i) * (parseInt(i.qty,10)||1) : 0); }, 0);
    var anyPrice = items.some(function(i){ return priceOf(i) > 0; });
    set('sum-total', anyPrice && total ? fmt(total) + S(' ج.م',' EGP') : S('عند الطلب','On request'));
    updatePreview();
  }

  function priceOf(i){ var v = parseFloat(i.price); return isNaN(v) ? 0 : v; }
  function fmt(n){ return Number(n).toLocaleString('en-US'); }

  function fields(){
    var g = function(id){ var el = document.getElementById(id); return el ? el.value.trim() : ''; };
    var payEl = document.querySelector('input[name="pay"]:checked');
    return { name: g('cust-name'), phone: g('cust-phone'), addr: g('cust-addr'), note: g('cust-note'),
             pay: payEl ? payEl.value : '' };
  }

  function buildMessage(){
    var items = read(), f = fields();
    var d = new Date();
    var stamp = ('0'+d.getDate()).slice(-2) + '/' + ('0'+(d.getMonth()+1)).slice(-2) + '/' + d.getFullYear();
    var total = items.reduce(function(a, i){ return a + (priceOf(i) ? priceOf(i) * (parseInt(i.qty,10)||1) : 0); }, 0);
    var anyPrice = items.some(function(i){ return priceOf(i) > 0; });
    var L = [];
    L.push(S('طلب عرض سعر — أوشا تريد','Quotation request — Osha Trade'));
    L.push(S('التاريخ: ','Date: ') + stamp);
    L.push('');
    L.push(S('الاسم: ','Name: ') + (f.name || '—'));
    L.push(S('الموبايل: ','Mobile: ') + (f.phone || '—'));
    L.push(S('العنوان: ','Address: ') + (f.addr || '—'));
    L.push(S('طريقة الدفع: ','Payment method: ') + (f.pay || '—'));
    L.push('');
    L.push(S('الأصناف المطلوبة:','Items requested:'));
    items.forEach(function(i, n){
      var u = priceOf(i), q = parseInt(i.qty,10) || 1;
      L.push((n+1) + ') ' + i.model + ' — ' + (i.name || ''));
      L.push(S('   الكمية: ','   Qty: ') + q + ' — ' + (u ? fmt(u) + S(' ج.م للقطعة (الإجمالي ',' EGP each (line total ') + fmt(u*q) + S(' ج.م)',' EGP)') : S('السعر عند الطلب','Price on request')));
    });
    L.push('');
    L.push(S('عدد الأصناف: ','Models: ') + items.length + S(' — إجمالي القطع: ',' — total pieces: ') + count(items));
    L.push(S('الإجمالي: ','Total: ') + (anyPrice && total ? fmt(total) + S(' ج.م',' EGP') : S('عند الطلب','On request')));
    if(f.note){ L.push(''); L.push(S('ملاحظات: ','Notes: ') + f.note); }
    L.push('');
    L.push(S('محتاج عرض سعر وتوافر — شكرًا.','Please send price and availability — thank you.'));
    return L.join('\n');
  }

  function updatePreview(){
    var pre = document.getElementById('quote-text');
    if(pre) pre.textContent = buildMessage();
  }

  function validate(){
    var f = fields(), ok = true;
    var digits = f.phone.replace(/[^0-9]/g, '');
    var pErr = document.getElementById('err-phone'), aErr = document.getElementById('err-addr');
    var phoneOk = /^(20)?01[0-9]{9}$/.test(digits) || /^01[0-9]{9}$/.test(digits);
    if(pErr){ pErr.textContent = phoneOk ? '' : S('اكتب رقم موبايل مصري صحيح — 11 رقم يبدأ بـ 01','Enter a valid Egyptian mobile number — 11 digits starting 01'); }
    if(!phoneOk) ok = false;
    var addrOk = f.addr.length >= 10;
    if(aErr){ aErr.textContent = addrOk ? '' : S('اكتب العنوان بالتفصيل — المحافظة والشارع على الأقل','Enter the full address — governorate and street at least'); }
    if(!addrOk) ok = false;
    var payErr = document.getElementById('err-pay');
    if(!f.pay){ if(payErr) payErr.textContent = S('اختار طريقة الدفع','Choose a payment method'); ok = false; }
    else if(payErr){ payErr.textContent = ''; }
    return ok;
  }

  document.addEventListener('click', function(ev){
    var inc = ev.target.closest('[data-inc]'), dec = ev.target.closest('[data-dec]'), rm = ev.target.closest('[data-rm]');
    if(inc){ var m = inc.getAttribute('data-inc'); var cur = read().filter(function(i){return i.model===m;})[0]; setQty(m, (parseInt(cur.qty,10)||1)+1); renderCart(); }
    if(dec){ var m2 = dec.getAttribute('data-dec'); var cur2 = read().filter(function(i){return i.model===m2;})[0]; if(cur2 && cur2.qty>1){ setQty(m2, cur2.qty-1); renderCart(); } }
    if(rm){ remove(rm.getAttribute('data-rm')); renderCart(); }
  });
  document.addEventListener('change', function(ev){
    var q = ev.target.closest('[data-qty]');
    if(q){ setQty(q.getAttribute('data-qty'), q.value); renderCart(); }
  });

  /* ---------- model page gallery ---------- */
  document.addEventListener('click', function(ev){
    var t = ev.target.closest('.gal-thumb');
    if(!t) return;
    var box = t.closest('.detail-media') || document.querySelector('[data-gallery]');
    var main = document.querySelector('.gal-main');
    if(!main) return;
    main.src = t.getAttribute('data-full');
    main.className = 'gal-main ' + (t.getAttribute('data-blend') || '');
    document.querySelectorAll('.gal-thumb').forEach(function(b){ b.classList.remove('on'); b.setAttribute('aria-pressed','false'); });
    t.classList.add('on'); t.setAttribute('aria-pressed','true');
  });

  /* ---------- whatsapp / quote ---------- */
  document.addEventListener('click', function(ev){
    var b = ev.target.closest('#send-wa');
    if(!b) return;
    ev.preventDefault();
    if(!read().length){ toast(S('السلة فاضية — ضيف موديل الأول','Your list is empty — add a model first')); return; }
    if(!validate()){ toast(S('راجع رقم الموبايل والعنوان','Check the mobile number and the address')); return; }
    var url = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(buildMessage());
    window.open(url, '_blank');
    track('quote_request', { payment_method: payKey() });
  });

  document.addEventListener('click', function(ev){
    var c = ev.target.closest('#copy-quote');
    if(!c) return;
    ev.preventDefault();
    var text = buildMessage();
    var done = function(){ toast(S('تم نسخ الرسالة','Message copied')); track('quote_request', { payment_method: payKey() }); };
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(done, function(){ fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  });

  function fallbackCopy(text){
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch(e){}
    document.body.removeChild(ta);
  }

  document.addEventListener('input', function(ev){
    if(ev.target.closest('#cart-body')) updatePreview();
  });

  document.addEventListener('DOMContentLoaded', function(){
    paintBadge();
    renderCart();
  });
  if(document.readyState !== 'loading'){ paintBadge(); renderCart(); }
})();
