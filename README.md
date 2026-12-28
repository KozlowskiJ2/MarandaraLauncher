# MarandaraLauncher

Launcher do modpack **Marandara**, baseado no [Selvania Launcher](https://github.com/Luuxis/Selvania-Launcher) de **Luuxis**.

A interface usa fundo em tela cheia com as imagens padrão do Selvania, tema escuro e textos em português. A home mostra o selo de Marandara, o estado do servidor e o botão **Jogar**. As configurações ficam numa barra lateral: Conta, Minecraft, Mods, Java, Launcher, Sobre e Atualizações.

- Minecraft: `1.21.1`
- Loader: NeoForge `21.1.268`
- Java: 21
- Instância: `Marandara`

O código original permanece sob a **Luuxis License v1.0** (`LICENSE.md`). O crédito a Luuxis é obrigatório. Qualquer versão redistribuída ou modificada deste launcher precisa manter o código-fonte **público**. Não altere nem remova a licença.

## Desenvolvimento

Pré-requisito: Node.js LTS.

```console
npm install
cp pack-sources.example.json pack-sources.json
npm run sync-pack
npm start
```

No Windows, `copy pack-sources.example.json pack-sources.json` (ou `Copy-Item` no PowerShell) faz o mesmo. Edite `pack-sources.json` com os caminhos da pasta de mods e da instância Minecraft na sua máquina. Caminhos relativos são resolvidos a partir da raiz deste repositório. Também é possível definir `MARANDARA_MODS` e `MARANDARA_INSTANCE_ROOT`. O arquivo `pack-sources.json` é local e não entra no git.

`npm start` sobe o backend local em `http://127.0.0.1:3847` e abre o Electron. No fluxo local não é necessário Apache/PHP.

Outros comandos:

- `npm run serve` — só o backend
- `npm run dev` — backend + Electron com DevTools
- `npm run sync-pack` — liga a instância `Marandara` às pastas do pack (junctions no Windows; os JARs não entram no git)
- `npm run publish-pack` — gera o índice em `distribution/` e os assets do pack em `publish/release-assets/`
- `npm run publish-github` — gera o pack e envia os arquivos para a release `pack-<versão>`
- `npm run icon` — opcional; gera `icon.png` a partir de `src/assets/images/icon/source.png`, de um caminho passado ao script, ou de `MARANDARA_ICON_SRC`. Os ícones já presentes em `src/assets/images/icon/` bastam para desenvolver e empacotar.

## Backend

O launcher publicado funciona como o Velvet: não há API própria. Ele lê um índice JSON no GitHub e baixa o pack de uma release.

- Índice: `https://raw.githubusercontent.com/KozlowskiJ2/MarandaraLauncher/master/distribution`
- Arquivos do pack: release `pack-<versão>`
- Update do instalador: releases do launcher, com `electron-updater`

O índice público fica em `distribution/`:

- `config.json`
- `articles.json`
- `instances.json`
- `Marandara-files.json` — lista com tamanho, SHA-1 e URL de cada arquivo

No desenvolvimento, `npm start` continua usando o backend local em `http://127.0.0.1:3847`. Esse servidor também entrega os mesmos JSON estáticos.

O conteúdo jogável da instância (mods, configs, kubejs, saves, logs) não entra no git. Junctions de desenvolvimento não servem para deploy.

## Login Microsoft

O `client_id` é o aplicativo Azure **Marandara Launcher**: `e9fda004-333b-48b6-8418-964041a17606`. Ele fica em `webfolder/launcher/config-launcher/config.json` e em `distribution/config.json`. O redirect é `https://login.live.com/oauth20_desktop.srf`.

## Licença

Luuxis License v1.0. Veja `LICENSE.md`. Crédito: Luuxis / [Selvania-Launcher](https://github.com/Luuxis/Selvania-Launcher).
