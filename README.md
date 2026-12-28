# MarandaraLauncher

Launcher do modpack **Marandara**, baseado no [Selvania Launcher](https://github.com/Luuxis/Selvania-Launcher) de **Luuxis**.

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
- `npm run icon` — opcional; gera `icon.png` a partir de `src/assets/images/icon/source.png`, de um caminho passado ao script, ou de `MARANDARA_ICON_SRC`. Os ícones já presentes em `src/assets/images/icon/` bastam para desenvolver e empacotar.

## Backend

O Selvania original espera Apache/PHP com a branch `WEB-Folder`. Este repositório inclui:

- `webfolder/` no formato original, para hospedar depois
- `tools/serve-webfolder.js`, que reproduz `/config`, `/articles` e `/instances` em Node

Quando houver um servidor público, troque `"url"` em `package.json` para o endereço desse backend.

O conteúdo jogável da instância (mods, configs, kubejs, saves, logs) não faz parte deste repositório. No servidor público esses arquivos precisam ser publicados de verdade, não como atalho local.

## Login Microsoft

O `client_id` atual é o aplicativo de exemplo do Selvania. Para produção, crie um app no Azure e substitua `client_id` em `webfolder/launcher/config-launcher/config.json`.

## Licença

Luuxis License v1.0. Veja `LICENSE.md`. Crédito: Luuxis / [Selvania-Launcher](https://github.com/Luuxis/Selvania-Launcher).
