# Changelog

## v2.3.0 — 2026-12-22
- Visual novo, no estilo diário de cinema: sempre escuro, grade de pôsteres com nota e ♥ embaixo, verde nas estrelas e nos botões principais.
- Tela inicial com banner do último filme (pôster desfocado ao fundo), **Diário** com dia e mês, carrossel de **Favoritos** e estatísticas em faixa.
- Página do filme com fundo do pôster, “Dirigido por” e nota em destaque.
- **Nota de 0 a 5 estrelas, com meias estrelas**: no formulário, e pelos botões **Avaliar** e **Favoritar** direto na página do filme. Novo filtro **Nota**, nova ordenação **Maior nota** e nota média nas estatísticas.
- CSV com a coluna **Nota**.

## v2.2.0 — 2026-12-19

**Antes de atualizar** — A assinatura mudou. Exporte o backup completo em ZIP, confira o arquivo e guarde-o fora do app antes de desinstalar. Instale a versão nova e importe o ZIP em Ajustes.

- Sincronização manual do celular para PostgreSQL pela VPN em **Ajustes → Sincronizar**. Porta sugerida `8789`.
- Indicador de alterações pendentes e horário do último envio confirmado.
- Bloqueio de envios vazios e confirmação antes de substituir uma cópia desconhecida ou reduzir o acervo.
- O envio inclui os registros e as postagens do backup JSON. Para guardar fotos, vídeos e áudios, exporte o ZIP.

## v2.1.1 — 2026-12-11
- Correção: voltar depois de ações na ficha (Postar, Assisti) não precisa mais de dois toques.
- Núcleo sincronizado com o Libra 2.1: ao juntar backups, as listas por item são somadas em vez de substituídas.

## v2.1.0 — 2026-12-11
- Removida a avaliação por estrelas. A estatística “nota média” virou “recomendaria” e a ordenação “Maior nota” virou “Favoritos primeiro”.
- Busca no iTunes corrigida no navegador, com nova tentativa na loja dos EUA quando a brasileira não encontra o título.

## v2.0.0 — 2026-12-10
- Interface mobile, tela inicial com o último filme, próximas sessões e estatísticas.
- Busca de filmes e séries no TMDB ou no iTunes.
- Ficha completa (com quem, onde, ritmo, tom, temas), postagens com mídia, backup JSON, ZIP e CSV no mesmo formato do Libra.
