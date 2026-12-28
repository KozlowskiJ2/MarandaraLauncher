/**
 * Gera o índice estático e os assets do pack no estilo Velvet.
 *
 * Velvet:
 *   distribution.json no GitHub + arquivos na release.
 * Marandara:
 *   distribution/*.json no GitHub + arquivos na release pack-<versão>.
 *
 * Uso:
 *   npm run publish-pack
 *   node tools/publish-pack.js --pack-tag=pack-0.1.0
 *   node tools/publish-pack.js --index-url=https://... --files-url=https://...
 *
 * Não copia pack-sources.json, .cache, saves, logs nem options.txt.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { root, loadSources } = require('./pack-sources');

const PUBLISH = path.join(root, 'publish');
const DIST_OUT = path.join(PUBLISH, 'distribution');
const ASSETS_OUT = path.join(PUBLISH, 'release-assets');
const REPO_DIST = path.join(root, 'distribution');
const SKIP_DIR_NAMES = new Set([
    '.cache',
    'saves',
    'logs',
    'screenshots',
    'crash-reports',
    'local'
]);
const SKIP_FILE_NAMES = new Set([
    'options.txt',
    'optionsof.txt',
    'usernamecache.json',
    'usercache.json',
    'servers.dat',
    'README.md'
]);

function argValue(name) {
    const prefix = `--${name}=`;
    const found = process.argv.find(arg => arg.startsWith(prefix));
    return found ? found.slice(prefix.length) : '';
}

function readPackage() {
    return JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
}

function githubRepo() {
    const pkg = readPackage();
    const raw = String(pkg.repository && pkg.repository.url || '');
    const match = raw.match(/github\.com[:/](.+?)(?:\.git)?$/i);
    return match ? match[1] : 'KozlowskiJ2/MarandaraLauncher';
}

function packTag() {
    return argValue('pack-tag') || process.env.MARANDARA_PACK_TAG || `pack-${readPackage().version}`;
}

function indexUrl() {
    const fromArg = argValue('index-url');
    const fromEnv = process.env.MARANDARA_INDEX_URL || '';
    if (fromArg || fromEnv) return (fromArg || fromEnv).replace(/\/+$/, '');
    return `https://raw.githubusercontent.com/${githubRepo()}/master/distribution`;
}

function filesUrl() {
    const fromArg = argValue('files-url') || argValue('base-url');
    const fromEnv = process.env.MARANDARA_FILES_URL || process.env.MARANDARA_PUBLIC_URL || '';
    if (fromArg || fromEnv) return (fromArg || fromEnv).replace(/\/+$/, '');
    return `https://github.com/${githubRepo()}/releases/download/${packTag()}`;
}

function ensureDir(dir) {
    fs.mkdirSync(dir, { recursive: true });
}

function shouldSkip(name, isDir) {
    if (!name || name.startsWith('.')) return true;
    if (isDir && SKIP_DIR_NAMES.has(name)) return true;
    if (!isDir && SKIP_FILE_NAMES.has(name)) return true;
    if (!isDir && (name.endsWith('.bak') || name.endsWith('.disabled'))) return true;
    return false;
}

function copyOrLink(from, to) {
    ensureDir(path.dirname(to));
    try {
        fs.linkSync(from, to);
    } catch {
        fs.copyFileSync(from, to);
    }
}

function walkFiles(dir, prefix = '') {
    const out = [];
    if (!fs.existsSync(dir)) return out;
    for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        let stat;
        try { stat = fs.statSync(full); } catch { continue; }
        if (shouldSkip(name, stat.isDirectory())) continue;
        const rel = prefix ? `${prefix}/${name}` : name;
        if (stat.isDirectory()) out.push(...walkFiles(full, rel));
        else out.push({ rel: rel.replace(/\\/g, '/'), full, size: stat.size });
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

function sanitizePart(part) {
    return part.replace(/[^A-Za-z0-9._-]/g, '_');
}

function assetNameFor(rel, used) {
    let name = rel.split('/').map(sanitizePart).join('__');
    if (!name) name = 'file';
    if (!used.has(name)) {
        used.add(name);
        return name;
    }
    const suffix = crypto.createHash('sha1').update(rel).digest('hex').slice(0, 8);
    const unique = `${name}__${suffix}`;
    used.add(unique);
    return unique;
}

function copyTree(from, to) {
    if (!fs.existsSync(from)) {
        throw new Error(`Origem nao encontrada: ${from}`);
    }
    const stat = fs.statSync(from);
    if (stat.isDirectory()) {
        ensureDir(to);
        for (const name of fs.readdirSync(from)) {
            const src = path.join(from, name);
            let childStat;
            try { childStat = fs.statSync(src); } catch { continue; }
            if (shouldSkip(name, childStat.isDirectory())) continue;
            copyTree(src, path.join(to, name));
        }
        return;
    }
    copyOrLink(from, to);
}

function writeJson(file, data) {
    ensureDir(path.dirname(file));
    fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

async function main() {
    const sources = loadSources();
    const instanceName = sources.instanceName;
    const index = indexUrl();
    const filesBase = filesUrl();
    const tag = packTag();

    if (fs.existsSync(PUBLISH)) {
        fs.rmSync(PUBLISH, { recursive: true, force: true });
    }
    ensureDir(DIST_OUT);
    ensureDir(ASSETS_OUT);

    const staging = path.join(PUBLISH, 'staging', instanceName);
    copyTree(sources.mods, path.join(staging, 'mods'));
    for (const folder of sources.linkFromInstance) {
        const from = path.join(sources.instanceRoot, folder);
        if (!fs.existsSync(from)) {
            console.warn(`pasta ausente, pulando: ${from}`);
            continue;
        }
        copyTree(from, path.join(staging, folder));
    }

    const files = walkFiles(staging);
    const usedNames = new Set();
    const list = [];
    for (const file of files) {
        const asset = assetNameFor(file.rel, usedNames);
        copyOrLink(file.full, path.join(ASSETS_OUT, asset));
        list.push({
            url: `${filesBase}/${encodeURIComponent(asset)}`,
            size: file.size,
            hash: await hashFile(file.full),
            path: file.rel,
            asset
        });
    }

    const metaPath = path.join(root, 'webfolder', 'instances', 'php', 'instance-meta.json');
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const instances = {
        [instanceName]: {
            name: instanceName,
            url: `${index}/${instanceName}-files.json`,
            ...(meta[instanceName] || {})
        }
    };

    const config = JSON.parse(fs.readFileSync(
        path.join(root, 'webfolder', 'launcher', 'config-launcher', 'config.json'),
        'utf8'
    ));
    const news = JSON.parse(fs.readFileSync(
        path.join(root, 'webfolder', 'launcher', 'news-launcher', 'news.json'),
        'utf8'
    ));

    writeJson(path.join(DIST_OUT, 'config.json'), config);
    writeJson(path.join(DIST_OUT, 'articles.json'), news);
    writeJson(path.join(DIST_OUT, 'instances.json'), instances);
    writeJson(path.join(DIST_OUT, `${instanceName}-files.json`), list.map(({ asset, ...item }) => item));

    ensureDir(REPO_DIST);
    for (const name of ['config.json', 'articles.json', 'instances.json', `${instanceName}-files.json`]) {
        fs.copyFileSync(path.join(DIST_OUT, name), path.join(REPO_DIST, name));
    }

    const summary = {
        instance: instanceName,
        files: list.length,
        bytes: list.reduce((sum, item) => sum + item.size, 0),
        packTag: tag,
        indexUrl: index,
        filesUrl: filesBase,
        generatedAt: new Date().toISOString()
    };
    writeJson(path.join(PUBLISH, 'manifest-summary.json'), summary);
    writeJson(path.join(ASSETS_OUT, 'assets-map.json'), list.map(item => ({
        asset: item.asset,
        path: item.path,
        size: item.size,
        hash: item.hash
    })));

    fs.rmSync(path.join(PUBLISH, 'staging'), { recursive: true, force: true });

    console.log(`Indice gerado em ${REPO_DIST}`);
    console.log(`Assets da release em ${ASSETS_OUT}`);
    console.log(`Instancia ${summary.instance}: ${summary.files} arquivos, ${summary.bytes} bytes`);
    console.log(`Tag do pack: ${summary.packTag}`);
    console.log(`Indice: ${summary.indexUrl}`);
    console.log(`Arquivos: ${summary.filesUrl}`);
}

main().catch(error => {
    console.error(error.message || error);
    process.exit(1);
});
