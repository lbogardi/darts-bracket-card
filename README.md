# World Darts Championship Bracket

Put the **2027 PDC World Darts Championship** on your Home Assistant dashboard. Find today's pairings on a kitchen tablet, then reveal results when you've caught up. Spoiler mode is on the first time you open the card.

[Install the card](#installation) · [Follow a match day](#follow-a-match-day) · [Share feedback](#feedback-and-suggestions)

![Match day with spoiler mode enabled](docs/spoilers.png)

## Features

- **Full draw** — Draw 1 through Draw 4 each show 32 players. Finals takes you from the last eight to the champion.
- **Match-day picker** — Jump to a playing date and follow the red outlines across the draw.
- **Seeds and scores** — Gold names include the seed in parentheses. With spoilers off, green rows mark winners, scores show sets and a dash means a result is pending.
- **Tablet and phone layouts** — Use a full-width panel on a tablet or swipe across rounds on a phone.
- **Automatic updates** — The browser caches the draw and checks twice daily while open. An optional shared snapshot keeps updating when every screen is off.

## Follow a match day

Choose one of the 20 playing dates to the left of Draw 1, for example `2026-12-12 - Sat`. The picker follows the local date until you choose another day. On rest days it selects the next session date. Outside the event it uses the nearest match day. Red outlines identify the selected fixtures and red underlines mark tabs containing them. A selection switches tabs if necessary.

**Spoiler mode starts on.** It hides all set scores, winner colours, advancing players and the champion, including earlier results. Switch it off to reveal the bracket. The setting is local to this card instance. The source link and cached data still contain results.

<details>
<summary>Preview with results visible (spoilers)</summary>

![Draw with results](docs/draw.png)

</details>

The [match schedule](https://en.wikipedia.org/wiki/2027_PDC_World_Darts_Championship#Schedule) is read alongside the bracket. Match numbers identify the round, while player names identify the branch. Rounds 2–4 get outlines once the schedule identifies a participant. Dates for the opening round and finals are also built in. Upgrade the optional Python script with the card for later-round fixture assignments.

## Installation

Choose one method. The default card needs internet access and a modern browser. The default data source needs no Python script or API key.

### Option A · HACS

1. Open HACS and choose **⋮ → Custom repositories**. See the [HACS guide](https://www.hacs.xyz/docs/faq/custom_repositories/) for screenshots.
2. Paste `https://github.com/lbogardi/darts-bracket-card`, select **Dashboard** (called **Plugin** in some versions), then choose **Add**.
3. Search for **World Darts Championship Bracket** or `darts-bracket-card`, open it and choose **Download**.
4. Reload the browser on each display, then [add the card](#add-the-card). Use HACS for future updates.

### Option B · Manual installation

1. Save the [raw JavaScript file](https://raw.githubusercontent.com/lbogardi/darts-bracket-card/main/dist/darts-bracket-card.js) as `/config/www/darts-bracket-card.js`. Create the folder if needed. If you just created `www` for the first time, restart Home Assistant to make it available.
2. In your profile, enable **Advanced mode** if needed. Go to **Settings → Dashboards → ⋮ → Resources → Add resource**.
3. Enter `/local/darts-bracket-card.js?v=0.2.0`, select **JavaScript module** and save. If you manage resources in YAML, register the same URL with `type: module` there instead.
4. Reload the browser. For updates, replace the file and change the version in the existing resource URL so tablets fetch the new copy.

### Add the card

1. Edit a dashboard. For a dedicated bracket, add a view named **Darts** with the **Panel** layout and use this as its only card.
2. Choose **Add card → Manual**, paste the configuration below and save. You can also search the picker for **World Darts Championship Bracket**.

```yaml
type: custom:darts-bracket-card
```

Open the view. Choose a day and look for red outlines. Tap **Spoiler mode** when you're ready to see scores.

See the [complete panel example](examples/dashboard.yaml) for a YAML dashboard.

**Custom element doesn't exist?** Check that the module URL opens JavaScript in the same browser, that the resource is registered only once and that the card type matches the example. Hard-refresh the page or reopen the companion app.

**Missing results?** Check the footer timestamp and the source article. If Wikipedia is blocked on the tablet, try the optional snapshot below. A scheduled check can miss a late finish.

## Choose a data source

| `source` | How updates work |
| --- | --- |
| `wikipedia` (default) | A visible card checks the English Wikipedia draw after each scheduled window. It catches up when reopened. Each browser has its own cache. |
| `snapshot` | A scheduled Python script on Home Assistant writes one shared snapshot even when screens are off. All browsers read that file locally. |

Checks follow the afternoon and evening sessions at 17:30 and 00:30 UTC (18:30 and 01:30 CET). The card allows one minute for the server write. These fixed times can miss a late result until the next check. The footer shows the last successful retrieval. A completed final ends regular polling. Failed reads leave the previous draw visible. Browser errors retry after 15 minutes while visible. An overdue server snapshot is rechecked every five minutes.

<details>
<summary>Preview the Finals layout (possible spoilers)</summary>

![Finals with a single connector to the champion](docs/finals.png)

</details>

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

## Feedback and suggestions

How does the bracket fit on your screen? Is there a match-day detail you wish you could see at a glance? [Share an idea or feedback](https://github.com/lbogardi/darts-bracket-card/issues/new?template=feedback.md) or [report a bug](https://github.com/lbogardi/darts-bracket-card/issues/new?template=bug.md). Feedback from wall tablets and phones is especially welcome.

Please keep scores and winners out of issue titles. Crop personal details from screenshots and leave out tokens, private URLs and configuration backups.

## Development

The single JavaScript module in `dist/` is the editable source. Run `npm test` with Node 22+ and `python3 -m unittest discover -s tests` for the optional updater. No dependency installation or build is required. Tests use synthetic draws. Report problems with browser and HA versions, data mode and a redacted error message. Never include credentials or configuration backups.

## License

The card and optional updater use the [MIT License](LICENSE), copyright 2026 lbogardi. Wikipedia content remains subject to [its own attribution and licensing terms](#data-privacy-and-limitations).
