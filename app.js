'use strict';
(() => {
  // 승인된 큰손 도메인의 HTTPS에서만 실제 접수합니다.
  const approvedHosts = ['bighan.kr', 'www.bighan.kr'];
  const live = location.protocol === 'https:' && approvedHosts.includes(location.hostname);
  const gateway = 'https://dream-secure-gateway.choemiseon696.workers.dev';
  const loadedAt = Date.now();
  const $ = selector => document.querySelector(selector);
  const form = $('#lead');
  const field = name => form.elements.namedItem(name);
  const pages = [...form.querySelectorAll('.page')];
  const steps = [...document.querySelectorAll('.steps li')];
  const submit = form.querySelector('button[type=submit]');
  const back = $('#back');
  const error = $('#error');
  let step = 0, sending = false, token = '', widget, loading = false;
  $('#preview').hidden = live;
  const localPreview = location.protocol === 'file:' ||
    ['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  if (!live && !localPreview) {
    form.hidden = true;
    $('.steps').hidden = true;
    $('#result').hidden = false;
    $('#result h3').textContent = '상담 신청을 준비하고 있습니다.';
    $('#result p').textContent = '공식 홈페이지 연결 후 신청하실 수 있습니다.';
    $('#result button').hidden = true;
  }

  function trafficSource() {
    const params = new URLSearchParams(location.search);
    const clean = key => (params.get(key) || '').replace(/[^a-zA-Z0-9가-힣_.-]/g,'').slice(0,32);
    const source = clean('utm_source'), medium = clean('utm_medium');
    if (source) return 'UTM:' + source + (medium ? '/' + medium : '');
    if (document.referrer) {
      const from = new URL(document.referrer).hostname;
      if (from && from !== location.hostname) return from.slice(0,120);
    }
    return '출처 확인 불가';
  }

  function clearError() {
    error.textContent = '';
    form.querySelectorAll('[aria-invalid]').forEach(el => {
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    });
  }
  function fail(message, name) {
    error.textContent = message;
    if (name) {
      const input = form.querySelector('[name="'+name+'"]');
      input.setAttribute('aria-invalid','true');
      input.setAttribute('aria-describedby','error');
      input.focus();
    }
    return false;
  }

  function loadCheck() {
    if (!live || loading || widget !== undefined) return;
    loading = true;
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    const unavailable = () => {
      token = '';
      loading = false;
      fail('보안 확인을 불러오지 못했어요. 연결 상태를 확인한 뒤 다시 시도해 주세요.');
    };
    script.onerror = unavailable;
    script.onload = () => {
      try {
        widget = window.turnstile.render('#verification', {
          sitekey: '0x4AAAAAAEMvwyyZ2ihWmjg3',
          action: 'lead_submit',
          appearance: 'interaction-only',
          size: 'flexible',
          callback: value => { token = value; if (error.dataset.check) clearError(); delete error.dataset.check; },
          'expired-callback': () => { token = ''; },
          'error-callback': () => { token = ''; fail('보안 확인에 실패했어요. 잠시 후 다시 시도해 주세요.'); }
        });
        loading = false;
      } catch { unavailable(); }
    };
    document.head.append(script);
  }

  function show(n) {
    clearError();
    step = n;
    pages.forEach((page,i) => {
      page.hidden = i !== step;
      steps[i].classList.toggle('done', i < step);
      if (step === i) steps[i].setAttribute('aria-current','step');
      else steps[i].removeAttribute('aria-current');
    });
    back.hidden = step === 0;
    submit.querySelector('span').textContent = step < 2 ? '다음' : live ? '동의하고 신청하기' : '입력 내용 확인';
    if (step === 2) loadCheck();
    pages[step].querySelector('[tabindex]').focus({preventScroll:true});
    $('#apply').scrollIntoView({block:'start'});
  }
  const digits = value => value.replace(/\D/g,'');
  field('birth').addEventListener('input', e => { e.target.value = digits(e.target.value).slice(0,6); });
  field('phone').addEventListener('input', e => {
    const el = e.target;
    const pos = digits(el.value.slice(0,el.selectionStart)).length;
    const number = digits(el.value).slice(0,11);
    el.value = [number.slice(0,3),number.slice(3,7),number.slice(7)].filter(Boolean).join('-');
    const caret = pos + Number(pos>3) + Number(pos>7);
    el.setSelectionRange(caret,caret);
  });
  function birthOK(birth) {
    if (!/^\d{6}$/.test(birth)) return false;
    const y = 2000 + Number(birth.slice(0,2)), m = Number(birth.slice(2,4)), d = Number(birth.slice(4));
    const date = new Date(Date.UTC(y,m-1,d));
    return date.getUTCFullYear()===y && date.getUTCMonth()===m-1 && date.getUTCDate()===d;
  }
  function phoneOK(phone) {
    const tail = phone.slice(3);
    return /^010\d{8}$/.test(phone) && !/^(\d{2})\1{3}$/.test(tail) &&
      !['00010001','00010002','00010003','00010009','12345678','23456789','98765432','87654321','01234567','76543210'].includes(tail);
  }
  function validate(n) {
    if (n === 0) return !!field('amount').value || fail('희망 금액을 선택해 주세요.','amount');
    if (n === 1) {
      if (!field('loanDelay').value) return fail('대출금 연체 여부를 선택해 주세요.','loanDelay');
      if (!field('telDelay').value) return fail('통신비 연체 여부를 선택해 주세요.','telDelay');
      return !!field('time').value || fail('희망 상담 시간을 선택해 주세요.','time');
    }
    const name = field('name').value.trim();
    if (!/^[가-힣a-zA-Z\s]{2,15}$/.test(name) ||
      /test|테스트|admin|nosecret|wrongsecret|emptysecret|null|undefined/i.test(name)) {
      return fail('이름은 한글 또는 영문으로 2~15자 이내로 입력해 주세요.','name');
    }
    if (!field('gender').value) return fail('성별을 선택해 주세요.','gender');
    if (!birthOK(field('birth').value)) return fail('생년월일을 실제 날짜 6자리로 입력해 주세요.','birth');
    if (!phoneOK(digits(field('phone').value))) return fail('010으로 시작하는 휴대폰 번호를 확인해 주세요.','phone');
    return field('agree').checked || fail('개인정보 수집·이용 동의가 필요합니다.','agree');
  }
  function finish(accepted) {
    form.reset();
    form.hidden = true;
    $('.steps').hidden = true;
    const result = $('#result');
    result.hidden = false;
    result.querySelector('h3').textContent = accepted ? '상담 신청이 접수되었어요.' : '신청서 입력 확인을 마쳤어요.';
    result.querySelector('p').textContent = accepted ? '선택하신 시간에 맞춰 담당자가 전화드릴 예정입니다.' : '미리보기라서 정보가 전송되지 않았고, 상담도 접수되지 않았습니다.';
    result.querySelector('h3').focus({preventScroll:true});
    $('#apply').scrollIntoView();
  }
  $('#result button').addEventListener('click', () => {
    $('#result').hidden = true;
    form.hidden = false;
    $('.steps').hidden = false;
    show(0);
  });
  form.addEventListener('input', clearError);
  back.addEventListener('click', () => { if (!sending && step > 0) show(step-1); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending || form.hidden) return;
    clearError();
    if (field('hp').value) return fail('신청 정보를 확인해 주세요.');
    for (let i=0; i<=step; i++) {
      if (!validate(i)) {
        if (i!==step) { show(i); validate(i); }
        return;
      }
    }
    if (step<2) return show(step+1);
    if (!live) return finish(false);
    if (!token) {
      loadCheck();
      error.dataset.check = '1';
      return fail('보안 확인을 마친 후 다시 신청해 주세요.');
    }
    const body = new URLSearchParams({
      turnstileToken:token, gender:field('gender').value, name:field('name').value.trim(),
      birth:field('birth').value, phone:digits(field('phone').value), time:field('time').value,
      loanDelay:field('loanDelay').value, telDelay:field('telDelay').value,
      amount:field('amount').value, consult:'상품 안내 상담', loadedMs:String(Date.now()-loadedAt),
      hp:field('hp').value, trafficSource:trafficSource()
    });
    sending = true;
    form.inert = true;
    submit.disabled = true;
    submit.querySelector('span').textContent = '접수 확인 중';
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),15000);
    let rejectedBirth = false;
    try {
      const response = await fetch(gateway,{method:'POST',body,signal:controller.signal,credentials:'omit',redirect:'error'});
      const text = await response.text();
      if (/\bblocked_birth\b/i.test(text)) rejectedBirth = true;
      else if (response.status===429) fail('요청이 많아 접수하지 못했어요. 잠시 후 확인해 주세요.');
      else {
        const result = JSON.parse(text);
        if (response.ok && result?.ok === true && !result.blocked && !result.error && !result.duplicate) finish(true);
        else fail('접수 여부를 확인할 수 없어요. 신청 내용을 확인해 주세요.');
      }
    } catch {
      fail('접수 여부를 확인할 수 없어요. 중복 신청에 주의해 주세요.');
    } finally {
      clearTimeout(timer);
      sending = false;
      form.inert = false;
      submit.disabled = false;
      submit.querySelector('span').textContent = '동의하고 신청하기';
      token = '';
      if (widget !== undefined) window.turnstile.reset(widget);
      if (rejectedBirth) fail('입력한 생년월일을 다시 확인해 주세요.','birth');
    }
  });
  document.querySelectorAll('[data-modal]').forEach(button => {
    button.addEventListener('click', () => {
      const dialog = document.getElementById(button.dataset.modal);
      dialog.showModal();
      dialog.scrollTop = 0;
    });
  });
})();

