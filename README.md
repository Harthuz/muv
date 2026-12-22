<div align="center">

<img src="docs/icon.png" width="96" alt="Ícone do Muv">

# Muv

**Seu diário de filmes e séries, no bolso.**

Registre o que assistiu, com quem e onde, planeje as próximas sessões e guarde impressões em texto, foto, vídeo e áudio.

![Android 7+](https://img.shields.io/badge/Android-7%2B-353b47?style=flat-square&logo=android&logoColor=white)
![Versão](https://img.shields.io/badge/vers%C3%A3o-2.3.0-353b47?style=flat-square)
![Offline](https://img.shields.io/badge/funciona-offline-5f7a5c?style=flat-square)
![TMDB](https://img.shields.io/badge/dados-TMDB%20%C2%B7%20iTunes-b48a3c?style=flat-square)

[**Baixar APK**](../../releases/latest) · [Novidades](CHANGELOG.md) · [Como gerar](#-como-gerar)

<br>

<img src="docs/screens/inicio.png" width="230" alt="Tela inicial">&nbsp;&nbsp;
<img src="docs/screens/detalhe.png" width="230" alt="Ficha do filme">&nbsp;&nbsp;
<img src="docs/screens/novo-filme.png" width="230" alt="Busca no catálogo">

</div>

---

## ✦ Destaques

<table>
<tr>
<td width="50%" valign="top">

### 🏠 Tela inicial
O último título assistido, com quando, com quem e onde. Logo abaixo ficam as **próximas sessões**, com aviso de *hoje*, *amanhã* ou *passou*, e as estatísticas: assistidos no ano e no mês, horas de tela, companhia e plataforma mais comuns.

</td>
<td width="50%" valign="top">

### 🔎 Catálogo automático
Você busca **filmes e séries** pelo título e o app preenche diretor ou criador, duração, ano, temporadas, gêneros, idioma, país, pôster e sinopse. Os dados vêm do **TMDB** (completos e em português) ou do **iTunes** (sem cadastro).

</td>
</tr>
<tr>
<td valign="top">

### 📝 Postagens
Cada título tem uma linha do tempo com **texto, fotos, vídeos e áudio**, que pode ser gravado na hora. É bom para guardar a impressão logo depois da sessão.

</td>
<td valign="top">

### 🗂️ Ficha completa
Status (assistido, assistindo, quero ver, abandonado), data, com quem, onde, ritmo, tom, temas, tags, favorito, recomendaria, gostaria de rever e impressão.

</td>
</tr>
<tr>
<td valign="top">

### 🧭 Acervo
Galeria ou lista, busca em tudo (até nas postagens), filtros por status, tipo, ano, gênero, companhia, plataforma, tom e marcações, e várias ordenações.

</td>
<td valign="top">

### 💾 Seus dados, sempre com você
Tudo fica no aparelho. Você pode exportar em **JSON**, num **ZIP com as mídias** ou numa **planilha CSV** pronta para análise com IA. O backup é compatível com o **Libra**.

</td>
</tr>
</table>

## 📱 Telas

<sub>Prints com dados de exemplo.</sub>

| Acervo | Ficha · escuro | Início · escuro | Ajustes |
|:---:|:---:|:---:|:---:|
| <img src="docs/screens/acervo.png" width="180"> | <img src="docs/screens/detalhe-escuro.png" width="180"> | <img src="docs/screens/inicio-escuro.png" width="180"> | <img src="docs/screens/ajustes.png" width="180"> |

## 🚀 Instalação

1. Baixe o `Muv-x.y.z.apk` em [**Releases**](../../releases/latest).
2. Abra o arquivo no celular e permita **instalar apps desconhecidos**.
3. *(Opcional)* Em **Ajustes → Catálogo**, cole sua chave gratuita do [TMDB](https://www.themoviedb.org/settings/api) e toque em **Testar**.

> [!WARNING]
> A versão 2.2.0 foi assinada com uma nova chave. Antes de desinstalar a versão anterior, use **Ajustes → Exportar backup completo**. Confira o ZIP e guarde uma cópia fora do app. Após instalar, use **Ajustes → Importar** e selecione o ZIP.

## Sincronização pela VPN

Em **Ajustes → Sincronizar**, informe o IPv4 do computador na VPN e a porta `8789`. Toque em **Sincronizar agora**. O app mostra o horário do último envio e avisa quando houver alterações pendentes.

- O celular envia o conteúdo do backup JSON para o PostgreSQL. O servidor devolve somente o estado da gravação e os metadados necessários para detectar conflitos.
- Um acervo vazio bloqueia o envio tanto no app quanto no servidor. Se a instalação ainda não conhece a cópia remota, o app pede confirmação antes de substituí-la. Também há confirmação quando o acervo diminui.
- Cada gravação substitui a cópia anterior. Para restaurar dados e arquivos de mídia no aparelho, use o backup ZIP. A sincronização não baixa dados.

Veja o [guia do serviço e as consultas SQL](sync/README.md).

## 🔒 Privacidade

- Os registros ficam no `localStorage` e as mídias no `IndexedDB` do próprio aparelho. O app funciona offline e o envio para seu servidor é opcional.
- O app também usa a internet para buscar no catálogo (`api.themoviedb.org` e `itunes.apple.com`) e para carregar pôsteres.
- A chave do TMDB fica salva só no aparelho.

## 🛠 Como gerar

<details>
<summary><b>Requisitos e comandos</b></summary>

<br>

**Requisitos:** Python 3.10+ (`pip install pillow cryptography`), JDK 17+ e, para o APK, o `android.jar` (API 34) e o `d8` do Android SDK.

```bash
# versão web (abre em qualquer navegador)
python scripts/build.py

# versão web + APK com os seus dados (data/seed.json), para uso próprio
export ANDROID_JAR=/caminho/android-34/android.jar
export D8=/caminho/build-tools/34.0.0/d8      # ou: export DX_JAR=/caminho/dx.jar
python scripts/build.py --apk

# APK sem dados pessoais, para publicar em Releases
python scripts/build.py --apk --release
```

No Windows (PowerShell), use `$env:ANDROID_JAR = "..."`. O resultado fica em `dist/`.

> [!IMPORTANT]
> A chave de assinatura fica em `keys/`, fora do Git. Um APK assinado com outra chave **não instala por cima** da versão atual. Guarde uma cópia dela em lugar seguro.

</details>

<details>
<summary><b>Estrutura do projeto</b></summary>

<br>

```
muv/
├── src/
│   ├── core/              núcleo compartilhado com o Libra
│   │   ├── core.css       tema e componentes mobile
│   │   ├── core.js        navegação, postagens, mídia, ZIP, CSV
│   │   └── shell.js       abas, acervo, ficha, formulário, ajustes
│   └── muv.js             campos, catálogo TMDB/iTunes, tela inicial
├── data/demo.json         dados de exemplo (prints) · seed.json pessoal fica fora do Git
├── android/               WebView nativo, ponte de rede e arquivos, migração
├── scripts/               build.py · package_apk.py · sign_v2.py
├── docs/screens/
├── dist/                  gerado (fora do Git)
└── keys/                  chave de assinatura (fora do Git)
```

</details>

<details>
<summary><b>Formato do backup</b></summary>

<br>

```json
{
  "format": "acervo-pessoal",
  "version": 2,
  "app": "muv",
  "movies": [
    {
      "title": "O Exorcista", "original": "The Exorcist", "type": "Filme", "release": "1973",
      "directors": ["William Friedkin"], "runtime": 122, "genres": ["Terror"],
      "status": "Assistido", "watched": "2026-12-02", "withWhom": "Sozinho", "where": "Jellyfin",
      "recommend": true, "pace": "Lento", "tone": ["Sombrio"], "notes": "…",
      "posts": [{ "at": "2026-12-11T13:40", "text": "…", "media": [] }]
    }
  ]
}
```

O backup completo (`.zip`) traz esse `backup.json` e as mídias em `media/<id>`. O Libra usa o mesmo formato, mas guarda a lista em `books`.

</details>

---

<div align="center"><sub>Feito para uso pessoal · irmão do <b>Libra</b>, o diário de leituras</sub></div>
