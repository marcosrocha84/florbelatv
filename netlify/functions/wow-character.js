// Netlify Function: proxy seguro para a Battle.net API (perfil de personagem do WoW).
// O Client Secret da Blizzard só existe aqui (server-side) — nunca é exposto ao front-end.

const TOKEN_URL_TEMPLATE = 'https://{region}.battle.net/oauth/token';
const API_URL_TEMPLATE = 'https://{region}.api.blizzard.com';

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

exports.handler = async function () {
  const unavailableResponse = {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=600',
    },
    body: JSON.stringify({ available: false }),
  };

  try {
    const clientId = process.env.BLIZZARD_CLIENT_ID;
    const clientSecret = process.env.BLIZZARD_CLIENT_SECRET;
    const region = process.env.WOW_REGION || 'us';
    const realmSlug = process.env.WOW_REALM_SLUG || 'goldrinn';
    const characterName = (process.env.WOW_CHARACTER_NAME || 'florbela').toLowerCase();
    const locale = process.env.WOW_LOCALE || 'pt_BR';

    if (!clientId || !clientSecret) {
      return unavailableResponse;
    }

    const token = await getAppAccessToken(region, clientId, clientSecret);
    const apiBase = API_URL_TEMPLATE.replace('{region}', region);
    const namespace = `profile-${region}`;
    const authHeaders = { Authorization: `Bearer ${token}` };

    const profileUrl = `${apiBase}/profile/wow/character/${realmSlug}/${characterName}?namespace=${namespace}&locale=${locale}`;
    const mediaUrl = `${apiBase}/profile/wow/character/${realmSlug}/${characterName}/character-media?namespace=${namespace}&locale=${locale}`;

    const [profileRes, mediaRes] = await Promise.all([
      fetch(profileUrl, { headers: authHeaders }),
      fetch(mediaUrl, { headers: authHeaders }),
    ]);

    if (!profileRes.ok) {
      return unavailableResponse;
    }

    const profile = await profileRes.json();
    const media = mediaRes.ok ? await mediaRes.json() : { assets: [] };

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=600',
      },
      body: JSON.stringify({
        available: true,
        name: profile.name,
        level: profile.level,
        faction: profile.faction && profile.faction.name,
        factionType: profile.faction && profile.faction.type,
        race: profile.race && profile.race.name,
        class: profile.character_class && profile.character_class.name,
        spec: profile.active_spec && profile.active_spec.name,
        guild: profile.guild && profile.guild.name,
        realm: profile.realm && profile.realm.name,
        portraitUrl: pickMedia(media.assets, 'avatar') || pickMedia(media.assets, 'inset'),
        fullBodyUrl: pickMedia(media.assets, 'main-raw') || pickMedia(media.assets, 'main'),
      }),
    };
  } catch (err) {
    return unavailableResponse;
  }
};
