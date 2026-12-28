/**
 * Backend local do MarandaraLauncher.
 * Reproduz as rotas PHP da branch WEB-Folder do Selvania, sem Apache/PHP.
 */

const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { URL } = require('url');

const ROOT = path.resolve(__dirname, '..', 'webfolder');
const PORT = Number(process.env.MARANDARA_WEB_PORT || 3847);
const HOST = process.env.MARANDARA_WEB_HOST || '127.0.0.1';
const CACHE_DIR = path.join(ROOT, '.cache');

const INSTANCE_META = {
    Marandara: {
        loader: {
            minecraft_version: '1.21.1',
            loader_type: 'neoforge',
            loader_version: '21.1.268'
        },
        verify: true,
        ignored: [
            'logs',
            'saves',
            'screenshots',
            'crash-reports',
            'local',
            '.cache',
            'options.txt',
            'optionsof.txt',
            'usernamecache.json',
            'usercache.json',
            'servers.dat',
            'config/axiom',
            'config/sodium-options.json',
            'config/iris.properties'
        ],
        whitelist: [],
        whitelistActive: false,
        jvm_args: [],
        game_args: [],
        status: {
            nameServer: 'Marandara',
            ip: '127.0.0.1',
            port: 25565
        }
    }
};

function send(res, status, body, headers = {}) {
    const payload = Buffer.isBuffer(body) ? body : Buffer.from(body);
    res.writeHead(status, {
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-cache',
        ...headers,
        'Content-Length': payload.length
    });
    res.end(payload);
}

function sendJson(res, data) {
    send(res, 200, JSON.stringify(data), { 'Content-Type': 'application/json; charset=UTF-8' });
}

function sendFile(res, filePath) {
    const stream = fs.createReadStream(filePath);
    const stat = fs.statSync(filePath);
    res.writeHead(200, {
        'Access-Control-Allow-Origin': '*',
        'Content-Type': 'application/octet-stream',
        'Content-Length': stat.size
    });
    stream.pipe(res);
}

function walkFiles(dir, prefix = '') {
    const out = [];
    if (!fs.existsSync(dir)) return out;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.')) continue;
        if (entry.name === 'php' || entry.name === 'README.md') continue;
        if (entry.name.endsWith('.bak') || entry.name.endsWith('.disabled')) continue;
        const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory() || entry.isSymbolicLink() && fs.statSync(full).isDirectory()) {
            out.push(...walkFiles(full, rel));
        } else if (entry.isFile() || entry.isSymbolicLink()) {
            out.push({ rel: rel.replace(/\\/g, '/'), full });
        }
    }
    return out;
}

function hashFile(filePath) {
    return new Promise((resolve, reject) => {
        const hash = crypto.createHash('sha1');
        const stream = fs.createReadStream(filePath);
        stream.on('data', chunk => hash.update(chunk));
        stream.on('error', reject);
        stream.on('end', () => resolve(hash.digest('hex')));
    });
}

async function listInstanceFiles(instanceName, publicBase) {
    const dir = path.join(ROOT, 'instances', 'instances', instanceName);
    const files = walkFiles(dir);
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const cachePath = path.join(CACHE_DIR, `${instanceName}-files.json`);
    let cache = {};
    if (fs.existsSync(cachePath)) {
        try { cache = JSON.parse(fs.readFileSync(cachePath, 'utf8')); } catch { cache = {}; }
    }

    const result = [];
    for (const file of files) {
        const stat = fs.statSync(file.full);
        const cached = cache[file.rel];
        let hash;
        if (cached && cached.size === stat.size && cached.mtimeMs === stat.mtimeMs) {
            hash = cached.hash;
        } else {
            hash = await hashFile(file.full);
            cache[file.rel] = { size: stat.size, mtimeMs: stat.mtimeMs, hash };
        }
        result.push({
            url: `${publicBase}/instances/instances/${instanceName}/${file.rel.split('/').map(encodeURIComponent).join('/')}`,
            size: stat.size,
            hash,
            path: file.rel
        });
    }

    fs.writeFileSync(cachePath, JSON.stringify(cache));
    return result;
}

function listInstances(publicBase) {
    const dir = path.join(ROOT, 'instances', 'instances');
    const list = {};
    if (!fs.existsSync(dir)) return list;
    for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        if (!fs.statSync(full).isDirectory()) continue;
        list[name] = {
            name,
            url: `${publicBase}/instances/?instance=${encodeURIComponent(name)}`,
            ...(INSTANCE_META[name] || {})
        };
    }
    return list;
}

const server = http.createServer(async (req, res) => {
    try {
        const publicBase = `http://${req.headers.host || `${HOST}:${PORT}`}`;
        const parsed = new URL(req.url, publicBase);
        const pathname = decodeURIComponent(parsed.pathname);

        if (pathname === '/config' || pathname === '/config/') {
            const file = path.join(ROOT, 'launcher', 'config-launcher', 'config.json');
            return send(res, 200, fs.readFileSync(file), { 'Content-Type': 'application/json; charset=UTF-8' });
        }

        if (pathname === '/articles' || pathname === '/articles/') {
            const file = path.join(ROOT, 'launcher', 'news-launcher', 'news.json');
            return send(res, 200, fs.readFileSync(file), { 'Content-Type': 'application/json; charset=UTF-8' });
        }

        if (pathname === '/instances' || pathname === '/instances/' || pathname === '/instances/index.php') {
            const instanceName = parsed.searchParams.get('instance');
            if (!instanceName) return sendJson(res, listInstances(publicBase));
            if (instanceName.includes('..') || instanceName.includes('/') || instanceName.includes('\\')) {
                return sendJson(res, []);
            }
            const files = await listInstanceFiles(instanceName, publicBase);
            return sendJson(res, files);
        }

        const relative = pathname.replace(/^\/+/, '');
        const filePath = path.normalize(path.join(ROOT, relative));
        if (!filePath.startsWith(ROOT)) return send(res, 403, 'forbidden');
        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return sendFile(res, filePath);

        send(res, 404, JSON.stringify({ error: 'not found' }), { 'Content-Type': 'application/json' });
    } catch (error) {
        console.error(error);
        send(res, 500, JSON.stringify({ error: error.message }), { 'Content-Type': 'application/json' });
    }
});

server.listen(PORT, HOST, () => {
    console.log(`Marandara webfolder em http://${HOST}:${PORT}`);
    console.log(`config:    http://${HOST}:${PORT}/config`);
    console.log(`instances: http://${HOST}:${PORT}/instances`);
});
