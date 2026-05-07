# @webvibe-io/google-ads-mcp

MCP (Model Context Protocol) server for the Google Ads API. Read by default, write behind a Danger Zone toggle.

## Tartalomjegyzék

- [Funkcionalitás](#funkcionalitás)
- [Telepítés](#telepítés)
- [Google Ads API credentials beállítása](#google-ads-api-credentials-beállítása)
- [Konfiguráció](#konfiguráció)
- [Használat Claude Desktoppal](#használat-claude-desktoppal)
- [Használat Claude Code-dal](#használat-claude-code-dal)
- [Danger Zone — write tool-ok engedélyezése](#danger-zone--write-tool-ok-engedélyezése)
- [Tool-lista](#tool-lista)
- [Schema cache frissítés](#schema-cache-frissítés)
- [Hibakeresés](#hibakeresés)
- [License](#license)

## Funkcionalitás

- A Google Ads API top 15 resource-án hand-rolled MCP tool (campaign, ad_group, ad, keyword, audience, asset, PMax asset_group stb.)
- 7 specializált read shortcut: `list_accounts`, `get_campaign_metrics`, `get_keyword_performance`, `get_search_terms`, `get_change_history`, `keyword_plan_ideas`, `describe_resource`
- 2 escape hatch: `run_gaql` (tetszőleges GAQL query), `run_mutate` (tetszőleges mutate payload, Danger Zone gated)
- Schema cache build-time generálva (`scripts/sync-schema.ts`)
- Output formátumok: JSON, table, CSV
- Multi-account támogatás per-call `customer_id` paraméterrel + opcionális default config
- MCC manager account támogatás (`login_customer_id`)
- Danger Zone toggle: write action-ök csak `DANGER_ZONE_ENABLE_WRITES=true` esetén szerepelnek a tool-ok action enum-jában
- Per-call `dryRun=true` default minden mutate-en (`validate_only=true` a Google Ads API-n)

## Telepítés

```bash
npm install -g @webvibe-io/google-ads-mcp
```

Vagy local clone + `npm link`:

```bash
git clone https://github.com/webvibe-io/google-ads-api-mcp.git
cd google-ads-api-mcp
npm install
npm run build
npm link
```

## Google Ads API credentials beállítása

Az MCP-hez 4 credential kell:

1. **Developer token** — [Google Ads UI → Tools & settings → API Center](https://ads.google.com/aw/apicenter). Basic szint elég single-account használathoz.
2. **OAuth client_id és client_secret** — [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials) → Create OAuth 2.0 Client ID (típus: Desktop app vagy Web app).
3. **Refresh token** — egyszer le kell futtatni egy OAuth flow-t a `https://www.googleapis.com/auth/adwords` scope-pal. A `google-ads-api` README-jében ([opteo/google-ads-api](https://github.com/Opteo/google-ads-api)) van egy egyszerű Node.js script erre.
4. **Login customer id** (csak MCC esetén) — a manager account ID kötőjelek nélkül.

## Konfiguráció

A `.env.example`-t másold át `.env`-re és töltsd ki:

```
GOOGLE_ADS_DEVELOPER_TOKEN=...
GOOGLE_ADS_CLIENT_ID=...
GOOGLE_ADS_CLIENT_SECRET=...
GOOGLE_ADS_REFRESH_TOKEN=...
GOOGLE_ADS_LOGIN_CUSTOMER_ID=
DEFAULT_CUSTOMER_ID=1234567890
DANGER_ZONE_ENABLE_WRITES=false
```

## Használat Claude Desktoppal

Add hozzá a `~/Library/Application Support/Claude/claude_desktop_config.json` fájlhoz:

```json
{
  "mcpServers": {
    "google-ads": {
      "command": "google-ads-mcp",
      "env": {
        "GOOGLE_ADS_DEVELOPER_TOKEN": "...",
        "GOOGLE_ADS_CLIENT_ID": "...",
        "GOOGLE_ADS_CLIENT_SECRET": "...",
        "GOOGLE_ADS_REFRESH_TOKEN": "...",
        "DEFAULT_CUSTOMER_ID": "1234567890",
        "DANGER_ZONE_ENABLE_WRITES": "false"
      }
    }
  }
}
```

Indítsd újra a Claude Desktopot.

## Használat Claude Code-dal

A Claude Code MCP konfigurációba (projekt vagy globális szintű) add hozzá ugyanezt a blokkot.

## Danger Zone — write tool-ok engedélyezése

Alapból minden write action **el van rejtve** a tool-ok action enumjából — Claude csak read action-öket lát. Engedélyezésük:

1. Állítsd be: `DANGER_ZONE_ENABLE_WRITES=true` az env-ben.
2. Indítsd újra az MCP szervert (Claude Desktop / Claude Code restart).
3. Ettől kezdve a write action-ök elérhetők, de **minden mutate hívás default `dryRun=true`** — Claude expliciten át kell, hogy fordítsa false-ra hogy élesben fusson.

**Soha ne kapcsold be production accounton anélkül, hogy értenéd a kockázatot.** Élesben futó write hibás Claude-utasítások esetén pénzbe és időbe kerülhet (újraindított kampányok, letiltott kulcsszavak, sztornózott budget).

## Tool-lista

Részletek: a design dokumentumban (`docs/2026-05-07-google-ads-mcp-design.md` — repo-ban gitignore-olt, kérésre hozzáférhető).

**Resource tool-ok** (mindig láthatók, action enum DZ-függő):
- `customer` (csak read), `campaign`, `campaign_budget`, `ad_group`, `ad_group_ad`, `ad_group_criterion`, `campaign_criterion`, `asset`, `asset_group`, `conversion_action`, `audience`, `label`, `customer_negative_criterion`, `shared_set`, `recommendation`

**Specializált read shortcut-ok:**
- `list_accounts`, `get_campaign_metrics`, `get_keyword_performance`, `get_search_terms`, `get_change_history`, `keyword_plan_ideas`, `describe_resource`

**Escape hatch-ek:**
- `run_gaql` (mindig elérhető)
- `run_mutate` (csak `DANGER_ZONE_ENABLE_WRITES=true` esetén)

## Schema cache frissítés

Új Google Ads API verzió kijövetelekor (általában évente 3-szor):

```bash
npm run sync-schema -- 1234567890
```

(A customer_id egy bármelyik elérhető account; a schema globális.)

A `src/generated/schema.json` újra generálódik.

## Hibakeresés

- **„AUTHENTICATION_ERROR"**: a refresh token vagy a credentials hibás vagy lejárt. Hozz létre új refresh tokent.
- **„CUSTOMER_NOT_FOUND"**: a `customer_id` formátum nem helyes (csak számok 10 db, kötőjelek elfogadottak), vagy nincs hozzáférés ehhez az accounthoz a tokendel.
- **„DEVELOPER_TOKEN_NOT_APPROVED"**: a developer token még nem aktív Basic szinten — ellenőrizd a Google Ads API Centerben.
- **Write action nem elérhető**: ellenőrizd hogy `DANGER_ZONE_ENABLE_WRITES=true` és a szerver újra lett indítva.

## License

MIT — see [LICENSE](./LICENSE).
