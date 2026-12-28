/**
 * Liga o webfolder do launcher ao modpack Marandara.
 * Usa junctions no Windows para nao duplicar ~1 GB de JARs.
 *
 * Caminhos: pack-sources.json (local, gitignored), ou
 * pack-sources.example.json se o arquivo local nao existir.
 * Caminhos relativos sao resolvidos a partir da raiz do repositorio.
 * Variaveis opcionais: MARANDARA_MODS, MARANDARA_INSTANCE_ROOT.
 */

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const localSourcesPath = path.join(root, 'pack-sources.json');
const exampleSourcesPath = path.join(root, 'pack-sources.example.json');

function loadSources() {
    const sourcesPath = fs.existsSync(localSourcesPath)
        ? localSourcesPath
        : exampleSourcesPath;

    if (!fs.existsSync(sourcesPath)) {
        throw new Error(
            'Nenhum arquivo de origens encontrado. Copie pack-sources.example.json para pack-sources.json e preencha os caminhos locais.'
        );
    }

    const sources = JSON.parse(fs.readFileSync(sourcesPath, 'utf8'));

    if (process.env.MARANDARA_MODS) sources.mods = process.env.MARANDARA_MODS;
    if (process.env.MARANDARA_INSTANCE_ROOT) sources.instanceRoot = process.env.MARANDARA_INSTANCE_ROOT;

    if (!sources.instanceName || !sources.mods || !sources.instanceRoot) {
        throw new Error('pack-sources precisa de instanceName, mods e instanceRoot.');
    }

    sources.mods = resolveSourcePath(sources.mods);
    sources.instanceRoot = resolveSourcePath(sources.instanceRoot);
    sources.linkFromInstance = Array.isArray(sources.linkFromInstance)
        ? sources.linkFromInstance
        : ['config', 'defaultconfigs', 'kubejs'];

    if (sourcesPath === exampleSourcesPath && !process.env.MARANDARA_MODS && !process.env.MARANDARA_INSTANCE_ROOT) {
        console.log('Usando pack-sources.example.json. Copie para pack-sources.json e preencha os caminhos da sua maquina.');
    }

    return sources;
}

function resolveSourcePath(value) {
    return path.isAbsolute(value) ? value : path.resolve(root, value);
}

function ensureDir(dir) {
    fs.mkdirSync(dir, { recursive: true });
}

function removeIfPresent(target) {
    if (!fs.existsSync(target)) return;
    const stat = fs.lstatSync(target);
    if (stat.isSymbolicLink() || stat.isDirectory()) {
        fs.rmSync(target, { recursive: true, force: true });
        return;
    }
    fs.unlinkSync(target);
}

function linkDir(from, to) {
    if (!fs.existsSync(from)) {
        throw new Error(
            `Origem nao encontrada: ${from}\nCopie pack-sources.example.json para pack-sources.json e ajuste os caminhos, ou defina MARANDARA_MODS e MARANDARA_INSTANCE_ROOT.`
        );
    }
    removeIfPresent(to);
    fs.symlinkSync(from, to, process.platform === 'win32' ? 'junction' : 'dir');
    console.log(`ligado ${to} -> ${from}`);
}

function main() {
    const sources = loadSources();
    const instanceDir = path.join(root, 'webfolder', 'instances', 'instances', sources.instanceName);

    ensureDir(instanceDir);
    linkDir(sources.mods, path.join(instanceDir, 'mods'));

    for (const folder of sources.linkFromInstance) {
        linkDir(path.join(sources.instanceRoot, folder), path.join(instanceDir, folder));
    }

    const optionsSrc = path.join(sources.instanceRoot, 'options.txt');
    if (fs.existsSync(optionsSrc)) {
        fs.copyFileSync(optionsSrc, path.join(instanceDir, 'options.txt'));
        console.log('copiado options.txt');
    }

    console.log(`Instancia ${sources.instanceName} sincronizada.`);
}

try {
    main();
} catch (error) {
    console.error(error.message);
    process.exit(1);
}
