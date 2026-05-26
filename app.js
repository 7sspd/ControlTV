// ===== Smart TV Real Control =====

(function() {
    'use strict';

    // ============ STATE & STORAGE ============
    const STORAGE_KEY = 'smartTvRemote.tvs';
    let tvs = loadTvs();
    let currentTv = null;
    let currentConnection = null;

    function loadTvs() {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
        } catch {
            return [];
        }
    }

    function saveTvs() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tvs));
    }

    function uid() {
        return 'tv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    }

    // ============ DOM ELEMENTS ============
    const viewManager = document.getElementById('viewManager');
    const viewRemote = document.getElementById('viewRemote');
    const tvListEl = document.getElementById('tvList');
    const emptyState = document.getElementById('emptyState');
    const btnAddTv = document.getElementById('btnAddTv');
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
    const tvMacInput = document.getElementById('tvMac');
    const brandHelp = document.getElementById('brandHelp');
    const currentTvName = document.getElementById('currentTvName');
    const currentTvStatus = document.getElementById('currentTvStatus');
    const connectionStatus = document.getElementById('connectionStatus');
    const irIndicator = document.getElementById('irIndicator');
    const signalStatus = document.getElementById('signalStatus');
    const toast = document.getElementById('toast');

    // ============ BRAND HELP MESSAGES ============
    const brandHelpText = {
        samsung: '<b>Samsung Tizen (2016+):</b> La primera vez aparecera un mensaje en la TV pidiendo permiso. Acepta con el mando original. Funciona si la TV esta encendida o en standby de red.',
        lg: '<b>LG webOS:</b> Activa "LG Connect Apps" en Ajustes &rarr; Red. La primera vez la TV mostrara un PIN o pedira confirmacion. Debe servirse desde HTTP (no HTTPS) para WebSocket inseguro.',
        sony: '<b>Sony Bravia:</b> Activa "IRCC" o "Pre-Shared Key" en Ajustes &rarr; Red &rarr; Configuracion remota. Necesitaras configurar una clave pre-compartida en la TV.',
        roku: '<b>Roku / TCL Roku TV:</b> Funciona out-of-the-box con la API ECP. No requiere emparejamiento. <b>Limitacion:</b> CORS puede bloquear comandos desde HTTPS.',
        androidtv: '<b>Android TV / Google TV:</b> El control directo desde navegador NO es posible (requiere ADB con autenticacion). Usa la app oficial Google Home/TV.',
        philips: '<b>Philips JointSpace:</b> Modelos 2014+ tienen API en puerto 1925/1926. Algunos modelos requieren emparejamiento HTTPS con autenticacion digest.'
    };

    // ============ ACTION KEY MAPS PER BRAND ============
    // Samsung Tizen: KEY_XXX codes via WebSocket
    const samsungKeys = {
        power: 'KEY_POWER', input: 'KEY_SOURCE', settings: 'KEY_MENU',
        up: 'KEY_UP', down: 'KEY_DOWN', left: 'KEY_LEFT', right: 'KEY_RIGHT',
        ok: 'KEY_ENTER', back: 'KEY_RETURN', home: 'KEY_HOME', menu: 'KEY_MENU',
        vol_up: 'KEY_VOLUP', vol_down: 'KEY_VOLDOWN', mute: 'KEY_MUTE',
        ch_up: 'KEY_CHUP', ch_down: 'KEY_CHDOWN',
        '0': 'KEY_0', '1': 'KEY_1', '2': 'KEY_2', '3': 'KEY_3', '4': 'KEY_4',
        '5': 'KEY_5', '6': 'KEY_6', '7': 'KEY_7', '8': 'KEY_8', '9': 'KEY_9',
        guide: 'KEY_GUIDE', info: 'KEY_INFO',
        rewind: 'KEY_REWIND', play_pause: 'KEY_PLAY', stop: 'KEY_STOP', forward: 'KEY_FF',
        red: 'KEY_RED', green: 'KEY_GREEN', yellow: 'KEY_YELLOW', blue: 'KEY_CYAN',
        netflix: 'KEY_NETFLIX', youtube: 'KEY_YOUTUBE', prime: 'KEY_AMAZON', disney: 'KEY_DISNEY'
    };

    // LG webOS: input.* commands
    const lgKeys = {
        power: { uri: 'ssap://system/turnOff' },
        input: { uri: 'ssap://tv/switchInput' },
        settings: { uri: 'ssap://com.webos.applicationManager/launch', payload: { id: 'com.palm.app.settings' } },
        up: { type: 'button', name: 'UP' }, down: { type: 'button', name: 'DOWN' },
        left: { type: 'button', name: 'LEFT' }, right: { type: 'button', name: 'RIGHT' },
        ok: { type: 'button', name: 'ENTER' }, back: { type: 'button', name: 'BACK' },
        home: { type: 'button', name: 'HOME' }, menu: { type: 'button', name: 'MENU' },
        vol_up: { uri: 'ssap://audio/volumeUp' }, vol_down: { uri: 'ssap://audio/volumeDown' },
        mute: { uri: 'ssap://audio/setMute', payload: { mute: true } },
        ch_up: { uri: 'ssap://tv/channelUp' }, ch_down: { uri: 'ssap://tv/channelDown' },
        '0': { type: 'button', name: '0' }, '1': { type: 'button', name: '1' },
        '2': { type: 'button', name: '2' }, '3': { type: 'button', name: '3' },
        '4': { type: 'button', name: '4' }, '5': { type: 'button', name: '5' },
        '6': { type: 'button', name: '6' }, '7': { type: 'button', name: '7' },
        '8': { type: 'button', name: '8' }, '9': { type: 'button', name: '9' },
        guide: { type: 'button', name: 'GUIDE' }, info: { type: 'button', name: 'INFO' },
        rewind: { uri: 'ssap://media.controls/rewind' },
        play_pause: { uri: 'ssap://media.controls/play' },
        stop: { uri: 'ssap://media.controls/stop' },
        forward: { uri: 'ssap://media.controls/fastForward' },
        red: { type: 'button', name: 'RED' }, green: { type: 'button', name: 'GREEN' },
        yellow: { type: 'button', name: 'YELLOW' }, blue: { type: 'button', name: 'BLUE' },
        netflix: { uri: 'ssap://com.webos.applicationManager/launch', payload: { id: 'netflix' } },
        youtube: { uri: 'ssap://com.webos.applicationManager/launch', payload: { id: 'youtube.leanback.v4' } },
        prime: { uri: 'ssap://com.webos.applicationManager/launch', payload: { id: 'amazon' } },
        disney: { uri: 'ssap://com.webos.applicationManager/launch', payload: { id: 'com.disney.disneyplus-prod' } }
    };

    // Roku ECP keys
    const rokuKeys = {
        power: 'Power', input: 'InputHDMI1', settings: 'Info',
        up: 'Up', down: 'Down', left: 'Left', right: 'Right',
        ok: 'Select', back: 'Back', home: 'Home', menu: 'Info',
        vol_up: 'VolumeUp', vol_down: 'VolumeDown', mute: 'VolumeMute',
        ch_up: 'ChannelUp', ch_down: 'ChannelDown',
        '0': 'Lit_0', '1': 'Lit_1', '2': 'Lit_2', '3': 'Lit_3', '4': 'Lit_4',
        '5': 'Lit_5', '6': 'Lit_6', '7': 'Lit_7', '8': 'Lit_8', '9': 'Lit_9',
        guide: 'Info', info: 'Info',
        rewind: 'Rev', play_pause: 'Play', stop: 'Stop', forward: 'Fwd'
    };

    // Sony Bravia IRCC codes
    const sonyKeys = {
        power: 'AAAAAQAAAAEAAAAVAw==', input: 'AAAAAQAAAAEAAAAlAw==',
        up: 'AAAAAQAAAAEAAAB0Aw==', down: 'AAAAAQAAAAEAAAB1Aw==',
        left: 'AAAAAQAAAAEAAAA0Aw==', right: 'AAAAAQAAAAEAAAAzAw==',
        ok: 'AAAAAQAAAAEAAABlAw==', back: 'AAAAAgAAAJcAAAAjAw==',
        home: 'AAAAAQAAAAEAAABgAw==', menu: 'AAAAAgAAAJcAAAAqAw==',
        vol_up: 'AAAAAQAAAAEAAAASAw==', vol_down: 'AAAAAQAAAAEAAAATAw==',
        mute: 'AAAAAQAAAAEAAAAUAw==',
        ch_up: 'AAAAAQAAAAEAAAAQAw==', ch_down: 'AAAAAQAAAAEAAAARAw==',
        '0': 'AAAAAQAAAAEAAAAJAw==', '1': 'AAAAAQAAAAEAAAAAAw==',
        '2': 'AAAAAQAAAAEAAAABAw==', '3': 'AAAAAQAAAAEAAAACAw==',
        '4': 'AAAAAQAAAAEAAAADAw==', '5': 'AAAAAQAAAAEAAAAEAw==',
        '6': 'AAAAAQAAAAEAAAAFAw==', '7': 'AAAAAQAAAAEAAAAGAw==',
        '8': 'AAAAAQAAAAEAAAAHAw==', '9': 'AAAAAQAAAAEAAAAIAw==',
        info: 'AAAAAQAAAAEAAAA6Aw==', guide: 'AAAAAgAAAKQAAABbAw==',
        play_pause: 'AAAAAgAAAJcAAAA9Aw==', stop: 'AAAAAgAAAJcAAAA4Aw==',
        rewind: 'AAAAAgAAAJcAAAA7Aw==', forward: 'AAAAAgAAAJcAAAA8Aw=='
    };

    // ============ TV CONNECTION DRIVERS ============

    // ---- Samsung Tizen WebSocket ----
    async function samsungSend(tv, action) {
        const key = samsungKeys[action];
        if (!key) throw new Error('Accion no soportada');

        // Reuse connection if open
        if (!currentConnection || currentConnection.readyState !== 1) {
            await samsungConnect(tv);
        }

        const cmd = {
            method: 'ms.remote.control',
            params: {
                Cmd: 'Click',
                DataOfCmd: key,
                Option: 'false',
                TypeOfRemote: 'SendRemoteKey'
            }
        };
        currentConnection.send(JSON.stringify(cmd));
    }

    function samsungConnect(tv) {
        return new Promise((resolve, reject) => {
            try {
                const appName = btoa('Smart Remote Web');
                const token = tv.token ? `&token=${tv.token}` : '';
                // Port 8002 is the secure WebSocket; some older TVs use 8001 (insecure)
                const url = `wss://${tv.ip}:8002/api/v2/channels/samsung.remote.control?name=${appName}${token}`;
                const ws = new WebSocket(url);
                const timer = setTimeout(() => {
                    ws.close();
                    reject(new Error('Timeout de conexion'));
                }, 8000);

                ws.onopen = () => {
                    clearTimeout(timer);
                    currentConnection = ws;
                    setConnectionStatus('connected', 'Conectado');
                    resolve(ws);
                };
                ws.onmessage = (event) => {
                    try {
                        const data = JSON.parse(event.data);
                        if (data.data && data.data.token) {
                            tv.token = data.data.token;
                            saveTvs();
                        }
                    } catch {}
                };
                ws.onerror = () => {
                    clearTimeout(timer);
                    reject(new Error('Error WebSocket - autoriza la conexion en la TV'));
                };
                ws.onclose = () => {
                    if (currentConnection === ws) currentConnection = null;
                };
            } catch (e) {
                reject(e);
            }
        });
    }

    // ---- LG webOS WebSocket ----
    async function lgSend(tv, action) {
        const cmd = lgKeys[action];
        if (!cmd) throw new Error('Accion no soportada');

        if (!currentConnection || !currentConnection.ws || currentConnection.ws.readyState !== 1) {
            await lgConnect(tv);
        }

        if (cmd.type === 'button') {
            // Button input requires the input socket
            if (currentConnection.inputWs && currentConnection.inputWs.readyState === 1) {
                currentConnection.inputWs.send(`type:button\nname:${cmd.name}\n\n`);
            } else {
                throw new Error('Canal de botones no disponible');
            }
        } else {
            const msg = {
                id: 'cmd_' + Date.now(),
                type: 'request',
                uri: cmd.uri,
                payload: cmd.payload || {}
            };
            currentConnection.ws.send(JSON.stringify(msg));
        }
    }

    function lgConnect(tv) {
        return new Promise((resolve, reject) => {
            try {
                const url = `ws://${tv.ip}:3000`;
                const ws = new WebSocket(url);
                const timer = setTimeout(() => {
                    ws.close();
                    reject(new Error('Timeout - revisa la IP de la TV'));
                }, 8000);

                ws.onopen = () => {
                    // Register / pair
                    const handshake = {
                        type: 'register',
                        id: 'register_0',
                        payload: {
                            forcePairing: false,
                            pairingType: 'PROMPT',
                            'client-key': tv.token || undefined,
                            manifest: {
                                manifestVersion: 1,
                                appVersion: '1.0',
                                permissions: [
                                    'CONTROL_AUDIO', 'CONTROL_INPUT_MEDIA_PLAYBACK',
                                    'CONTROL_INPUT_TV', 'CONTROL_POWER', 'LAUNCH',
                                    'CONTROL_INPUT_TEXT', 'CONTROL_MOUSE_AND_KEYBOARD'
                                ]
                            }
                        }
                    };
                    ws.send(JSON.stringify(handshake));
                };

                ws.onmessage = (event) => {
                    try {
                        const data = JSON.parse(event.data);
                        if (data.type === 'registered' && data.payload['client-key']) {
                            tv.token = data.payload['client-key'];
                            saveTvs();
                            clearTimeout(timer);
                            currentConnection = { ws };
                            // Open input socket for button events
                            const reqId = 'getPointer_' + Date.now();
                            ws.send(JSON.stringify({
                                id: reqId, type: 'request',
                                uri: 'ssap://com.webos.service.networkinput/getPointerInputSocket'
                            }));
                            setConnectionStatus('connected', 'Conectado');
                            resolve();
                        } else if (data.payload && data.payload.socketPath) {
                            const inputWs = new WebSocket(data.payload.socketPath);
                            inputWs.onopen = () => {
                                currentConnection.inputWs = inputWs;
                            };
                        }
                    } catch {}
                };

                ws.onerror = () => {
                    clearTimeout(timer);
                    reject(new Error('Error WebSocket - acepta el emparejamiento en la TV'));
                };
                ws.onclose = () => {
                    if (currentConnection && currentConnection.ws === ws) {
                        currentConnection = null;
                    }
                };
            } catch (e) {
                reject(e);
            }
        });
    }

    // ---- Roku ECP HTTP ----
    async function rokuSend(tv, action) {
        const key = rokuKeys[action];
        if (!key) throw new Error('Accion no soportada en Roku');
        const url = `http://${tv.ip}:8060/keypress/${key}`;
        try {
            // Roku ECP is a fire-and-forget POST. CORS may block reading response, but request goes through.
            await fetch(url, { method: 'POST', mode: 'no-cors' });
            setConnectionStatus('connected', 'Conectado');
        } catch (e) {
            throw new Error('No se pudo conectar - revisa la IP');
        }
    }

    // ---- Sony Bravia IRCC ----
    async function sonySend(tv, action) {
        const code = sonyKeys[action];
        if (!code) throw new Error('Accion no soportada en Sony');
        const xml = `<?xml version="1.0"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">
<s:Body><u:X_SendIRCC xmlns:u="urn:schemas-sony-com:service:IRCC:1"><IRCCCode>${code}</IRCCCode></u:X_SendIRCC></s:Body>
</s:Envelope>`;
        try {
            await fetch(`http://${tv.ip}/sony/IRCC`, {
                method: 'POST',
                mode: 'no-cors',
                headers: {
                    'Content-Type': 'text/xml; charset=UTF-8',
                    'SOAPACTION': '"urn:schemas-sony-com:service:IRCC:1#X_SendIRCC"',
                    'X-Auth-PSK': tv.token || '0000'
                },
                body: xml
            });
            setConnectionStatus('connected', 'Conectado');
        } catch (e) {
            throw new Error('No se pudo conectar a la TV Sony');
        }
    }

    // ---- Philips JointSpace ----
    async function philipsSend(tv, action) {
        // Maps to Philips key names
        const philipsKeys = {
            power: 'Standby', input: 'Source', settings: 'Options',
            up: 'CursorUp', down: 'CursorDown', left: 'CursorLeft', right: 'CursorRight',
            ok: 'Confirm', back: 'Back', home: 'Home',
            vol_up: 'VolumeUp', vol_down: 'VolumeDown', mute: 'Mute',
            ch_up: 'ChannelStepUp', ch_down: 'ChannelStepDown',
            '0': 'Digit0', '1': 'Digit1', '2': 'Digit2', '3': 'Digit3', '4': 'Digit4',
            '5': 'Digit5', '6': 'Digit6', '7': 'Digit7', '8': 'Digit8', '9': 'Digit9',
            info: 'Info', guide: 'Guide',
            play_pause: 'PlayPause', stop: 'Stop', rewind: 'Rewind', forward: 'FastForward',
            red: 'Red', green: 'Green', yellow: 'Yellow', blue: 'Blue'
        };
        const key = philipsKeys[action];
        if (!key) throw new Error('Accion no soportada');
        try {
            await fetch(`http://${tv.ip}:1925/6/input/key`, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ key })
            });
            setConnectionStatus('connected', 'Conectado');
        } catch (e) {
            throw new Error('No se pudo conectar a la TV Philips');
        }
    }

    // ---- Android TV - not directly supported from browser ----
    async function androidTvSend(tv, action) {
        throw new Error('Android TV requiere ADB. No se puede controlar desde un navegador.');
    }

    // ============ DRIVER DISPATCHER ============
    const drivers = {
        samsung: samsungSend,
        lg: lgSend,
        roku: rokuSend,
        sony: sonySend,
        philips: philipsSend,
        androidtv: androidTvSend
    };

    async function sendCommand(action) {
        if (!currentTv) return;

        const driver = drivers[currentTv.brand];
        if (!driver) {
            showToast('Marca no soportada', 'error');
            return;
        }

        // Visual feedback
        irIndicator.classList.add('active');
        signalStatus.textContent = `Enviando ${action}...`;

        // Haptic feedback
        if (navigator.vibrate) navigator.vibrate(30);

        try {
            await driver(currentTv, action);
            signalStatus.textContent = 'Comando enviado';
            console.log(`[OK] ${currentTv.brand} | ${action}`);
        } catch (err) {
            console.error('[ERROR]', err);
            showToast(err.message || 'Error al enviar', 'error');
            setConnectionStatus('error', 'Error de conexion');
            signalStatus.textContent = 'Error';
        } finally {
            setTimeout(() => {
                irIndicator.classList.remove('active');
            }, 200);
            setTimeout(() => {
                if (signalStatus.textContent === 'Comando enviado') {
                    signalStatus.textContent = 'Listo para enviar';
                }
            }, 1500);
        }
    }

    // ============ TV LIST RENDERING ============
    function renderTvList() {
        tvListEl.innerHTML = '';
        if (tvs.length === 0) {
            emptyState.classList.add('show');
            return;
        }
        emptyState.classList.remove('show');

        tvs.forEach(tv => {
            const card = document.createElement('div');
            card.className = 'tv-card';
            card.dataset.id = tv.id;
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
                        <span class="tv-card-brand">${tv.brand}</span>
                        <span>${tv.ip}</span>
                    </div>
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
                            <path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </div>
            `;
            tvListEl.appendChild(card);
        });
    }

    function escapeHtml(s) {
        const div = document.createElement('div');
        div.textContent = s;
        return div.innerHTML;
    }

    // ============ MODAL HANDLERS ============
    function openModal(tv) {
        if (tv) {
            modalTitle.textContent = 'Editar Smart TV';
            tvIdInput.value = tv.id;
            tvNameInput.value = tv.name;
            tvBrandSelect.value = tv.brand;
            tvIpInput.value = tv.ip;
            tvMacInput.value = tv.mac || '';
        } else {
            modalTitle.textContent = 'Anadir Smart TV';
            tvForm.reset();
            tvIdInput.value = '';
        }
        updateBrandHelp();
        modalOverlay.classList.add('show');
        setTimeout(() => tvNameInput.focus(), 100);
    }

    function closeModal() {
        modalOverlay.classList.remove('show');
    }

    function updateBrandHelp() {
        const brand = tvBrandSelect.value;
        if (brandHelpText[brand]) {
            brandHelp.innerHTML = brandHelpText[brand];
            brandHelp.classList.add('show');
        } else {
            brandHelp.classList.remove('show');
        }
    }

    tvForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = tvIdInput.value || uid();
        const tv = {
            id,
            name: tvNameInput.value.trim(),
            brand: tvBrandSelect.value,
            ip: tvIpInput.value.trim(),
            mac: tvMacInput.value.trim() || null,
            token: null
        };

        const existing = tvs.find(t => t.id === id);
        if (existing) {
            // Preserve token on edit if IP/brand unchanged
            if (existing.brand === tv.brand && existing.ip === tv.ip) {
                tv.token = existing.token;
            }
            Object.assign(existing, tv);
        } else {
            tvs.push(tv);
        }
        saveTvs();
        renderTvList();
        closeModal();
        showToast(existing ? 'TV actualizada' : 'TV anadida', 'success');
    });

    tvBrandSelect.addEventListener('change', updateBrandHelp);
    btnAddTv.addEventListener('click', () => openModal(null));
    btnCloseModal.addEventListener('click', closeModal);
    btnCancelModal.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeModal();
    });

    // ============ TV CARD CLICKS ============
    tvListEl.addEventListener('click', (e) => {
        const card = e.target.closest('.tv-card');
        if (!card) return;
        const tv = tvs.find(t => t.id === card.dataset.id);
        if (!tv) return;

        const actionBtn = e.target.closest('[data-action]');
        if (actionBtn) {
            e.stopPropagation();
            const act = actionBtn.dataset.action;
            if (act === 'edit') {
                openModal(tv);
            } else if (act === 'delete') {
                if (confirm(`Eliminar "${tv.name}"?`)) {
                    tvs = tvs.filter(t => t.id !== tv.id);
                    saveTvs();
                    renderTvList();
                    showToast('TV eliminada', 'success');
                }
            }
            return;
        }

        // Open remote
        openRemoteFor(tv);
    });

    // ============ VIEW NAVIGATION ============
    function showView(view) {
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        view.classList.add('active');
    }

    function openRemoteFor(tv) {
        currentTv = tv;
        currentTvName.textContent = tv.name;
        setConnectionStatus('connecting', 'Conectando...');
        showView(viewRemote);

        // Pre-warm connection for protocols that benefit from it
        if (tv.brand === 'samsung') {
            samsungConnect(tv).catch(err => {
                setConnectionStatus('error', err.message);
            });
        } else if (tv.brand === 'lg') {
            lgConnect(tv).catch(err => {
                setConnectionStatus('error', err.message);
            });
        } else {
            setConnectionStatus('connected', 'Listo');
        }
    }

    btnBackManager.addEventListener('click', () => {
        // Close any open connection
        if (currentConnection) {
            try {
                if (currentConnection.ws) currentConnection.ws.close();
                else if (currentConnection.close) currentConnection.close();
            } catch {}
            currentConnection = null;
        }
        currentTv = null;
        showView(viewManager);
    });

    function setConnectionStatus(status, message) {
        currentTvStatus.classList.remove('connected', 'error', 'connecting');
        currentTvStatus.classList.add(status);
        connectionStatus.textContent = message;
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

    // ============ KEYBOARD SUPPORT ============
    function initKeyboard() {
        const keyMap = {
            'ArrowUp': 'up', 'ArrowDown': 'down', 'ArrowLeft': 'left', 'ArrowRight': 'right',
            'Enter': 'ok', 'Escape': 'back', 'Backspace': 'back',
            ' ': 'play_pause', 'm': 'mute', 'M': 'mute',
            '+': 'vol_up', '-': 'vol_down',
            'PageUp': 'ch_up', 'PageDown': 'ch_down',
            '0': '0', '1': '1', '2': '2', '3': '3', '4': '4',
            '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
            'p': 'power', 'P': 'power', 'i': 'info', 'I': 'info',
            'g': 'guide', 'G': 'guide', 'h': 'home', 'H': 'home'
        };
        document.addEventListener('keydown', (e) => {
            // Only process keyboard when remote view active and no modal open
            if (!viewRemote.classList.contains('active')) return;
            if (modalOverlay.classList.contains('show')) return;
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
        }, 2200);
    }

    // ============ Prevent zoom ============
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (e) => {
        const now = Date.now();
        if (now - lastTouchEnd <= 300) e.preventDefault();
        lastTouchEnd = now;
    }, false);

    // ============ INIT ============
    function init() {
        renderTvList();
        initRemoteButtons();
        initKeyboard();
        updateBrandHelp();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
