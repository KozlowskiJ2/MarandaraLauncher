/**
 * Lê as origens locais do pack. Usado por sync-pack e publish-pack.
 * pack-sources.json é local e não deve ser publicado.
 */

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const localSourcesPath = path.join(root, 'pack-sources.json');
const exampleSourcesPath = path.join(root, 'pack-sources.example.json');

function resolveSourcePath(value) {
    return path.isAbsolute(value) ? value : path.resolve(root, value);
}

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

module.exports = {
    root,
    loadSources,
    resolveSourcePath
};
