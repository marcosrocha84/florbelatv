// Netlify Function: proxy seguro para a Battle.net API (fichas da Florbela no "FlorbelaVerso").
// Busca a mesma personagem em várias versões do jogo (Retail, Forever, MoP, TBC, Classic Era, Hardcore, SoD) numa chamada só.
// O Client Secret da Blizzard só existe aqui (server-side) — nunca é exposto ao front-end.

const TOKEN_URL_TEMPLATE = 'https://{region}.battle.net/oauth/token';
const API_URL_TEMPLATE = 'https://{region}.api.blizzard.com';

// Cada versão do jogo tem seu "namespace" na API. Reino e nome podem ser trocados por variável de ambiente.
// Para incluir uma versão nova, basta adicionar uma entrada aqui.
function getVersions() {
  const env = process.env;
  return [
    {
      key: 'retail',
      label: 'Midnight', // nome da expansão atual do retail; trocar quando sair a próxima
      fullLabel: 'World of Warcraft: Midnight',
      namespace: '', // retail usa "profile-{region}", sem sufixo
      realmSlug: env.WOW_REALM_SLUG || 'goldrinn',
      characterName: env.WOW_CHARACTER_NAME || 'florbela',
    },
    // WoW Forever não tem reinos: a personagem é "{nome}-{sobrenome}" num caminho de um segmento só
    // (/profile/wow/character/florbela-pinhaforte). Funciona com o token do app, mas não é documentado pela Blizzard.
    {
      key: 'forever',
      label: 'Forever',
      fullLabel: 'World of Warcraft: Forever',
      namespace: 'forever',
      characterSlug: env.WOW_FOREVER_CHARACTER || 'florbela-pinhaforte',
      specFromTalents: true, // o perfil do Forever não traz active_spec
    },
    {
      key: 'mop',
      label: 'MoP Classic',
      fullLabel: 'Mists of Pandaria Classic',
      namespace: 'classic',
      realmSlug: env.WOW_MOP_REALM_SLUG || 'pagle',
      characterName: env.WOW_MOP_CHARACTER_NAME || 'florbela',
    },
    {
      key: 'tbc',
      label: 'TBC Classic',
      fullLabel: 'Burning Crusade Classic',
      namespace: 'classicann',
      realmSlug: env.WOW_TBC_REALM_SLUG || 'dreamscythe',
      characterName: env.WOW_TBC_CHARACTER_NAME || 'florbela',
    },
    // Classic Era, Hardcore e Season of Discovery dividem o mesmo namespace (classic1x); muda só o reino.
    {
      key: 'sod',
      label: 'SoD',
      fullLabel: 'Season of Discovery',
      namespace: 'classic1x',
      realmSlug: env.WOW_SOD_REALM_SLUG || 'wild-growth',
      characterName: env.WOW_SOD_CHARACTER_NAME || 'florbela',
    },
    {
      key: 'hardcore',
      label: 'Hardcore',
      fullLabel: 'Classic Era Hardcore',
      namespace: 'classic1x',
      realmSlug: env.WOW_HARDCORE_REALM_SLUG || 'defias-pillager',
      characterName: env.WOW_HARDCORE_CHARACTER_NAME || 'florbela',
    },
    {
      key: 'era',
      label: 'Classic Era',
      fullLabel: 'Classic Era',
      namespace: 'classic1x',
      realmSlug: env.WOW_ERA_REALM_SLUG || 'bloodsail-buccaneers',
      characterName: env.WOW_ERA_CHARACTER_NAME || 'florbela',
    },
  ];
}

// Cache do App Access Token em memória do processo, evitando pedir um token novo a cada chamada.
let cachedToken = null;
let tokenExpiresAt = 0;

async function getAppAccessToken(region, clientId, clientSecret) {
  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt) {
    return cachedToken;
  }

  const tokenUrl = TOKEN_URL_TEMPLATE.replace('{region}', region);
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (!res.ok) {
    throw new Error(`Falha ao obter token da Blizzard: ${res.status}`);
  }

  const data = await res.json();
  cachedToken = data.access_token;
  tokenExpiresAt = now + Math.max(0, (data.expires_in - 60)) * 1000;
  return cachedToken;
}

function pickMedia(assets, key) {
  const found = assets && assets.find((a) => a.key === key);
  return found ? found.value : null;
}

// O título vem como modelo, ex.: "{name}, a Sonhadora" (Retail) ou "%s, a Paciente" (Classic) —
// troca o marcador pelo nome da personagem.
// No Classic o modelo às vezes vem só no campo "name", então trata os dois.
function formatTitle(activeTitle, name) {
  if (!activeTitle) return null;
  const template = activeTitle.display_string || activeTitle.name;
  if (!template) return null;
  return template.replace(/\{name\}|%s/g, name || '').trim();
}

// Sistemas de talentos clássicos (Forever) não têm "especialização ativa": usa a árvore com mais pontos
// no grupo de talentos ativo.
function specFromTalentGroups(data) {
  const groups = (data && data.specialization_groups) || [];
  const active = groups.find((g) => g.is_active) || groups[0];
  if (!active || !active.specializations || !active.specializations.length) return null;
  const top = active.specializations.reduce((a, b) => ((b.spent_points || 0) > (a.spent_points || 0) ? b : a));
  return top.spent_points ? top.specialization_name || null : null;
}

// Busca uma versão; devolve null se a personagem não for encontrada (a aba simplesmente não aparece).
async function fetchVersion(version, { apiBase, region, locale, authHeaders }) {
  const suffix = version.namespace ? `${version.namespace}-` : '';
  const namespace = `profile-${suffix}${region}`;
  const charPath = version.characterSlug
    ? `${apiBase}/profile/wow/character/${version.characterSlug.toLowerCase()}`
    : `${apiBase}/profile/wow/character/${version.realmSlug}/${version.characterName.toLowerCase()}`;
  const query = `?namespace=${namespace}&locale=${locale}`;

  const [profileRes, mediaRes, specRes] = await Promise.all([
    fetch(charPath + query, { headers: authHeaders }),
    fetch(`${charPath}/character-media${query}`, { headers: authHeaders }),
    version.specFromTalents ? fetch(`${charPath}/specializations${query}`, { headers: authHeaders }) : null,
  ]);

  if (!profileRes.ok) return null;

  const profile = await profileRes.json();
  const media = mediaRes.ok ? await mediaRes.json() : { assets: [] };
  const talentSpec = specRes && specRes.ok ? specFromTalentGroups(await specRes.json()) : null;

  return {
    key: version.key,
    label: version.label,
    fullLabel: version.fullLabel,
    name: profile.surname ? `${profile.name} ${profile.surname}` : profile.name,
    level: profile.level,
    faction: profile.faction && profile.faction.name,
    factionType: profile.faction && profile.faction.type,
    race: profile.race && profile.race.name,
    class: profile.character_class && profile.character_class.name,
    spec: (profile.active_spec && profile.active_spec.name) || talentSpec,
    guild: profile.guild && profile.guild.name,
    // no Forever o lugar do reino é ocupado pelo ruleset (Normal, PvP, RP...)
    realm: (profile.realm && profile.realm.name) || (profile.ruleset && profile.ruleset.name) || null,
    realmLabel: profile.realm ? 'Reino' : profile.ruleset ? 'Ruleset' : 'Reino',
    title: formatTitle(profile.active_title, profile.name),
    equippedItemLevel: profile.equipped_item_level || null,
    portraitUrl: pickMedia(media.assets, 'avatar') || pickMedia(media.assets, 'inset'),
    // render de corpo inteiro: main-raw tem fundo transparente; main tem o cenário padrão da Blizzard
    renderUrl: pickMedia(media.assets, 'main-raw') || pickMedia(media.assets, 'main'),
  };
}

exports.handler = async function () {
  const unavailableResponse = {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=600',
    },
    body: JSON.stringify({ available: false, versions: [] }),
  };

  try {
    const clientId = process.env.BLIZZARD_CLIENT_ID;
    const clientSecret = process.env.BLIZZARD_CLIENT_SECRET;
    const region = process.env.WOW_REGION || 'us';
    const locale = process.env.WOW_LOCALE || 'pt_BR';

    if (!clientId || !clientSecret) {
      return unavailableResponse;
    }

    const token = await getAppAccessToken(region, clientId, clientSecret);
    const ctx = {
      apiBase: API_URL_TEMPLATE.replace('{region}', region),
      region,
      locale,
      authHeaders: { Authorization: `Bearer ${token}` },
    };

    // uma versão com erro não derruba as outras
    const results = await Promise.all(
      getVersions().map((v) => fetchVersion(v, ctx).catch(() => null))
    );
    const versions = results.filter(Boolean);

    if (versions.length === 0) {
      return unavailableResponse;
    }

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=600',
      },
      body: JSON.stringify({ available: true, versions }),
    };
  } catch (err) {
    return unavailableResponse;
  }
};
