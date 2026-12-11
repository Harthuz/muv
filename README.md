# Muv

Diário pessoal de filmes e séries para Android. Funciona offline, segue as colunas do banco de dados do Notion e permite fazer postagens com texto, foto, vídeo e áudio em cada título. Os dados fixos de cada título (diretor, duração, ano…) vêm do TMDB ou do iTunes.

<p>
  <img src="docs/screenshots/inicio.png" width="220" alt="Tela inicial">
  <img src="docs/screenshots/detalhe.png" width="220" alt="Ficha do filme">
  <img src="docs/screenshots/novo-filme.png" width="220" alt="Busca no catálogo">
</p>

## Funcionalidades

- **Tela inicial**: mostra o último título assistido (com quando, com quem, onde e a impressão) e as próximas sessões planejadas, com aviso de hoje, amanhã ou se a data já passou. Também tem os títulos que você está assistindo e estatísticas:
  - assistidos, no ano e no mês
  - horas de tela
  - quantos você recomendaria
  - companhia, gênero e plataforma mais comuns
- **Busca no catálogo** de filmes **e séries**: preenche diretor ou criador, duração, ano, temporadas, gêneros, idioma, país, pôster e sinopse.
  - Com uma chave do [TMDB](https://www.themoviedb.org/settings/api), que é gratuita, os dados são completos e em português.
  - Sem chave, a busca usa o iTunes: primeiro a loja brasileira, depois a americana.
- **Campos do Notion**: Com quem, Data assistida, Diretor / Criador, Década, Favorito, Gostaria de rever, Gêneros, Idioma original, Impressão, Onde assisti, País, Recomendaria, Ritmo, Status, Tags IA, Temas, Tipo e Tom.
- **Status**: Assistido, Assistindo, Quero ver (com data planejada) e Abandonado. O botão **Assisti** registra a sessão.
- **Postagens**: em cada título, com texto, fotos, vídeos e áudio, que pode ser anexado ou gravado na hora.
- **Acervo**: busca, filtros (status, tipo, ano, gênero, com quem, onde, tom, marcações), ordenações, galeria ou lista.
- **Backup**:
  - JSON com dados e postagens em texto
  - ZIP completo, com as mídias
  - CSV com as colunas do Notion mais sinopse e postagens, pronto para IA ou para reimportar no Notion
  - importação direta do CSV exportado do Notion
- **Compatível com o **Libra****: os dois apps usam o mesmo formato de backup e o mesmo núcleo de código.
- Tema claro e escuro, que segue o sistema.

| Acervo | Ficha (escuro) | Início (escuro) | Ajustes |
|---|---|---|---|
| <img src="docs/screenshots/acervo.png" width="170"> | <img src="docs/screenshots/detalhe-escuro.png" width="170"> | <img src="docs/screenshots/inicio-escuro.png" width="170"> | <img src="docs/screenshots/ajustes.png" width="170"> |

## Instalação

1. Gere o APK (veja abaixo) ou use um APK já gerado.
2. Copie o arquivo para o celular, abra e permita **instalar apps desconhecidos**.
3. Para usar o TMDB, abra Ajustes → Catálogo, cole a chave da API ou o token de leitura e toque em **Testar**.

Funciona do Android 7 (API 24) em diante.

**Atualizar:** instale o APK novo por cima, sem desinstalar. Desinstalar apaga os dados. O APK precisa ser assinado com a mesma chave da versão instalada.

## Estrutura

```
muv/
├── src/
│   ├── core/            # núcleo compartilhado com o Libra
│   │   ├── core.css     # tema e componentes mobile
│   │   ├── core.js      # navegação, postagens, mídia (IndexedDB), ZIP, CSV
│   │   └── shell.js     # estrutura do app: abas, acervo, ficha, formulário, ajustes
│   └── muv.js           # regras do Muv: campos do Notion, TMDB/iTunes, tela inicial, CSV
├── data/seed.json       # registros iniciais (importados do Notion), usados só na primeira abertura
├── android/
│   ├── MainActivity.java  # WebView, ponte HTTP (sem bloqueio de CORS), arquivos, microfone, migração
│   └── migrate.html       # copia os dados da versão 1.x (origem file://)
├── scripts/
│   ├── build.py         # gera dist/muv.html e, com --apk, dist/Muv.apk
│   ├── package_apk.py   # manifesto e recursos binários, ícones, zip alinhado
│   └── sign_v2.py       # assinatura APK v2
├── docs/screenshots/
├── dist/                # gerado (fora do Git)
└── keys/                # chave de assinatura (fora do Git)
```

## Como gerar

Requisitos: Python 3.10+ com `pillow` e `cryptography`, e o JDK 17+.

```bash
pip install pillow cryptography

# só a versão web (abre em qualquer navegador)
python scripts/build.py

# versão web + APK
export ANDROID_JAR=/caminho/para/android-34/android.jar
export D8=/caminho/para/build-tools/34.0.0/d8     # ou: export DX_JAR=/caminho/para/dx.jar
python scripts/build.py --apk
```

No Windows (PowerShell), troque `export X=...` por `$env:X = "..."`.

A chave de assinatura fica em `keys/`. Se a pasta estiver vazia, o script cria uma chave nova, mas um APK com chave nova **não instala por cima** da versão atual. Guarde a chave fora do repositório.

## Dados e privacidade

- Tudo fica no aparelho: os registros no `localStorage` e as mídias no `IndexedDB`. A chave do TMDB também fica só no aparelho.
- No APK, as consultas ao catálogo passam pelo Android e só vão para `api.themoviedb.org` e `itunes.apple.com`.
- `data/seed.json` traz suas impressões importadas do Notion. Se o repositório for público, elas ficam visíveis. Deixe o repositório privado ou esvazie o arquivo (`[]`).

### Formato do backup

```json
{
  "format": "acervo-pessoal",
  "version": 2,
  "app": "muv",
  "exportedAt": "2026-12-11T16:40:00.000Z",
  "movies": [
    {
      "id": "…", "title": "O Exorcista", "original": "The Exorcist", "type": "Filme", "release": "1973",
      "directors": ["William Friedkin"], "runtime": 122, "genres": ["Terror"], "language": "Inglês", "country": "EUA",
      "status": "Assistido", "watched": "2026-12-02", "planned": "", "withWhom": "Sozinho", "where": "Jellyfin",
      "favorite": false, "recommend": true, "wantRewatch": false, "rewatch": false, "pace": "Lento",
      "tone": ["Sombrio"], "themes": ["Exorcismo"], "highlights": ["Trilha sonora"], "notes": "…",
      "posts": [{ "id": "…", "at": "2026-12-11T13:40", "text": "…", "media": [] }]
    }
  ]
}
```

O backup completo (`.zip`) traz esse `backup.json` e as mídias em `media/<id>`. O Libra usa o mesmo formato, mas guarda a lista em `books`.

## Versões

Veja o [CHANGELOG](CHANGELOG.md). Os APKs ficam em [Releases](../../releases).
