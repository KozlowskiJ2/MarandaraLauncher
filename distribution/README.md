# Índice público do Marandara Launcher

Este diretório é o equivalente ao `distribution.json` do Velvet Launcher.

O launcher publicado lê:

- `config.json` — manutenção, login Microsoft e pasta de dados
- `articles.json` — notícias
- `instances.json` — instância, NeoForge e endereço do servidor
- `Marandara-files.json` — lista de arquivos com tamanho, SHA-1 e URL

Os arquivos do pack não ficam neste diretório. Eles sobem como assets da release `pack-<versão>`.

Gere o índice e os assets com:

```console
npm run publish-pack
```

Para enviar os arquivos ao GitHub:

```console
npm run publish-github
```

Depois, o `distribution/` atualizado precisa estar no `master`.
