/**
 * Dedicated GPU preference for Minecraft Java processes.
 * Ported as a functional fix: Windows hybrid graphics often start Java on the iGPU.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function collectJavaTargets(javaExec, runtimeDir) {
    const targets = new Set();

    const addTarget = (targetPath) => {
        if (!targetPath || typeof targetPath !== 'string') return;
        try {
            const normalized = path.resolve(targetPath).replace(/\//g, '\\');
            if (!fs.existsSync(normalized)) return;
            targets.add(normalized);
            const dir = path.dirname(normalized);
            const base = path.basename(normalized).toLowerCase();
            const altName = base === 'javaw.exe' ? 'java.exe' : base === 'java.exe' ? 'javaw.exe' : null;
            if (!altName) return;
            const alt = path.join(dir, altName);
            if (fs.existsSync(alt)) targets.add(alt.replace(/\//g, '\\'));
        } catch (_) {}
    };

    addTarget(javaExec);

    try {
        if (runtimeDir && fs.existsSync(runtimeDir)) {
            const findJavas = (dir) => {
                const entries = fs.readdirSync(dir, { withFileTypes: true });
                for (const ent of entries) {
                    const full = path.join(dir, ent.name);
                    if (ent.isDirectory()) findJavas(full);
                    else if (ent.isFile()) {
                        const name = ent.name.toLowerCase();
                        if (name === 'javaw.exe' || name === 'java.exe') {
                            targets.add(full.replace(/\//g, '\\'));
                        }
                    }
                }
            };
            findJavas(runtimeDir);
        }
    } catch (_) {}

    return [...targets];
}

function ensureDedicatedGpuPreference(javaExec, runtimeDir) {
    if (process.platform !== 'win32') return;

    try {
        const targets = collectJavaTargets(javaExec, runtimeDir);
        if (!targets.length) return;

        try {
            let psCommands = '';
            for (const target of targets) {
                psCommands += `[Microsoft.Win32.Registry]::SetValue('HKEY_CURRENT_USER\\Software\\Microsoft\\DirectX\\UserGpuPreferences', '${target.replace(/'/g, "''")}', 'GpuPreference=2;');`;
            }
            const b64 = Buffer.from(psCommands, 'utf16le').toString('base64');
            spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', b64], { stdio: 'ignore' });
        } catch (_) {}

        try {
            for (const target of targets) {
                spawnSync('reg.exe', [
                    'add',
                    'HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences',
                    '/v', target,
                    '/t', 'REG_SZ',
                    '/d', 'GpuPreference=2;',
                    '/f'
                ], { stdio: 'ignore' });
            }
        } catch (_) {}
    } catch (err) {
        console.warn('Não foi possível definir preferência de GPU dedicada:', err);
    }
}

function applyGpuLaunchEnvironment() {
    if (process.platform === 'win32') {
        process.env.SHIM_MCCOMPAT = '0x800000001';
        process.env.GPU_MAX_ALLOC_PERCENT = '100';
        process.env.GPU_USE_SYNC_OBJECTS = '1';
        process.env.GPU_NUM_COMPUTE_RINGS = '1';
        process.env.GPU_MAX_HEAP_SIZE = '100';
        process.env.GPU_SINGLE_ALLOC_PERCENT = '100';
        process.env.__GL_THREADED_OPTIMIZATIONS = '1';
        process.env.DRI_PRIME = '1';
        process.env.__NV_PRIME_RENDER_OFFLOAD = '1';
        process.env.__GLX_VENDOR_LIBRARY_NAME = 'nvidia';
        process.env.__VK_LAYER_NV_optimus = 'NVIDIA_only';
    } else if (process.platform === 'linux') {
        process.env.DRI_PRIME = '1';
        process.env.__NV_PRIME_RENDER_OFFLOAD = '1';
        process.env.__GLX_VENDOR_LIBRARY_NAME = 'nvidia';
        process.env.__VK_LAYER_NV_optimus = 'NVIDIA_only';
    }
}

module.exports = {
    ensureDedicatedGpuPreference,
    applyGpuLaunchEnvironment
};
