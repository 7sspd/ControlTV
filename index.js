#!/usr/bin/env node
/**
 * ControlTV - helper backend
 *
 * - Sirve el frontend estatico desde ./public
 * - Descubre Smart TVs en la LAN via mDNS (Android TV Remote v2, Cast, AirPlay, Samsung MSF)
 * - Expone una API REST para listar y enviar comandos a los TVs
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { Bonjour } = require('bonjour-service');

const Discovery = require('./src/discovery');
const DeviceManager = require('./src/deviceManager');
const drivers = require('./src/drivers');

const PORT = parseInt(process.env.PORT || '3000', 10);
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// ============================================================
// Setup
// ============================================================
const deviceManager = new DeviceManager(path.join(DATA_DIR, 'devices.json'));
const bonjour = new Bonjour();
const discovery = new Discovery(bonjour, deviceManager);

const app = express();
app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: 0 }));

// Tiny request logger
app.use((req, res, next) => {
    if (req.url.startsWith('/api')) {
        console.log(`[api] ${req.method} ${req.url}`);
    }
    next();
});

// ============================================================
// API
// ============================================================
app.get('/api/health', (req, res) => {
    res.json({ ok: true, version: '1.0.0', uptime: process.uptime() });
});

app.get('/api/devices', (req, res) => {
    res.json({ devices: deviceManager.list() });
});

app.post('/api/devices', (req, res) => {
    const { name, brand, ip, port } = req.body || {};
    if (!name || !brand || !ip) {
        return res.status(400).json({ error: 'name, brand, ip son obligatorios' });
    }
    const device = deviceManager.upsertManual({ name, brand, ip, port });
    res.json({ device });
});

app.delete('/api/devices/:id', (req, res) => {
    const ok = deviceManager.remove(req.params.id);
    if (!ok) return res.status(404).json({ error: 'no encontrado' });
    res.json({ ok: true });
});

app.post('/api/devices/:id/key', async (req, res) => {
    const device = deviceManager.get(req.params.id);
    if (!device) return res.status(404).json({ error: 'no encontrado' });
    const { key } = req.body || {};
    if (!key) return res.status(400).json({ error: 'falta key' });

    try {
        await drivers.sendKey(device, key, deviceManager);
        res.json({ ok: true });
    } catch (e) {
        console.error(`[${device.id}]`, e.message);
        res.status(500).json({ error: e.message });
    }
});

// Pairing flow (Android TV)
app.post('/api/devices/:id/pair', async (req, res) => {
    const device = deviceManager.get(req.params.id);
    if (!device) return res.status(404).json({ error: 'no encontrado' });
    try {
        await drivers.startPairing(device, deviceManager);
        res.json({ ok: true, status: 'awaiting_pin' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/devices/:id/pin', async (req, res) => {
    const device = deviceManager.get(req.params.id);
    if (!device) return res.status(404).json({ error: 'no encontrado' });
    const { pin } = req.body || {};
    if (!pin) return res.status(400).json({ error: 'falta pin' });
    try {
        await drivers.sendPin(device, pin, deviceManager);
        res.json({ ok: true, status: 'paired' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/discover/refresh', (req, res) => {
    discovery.refresh();
    res.json({ ok: true });
});

// ============================================================
// Helpers
// ============================================================
function getLocalIPs() {
    const ips = [];
    const ifaces = os.networkInterfaces();
    for (const name of Object.keys(ifaces)) {
        for (const iface of ifaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                ips.push({ name, address: iface.address });
            }
        }
    }
    return ips;
}

function printBanner() {
    const ips = getLocalIPs();
    console.log('\n==================================================');
    console.log(`  Control TV - helper iniciado`);
    console.log('==================================================\n');
    console.log(`  Local:    http://localhost:${PORT}`);
    if (ips.length === 0) {
        console.log('  Movil:    (no se detectaron interfaces de red)');
    } else {
        ips.forEach(({ name, address }) => {
            console.log(`  Movil:    http://${address}:${PORT}   (en la misma Wi-Fi)`);
        });
    }
    console.log('\n  Buscando TVs por mDNS...');
    console.log('  (se mostraran cuando respondan al multicast)\n');
}

// ============================================================
// Start
// ============================================================
app.listen(PORT, '0.0.0.0', () => {
    printBanner();
    discovery.start();
});

process.on('SIGINT', () => {
    console.log('\nDeteniendo...');
    discovery.stop();
    bonjour.destroy();
    process.exit(0);
});
process.on('SIGTERM', () => process.exit(0));
