// ===== Smart TV Control - Frontend (talks to /api on the backend) =====

(function() {
    'use strict';

    // ============ DOM ============
    const viewManager = document.getElementById('viewManager');
    const viewRemote = document.getElementById('viewRemote');
    const tvListEl = document.getElementById('tvList');
    const emptyState = document.getElementById('emptyState');
    const btnAddTv = document.getElementById('btnAddTv');
    const btnRefresh = document.getElementById('btnRefresh');
    const btnBackManager = document.getElementById('btnBackManager');
    const modalOverlay = document.getElementById('modalOverlay');
    const modalTitle = document.getElementById('modalTitle');
    const tvForm = document.getElementById('tvForm');
    const btnCloseModal = document.getElementById('btnCloseModal');
    const btnCancelModal = document.getElementById('btnCancelModal');
    const tvIdInput = document.getElementById('tvId');
    const tvNameInput = document.getElementById('tvName');
    const tvBrandSelect = document.getElementById('tvBrand');
    const tvIpInput = document.getElementById('tvIp');
    const brandHelp = document.getElementById('brandHelp');
    const currentTvName = document.getElementById('currentTvName');
    const currentTvStatus = document.getElementById('currentTvStatus');
    const connectionStatus = document.getElementById('connectionStatus');
    const irIndicator = document.getElementById('irIndicator');
    const signalStatus = document.getElementById('signalStatus');
    const toast = document.getElementById('toast');
    const pairOverlay = document.getElementById('pairOverlay');
    const pinInput = document.getElementById('pinInput');
    const btnSubmitPin = document.getElementById('btnSubmitPin');
    const btnCancelPair = document.getElementById('btnCancelPair');
    const pairStatus = document.getElementById('pairStatus');

    // ============ STATE ============
    let devices = [];
    let currentTv = null;
    let pollInterval = null;

    // ============ API ============
    async function api(method, url, body) {
        const opts = { method, headers: {} };
        if (body) {
            opts.headers['Content-Type'] = 'application/json';
            opts.body = JSON.stringify(body);
        }
        const res = await fetch(url, opts);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        return data;
    }

    // ============ HELP TEXT ============
    const brandHelpText = {
        androidtv: '<b>Android TV / Google TV:</b> La primera vez aparecera un PIN de 6 digitos en pantalla. Tras pulsar la TV en la lista te lo pedira para emparejar. Funciona con KODAK, TCL Google TV, Sony Google TV, Hisense Vidaa, Chromecast con Google TV...',
        samsung: '<b>Samsung Tizen (2016+):</b> La 1a vez la TV pedira autorizacion. Acepta con el mando original.',
        lg: '<b>LG webOS:</b> Activa "LG Connect Apps" en Ajustes &rarr; Red. La 1a vez aparecera un prompt en la TV.',
        sony: '<b>Sony Bravia:</b> Configura Pre-Shared Key en Ajustes &rarr; Red &rarr; Configuracion remota. Editala y anade la PSK como token al editar el dispositivo (manualmente en data/devices.json por ahora).',
        roku: '<b>Roku / TCL Roku:</b> Sin emparejamiento. Funciona inmediatamente.',
        philips: '<b>Philips JointSpace:</b> Modelos 2014+. Activa "Easy Pair" en Ajustes.',
        cast: '<b>Chromecast / Cast Receiver:</b> Solo control limitado. Mejor controla los dispositivos Cast con Google TV.',
        airplay: '<b>AirPlay:</b> Detectado. Control limitado desde web (los TVs Apple-compatibles requieren protocolos de Apple).'
    };

    function updateBrandHelp() {
        const brand = tvBrandSelect.value;
        if (brandHelpText[brand]) {
            brandHelp.innerHTML = brandHelpText[brand];
            brandHelp.classList.add('show');
        } else {
            brandHelp.classList.remove('show');
        }
    }

    // ============ DEVICE LIST ============
    async function loadDevices() {
        try {
            const { devices: list } = await api('GET', '/api/devices');
            devices = list;
            renderTvList();
        } catch (e) {
            showToast('No se pudo conectar al servidor', 'error');
            console.error(e);
        }
    }

    function brandLabel(brand) {
        return ({
            androidtv: 'Android TV', samsung: 'Samsung', lg: 'LG', roku: 'Roku',
            sony: 'Sony', philips: 'Philips', cast: 'Cast', airplay: 'AirPlay'
        })[brand] || brand;
    }

    function renderTvList() {
        tvListEl.innerHTML = '';
        if (devices.length === 0) {
            emptyState.classList.add('show');
            return;
        }
        emptyState.classList.remove('show');

        devices.forEach(tv => {
            const card = document.createElement('div');
            card.className = 'tv-card';
            card.dataset.id = tv.id;
            const badges = [];
            if (tv.discovered) badges.push('<span class="badge badge-discovered">mDNS</span>');
            if (tv.online) badges.push('<span class="badge badge-online">online</span>');
            if (tv.paired) badges.push('<span class="badge badge-paired">emparejada</span>');

            card.innerHTML = `
                <div class="tv-card-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="2" y="3" width="20" height="14" rx="2"/>
                        <path d="M8 21h8M12 17v4"/>
                    </svg>
                </div>
                <div class="tv-card-info">
                    <div class="tv-card-name">${escapeHtml(tv.name)}</div>
                    <div class="tv-card-meta">
                        <span class="tv-card-brand">${brandLabel(tv.brand)}</span>
                        <span>${tv.ip}</span>
                    </div>
                    <div class="tv-card-badges">${badges.join('')}</div>
                </div>
                <div class="tv-card-actions">
                    <button class="btn-icon btn-edit" title="Editar" data-action="edit">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                    </button>
                    <button class="btn-icon btn-delete" title="Eliminar" data-action="delete">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3,6 5,6 21,6"/>
                            <path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/>
                        </svg>
                    </button>
                </div>
            `;
            tvListEl.appendChild(card);
        });
    }

    function escapeHtml(s) {
        const div = document.createElement('div');
        div.textContent = String(s ?? '');
        return div.innerHTML;
    }

    // ============ MODAL ADD/EDIT ============
    function openModal(tv) {
        if (tv) {
            modalTitle.textContent = 'Editar Smart TV';
            tvIdInput.value = tv.id;
            tvNameInput.value = tv.name;
            tvBrandSelect.value = tv.brand;
            tvIpInput.value = tv.ip;
        } else {
            modalTitle.textContent = 'Anadir Smart TV';
            tvForm.reset();
            tvIdInput.value = '';
        }
        updateBrandHelp();
        modalOverlay.classList.add('show');
        setTimeout(() => tvNameInput.focus(), 100);
    }
    function closeModal() { modalOverlay.classList.remove('show'); }

    tvForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            await api('POST', '/api/devices', {
                name: tvNameInput.value.trim(),
                brand: tvBrandSelect.value,
                ip: tvIpInput.value.trim()
            });
            closeModal();
            showToast('TV guardada', 'success');
            await loadDevices();
        } catch (e) {
            showToast(e.message, 'error');
        }
    });

    tvBrandSelect.addEventListener('change', updateBrandHelp);
    btnAddTv.addEventListener('click', () => openModal(null));
    btnCloseModal.addEventListener('click', closeModal);
    btnCancelModal.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeModal();
    });

    btnRefresh.addEventListener('click', async () => {
        btnRefresh.classList.add('spinning');
        try {
            await api('POST', '/api/discover/refresh');
            await loadDevices();
            showToast('Buscando TVs...', 'success');
        } catch (e) {
            showToast(e.message, 'error');
        } finally {
            setTimeout(() => btnRefresh.classList.remove('spinning'), 1000);
        }
    });

    // ============ TV CARD CLICKS ============
    tvListEl.addEventListener('click', async (e) => {
        const card = e.target.closest('.tv-card');
        if (!card) return;
        const tv = devices.find(t => t.id === card.dataset.id);
        if (!tv) return;

        const actionBtn = e.target.closest('[data-action]');
        if (actionBtn) {
            e.stopPropagation();
            const act = actionBtn.dataset.action;
            if (act === 'edit') {
                openModal(tv);
            } else if (act === 'delete') {
                if (confirm(`Eliminar "${tv.name}"?`)) {
                    try {
                        await api('DELETE', `/api/devices/${tv.id}`);
                        showToast('TV eliminada', 'success');
                        await loadDevices();
                    } catch (err) { showToast(err.message, 'error'); }
                }
            }
            return;
        }

        // Open remote — for Android TV, check if needs pairing
        if (tv.brand === 'androidtv' && !tv.paired) {
            await startPairing(tv);
            return;
        }
        openRemoteFor(tv);
    });

    // ============ PAIRING (Android TV) ============
    async function startPairing(tv) {
        currentTv = tv;
        pairStatus.textContent = `Conectando a ${tv.name}...`;
        pairOverlay.classList.add('show');
        pinInput.value = '';
        try {
            await api('POST', `/api/devices/${tv.id}/pair`);
            pairStatus.textContent = `Introduce el PIN que aparece en ${tv.name}`;
            setTimeout(() => pinInput.focus(), 100);
        } catch (e) {
            pairStatus.textContent = 'Error: ' + e.message;
        }
    }

    btnSubmitPin.addEventListener('click', submitPin);
    pinInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') submitPin();
    });
    btnCancelPair.addEventListener('click', () => {
        pairOverlay.classList.remove('show');
        currentTv = null;
    });

    async function submitPin() {
        const pin = pinInput.value.trim();
        if (!pin) return;
        if (!currentTv) return;
        pairStatus.textContent = 'Verificando PIN...';
        try {
            await api('POST', `/api/devices/${currentTv.id}/pin`, { pin });
            pairOverlay.classList.remove('show');
            showToast('TV emparejada correctamente', 'success');
            await loadDevices();
            const tv = devices.find(t => t.id === currentTv.id);
            if (tv) openRemoteFor(tv);
        } catch (e) {
            pairStatus.textContent = 'PIN incorrecto: ' + e.message;
        }
    }

    // ============ REMOTE VIEW ============
    function showView(view) {
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        view.classList.add('active');
    }

    function openRemoteFor(tv) {
        currentTv = tv;
        currentTvName.textContent = tv.name;
        setConnectionStatus(tv.online ? 'connected' : 'connecting',
                            tv.online ? 'Conectada' : 'Lista');
        showView(viewRemote);
    }

    btnBackManager.addEventListener('click', () => {
        currentTv = null;
        showView(viewManager);
        loadDevices();
    });

    function setConnectionStatus(status, message) {
        currentTvStatus.classList.remove('connected', 'error', 'connecting');
        currentTvStatus.classList.add(status);
        connectionStatus.textContent = message;
    }

    // ============ SEND COMMAND ============
    async function sendCommand(action) {
        if (!currentTv) return;

        irIndicator.classList.add('active');
        signalStatus.textContent = `Enviando ${action}...`;
        if (navigator.vibrate) navigator.vibrate(30);

        try {
            await api('POST', `/api/devices/${currentTv.id}/key`, { key: action });
            signalStatus.textContent = 'Comando enviado';
            setConnectionStatus('connected', 'Conectada');
        } catch (e) {
            console.error('[ERROR]', e);
            showToast(e.message, 'error');
            setConnectionStatus('error', 'Error');
            signalStatus.textContent = 'Error';
        } finally {
            setTimeout(() => irIndicator.classList.remove('active'), 200);
            setTimeout(() => {
                if (signalStatus.textContent === 'Comando enviado') {
                    signalStatus.textContent = 'Listo para enviar';
                }
            }, 1500);
        }
    }

    // ============ REMOTE BUTTONS ============
    function initRemoteButtons() {
        const buttons = document.querySelectorAll('.btn[data-action]');
        buttons.forEach(button => {
            const action = button.getAttribute('data-action');
            const handlePress = (e) => {
                e.preventDefault();
                sendCommand(action);
                button.style.transform = 'scale(0.9)';
                setTimeout(() => { button.style.transform = ''; }, 150);
            };
            button.addEventListener('touchstart', handlePress, { passive: false });
            button.addEventListener('click', (e) => {
                if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
                handlePress(e);
            });
        });
    }

    // ============ KEYBOARD ============
    function initKeyboard() {
        const keyMap = {
            'ArrowUp':'up','ArrowDown':'down','ArrowLeft':'left','ArrowRight':'right',
            'Enter':'ok','Escape':'back','Backspace':'back',
            ' ':'play_pause','m':'mute','M':'mute',
            '+':'vol_up','-':'vol_down','PageUp':'ch_up','PageDown':'ch_down',
            '0':'0','1':'1','2':'2','3':'3','4':'4','5':'5','6':'6','7':'7','8':'8','9':'9',
            'p':'power','P':'power','i':'info','I':'info',
            'g':'guide','G':'guide','h':'home','H':'home'
        };
        document.addEventListener('keydown', (e) => {
            if (!viewRemote.classList.contains('active')) return;
            if (modalOverlay.classList.contains('show')) return;
            if (pairOverlay.classList.contains('show')) return;
            const action = keyMap[e.key];
            if (action) {
                e.preventDefault();
                sendCommand(action);
                const btn = document.querySelector(`.btn[data-action="${action}"]`);
                if (btn) {
                    btn.style.transform = 'scale(0.9)';
                    setTimeout(() => { btn.style.transform = ''; }, 150);
                }
            }
        });
    }

    // ============ TOAST ============
    function showToast(message, type = '') {
        toast.textContent = message;
        toast.className = 'toast show';
        if (type) toast.classList.add(type);
        clearTimeout(showToast._t);
        showToast._t = setTimeout(() => {
            toast.classList.remove('show');
        }, 2500);
    }

    // ============ Prevent zoom ============
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (e) => {
        const now = Date.now();
        if (now - lastTouchEnd <= 300) e.preventDefault();
        lastTouchEnd = now;
    }, false);

    // ============ POLL FOR DEVICES ============
    function startPolling() {
        if (pollInterval) return;
        pollInterval = setInterval(() => {
            if (viewManager.classList.contains('active')) {
                loadDevices();
            }
        }, 5000);
    }

    // ============ INIT ============
    async function init() {
        initRemoteButtons();
        initKeyboard();
        updateBrandHelp();
        await loadDevices();
        startPolling();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
