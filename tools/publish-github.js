/**
 * Publica o pack no GitHub no estilo Velvet:
 *   - JSON em distribution/ (precisa estar no master)
 *   - arquivos em uma release pack-<versão>
 *
 * Uso:
 *   npm run publish-github
 *   node tools/publish-github.js --skip-upload
 *
 * Autenticacao: GH_TOKEN / GITHUB_TOKEN, ou Git Credential Manager.
 * Nao imprime o token.
 */

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { root } = require('./pack-sources');

function argFlag(name) {
    return process.argv.includes(`--${name}`);
}

function readJson(file) {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function githubRepo() {
    const pkg = readJson(path.join(root, 'package.json'));
    const raw = String(pkg.repository && pkg.repository.url || '');
    const match = raw.match(/github\.com[:/](.+?)(?:\.git)?$/i);
    return match ? match[1] : 'KozlowskiJ2/MarandaraLauncher';
}

function credentialToken() {
    if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
    if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;

    const result = spawnSync('git', ['credential', 'fill'], {
        input: 'protocol=https\nhost=github.com\n\n',
        encoding: 'utf8'
    });
    if (result.status !== 0) return '';
    const line = String(result.stdout || '').split(/\r?\n/).find(item => item.startsWith('password='));
    return line ? line.slice('password='.length) : '';
}

async function github(token, method, url, body, headers = {}) {
    const response = await fetch(url, {
        method,
        headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${token}`,
            'User-Agent': 'MarandaraLauncher-publish',
            'X-GitHub-Api-Version': '2022-11-28',
            ...headers
        },
        body
    });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
    if (!response.ok) {
        const message = data && data.message ? data.message : text;
        throw new Error(`GitHub ${method} ${url} -> ${response.status} ${message}`);
    }
    return data;
}

async function ensureRelease(token, repo, tag) {
    const existing = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`, {
        headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${token}`,
            'User-Agent': 'MarandaraLauncher-publish'
        }
    });
    if (existing.status === 200) return existing.json();
    if (existing.status !== 404) {
        throw new Error(`Nao foi possivel consultar a release ${tag}: HTTP ${existing.status}`);
    }
    return github(token, 'POST', `https://api.github.com/repos/${repo}/releases`, JSON.stringify({
        tag_name: tag,
        name: `Marandara pack ${tag}`,
        body: 'Arquivos do modpack Marandara para o launcher. O indice fica em distribution/.',
        draft: false,
        prerelease: false
    }), { 'Content-Type': 'application/json' });
}

async function uploadAsset(token, uploadUrl, filePath, name) {
    const url = `${uploadUrl.split('{')[0]}?name=${encodeURIComponent(name)}`;
    const body = fs.readFileSync(filePath);
    return github(token, 'POST', url, body, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(body.length)
    });
}

async function main() {
    const publish = spawnSync(process.execPath, [path.join(__dirname, 'publish-pack.js'), ...process.argv.slice(2).filter(arg => arg !== '--skip-upload')], {
        cwd: root,
        stdio: 'inherit'
    });
    if (publish.status !== 0) process.exit(publish.status || 1);

    const summary = readJson(path.join(root, 'publish', 'manifest-summary.json'));
    const assetsDir = path.join(root, 'publish', 'release-assets');
    const map = readJson(path.join(assetsDir, 'assets-map.json'));

    console.log('');
    console.log('Indice local atualizado em distribution/.');
    console.log('Para o launcher publico ler esse indice, distribution/ precisa estar no master.');

    if (argFlag('skip-upload')) {
        console.log('Upload pulado (--skip-upload).');
        return;
    }

    const token = credentialToken();
    if (!token) {
        throw new Error('Sem token do GitHub. Entre com o Git Credential Manager ou defina GH_TOKEN.');
    }

    const repo = githubRepo();
    const release = await ensureRelease(token, repo, summary.packTag);
    const existing = new Map((release.assets || []).map(asset => [asset.name, asset]));

    let uploaded = 0;
    let skipped = 0;
    for (const item of map) {
        const current = existing.get(item.asset);
        if (current && current.size === item.size) {
            skipped += 1;
            continue;
        }
        if (current) {
            await github(token, 'DELETE', `https://api.github.com/repos/${repo}/releases/assets/${current.id}`);
        }
        const filePath = path.join(assetsDir, item.asset);
        process.stdout.write(`enviando ${item.asset}\n`);
        await uploadAsset(token, release.upload_url, filePath, item.asset);
        uploaded += 1;
    }

    console.log(`Release ${summary.packTag}: ${uploaded} enviados, ${skipped} ja existiam.`);
    console.log(`Arquivos: ${summary.filesUrl}`);
    console.log('Proximo passo: commit e push de distribution/ no master.');
}

main().catch(error => {
    console.error(error.message || error);
    process.exit(1);
});
