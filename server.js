#!/usr/bin/env node
/**
 * Simple zero-dependency static server for ControlTV.
 * Binds to 0.0.0.0 so it is reachable from any device on the LAN.
 *
 * Usage: node server.js [port]
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = parseInt(process.env.PORT || process.argv[2] || '8080', 10);
const ROOT = __dirname;

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css':  'text/css; charset=utf-8',
    '.js':   'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png':  'image/png',
    '.jpg':  'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif':  'image/gif',
    '.svg':  'image/svg+xml',
    '.ico':  'image/x-icon',
    '.woff': 'font/woff',
    '.woff2':'font/woff2'
};

// Resolve a request path safely inside ROOT
function safeResolve(reqPath) {
    const decoded = decodeURIComponent(reqPath.split('?')[0]);
    const target = path.normalize(path.join(ROOT, decoded));
    if (!target.startsWith(ROOT)) return null; // path traversal
    return target;
}

const server = http.createServer((req, res) => {
    let filePath = safeResolve(req.url === '/' ? '/index.html' : req.url);

    if (!filePath) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }

    fs.stat(filePath, (err, stats) => {
        if (err) {
            res.writeHead(404);
            res.end('Not found');
            return;
        }
        if (stats.isDirectory()) {
            filePath = path.join(filePath, 'index.html');
        }
        const ext = path.extname(filePath).toLowerCase();
        fs.readFile(filePath, (err, data) => {
            if (err) {
                res.writeHead(404);
                res.end('Not found');
                return;
            }
            res.writeHead(200, {
                'Content-Type': MIME[ext] || 'application/octet-stream',
                'Cache-Control': 'no-cache'
            });
            res.end(data);
        });
    });
});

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

server.listen(PORT, '0.0.0.0', () => {
    const ips = getLocalIPs();
    console.log('\n==================================================');
    console.log('  ControlTV servidor activo');
    console.log('==================================================\n');
    console.log(`  Local:    http://localhost:${PORT}`);
    if (ips.length === 0) {
        console.log('  Red:      (no se detectaron interfaces de red)');
    } else {
        ips.forEach(({ name, address }) => {
            console.log(`  Red:      http://${address}:${PORT}   (${name})`);
        });
    }
    console.log('\n  Abre cualquiera de las URL "Red" desde tu movil');
    console.log('  (debe estar conectado a la misma WiFi).\n');
    console.log('  Pulsa Ctrl+C para detener.\n');
});

process.on('SIGINT', () => {
    console.log('\nDeteniendo servidor...');
    server.close(() => process.exit(0));
});
