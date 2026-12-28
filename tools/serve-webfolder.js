/**
 * Backend local do MarandaraLauncher.
 * Reproduz as rotas PHP da branch WEB-Folder do Selvania, sem Apache/PHP.
 *
 * Variaveis:
 *   MARANDARA_WEB_HOST     padrao 127.0.0.1
 *   MARANDARA_WEB_PORT     padrao 3847
 *   MARANDARA_PUBLIC_URL   URL publica (HTTPS) usada nas URLs de download.
 *                          Sem isso, usa Host + X-Forwarded-Proto.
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
const META_PATH = path.join(ROOT, 'instances', 'php', 'instance-meta.json');

const MIME = {
    '.json': 'application/json; charset=UTF-8',
    '.jar': 'application/java-archive',
    '.zip': 'application/zip',
    '.txt': 'text/plain; charset=UTF-8',
    '.toml': 'text/plain; charset=UTF-8',
    '.js': 'application/javascript; charset=UTF-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.html': 'text/html; charset=UTF-8',
    '.css': 'text/css; charset=UTF-8',
    '.php': 'text/plain; charset=UTF-8',
    '.md': 'text/plain; charset=UTF-8'
};

function loadInstanceMeta() {
    if (!fs.existsSync(META_PATH)) return {};
    try {
        const data = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
        return data && typeof data === 'object' ? data : {};
    } catch (error) {
        console.error('instance-meta.json invalido:', error.message);
        return {};
    }
}

function publicBase(req) {
    if (process.env.MARANDARA_PUBLIC_URL) {
        return process.env.MARANDARA_PUBLIC_URL.replace(/\/+$/, '');
    }
    const host = req.headers.host || `${HOST}:${PORT}`;
    const forwarded = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
    const proto = forwarded === 'https' ? 'https' : 'http';
    return `${proto}://${host}`;
}

function corsHeaders(extra = {}) {
    return {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Range, Content-Type',
        ...extra
    };
}

function send(res, status, body, headers = {}) {
    const payload = Buffer.isBuffer(body) ? body : Buffer.from(body);
    res.writeHead(status, corsHeaders({
        'Cache-Control': 'no-cache',
        ...headers,
        'Content-Length': payload.length
    }));
    res.end(payload);
}

function sendJson(res, data) {
    send(res, 200, JSON.stringify(data), { 'Content-Type': 'application/json; charset=UTF-8' });
}

function contentType(filePath) {
    return MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function sendFile(req, res, filePath) {
    const stat = fs.statSync(filePath);
    const headers = corsHeaders({
        'Accept-Ranges': 'bytes',
        'Content-Type': contentType(filePath),
        'Cache-Control': 'public, max-age=60'
    });

    if (req.method === 'HEAD') {
        res.writeHead(200, { ...headers, 'Content-Length': stat.size });
        return res.end();
    }

    const range = req.headers.range;
    if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (match) {
            let start = match[1] ? Number(match[1]) : 0;
            let end = match[2] ? Number(match[2]) : stat.size - 1;
            if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= stat.size) {
                res.writeHead(416, corsHeaders({
                    'Content-Range': `bytes */${stat.size}`
                }));
                return res.end();
            }
            end = Math.min(end, stat.size - 1);
            res.writeHead(206, {
                ...headers,
                'Content-Range': `bytes ${start}-${end}/${stat.size}`,
                'Content-Length': end - start + 1
            });
            return fs.createReadStream(filePath, { start, end }).pipe(res);
        }
    }

    res.writeHead(200, { ...headers, 'Content-Length': stat.size });
    fs.createReadStream(filePath).pipe(res);
}

const SKIP_DIR_NAMES = new Set([
    '.cache',
    'saves',
    'logs',
    'screenshots',
    'crash-reports',
    'local',
    'php'
]);
const SKIP_FILE_NAMES = new Set([
    'options.txt',
    'optionsof.txt',
    'usernamecache.json',
    'usercache.json',
    'servers.dat',
    'README.md'
]);

function walkFiles(dir, prefix = '') {
    const out = [];
    if (!fs.existsSync(dir)) return out;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.')) continue;
        if (SKIP_FILE_NAMES.has(entry.name)) continue;
        if (entry.name.endsWith('.bak') || entry.name.endsWith('.disabled')) continue;
        const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
        const full = path.join(dir, entry.name);
        let isDir = entry.isDirectory();
        if (!isDir && entry.isSymbolicLink()) {
            try { isDir = fs.statSync(full).isDirectory(); } catch { continue; }
        }
        if (isDir) {
            if (SKIP_DIR_NAMES.has(entry.name)) continue;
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

async function listInstanceFiles(instanceName, base) {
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
            url: `${base}/instances/instances/${instanceName}/${file.rel.split('/').map(encodeURIComponent).join('/')}`,
            size: stat.size,
            hash,
            path: file.rel
        });
    }

    fs.writeFileSync(cachePath, JSON.stringify(cache));
    return result;
}

function listInstances(base) {
    const dir = path.join(ROOT, 'instances', 'instances');
    const meta = loadInstanceMeta();
    const list = {};
    if (!fs.existsSync(dir)) return list;
    for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        if (!fs.statSync(full).isDirectory()) continue;
        list[name] = {
            name,
            url: `${base}/${encodeURIComponent(name)}-files.json`,
            ...(meta[name] || {})
        };
    }
    return list;
}

function isForbiddenStatic(relative) {
    const parts = relative.split(/[\\/]/).filter(Boolean);
    if (parts.some(part => part.startsWith('.'))) return true;
    if (parts.includes('.cache')) return true;
    return false;
}

const server = http.createServer(async (req, res) => {
    try {
        if (req.method === 'OPTIONS') {
            res.writeHead(204, corsHeaders());
            return res.end();
        }
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            return send(res, 405, JSON.stringify({ error: 'method not allowed' }), {
                'Content-Type': 'application/json'
            });
        }

        const base = publicBase(req);
        const parsed = new URL(req.url, base);
        const pathname = decodeURIComponent(parsed.pathname);

        if (pathname === '/health' || pathname === '/health/') {
            return sendJson(res, { ok: true, service: 'marandara-webfolder' });
        }

        if (pathname === '/config' || pathname === '/config/' || pathname === '/config.json') {
            const file = path.join(ROOT, 'launcher', 'config-launcher', 'config.json');
            if (req.method === 'HEAD') {
                const stat = fs.statSync(file);
                res.writeHead(200, corsHeaders({
                    'Content-Type': 'application/json; charset=UTF-8',
                    'Content-Length': stat.size,
                    'Cache-Control': 'no-cache'
                }));
                return res.end();
            }
            return send(res, 200, fs.readFileSync(file), { 'Content-Type': 'application/json; charset=UTF-8' });
        }

        if (pathname === '/articles' || pathname === '/articles/' || pathname === '/articles.json') {
            const file = path.join(ROOT, 'launcher', 'news-launcher', 'news.json');
            if (req.method === 'HEAD') {
                const stat = fs.statSync(file);
                res.writeHead(200, corsHeaders({
                    'Content-Type': 'application/json; charset=UTF-8',
                    'Content-Length': stat.size,
                    'Cache-Control': 'no-cache'
                }));
                return res.end();
            }
            return send(res, 200, fs.readFileSync(file), { 'Content-Type': 'application/json; charset=UTF-8' });
        }

        if (pathname === '/instances' || pathname === '/instances/' || pathname === '/instances/index.php' || pathname === '/instances.json') {
            const instanceName = parsed.searchParams.get('instance');
            if (!instanceName) return sendJson(res, listInstances(base));
            if (instanceName.includes('..') || instanceName.includes('/') || instanceName.includes('\\')) {
                return sendJson(res, []);
            }
            const files = await listInstanceFiles(instanceName, base);
            return sendJson(res, files);
        }

        const filesMatch = /^\/([^/]+)-files\.json$/.exec(pathname);
        if (filesMatch) {
            const instanceName = decodeURIComponent(filesMatch[1]);
            if (instanceName.includes('..') || instanceName.includes('/') || instanceName.includes('\\')) {
                return sendJson(res, []);
            }
            const files = await listInstanceFiles(instanceName, base);
            return sendJson(res, files);
        }

        const relative = pathname.replace(/^\/+/, '');
        if (isForbiddenStatic(relative)) return send(res, 403, 'forbidden');
        const filePath = path.normalize(path.join(ROOT, relative));
        if (!filePath.startsWith(ROOT)) return send(res, 403, 'forbidden');
        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return sendFile(req, res, filePath);

        send(res, 404, JSON.stringify({ error: 'not found' }), { 'Content-Type': 'application/json' });
    } catch (error) {
        console.error(error);
        send(res, 500, JSON.stringify({ error: error.message }), { 'Content-Type': 'application/json' });
    }
});

server.listen(PORT, HOST, () => {
    const local = `http://${HOST}:${PORT}`;
    console.log(`Marandara webfolder em ${local}`);
    console.log(`config:    ${local}/config`);
    console.log(`instances: ${local}/instances`);
    console.log(`health:    ${local}/health`);
    if (process.env.MARANDARA_PUBLIC_URL) {
        console.log(`url publica nas listagens: ${process.env.MARANDARA_PUBLIC_URL.replace(/\/+$/, '')}`);
    }
});
