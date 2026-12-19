# Site da Florbela (florbelatv) — v2, com material real

Site estático (HTML/CSS/JS puro), montado a partir do material exportado do painel da Twitch (`florbelatv.zip`).

## O que já entrou com dado real

- Bio e setup completo, extraídos do arquivo de descrições
- Trajetória com os marcos de 2013 até hoje (inclui as lives no canal da Blizzard Brasil, os #SabadWow e a BlizzCon 2026, destacada com ponto dourado — classe `tl-highlight`)
- Links reais: Twitch, Facebook, Instagram, Twitter/X, TikTok, Discord
- Imagens reais: avatar, banner de perfil e os 8 painéis da Galeria (pasta `assets/`)
- FlorbelaVerso: fichas da personagem em 7 versões do WoW, via Battle.net API (detalhes abaixo)
- BlizzCon 2026: bloco de agradecimento com foto de destaque, galeria e vídeo (`assets/blizzcon/`), valor arrecadado, botão "Comemore com ela" (confetes), "Galeria Ilustre" e mural com os nomes da camiseta
- Lojinha: vitrine manual com 6 produtos e o bloco de pontos da Streamers Club (preços e links copiados à mão — atualizar no `index.html` se mudarem na loja)
- Bloco "Apoie o canal" mencionando Nuuvem, Amazon e Live Pix
- Concurso Cultural "Um cantinho aconchegante": encerrado, com os vencedores (fotos em `concurso/`)

## O que ainda falta

1. **Agenda de lives** — o material não trouxe dias/horários fixos; a seção está marcada como pendente no site

> Fotos da BlizzCon: as originais ficam em `blizzcon2026/` (fora do git). No site vão só as versões tratadas em `assets/blizzcon/` (reduzidas, sem EXIF/GPS). Por falta de autorização, não publicar fotos em que aparecem outras pessoas.

## Observação sobre o texto de bio

O material original menciona que ela é mãe e cita nomes e idades dos filhos. Essa parte ficou fora do texto público do site, já que envolve dados de menores de idade — só "professora de Artes" entrou como toque pessoal. A Florbela aprovou a bio e os painéis da galeria do jeito que estão.

## Publicar no Netlify

1. Manter `index.html`, `README.md`, `netlify.toml` e as pastas `assets/`, `concurso/` e `netlify/functions/` juntos
2. Conectar um repositório Git pro deploy automático (necessário pra Netlify Functions funcionarem — o "arrastar pasta" do [app.netlify.com/drop](https://app.netlify.com/drop) não faz deploy de functions)
3. Configurar as variáveis de ambiente da Twitch (veja a seção abaixo) antes do primeiro deploy
4. Domínio próprio: o site está em **https://florbelatv.com.br** (as tags de compartilhamento `og:url`, `og:image` e `canonical` no `index.html` já usam esse endereço; se o domínio mudar, atualize-as)

## Status "ao vivo" (integração com a Twitch)

O badge `.nav-live` no cabeçalho consulta uma Netlify Function (`netlify/functions/twitch-status.js`) a cada 45s pra saber se o canal está ao vivo. O Client Secret da Twitch nunca aparece no front-end — ele só existe como variável de ambiente do lado do servidor (Netlify Function).

### 1. Criar o app na Twitch

1. Acesse [dev.twitch.tv/console](https://dev.twitch.tv/console) logado com a conta da Florbela (ou qualquer conta Twitch)
2. Vá em **Applications** → **Register Your Application**
3. Preencha:
   - **Name**: qualquer nome (ex: "Site florbelatv — status ao vivo")
   - **OAuth Redirect URLs**: qualquer URL https válida (ex: a URL final do site no Netlify, tipo `https://florbelatv.netlify.app`). O console da Twitch exige https aqui, mas esse campo nunca é usado no nosso caso — a function usa o fluxo *Client Credentials* (server-to-server), que não redireciona o navegador nem depende dessa URL
   - **Category**: "Website Integration"
4. Depois de criado, clique no app pra ver o **Client ID**
5. Clique em **New Secret** pra gerar o **Client Secret** — copie na hora, ele só é mostrado uma vez

### 2. Configurar as variáveis de ambiente no Netlify

1. No painel do site no Netlify, vá em **Site settings** → **Environment variables**
2. Adicione:
   - `TWITCH_CLIENT_ID` = o Client ID gerado acima
   - `TWITCH_CLIENT_SECRET` = o Client Secret gerado acima
   - `TWITCH_USER_LOGIN` = `florbelatv` (opcional — esse já é o valor padrão se a variável não for definida)
3. Faça um novo deploy (ou "Trigger deploy" manual) pra as variáveis passarem a valer

### 3. Testar localmente

1. Instale a Netlify CLI: `npm install -g netlify-cli`
2. Rode `netlify link` na raiz do projeto pra conectar com o site já criado no Netlify
3. Rode `netlify env:pull` pra baixar as variáveis configuradas no painel pra um `.env` local — ou copie `.env.example` pra `.env` e preencha manualmente
4. Rode `netlify dev` — isso sobe o site estático junto com as Functions em `http://localhost:8888`, com `/.netlify/functions/twitch-status` funcionando de verdade
5. Abra o site local e veja o badge mudar quando o canal estiver ao vivo (ou force um teste ficando ao vivo na Twitch)

## FlorbelaVerso — fichas de personagem (integração com a Battle.net API)

A seção "FlorbelaVerso" consulta uma Netlify Function (`netlify/functions/wow-character.js`) que busca a personagem em sete versões do jogo numa chamada só e mostra uma aba para cada: **Midnight** (retail; o rótulo da aba é o nome da expansão atual e fica em `getVersions()`), **WoW Forever**, **Mists of Pandaria Classic**, **Burning Crusade Classic**, **Classic Era**, **Classic Era Hardcore** e **Season of Discovery**. Cada ficha traz nome, reino, nível, nível de item, facção, raça, classe, especialização, guilda, título ativo e o visual (render de corpo inteiro; quando a versão não oferece, usa o retrato). O Client Secret da Blizzard também fica só do lado do servidor, nunca no front-end.

| Versão | Namespace da API | Reino padrão |
|---|---|---|
| Retail (aba "Midnight") | `profile-us` | Goldrinn (`goldrinn`) |
| WoW Forever | `profile-forever-us` | sem reino: `florbela-pinhaforte` (ruleset Normal) |
| MoP Classic | `profile-classic-us` | Pagle (`pagle`) |
| TBC Classic (Anniversary) | `profile-classicann-us` | Darquimeros (`dreamscythe`) |
| Classic Era | `profile-classic1x-us` | Bloodsail Buccaneers (`bloodsail-buccaneers`) |
| Classic Era Hardcore | `profile-classic1x-us` | Defias Pillager (`defias-pillager`) |
| Season of Discovery | `profile-classic1x-us` | Wild Growth (`wild-growth`) |

Se uma versão não for encontrada, só a aba dela some. Para incluir outra versão, é só adicionar uma entrada em `getVersions()` na function.

**Sobre o WoW Forever:** o Forever não tem reinos. A personagem é identificada por `{nome}-{sobrenome}` num caminho de um segmento só (`/profile/wow/character/florbela-pinhaforte?namespace=profile-forever-us`), e no lugar do reino a ficha mostra o *ruleset*. Esse acesso funciona com o mesmo token do app, mas **não é documentado pela Blizzard** e pode mudar — se parar de responder, só a aba Forever some. O perfil do Forever também não traz especialização ativa nem nível de item: a especialização é calculada pela árvore de talentos com mais pontos, e a linha de nível de item fica escondida.

### 1. Criar o app no Battle.net

1. Acesse [develop.battle.net/access/clients](https://develop.battle.net/access/clients) logado com a conta Blizzard
2. Clique em **Create Client**
3. Preencha nome e descrição (uso interno, tipo "Site florbelatv — ficha de personagem"); em **Redirect URIs** pode usar a mesma URL do site (esse campo também não é usado, já que a function usa o fluxo *Client Credentials*)
4. Depois de criado, copie o **Client ID** e o **Client Secret**

### 2. Configurar as variáveis de ambiente no Netlify

Em **Site settings** → **Environment variables**, adicione:
- `BLIZZARD_CLIENT_ID`
- `BLIZZARD_CLIENT_SECRET`
- `WOW_REGION` = `us` (região onde o reino está hospedado)
- `WOW_REALM_SLUG` = `goldrinn`
- `WOW_CHARACTER_NAME` = `florbela`
- `WOW_LOCALE` = `pt_BR` (opcional — já é o padrão)
- Opcionais, só se a personagem mudar de reino/nome nas versões Classic: `WOW_MOP_REALM_SLUG` (padrão `pagle`), `WOW_MOP_CHARACTER_NAME`, `WOW_TBC_REALM_SLUG` (padrão `dreamscythe`), `WOW_TBC_CHARACTER_NAME`, e o mesmo padrão `WOW_ERA_*`, `WOW_HARDCORE_*` e `WOW_SOD_*`; no Forever, `WOW_FOREVER_CHARACTER` (padrão `florbela-pinhaforte`, no formato `nome-sobrenome`)

Depois, faça um novo deploy pra elas passarem a valer.

### 3. Testar localmente

Mesmo fluxo do status da Twitch: `netlify link`, `netlify env:pull` (ou preencher o `.env` manualmente a partir do `.env.example`) e `netlify dev`. Se nenhuma ficha vier, a seção "FlorbelaVerso" mostra um aviso de indisponível no lugar de dado quebrado — nesse caso confira os logs da function no terminal do `netlify dev`.

## Stack

HTML/CSS/JS puro, sem build step. Fontes via Google Fonts (Cormorant Garamond + Karla). Netlify Functions (Node, sem dependências externas) fazem o proxy seguro com as APIs da Twitch e da Battle.net.
