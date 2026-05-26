// ===== Smart TV Remote Controller =====

(function() {
    'use strict';

    // Elements
    const irIndicator = document.getElementById('irIndicator');
    const signalStatus = document.getElementById('signalStatus');
    const toast = document.getElementById('toast');
    const brandSelect = document.getElementById('brandSelect');

    // Action labels for toast messages
    const actionLabels = {
        power: 'Encender/Apagar',
        input: 'Cambiar Fuente',
        settings: 'Ajustes',
        up: 'Arriba',
        down: 'Abajo',
        left: 'Izquierda',
        right: 'Derecha',
        ok: 'OK',
        back: 'Volver',
        home: 'Inicio',
        menu: 'Menu',
        vol_up: 'Volumen +',
        vol_down: 'Volumen -',
        mute: 'Silenciar',
        ch_up: 'Canal +',
        ch_down: 'Canal -',
        '0': 'Canal 0', '1': 'Canal 1', '2': 'Canal 2',
        '3': 'Canal 3', '4': 'Canal 4', '5': 'Canal 5',
        '6': 'Canal 6', '7': 'Canal 7', '8': 'Canal 8',
        '9': 'Canal 9',
        guide: 'Guia TV',
        info: 'Informacion',
        rewind: 'Rebobinar',
        play_pause: 'Play/Pausa',
        stop: 'Detener',
        forward: 'Adelantar',
        red: 'Boton Rojo',
        green: 'Boton Verde',
        yellow: 'Boton Amarillo',
        blue: 'Boton Azul',
        netflix: 'Abrir Netflix',
        youtube: 'Abrir YouTube',
        prime: 'Abrir Prime Video',
        disney: 'Abrir Disney+'
    };

    // IR signal simulation codes (hex-like codes per brand)
    const irCodes = {
        samsung: { power: '0xE0E040BF', vol_up: '0xE0E0E01F', vol_down: '0xE0E0D02F', ch_up: '0xE0E048B7', ch_down: '0xE0E008F7' },
        lg: { power: '0x20DF10EF', vol_up: '0x20DF40BF', vol_down: '0x20DFC03F', ch_up: '0x20DF00FF', ch_down: '0x20DF807F' },
        sony: { power: '0xA90', vol_up: '0x490', vol_down: '0xC90', ch_up: '0x090', ch_down: '0x890' },
        philips: { power: '0x0C', vol_up: '0x10', vol_down: '0x11', ch_up: '0x20', ch_down: '0x21' },
        panasonic: { power: '0x400401BC', vol_up: '0x40040436', vol_down: '0x40040C34', ch_up: '0x40040034', ch_down: '0x40040834' },
        hisense: { power: '0xBF400D', vol_up: '0xBF4002', vol_down: '0xBF4003', ch_up: '0xBF4000', ch_down: '0xBF4001' },
        tcl: { power: '0x40BF12', vol_up: '0x40BF1A', vol_down: '0x40BF1E', ch_up: '0x40BF14', ch_down: '0x40BF15' }
    };

    // State
    let isSending = false;
    let currentChannel = '';
    let channelTimeout = null;

    // ===== IR Signal Simulation =====
    function sendIRSignal(action) {
        if (isSending) return;
        isSending = true;

        const brand = brandSelect.value;
        const code = irCodes[brand]?.[action] || generateCode(action);

        // Visual feedback - IR indicator
        irIndicator.classList.add('active');
        signalStatus.textContent = `Enviando: ${brand.toUpperCase()} - ${code}`;

        // Haptic feedback (mobile)
        if (navigator.vibrate) {
            navigator.vibrate(30);
        }

        // Show toast
        showToast(actionLabels[action] || action);

        // Simulate transmission delay
        setTimeout(() => {
            irIndicator.classList.remove('active');
            signalStatus.textContent = 'Senal enviada correctamente';
            isSending = false;

            // Reset status after a moment
            setTimeout(() => {
                signalStatus.textContent = 'Listo para enviar';
            }, 2000);
        }, 200);

        // Log to console for debugging
        console.log(`[IR] Brand: ${brand} | Action: ${action} | Code: ${code}`);
    }

    // Generate a pseudo-random IR code for actions not in the database
    function generateCode(action) {
        const hash = action.split('').reduce((acc, char) => {
            return ((acc << 5) - acc) + char.charCodeAt(0);
        }, 0);
        return '0x' + Math.abs(hash).toString(16).toUpperCase().padStart(6, '0').slice(0, 6);
    }

    // ===== Toast Notification =====
    function showToast(message) {
        toast.textContent = message;
        toast.classList.add('show');

        setTimeout(() => {
            toast.classList.remove('show');
        }, 1500);
    }

    // ===== Channel Number Accumulation =====
    function handleNumberInput(num) {
        clearTimeout(channelTimeout);
        currentChannel += num;

        if (currentChannel.length >= 3) {
            showToast(`Canal: ${currentChannel}`);
            currentChannel = '';
        } else {
            channelTimeout = setTimeout(() => {
                if (currentChannel) {
                    showToast(`Canal: ${currentChannel}`);
                    currentChannel = '';
                }
            }, 1500);
        }
    }

    // ===== Event Listeners =====
    function initButtons() {
        const buttons = document.querySelectorAll('.btn[data-action]');

        buttons.forEach(button => {
            const action = button.getAttribute('data-action');

            // Handle both click and touch
            const handlePress = (e) => {
                e.preventDefault();

                // Number pad special handling
                if (/^[0-9]$/.test(action)) {
                    handleNumberInput(action);
                }

                sendIRSignal(action);

                // Button press animation
                button.style.transform = 'scale(0.9)';
                setTimeout(() => {
                    button.style.transform = '';
                }, 150);
            };

            // Touch events for mobile
            button.addEventListener('touchstart', handlePress, { passive: false });

            // Click for desktop
            button.addEventListener('click', (e) => {
                // Avoid double-fire on touch devices
                if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
                handlePress(e);
            });
        });
    }

    // ===== Keyboard Support (PC) =====
    function initKeyboard() {
        const keyMap = {
            'ArrowUp': 'up',
            'ArrowDown': 'down',
            'ArrowLeft': 'left',
            'ArrowRight': 'right',
            'Enter': 'ok',
            'Escape': 'back',
            'Backspace': 'back',
            'Home': 'home',
            ' ': 'play_pause',
            'm': 'mute',
            'M': 'mute',
            '+': 'vol_up',
            '-': 'vol_down',
            'PageUp': 'ch_up',
            'PageDown': 'ch_down',
            '0': '0', '1': '1', '2': '2', '3': '3', '4': '4',
            '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
            'p': 'power',
            'P': 'power',
            'i': 'info',
            'I': 'info',
            'g': 'guide',
            'G': 'guide'
        };

        document.addEventListener('keydown', (e) => {
            const action = keyMap[e.key];
            if (action) {
                e.preventDefault();

                if (/^[0-9]$/.test(action)) {
                    handleNumberInput(action);
                }

                sendIRSignal(action);

                // Highlight corresponding button
                const btn = document.querySelector(`[data-action="${action}"]`);
                if (btn) {
                    btn.classList.add('keyboard-active');
                    setTimeout(() => btn.classList.remove('keyboard-active'), 200);
                }
            }
        });
    }

    // ===== Brand Change =====
    brandSelect.addEventListener('change', () => {
        const brand = brandSelect.value;
        showToast(`Marca: ${brand.charAt(0).toUpperCase() + brand.slice(1)}`);
        signalStatus.textContent = `Configurado: ${brand.toUpperCase()}`;
    });

    // ===== Prevent zoom on double-tap (mobile) =====
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (e) => {
        const now = Date.now();
        if (now - lastTouchEnd <= 300) {
            e.preventDefault();
        }
        lastTouchEnd = now;
    }, false);

    // ===== Initialize =====
    function init() {
        initButtons();
        initKeyboard();
        signalStatus.textContent = 'Listo para enviar';

        // Add keyboard-active style
        const style = document.createElement('style');
        style.textContent = `
            .keyboard-active {
                background: var(--btn-active) !important;
                transform: scale(0.92) !important;
                box-shadow: 0 0 15px var(--accent-glow) !important;
            }
        `;
        document.head.appendChild(style);
    }

    // Start
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
