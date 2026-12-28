const fs = require('fs');
const path = require('path');
const { Jimp } = require('jimp');

const repoRoot = path.resolve(__dirname, '..');
const defaultSrc = path.join(repoRoot, 'src', 'assets', 'images', 'icon', 'source.png');

function resolveIconSource() {
    const fromArg = process.argv[2];
    const fromEnv = process.env.MARANDARA_ICON_SRC;
    const candidate = fromArg || fromEnv || defaultSrc;
    return path.isAbsolute(candidate) ? candidate : path.resolve(repoRoot, candidate);
}

async function main() {
    const src = resolveIconSource();
    const outDir = path.join(repoRoot, 'src', 'assets', 'images', 'icon');
    fs.mkdirSync(outDir, { recursive: true });

    if (!fs.existsSync(src)) {
        console.error('Imagem de origem do icone nao encontrada.');
        console.error('Passe o caminho como argumento, defina MARANDARA_ICON_SRC, ou coloque o arquivo em src/assets/images/icon/source.png.');
        console.error('Os icones ja gerados em src/assets/images/icon/ (icon.png, icon.ico, icon.icns) podem ser usados sem este script.');
        process.exit(1);
    }

    const image = await Jimp.read(src);
    const size = 256;
    const canvas = new Jimp({ width: size, height: size, color: 0x1a120cff });
    const fitted = image.clone().contain({ w: 220, h: 220 });
    const x = Math.round((size - fitted.width) / 2);
    const y = Math.round((size - fitted.height) / 2);
    canvas.composite(fitted, x, y);
    await canvas.write(path.join(outDir, 'icon.png'));
    console.log('icon.png gerado');
}

main().catch(error => {
    console.error(error.message || error);
    process.exit(1);
});
