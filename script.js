// === ИГРОВЫЕ ДАННЫЕ ===
const BASE_INTERVAL = 1000;
const TIME_PER_SECOND = 0.01;
const game = {
    energy: 0.0,
    time: 0.0,
    baseProduction: 0.1,
    productionMultiplier: 1,
    productionPrice: 1,
    productionMarkup: 25,
    markupReductionPrice: 1e11,
    exponentReductionCount: 0,
    nextExponentClickAt: 0,
    timeSpeedClicks: 0,
    nextTimeSpeedClickAt: 0,
    passivePrice: 10,
    passiveCount: 0,
    passiveGrowthCount: 0,
    passiveGrowthPrice: 1e10,
    passiveEarnedPercent: 0,
    timeUpgradePrice: 2000,
    timeUpgradeCount: 0,
    timeBonusMultiplier: 1,
    timeRateCount: 0,
    timeRateEnergyPrice: 1e9,
    timeRateTimePrice: 5,
    interval: BASE_INTERVAL,
};

const initialGame = Object.freeze({ ...game });
const SAVE_KEY = 'energy-incremental-save-v1';
let lastTickAt = Date.now();
let savingEnabled = true;

// === DOM ===
const energyAmounts = document.querySelectorAll('.energy-amount');
const energyRates = document.querySelectorAll('.energy-rate');
const progressButtons = document.querySelectorAll('.placeholder-button[data-energy-cost]');
const productionButton = document.querySelector('[data-upgrade="production"]');
const passiveButton = document.querySelector('[data-upgrade="passive"]');
const productionPriceText = document.getElementById('production-price');
const passivePriceText = document.getElementById('passive-price');
const passiveGrowthButton = document.querySelector('[data-upgrade="passive-growth"]');
const passiveGrowthPriceText = document.getElementById('passive-growth-price');
const productionMarkupText = document.getElementById('production-markup');
const passiveExponentText = document.getElementById('passive-exponent');
const timeExponentText = document.getElementById('time-exponent');
const markupReductionButton = document.querySelector('[data-upgrade="markup-reduction"]');
const markupReductionPriceText = document.getElementById('markup-reduction-price');
const markupReductionDescription = document.getElementById('markup-reduction-description');
const markupReductionAmount = document.getElementById('markup-reduction-amount');
const exponentReductionButton = document.querySelector('[data-upgrade="exponent-reduction"]');
const exponentCooldownText = document.getElementById('exponent-cooldown');
const exponentPriceText = document.getElementById('exponent-price');
const initialExponentPriceHTML = exponentPriceText.innerHTML;
const timeSpeedButton = document.querySelector('[data-upgrade="time-speed"]');
const timeSpeedPriceText = document.getElementById('time-speed-price');
const initialTimeSpeedPriceHTML = timeSpeedPriceText.innerHTML;
const timeSpeedCooldownText = document.getElementById('time-speed-cooldown');
const autoTimeSpeed = document.getElementById('auto-time-speed');
const autoTimeSpeedAmount = document.getElementById('auto-time-speed-amount');
const autoPassiveGrowth = document.getElementById('auto-passive-growth');
const timeUpgradeButton = document.querySelector('[data-upgrade="time"]');
const timeUpgradePriceText = document.getElementById('time-upgrade-price');
const timeRateButton = document.querySelector('[data-upgrade="time-rate"]');
const timeRateEnergyPriceText = document.getElementById('time-rate-energy-price');
const timeRateTimePriceText = document.getElementById('time-rate-time-price');
const passiveTotalText = document.getElementById('passive-total');
const timeUpgradeHint = document.getElementById('time-upgrade-hint');
const autoTimeBonus = document.getElementById('auto-time-bonus');
const automationBonus = document.getElementById('automation-bonus');
const timeRates = document.querySelectorAll('.time-rate');
const timeBonusPreview = document.getElementById('time-bonus-preview');
const timeBonusPrefix = document.getElementById('time-bonus-prefix');
const timeBonusSymbol = document.getElementById('time-bonus-symbol');
const timeBonusSuffix = document.getElementById('time-bonus-suffix');
const timeAmounts = document.querySelectorAll('.time-display .time-amount');
const autoEnergyAmount = document.getElementById('auto-energy-amount');
const autoInterval = document.getElementById('auto-interval');
const autoTimeAmount = document.getElementById('auto-time-amount');
const autoPassiveTextSpan = document.getElementById('auto-passive-text');
const autoPassiveContainer = document.getElementById('automation-passive');
const debugBoostBtn = document.getElementById('debug-boost-btn');
const debugBoost1000Btn = document.getElementById('debug-boost-1000-btn');
const debugBoost1e6Btn = document.getElementById('debug-boost-1e6-btn');
// === DOM ДЛЯ САЙДБАРА ===
const energyTabButton = document.getElementById('energy-tab-button');
const energyDropdownSidebar = document.getElementById('energy-dropdown-sidebar');
const dropdownHeader = document.getElementById('energy-dropdown-header');
const dropdownArrow = document.getElementById('dropdown-arrow');
const dropdownListSidebar = document.getElementById('dropdown-list-sidebar');
const dropdownItemsSidebar = document.querySelectorAll('#energy-dropdown-sidebar .dropdown-item');

// === ПАНЕЛИ ПОДВКЛАДОК ===
const subtabPanels = {
    columns: document.getElementById('subtab-columns'),
    dimensions: document.getElementById('subtab-dimensions')
};
const energyDisplayBlock = document.getElementById('energy-display');
const separatorLine = document.getElementById('separator');

let selectedSubtab = 'columns';
let isDropdownExpanded = true;

// === ВСПОМОГАТЕЛЬНЫЕ ===
function getActiveTab() {
    const energyPanel = document.getElementById('tab-energy');
    const autoPanel = document.getElementById('tab-automation');
    const settingsPanel = document.getElementById('tab-settings');
    if (energyPanel.classList.contains('active')) return 'energy';
    if (autoPanel.classList.contains('active')) return 'automation';
    if (settingsPanel.classList.contains('active')) return 'settings';
    return 'energy';
}

function formatNumber(value) {
    if (value < 0) return '-' + formatNumber(-value);
    if (value === 0) return '0.00';
    if (value <= 1000) return value.toFixed(2);
    if (value >= 1e9) {
        let exp = Math.floor(Math.log10(value));
        let mantissa = value / Math.pow(10, exp);
        mantissa = Math.round(mantissa * 100) / 100;
        return mantissa + 'e' + exp;
    }
    if (value >= 100000) {
        let intPart = Math.floor(value);
        return intPart.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    }
    return Math.floor(value).toString();
}

function formatTimeRate(value) {
    if (value >= 1e9) return Number(value.toPrecision(10)).toString();
    const [whole, decimals = ''] = value.toFixed(10).split('.');
    return whole + '.' + decimals.replace(/0+$/, '').padEnd(2, '0');
}

function formatPercent(value) {
    return Number(value.toFixed(6)).toString();
}

function getPassivePercent() {
    return game.passiveCount * 5 + game.passiveEarnedPercent;
}

function getPassiveExponent() {
    return 3.5 - game.exponentReductionCount * 0.001;
}

function getTimeExponent() {
    return 2 - game.exponentReductionCount * 0.001;
}

function formatExponent(value) {
    return Number(value.toFixed(3)).toString();
}

function getTimeBonus() {
    return game.timeBonusMultiplier;
}

function getTimeRate() {
    return TIME_PER_SECOND * (1 + game.timeRateCount) * (1 + game.timeSpeedClicks * 0.00001);
}

function getProductionPerTick() {
    return game.baseProduction * game.productionMultiplier * (1 + getPassivePercent() / 100) * getTimeBonus();
}

// Сумма всех игровых тиков за прошедшее время, включая рост пассивного бонуса.
function advanceGameTo(now) {
    if (now < lastTickAt) {
        lastTickAt = now;
        return;
    }
    const ticks = Math.floor((now - lastTickAt) / game.interval);
    if (ticks <= 0) return;

    const passivePerTick = game.passiveGrowthCount * 0.001 * game.interval / 60000;
    const basePerTick = game.baseProduction * game.productionMultiplier * getTimeBonus();
    const passiveFactorSum = ticks * (1 + getPassivePercent() / 100) +
        (passivePerTick / 100) * ticks * (ticks - 1) / 2;

    game.energy += basePerTick * passiveFactorSum;
    game.time += ticks * getTimeRate() * game.interval / 1000;
    game.passiveEarnedPercent += ticks * passivePerTick;
    lastTickAt += ticks * game.interval;
}

function showSaveWarning(message) {
    const warning = document.getElementById('save-warning');
    warning.textContent = message;
    warning.hidden = false;
}

function saveGame() {
    if (!savingEnabled) return;
    if (!Object.values(game).every(Number.isFinite) || !Number.isFinite(lastTickAt)) {
        savingEnabled = false;
        showSaveWarning('Сохранение приостановлено: число превысило предел игры.');
        return;
    }
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({
            version: 1,
            savedAt: Date.now(),
            lastTickAt,
            game
        }));
    } catch (error) {
        savingEnabled = false;
        showSaveWarning('Не удалось сохранить игру. Проверьте доступ браузера к хранилищу.');
        console.error('Ошибка сохранения:', error);
    }
}

function loadGame() {
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return;
        const save = JSON.parse(raw);
        // Старые сохранения не содержали улучшения скорости Времени.
        if (save && save.version === 1 && save.game && typeof save.game === 'object') {
            if (!Object.prototype.hasOwnProperty.call(save.game, 'timeSpeedClicks')) save.game.timeSpeedClicks = 0;
            if (!Object.prototype.hasOwnProperty.call(save.game, 'nextTimeSpeedClickAt')) save.game.nextTimeSpeedClickAt = 0;
        }
        if (!save || save.version !== 1 || !save.game ||
            !Number.isFinite(save.lastTickAt) || save.lastTickAt < 0 ||
            !Number.isFinite(save.savedAt) || save.savedAt < 0 ||
            save.lastTickAt > save.savedAt ||
            !Object.keys(game).every(key => typeof save.game[key] === 'number' &&
                Number.isFinite(save.game[key]) && save.game[key] >= 0) ||
            save.game.interval <= 0 || save.game.productionMarkup < 1.5 ||
            ['productionPrice', 'passivePrice', 'markupReductionPrice', 'passiveGrowthPrice',
                'timeUpgradePrice', 'timeRateEnergyPrice', 'timeRateTimePrice']
                .some(key => save.game[key] <= 0) ||
            ['passiveCount', 'passiveGrowthCount', 'timeUpgradeCount', 'timeRateCount',
                'exponentReductionCount', 'timeSpeedClicks'].some(key => !Number.isSafeInteger(save.game[key]))) {
            throw new Error('invalid save');
        }
        Object.keys(game).forEach(key => { game[key] = save.game[key]; });
        lastTickAt = save.lastTickAt;
    } catch (error) {
        savingEnabled = false;
        showSaveWarning('Не удалось прочитать сохранение. Оно не перезаписано.');
        console.error('Ошибка загрузки:', error);
    }
}

function syncAndSave() {
    advanceGameTo(Date.now());
    saveGame();
}

function switchTab(tabId) {
    const tabs = document.querySelectorAll('.tab-button');
    const panels = {
        energy: document.getElementById('tab-energy'),
        automation: document.getElementById('tab-automation'),
        settings: document.getElementById('tab-settings')
    };
    tabs.forEach(t => t.classList.remove('active'));
    const activeButton = document.querySelector(`.tab-button[data-tab="${tabId}"]`);
    if (activeButton) activeButton.classList.add('active');
    Object.values(panels).forEach(p => p.classList.remove('active'));
    if (panels[tabId]) panels[tabId].classList.add('active');
    updateUI();
    fitButtonText();
}

// Подбираем размер текста под доступное место, не меняя размеры кнопки.
function fitButtonText() {
    document.querySelectorAll('.placeholder-button').forEach(button => {
        if (!button.clientWidth || !button.clientHeight) return;
        const content = button.querySelector('.button-content');
        const style = getComputedStyle(button);
        const available = button.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
        // Ищем наибольший размер с шагом 0,25 px, при котором текст помещается.
        let min = 20;
        let max = 192;
        let best = min;
        while (min <= max) {
            const middle = Math.floor((min + max) / 2);
            content.style.fontSize = (middle / 4) + 'px';
            if (content.scrollHeight <= available && content.scrollWidth <= content.clientWidth) {
                best = middle;
                min = middle + 1;
            } else {
                max = middle - 1;
            }
        }
        content.style.fontSize = (best / 4) + 'px';
    });
}

function getClickWindow(count, nextClickAt) {
    if (count === 0) return { open: true, remaining: 0, closesIn: 0 };
    const elapsed = Math.max(0, Date.now() - (nextClickAt - 60000));
    const cycle = Math.max(1, Math.ceil((elapsed - 30000) / 60000));
    const start = cycle * 60000;
    const end = cycle * 60000 + 30000;
    return {
        open: elapsed >= start && elapsed <= end,
        remaining: elapsed < start ? Math.ceil((start - elapsed) / 1000) : 0,
        closesIn: Math.max(0, Math.ceil((end - elapsed) / 1000))
    };
}

function getExponentWindow() {
    return getClickWindow(game.exponentReductionCount, game.nextExponentClickAt);
}

function getTimeSpeedWindow() {
    return getClickWindow(game.timeSpeedClicks, game.nextTimeSpeedClickAt);
}

function updateUpgradeProgress() {
    progressButtons.forEach(button => {
        const unlockedFree = (button.dataset.upgrade === 'exponent-reduction' && game.exponentReductionCount > 0) ||
            (button.dataset.upgrade === 'time-speed' && game.timeSpeedClicks > 0);
        const price = Number(button.dataset.energyCost);
        const requiredTime = Math.max(Number(button.dataset.timeRequired || 0), Number(button.dataset.timeCost || 0));
        const energyProgress = Math.min(1, game.energy / price);
        const timeProgress = requiredTime ? Math.min(1, game.time / requiredTime) : 1;
        const progress = unlockedFree ? 1 : Math.max(0, Math.min(energyProgress, timeProgress));
        const ready = unlockedFree || (game.energy + price * 1e-12 >= price &&
            (!requiredTime || game.time + requiredTime * 1e-12 >= requiredTime));
        const empty = button.clientWidth ? button.clientWidth * progress < 1 : progress === 0;
        button.classList.toggle('empty-bar', empty);
        const implemented = Boolean(button.dataset.upgrade);
        const capped = button.dataset.upgrade === 'markup-reduction' && game.productionMarkup <= 1.5;
        const cooling = (button.dataset.upgrade === 'exponent-reduction' && !getExponentWindow().open) ||
            (button.dataset.upgrade === 'time-speed' && !getTimeSpeedWindow().open);
        button.classList.toggle('ready', ready && implemented && !capped && !cooling);
        button.disabled = !ready || !implemented || capped || cooling;
        button.style.setProperty('--progress', (ready ? 100 : progress * 100) + '%');
    });
}

function updateUI() {
    const active = getActiveTab();
    
    // === ОБНОВЛЯЕМ ЭНЕРГИЮ ВО ВСЕХ МЕСТАХ ===
    const rate = getProductionPerTick() * 1000 / game.interval;
    energyRates.forEach(el => {
        el.textContent = '+' + formatNumber(rate) + ' Энергии/сек';
    });
    energyAmounts.forEach(el => {
        el.textContent = formatNumber(game.energy);
    });


    timeRates.forEach(el => {
        el.textContent = '+' + formatTimeRate(getTimeRate()) + ' Времени/сек';
    });
    timeAmounts.forEach(el => {
        el.textContent = formatNumber(game.time);
    });

    const preview = formatNumber(game.time * (game.timeUpgradeCount > 0 ? 0.1 : 1));
    if (timeBonusPreview.textContent !== preview) {
        timeBonusPreview.textContent = preview;
        if (getActiveTab() === 'energy' && selectedSubtab === 'columns') fitButtonText();
    }

    productionButton.dataset.energyCost = game.productionPrice;
    passiveButton.dataset.energyCost = game.passivePrice;
    passiveGrowthButton.dataset.energyCost = game.passiveGrowthPrice;
    markupReductionButton.dataset.energyCost = game.markupReductionPrice;
    timeUpgradeButton.dataset.energyCost = game.timeUpgradePrice;
    timeRateButton.dataset.energyCost = game.timeRateEnergyPrice;
    timeRateButton.dataset.timeCost = game.timeRateTimePrice;
    productionPriceText.textContent = formatNumber(game.productionPrice);
    passivePriceText.textContent = formatNumber(game.passivePrice);
    passiveGrowthPriceText.textContent = formatNumber(game.passiveGrowthPrice);
    markupReductionPriceText.textContent = formatNumber(game.markupReductionPrice);
    productionMarkupText.textContent = formatExponent(game.productionMarkup);
    passiveExponentText.textContent = formatExponent(getPassiveExponent());
    timeExponentText.textContent = formatExponent(getTimeExponent());
    const capped = game.productionMarkup <= 1.5;
    markupReductionDescription.firstChild.textContent = capped ? 'Достигнут предел наценки ×1.5 ' : 'Уменьшить множитель наценки на 1 кнопку на ';
    markupReductionAmount.textContent = capped ? '' : '-' + formatExponent(Math.min(1, game.productionMarkup - 1.5));
    const windowState = getExponentWindow();
    if (game.exponentReductionCount > 0) exponentPriceText.textContent = 'Цена: Бесплатно';
    exponentCooldownText.style.display = game.exponentReductionCount ? 'block' : 'none';
    exponentCooldownText.textContent = windowState.open
        ? 'Можно нажать (ещё ' + windowState.closesIn + ' сек)'
        : 'До окна нажатия: ' + windowState.remaining + ' сек';
    const speedWindow = getTimeSpeedWindow();
    if (game.timeSpeedClicks > 0) timeSpeedPriceText.textContent = 'Цена: Бесплатно';
    timeSpeedCooldownText.style.display = game.timeSpeedClicks ? 'block' : 'none';
    timeSpeedCooldownText.textContent = speedWindow.open
        ? 'Можно нажать (ещё ' + speedWindow.closesIn + ' сек)'
        : 'До окна нажатия: ' + speedWindow.remaining + ' сек';
    timeUpgradePriceText.textContent = formatNumber(game.timeUpgradePrice);
    timeRateEnergyPriceText.textContent = formatNumber(game.timeRateEnergyPrice);
    timeRateTimePriceText.textContent = formatNumber(game.timeRateTimePrice);
    passiveTotalText.textContent = formatPercent(getPassivePercent());
    timeBonusPrefix.textContent = game.timeUpgradeCount ? 'Бонус к множителю ' : 'Время даёт бонус ';
    timeBonusSymbol.textContent = game.timeUpgradeCount ? '+' : '*';
    timeBonusSuffix.textContent = game.timeUpgradeCount ? ' ' : ' к скорости роста Энергии ';
    timeUpgradeHint.textContent = game.timeUpgradeCount ? '(в 10 раз меньше текущего времени)' : '(следующий бонус в 10 раз меньше и не будет уменьшаться)';
    updateUpgradeProgress();

    const showDropdown = true;
    if (showDropdown) {
        energyTabButton.style.display = 'none';
        energyDropdownSidebar.style.display = 'block';
        if (active === 'energy') {
            dropdownHeader.classList.add('active');
        } else {
            dropdownHeader.classList.remove('active');
        }
        dropdownHeader.setAttribute('aria-expanded', String(isDropdownExpanded));
        dropdownArrow.textContent = isDropdownExpanded ? '▾' : '▸';
        if (isDropdownExpanded) {
            dropdownListSidebar.classList.remove('collapsed');
        } else {
            dropdownListSidebar.classList.add('collapsed');
        }
        dropdownItemsSidebar.forEach(item => {
            item.classList.remove('active');
            if (active === 'energy' && item.dataset.subtab === selectedSubtab) {
                item.classList.add('active');
            }
        });
    } else {
        energyTabButton.style.display = 'block';
        energyDropdownSidebar.style.display = 'none';
        if (active === 'energy') {
            energyTabButton.classList.add('active');
        } else {
            energyTabButton.classList.remove('active');
        }
    }

    if (active === 'energy') {
        const isDimensions = (selectedSubtab === 'dimensions');
        if (isDimensions) {
            energyDisplayBlock.style.display = 'none';
            separatorLine.style.display = 'none';
        } else {
            energyDisplayBlock.style.display = 'block';
            separatorLine.style.display = 'block';
        }

        Object.keys(subtabPanels).forEach(key => {
            subtabPanels[key].classList.remove('active');
        });
        if (subtabPanels[selectedSubtab]) {
            subtabPanels[selectedSubtab].classList.add('active');
        }
    }

    if (active === 'automation') {
        const productionPerTick = getProductionPerTick();
        let intervalDisplay;
        if (game.interval >= 1000) {
            intervalDisplay = (game.interval / 1000).toFixed(1) + ' сек';
        } else {
            intervalDisplay = Math.round(game.interval) + ' мс';
        }
        autoEnergyAmount.textContent = '+' + formatNumber(productionPerTick);
        autoInterval.textContent = intervalDisplay;
        autoTimeAmount.textContent = '+' + formatTimeRate(getTimeRate());
        autoTimeSpeed.style.display = game.timeSpeedClicks ? 'block' : 'none';
        autoTimeSpeedAmount.textContent = '+' + formatPercent(game.timeSpeedClicks * 0.001) + '%';
        automationBonus.style.display = game.timeUpgradeCount ? 'block' : 'none';
        autoTimeBonus.textContent = '*' + formatNumber(getTimeBonus());

        autoPassiveContainer.style.display = game.passiveCount > 0 || game.timeUpgradeCount > 0 || game.passiveGrowthCount > 0 ? 'block' : 'none';
        autoPassiveTextSpan.textContent = 'Вы пассивно получаете +' + formatPercent(getPassivePercent()) + '% к вашему росту';
        autoPassiveGrowth.style.display = game.passiveGrowthCount ? 'block' : 'none';
        autoPassiveGrowth.textContent = 'Пассивный доход растёт на +' + formatPercent(game.passiveGrowthCount * 0.001) + '% за минуту';
    }
}

function buyUpgrade(type) {
    advanceGameTo(Date.now());
    const price = type === 'production' ? game.productionPrice : type === 'passive' ? game.passivePrice : type === 'time' ? game.timeUpgradePrice : type === 'time-rate' ? game.timeRateEnergyPrice : type === 'passive-growth' ? game.passiveGrowthPrice : type === 'markup-reduction' ? game.markupReductionPrice : type === 'time-speed' ? (game.timeSpeedClicks > 0 ? 0 : 10000) : game.exponentReductionCount > 0 ? 0 : 1e13;
    if (type === 'markup-reduction' && game.productionMarkup <= 1.5) return;
    if (type === 'time-speed' && !getTimeSpeedWindow().open) return;
    if (type === 'exponent-reduction' && (!getExponentWindow().open || (game.exponentReductionCount === 0 && game.time + 30e-12 < 30))) return;
    if (type === 'time-rate' && game.time + game.timeRateTimePrice * 1e-12 < game.timeRateTimePrice) return;
    if (type === 'time' && game.time + 1e-12 < 1) return;
    if (game.energy + price * 1e-12 < price) return;
    game.energy = Math.max(0, game.energy - price);
    if (type === 'production') {
        game.productionMultiplier *= 10;
        game.productionPrice *= game.productionMarkup;
    } else if (type === 'passive') {
        game.passiveCount++;
        game.passivePrice = Math.pow(game.passivePrice, getPassiveExponent());
    } else if (type === 'time') {
        if (game.timeUpgradeCount === 0) {
            game.timeBonusMultiplier = game.time;
        } else {
            game.timeBonusMultiplier += game.time * 0.1;
        }
        game.timeUpgradeCount++;
        game.timeUpgradePrice = Math.pow(game.timeUpgradePrice, getTimeExponent());
    } else if (type === 'time-rate') {
        game.time = Math.max(0, game.time - game.timeRateTimePrice);
        game.timeRateCount++;
        game.timeRateEnergyPrice *= 100;
        game.timeRateTimePrice *= 2;
    } else if (type === 'passive-growth') {
        game.passiveGrowthCount++;
        game.passiveGrowthPrice *= 2;
    } else if (type === 'markup-reduction') {
        game.productionMarkup = Math.max(1.5, game.productionMarkup - 1);
        game.markupReductionPrice *= 2.5;
    } else if (type === 'exponent-reduction') {
        if (game.exponentReductionCount === 0) game.time = Math.max(0, game.time - 30);
        game.exponentReductionCount++;
        game.nextExponentClickAt = Date.now() + 60000;
    } else if (type === 'time-speed') {
        game.timeSpeedClicks++;
        game.nextTimeSpeedClickAt = Date.now() + 60000;
    }
    saveGame();
    updateUI();
    fitButtonText();
}

function resetGame() {
    const confirmation = document.getElementById('reset-confirm');
    if (!confirmation.checked) return;
    confirmation.checked = false;
    document.getElementById('reset-save-btn').disabled = true;
    Object.assign(game, initialGame);
    lastTickAt = Date.now();
    selectedSubtab = 'columns';
    isDropdownExpanded = true;
    exponentPriceText.innerHTML = initialExponentPriceHTML;
    timeSpeedPriceText.innerHTML = initialTimeSpeedPriceHTML;
    document.getElementById('save-warning').hidden = true;
    savingEnabled = true;
    saveGame();
    switchTab('energy');
    startGameLoop();
}

// === DEBUG ===
function debugBoost(multiplier) {
    advanceGameTo(Date.now());
    game.productionMultiplier *= multiplier;
    saveGame();
    updateUI();
    console.log(`Debug: productionMultiplier умножен на ${multiplier}, теперь =`, game.productionMultiplier);
}

let timer = null;
function startGameLoop() {
    if (timer) clearInterval(timer);
    timer = setInterval(() => {
        advanceGameTo(Date.now());
        updateUI();
    }, game.interval);
}

function toggleDropdown() {
    if (getActiveTab() !== 'energy') {
        isDropdownExpanded = true;
        switchTab('energy');
        return;
    }
    isDropdownExpanded = !isDropdownExpanded;
    updateUI();
}

function selectSubtab(subtabId) {
    selectedSubtab = subtabId;
    switchTab('energy');
    updateUI();
    fitButtonText();
}

document.addEventListener('DOMContentLoaded', function() {
    const tabs = document.querySelectorAll('.tab-button');
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const tabId = this.dataset.tab;
            if (tabId) switchTab(tabId);
        });
    });

    dropdownHeader.addEventListener('click', toggleDropdown);

    dropdownItemsSidebar.forEach(item => {
        item.addEventListener('click', function() {
            const subtab = this.dataset.subtab;
            if (subtab) selectSubtab(subtab);
        });
    });

    const resetConfirmation = document.getElementById('reset-confirm');
    const resetButton = document.getElementById('reset-save-btn');
    resetConfirmation.checked = false;
    resetButton.disabled = true;
    resetConfirmation.addEventListener('change', () => {
        resetButton.disabled = !resetConfirmation.checked;
    });
    resetButton.addEventListener('click', resetGame);
    productionButton.addEventListener('click', () => buyUpgrade('production'));
    passiveButton.addEventListener('click', () => buyUpgrade('passive'));
    timeUpgradeButton.addEventListener('click', () => buyUpgrade('time'));
    timeRateButton.addEventListener('click', () => buyUpgrade('time-rate'));
    passiveGrowthButton.addEventListener('click', () => buyUpgrade('passive-growth'));
    markupReductionButton.addEventListener('click', () => buyUpgrade('markup-reduction'));
    exponentReductionButton.addEventListener('click', () => buyUpgrade('exponent-reduction'));
    timeSpeedButton.addEventListener('click', () => buyUpgrade('time-speed'));
    debugBoostBtn.addEventListener('click', function() { debugBoost(10); });
    debugBoost1000Btn.addEventListener('click', function() { debugBoost(1000); });
    debugBoost1e6Btn.addEventListener('click', function() { debugBoost(1000000); });
    loadGame();
    advanceGameTo(Date.now());
    saveGame();
    updateUI();
    fitButtonText();
    setInterval(syncAndSave, 5000);
    document.addEventListener('visibilitychange', () => {
        syncAndSave();
        if (document.visibilityState === 'visible') updateUI();
    });
    window.addEventListener('storage', event => {
        if (event.key === SAVE_KEY && event.newValue !== null) {
            savingEnabled = false;
            showSaveWarning('Игра открыта в другой вкладке. Сохранение в этой вкладке отключено.');
        }
    });
    window.addEventListener('pagehide', syncAndSave);
    window.addEventListener('beforeunload', syncAndSave);
    window.addEventListener('resize', fitButtonText);
    if (document.fonts) document.fonts.ready.then(fitButtonText);
    startGameLoop();
});
