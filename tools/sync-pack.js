/**
 * Liga o webfolder do launcher ao modpack Marandara.
 * Usa junctions no Windows para nao duplicar ~1 GB de JARs.
 *
 * Caminhos: pack-sources.json (local, gitignored), ou
 * pack-sources.example.json se o arquivo local nao existir.
 * Caminhos relativos sao resolvidos a partir da raiz do repositorio.
 * Variaveis opcionais: MARANDARA_MODS, MARANDARA_INSTANCE_ROOT.
 *
 * Junctions servem so para desenvolvimento. Para publicar, use
 * npm run publish-pack, que copia os arquivos de verdade.
 */

const fs = require('fs');
const path = require('path');
const { root, loadSources } = require('./pack-sources');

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
