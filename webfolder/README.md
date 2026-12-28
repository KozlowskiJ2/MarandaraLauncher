# Webfolder do Marandara Launcher

Este diretório guarda a configuração e as notícias de origem.

O launcher publicado lê o índice estático em `distribution/`, no mesmo espírito do Velvet Launcher:

- `config.json`
- `articles.json`
- `instances.json`
- `Marandara-files.json`

No desenvolvimento local, `tools/serve-webfolder.js` entrega esses JSON e os arquivos ligados por junction.

Os metadados da instância (loader, lista `ignored`, status do servidor) ficam em `instances/php/instance-meta.json`.

Junctions criadas por `npm run sync-pack` servem só na máquina de desenvolvimento. Para publicar, use `npm run publish-pack` e `npm run publish-github`.
