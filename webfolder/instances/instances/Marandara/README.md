# Instancia Marandara

Os arquivos desta pasta sao gerados por `npm run sync-pack`.

- `mods/`, `config/`, `defaultconfigs/` e `kubejs/` sao junctions ou symlinks locais e nao entram no git.
- `options.txt`, saves, logs e demais arquivos da instancia tambem ficam de fora do repositorio.
- Para hospedar, use `npm run publish-pack`. Esse comando copia os arquivos reais para `publish/`; junctions nao sao um formato de deploy.
