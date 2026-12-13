# World Darts Championship Bracket

Follow the 2027 PDC World Darts Championship from a Home Assistant dashboard. Four tabs cover 32 players each. Finals shows the last eight through to the champion. Gold names mark the seeds, green rows mark winners, and a dash means a result has not been reported. Scores are in sets.

![Match day with spoiler mode enabled](docs/spoilers.png)

## Follow a match day

Choose one of the 20 playing dates to the left of Draw 1, for example `2026-12-12 - Sat`. The picker follows the local date until you choose another day. On rest days it selects the next session date. Outside the event it uses the nearest match day. Red outlines identify the selected fixtures and red underlines mark tabs containing them. A selection switches tabs if necessary.

**Spoiler mode starts on.** It hides all set scores, winner colours, advancing players and the champion, including earlier results. Switch it off to reveal the bracket. The setting is local to this card instance. The source link and cached data still contain results.

<details>
<summary>Preview with results visible (spoilers)</summary>

![Draw with results](docs/draw.png)

</details>

The [match schedule](https://en.wikipedia.org/wiki/2027_PDC_World_Darts_Championship#Schedule) is read alongside the bracket. Match numbers identify the round, while player names identify the branch. Rounds 2–4 get outlines once the schedule identifies a participant. Dates for the opening round and finals are also built in. Upgrade the optional Python script with the card for later-round fixture assignments.

## Add the card

Install **World Darts Championship Bracket** as a Dashboard resource through the Home Assistant Marketplace or HACS when available. Refresh your browser and choose the card in the card picker. A full-width **Panel** view gives the bracket the most room. On phones, swipe across the rounds.

For manual installation, copy [darts-bracket-card.js](dist/darts-bracket-card.js) to `/config/www/darts-bracket-card.js`. Register `/local/darts-bracket-card.js?v=0.2.0` once as a JavaScript module under dashboard resources. If you manage resources in YAML, add the module there instead. Avoid registering both the manual and Marketplace copies.

Use this card configuration or see the [complete panel example](examples/dashboard.yaml).

```yaml
type: custom:darts-bracket-card
```

The default works without API keys, custom integrations, scripts or a restart. It needs a modern browser and internet access.

## Choose a data source

| `source` | How updates work |
| --- | --- |
| `wikipedia` (default) | A visible card checks the English Wikipedia draw after each scheduled window. It catches up when reopened. Each browser has its own cache. |
| `snapshot` | A scheduled Python script on Home Assistant writes one shared snapshot even when screens are off. All browsers read that file locally. |

Checks follow the afternoon and evening sessions at 17:30 and 00:30 UTC (18:30 and 01:30 CET). The card allows one minute for the server write. These fixed times can miss a late result until the next check. The footer shows the last successful retrieval. A completed final ends regular polling. Failed reads leave the previous draw visible. Browser errors retry after 15 minutes while visible. An overdue server snapshot is rechecked every five minutes.

![Finals with a single connector to the champion](docs/finals.png)

### Optional shared snapshot

Skip this section for the default mode. Marketplace installs only the JavaScript. Review the [updater](examples/darts_results.py) and [HA package](examples/darts.yaml) before enabling them.

1. Copy the updater to `/config/darts_bracket/darts_results.py`. Ensure `/config/www` exists. The script uses Python 3.9+ with time zone data.
2. Copy the HA package to `/config/packages/darts.yaml` if you use `homeassistant.packages: !include_dir_named packages`. Otherwise merge its two sections into your configuration, preserving existing commands and automations. Do not duplicate top-level keys.
3. Validate HA configuration. Reload Shell Command and automations, or restart Core if this is the first time using Shell Command. Check that `shell_command.darts_bracket_update_2027` is listed in Developer Tools, then run that action once.
4. Verify `/local/darts-2027.json` returns JSON with 128 players. Anyone who can reach the HA web server may read files under `/local/`. Store only public tournament data there.
5. Set the card source as shown below. Devices that already use a compatible snapshot at the same path can skip the updater installation.

```yaml
type: custom:darts-bracket-card
source: snapshot
```

The supplied automation runs from 11 December 2026 through 5 January 2027 UTC. Startup and automation reload also check for missed slots. The script skips a slot already saved successfully. It keeps the old file if validation fails. Inspect the automation trace and Shell Command output if the timestamp stops advancing.

## Data, privacy and limitations

This independent community card covers **only the 2027 championship**. It is unaffiliated with the PDC, Wikipedia or Home Assistant. The bracket is derived from the [English Wikipedia draw](https://en.wikipedia.org/wiki/2027_PDC_World_Darts_Championship#Draw) by [Wikipedia contributors](https://en.wikipedia.org/w/index.php?title=2027_PDC_World_Darts_Championship&action=history). The article is available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The card extracts names, seeds and results and calculates advancement. Reporting may lag, and changes to the article templates can interrupt updates. Check [PDC](https://www.pdc.tv/) for official results.

In default mode the browser contacts Wikipedia directly when the card is displayed, including in the picker preview. Wikipedia receives normal network metadata such as IP address. Snapshot mode moves the upstream request to the server. No Home Assistant token, device state or location is sent to Wikipedia. The browser keeps public draw data in local storage. There is no analytics or device control.

To uninstall, remove the card and its module through the original installation method. If used, remove the optional automation, command, Python file and snapshot, then reload the affected configuration. Browser cache keys start with `darts-bracket-card-2027-v2-`.

## Development

The single JavaScript module in `dist/` is the editable source. Run `npm test` with Node 22+ and `python3 -m unittest discover -s tests` for the optional updater. No dependency installation or build is required. Tests use synthetic draws. Report problems with browser and HA versions, data mode and a redacted error message. Never include credentials or configuration backups.
