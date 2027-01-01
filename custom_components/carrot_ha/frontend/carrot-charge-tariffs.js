const format = new Intl.NumberFormat('ko-KR');

const styles = `
  #favoriteTariffPane .tariff-heading h3{margin:0 0 6px}#favoriteTariffPane .tariff-heading p{margin:0 0 14px}
  .tariff-list{display:grid;gap:10px;margin-top:12px}.tariff-section-title{margin:24px 0 0;font-size:16px;font-weight:650;letter-spacing:-.02em}
  .tariff-default-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}.tariff-default-form[hidden],.tariff-actions[hidden]{display:none!important}
  .tariff-default-field{display:grid;gap:8px;min-width:0;color:var(--j-sub);font-size:13.5px}.tariff-rate-name{display:flex;align-items:center;gap:8px}.tariff-rate-name strong{font-weight:600}.tariff-rate-mode{display:none}
  .tariff-input{display:flex;align-items:center;gap:8px;min-width:0;max-width:100%;padding:0 16px 0 2px;border-radius:14px;background:color-mix(in srgb,var(--j-ink) 7%,transparent);border:1.5px solid transparent;color:var(--j-sub);white-space:nowrap;transition:border-color .2s}
  .tariff-input:focus-within{border-color:var(--j-accent)}#favoriteTariffPane .tariff-input input{flex:1;width:110px;min-width:0;background:transparent!important;border:0!important;font-size:20px;font-weight:650;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
  .tariff-default-actions{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.tariff-default-feedback{font-size:13.5px;color:var(--j-sub);overflow-wrap:anywhere}.tariff-default-save{margin-left:auto}
  .tariff-card{min-width:0}.tariff-info{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px 16px}.tariff-identity{display:flex;align-items:center;gap:12px;min-width:0}
  .tariff-icon{flex:none;width:40px;height:40px;display:grid;place-items:center;border-radius:14px;background:color-mix(in srgb,var(--j-gold) 15%,transparent)}
  .tariff-place{min-width:0;overflow-wrap:anywhere}.tariff-place strong{display:block;font-size:15px;font-weight:650;line-height:1.35;margin-bottom:2px}.tariff-place small,.tariff-unset{font-size:13px;color:var(--j-sub)}
  .tariff-current{display:flex;align-items:baseline;gap:3px;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--j-ink)}.tariff-current b{font-size:26px;font-weight:600;line-height:1;letter-spacing:-.04em}.tariff-current small{font-size:13px;color:var(--j-sub)}
  .tariff-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:14px}.tariff-controls{display:flex;gap:8px}#favoriteTariffPane .tariff-delete{color:var(--j-red);background:var(--j-red-bg)}
  #favoriteTariffPane .tariff-forget{margin-left:auto;background:transparent;color:var(--j-sub)}
  .tariff-status{margin:12px 0 0;color:var(--j-sub);overflow-wrap:anywhere}.tariff-status:empty{display:none}
  @media(max-width:600px){.tariff-default-form{gap:12px 10px}.tariff-actions .tariff-input{width:100%}#favoriteTariffPane .tariff-controls button{min-height:46px!important}}
`;

function element(tag, name, text) {
  const node = document.createElement(tag);
  if (name) node.className = name;
  if (text != null) node.textContent = text;
  return node;
}

function button(label, action) {
  const node = element('button', '', label);
  node.type = 'button';
  if (action) node.addEventListener('click', action);
  return node;
}

// 저장이 끝날 때까지 누른 버튼에 도는 표시를 보여 줘요.
function busy(node, on) {
  node.disabled = on;
  if (on) node.setAttribute('aria-busy', 'true');
  else node.removeAttribute('aria-busy');
}

function rateInput(label) {
  const input = element('input');
  input.type = 'text';
  input.inputMode = 'numeric';
  input.required = true;
  input.setAttribute('aria-label', label);
  return input;
}

function readRate(input) {
  const raw = input.value.trim();
  const value = Number(raw.replaceAll(',', ''));
  return /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw) && Number.isSafeInteger(value) ? value : null;
}

export function installChargeTariffs(card) {
  const style = element('style', '', styles);
  card.shadowRoot.append(style);
  const nav = button('');
  nav.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg><span>충전 단가</span>';
  nav.dataset.settingsNav = 'tariffs';
  card.$('settingsNav').children[0].after(nav);

  const pane = element('section');
  pane.id = 'favoriteTariffPane';
  pane.dataset.settingsPane = 'tariffs';
  pane.hidden = true;
  const list = element('div', 'tariff-list');
  const status = element('p', 'tariff-status');
  status.setAttribute('role', 'status');
  const heading = element('header', 'tariff-heading');
  heading.append(
    element('h3', '', '충전 단가 설정'),
    element('p', 'note', '차계부와 내 차 대시보드가 같은 단가로 충전금액을 추정해요. 장소별 단가가 있으면 먼저 적용해요.'),
  );
  const autoLocCard = element('label', 'j-switch-card');
  autoLocCard.innerHTML = '<div><div style="font-weight:750;font-size:14px;color:var(--j-ink)">충전 · 주유 장소 자동 선택</div><div style="font-size:12px;color:var(--j-sub);margin-top:2px">자주 가는 충전소·주유소 반경 내 기록 시 장소 이름을 자동으로 연결해요.</div></div><span class="j-switch"><input id="automaticLocations" type="checkbox" checked><span class="j-slider"></span></span>';
  const autoLocInput = autoLocCard.querySelector('#automaticLocations');
  autoLocInput.onchange = async () => {
    const enabled = Boolean(card.$('nasEnabled')?.checked);
    const path = card.$('nasPath')?.value?.trim() || '/share/CarrotJournalBackup/vehicle-journal';
    autoLocInput.disabled = true;
    card.$('vehicleManageError').textContent = '저장하는 중이에요.';
    try {
      await card.call('nas/config', {enabled, path, automatic_locations: autoLocInput.checked});
      card.automaticLocations = autoLocInput.checked;
      card.$('vehicleManageError').textContent = autoLocInput.checked
        ? '충전 · 주유 장소 자동 선택을 켰어요.'
        : '충전 · 주유 장소 자동 선택을 껐어요.';
    } catch (error) {
      autoLocInput.checked = !autoLocInput.checked;
      card.$('vehicleManageError').textContent = error.message || '장소 자동 선택 설정을 저장하지 못했어요.';
    } finally {
      autoLocInput.disabled = false;
    }
  };
  const defaultsTitle = element('h4', 'tariff-section-title', '기본 충전 단가');
  const defaults = element('form', 'tariff-default-form');
  defaultsTitle.hidden = defaults.hidden = true;
  const inputs = {};
  for (const [mode, title, electricalMode] of [['fast', '급속', 'DC'], ['slow', '완속', 'AC']]) {
    const label = element('label', 'tariff-default-field');
    label.dataset.mode = mode;
    const name = element('span', 'tariff-rate-name');
    const indicator = element('span', 'tariff-rate-mode', electricalMode);
    indicator.setAttribute('aria-hidden', 'true');
    name.append(indicator, element('strong', '', title));
    const pair = element('span', 'tariff-input');
    inputs[mode] = rateInput(`기본 ${title} 단가`);
    inputs[mode].name = mode;
    pair.append(inputs[mode], element('span', '', '원/kWh'));
    label.append(name, pair);
    defaults.append(label);
  }
  const saveDefaults = button('기본 단가 저장');
  saveDefaults.type = 'submit';
  saveDefaults.className = 'tariff-default-save';
  const defaultActions = element('div', 'tariff-default-actions');
  const defaultFeedback = element('span', 'tariff-default-feedback');
  defaultFeedback.setAttribute('role', 'status');
  defaultActions.append(defaultFeedback, saveDefaults);
  defaults.append(defaultActions);
  defaults.onsubmit = async event => {
    event.preventDefault();
    const rates = {};
    for (const [mode, input] of Object.entries(inputs)) {
      const value = readRate(input);
      if (value === null || value > 1_000_000) {
        defaultFeedback.textContent = '0~1,000,000원/kWh 범위의 정수 단가를 입력해 주세요.';
        input.focus();
        return;
      }
      rates[mode] = value;
    }
    const entry = card.entry;
    busy(saveDefaults, true);
    defaultFeedback.textContent = '';
    try {
      const saved = await card.call('charge/rates', {entry_id: entry, rates});
      if (entry === card.entry) {
        for (const mode of Object.keys(inputs)) inputs[mode].value = format.format(saved[mode]);
        defaultFeedback.textContent = '저장했어요. 진행 중인 충전의 추정과 새 기록에 적용돼요.';
      }
    } catch (error) {
      defaultFeedback.textContent = error.message || '기본 단가를 저장하지 못했어요.';
    } finally {
      busy(saveDefaults, false);
    }
  };
  card.$('vehicleManageList').after(autoLocCard);
  pane.append(heading, defaultsTitle, defaults, element('h4', 'tariff-section-title', '자주 가는 충전소'), list, status);
  card.$('vehicleManageDialog').querySelector('.settings-content').append(pane);

  async function render(message = '') {
    const entry = card.entry;
    status.textContent = message;
    list.replaceChildren();
    try {
      const [favorites, rates] = await Promise.all([
        card.call('favorite/list', {entry_id: entry}), card.call('charge/rates', {entry_id: entry}),
      ]);
      if (entry !== card.entry || pane.hidden) return;
      defaultsTitle.hidden = defaults.hidden = !rates;
      defaultFeedback.textContent = '';
      if (rates) for (const mode of Object.keys(inputs)) inputs[mode].value = format.format(rates[mode]);
      if (!rates) {
        list.append(element('p', 'note', '연결된 전기차에서 충전 단가를 설정할 수 있어요.'));
        return;
      }
      list.replaceChildren(...favorites.map(favorite => renderFavorite(favorite, entry)));
      if (!favorites.length) list.append(element('p', 'note', '등록된 자주 가는 충전소가 없어요.'));
    } catch (error) {
      status.textContent = error.message || '즐겨찾기 충전소를 불러오지 못했어요.';
    }
  }

  function renderFavorite(favorite, entry) {
    const section = element('section', 'tariff-card');
    section.dataset.favoriteTariff = favorite.id;
    const price = favorite.unit_price_krw;
    section.dataset.priced = String(price != null);
    const info = element('div', 'tariff-info');
    const place = element('div', 'tariff-place');
    const name = favorite.location.name;
    place.append(element('strong', '', name), element('small', '', favorite.location.address));
    const identity = element('div', 'tariff-identity');
    const icon = element('span', 'tariff-icon');
    icon.innerHTML = '<svg class="j-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8L6.6 20l1-6-4.4-4.4 6.1-.9z"/></svg>';
    icon.setAttribute('aria-hidden', 'true');
    identity.append(icon, place);
    const current = element('div', price == null ? 'tariff-unset' : 'tariff-current');
    if (price == null) current.textContent = '단가 미설정';
    else current.append(element('b', '', format.format(price)), element('small', '', '원/kWh'));
    info.append(identity, current);
    const actions = element('div', 'tariff-actions');
    const edit = button(price == null ? '단가 추가' : '단가 수정', openEditor);
    if (price == null) edit.classList.add('tariff-primary');
    actions.append(edit);
    if (price != null) {
      const remove = button('단가 삭제', confirmRemoval);
      remove.classList.add('tariff-delete');
      actions.append(remove);
    }
    const forget = button('즐겨찾기 삭제', confirmForget);
    forget.classList.add('tariff-forget');
    actions.append(forget);
    const editor = element('form', 'tariff-actions');
    editor.hidden = true;
    const label = element('label', 'tariff-input');
    const input = rateInput(`${name} 고정 충전 단가`);
    label.append(input, element('span', '', '원/kWh'));
    const save = button('저장');
    save.type = 'submit';
    save.classList.add('tariff-primary');
    const cancel = button('취소', closeEditor);
    const controls = element('div', 'tariff-controls');
    controls.append(save, cancel);
    editor.append(label, controls);
    editor.addEventListener('submit', async event => {
      event.preventDefault();
      const value = readRate(input);
      if (value === null || value > 1_000_000) {
        status.textContent = '0~1,000,000원/kWh 범위의 정수 단가를 입력해 주세요.';
        input.focus();
        return;
      }
      busy(save, true);
      try { await update(value); } finally { busy(save, false); }
    });
    section.append(info, actions, editor);
    return section;

    function openEditor() {
      status.textContent = '';
      input.value = price == null ? '' : format.format(price);
      actions.hidden = true;
      editor.hidden = false;
      input.focus();
      input.select();
    }

    function closeEditor() {
      editor.hidden = true;
      actions.hidden = false;
      status.textContent = '';
      edit.focus();
    }

    async function confirmRemoval(event) {
      const control = event.currentTarget;
      if (!await card.ask(`${name}의 고정 단가를 삭제할까요? 이미 기록에 적용된 단가는 보관돼요.`)) return;
      busy(control, true);
      try { await update(null); } finally { busy(control, false); }
    }

    // 즐겨찾기 자체를 지운다. 단가만 지우는 것과 다르며 이미 저장한 기록은 바꾸지 않는다.
    async function confirmForget(event) {
      const control = event.currentTarget;
      const rate = price == null ? '' : '정해 둔 단가도 더는 적용되지 않아요. ';
      if (!await card.ask(`${name} 즐겨찾기를 삭제할까요?\n${rate}이미 저장한 기록은 그대로예요.`)) return;
      busy(control, true);
      try {
        await card.call('favorite/delete', {entry_id: entry, favorite_id: favorite.id});
        if (entry === card.entry) card.favorites = (card.favorites || []).filter(item => item.id !== favorite.id);
        await render(`${name} 즐겨찾기를 삭제했어요.`);
      } catch (error) {
        status.textContent = error.message || '자주 가는 충전소를 삭제하지 못했어요.';
        busy(control, false);
      }
    }

    async function update(value) {
      try {
        await card.call('favorite/rate', {entry_id: entry, favorite_id: favorite.id, unit_price_krw: value});
        await render(value == null ? `${name}의 고정 단가를 삭제했어요.` : `${name}에 ${format.format(value)}원/kWh를 저장했어요.`);
        list.querySelector(`[data-favorite-tariff="${CSS.escape(favorite.id)}"] button`)?.focus();
      } catch (error) {
        status.textContent = error.message || '단가를 저장하지 못했어요.';
      }
    }
  }

  return render;
}
