const { spawn } = require('child_process');
const http = require('http');
const path = require('path');

const root = path.resolve(__dirname, '..');
const devtools = process.argv.includes('--devtools');
const webPort = Number(process.env.MARANDARA_WEB_PORT || 3847);
const webHost = process.env.MARANDARA_WEB_HOST || '127.0.0.1';

function waitForServer(url, attempts = 40) {
    return new Promise((resolve, reject) => {
        const tryOnce = (left) => {
            http.get(url, res => {
                res.resume();
                if (res.statusCode === 200) return resolve();
                if (left <= 0) return reject(new Error(`backend HTTP ${res.statusCode}`));
                setTimeout(() => tryOnce(left - 1), 250);
            }).on('error', () => {
                if (left <= 0) return reject(new Error('backend local nao respondeu'));
                setTimeout(() => tryOnce(left - 1), 250);
            });
        };
        tryOnce(attempts);
    });
}

const serve = spawn(process.execPath, [path.join(__dirname, 'serve-webfolder.js')], {
    cwd: root,
    stdio: 'inherit'
});

waitForServer(`http://${webHost}:${webPort}/config`).then(() => {
    const env = { ...process.env, NODE_ENV: 'dev' };
    if (devtools) env.DEV_TOOL = 'open';
    const electronBin = require('electron');
    const child = spawn(electronBin, ['.'], {
        cwd: root,
        stdio: 'inherit',
        env
    });
    child.on('exit', code => {
        serve.kill();
        process.exit(code ?? 0);
    });
}).catch(error => {
    console.error(error.message);
    serve.kill();
    process.exit(1);
});

process.on('SIGINT', () => {
    serve.kill();
    process.exit(0);
});
