# Publishing World Darts Championship Bracket

## Repository settings

- GitHub repository [lbogardi/darts-bracket-card](https://github.com/lbogardi/darts-bracket-card)
- Description — A compact Home Assistant card for the 2027 World Darts Championship with seeds, set scores, four draw sections and Finals.
- Topics — `home-assistant`, `hacs`, `lovelace-custom-card`, `darts`, `sports`, `tournament-bracket`
- Category — Dashboard in Marketplace, `plugin` in HACS
- First proposed release — `v0.2.0`

## Before release

1. Confirm the code license, copyright notice and public Git author details. Add your chosen license before distributing the code. Keep the data attribution in the README.
2. Check that Issues, topics and GitHub Actions remain enabled. Never upload a Home Assistant configuration directory.
3. In a separate HA test dashboard, load the module and check the card picker, all five tabs, browser caching and a narrow display. Test snapshot mode only if desired. Check the README screenshots render on GitHub.
4. Verify the tests and the HACS workflow pass without ignored checks. If release metadata is needed for the validator, create the release and rerun validation. Do not claim a passing check until it has actually run.
5. Publish a full GitHub release for the tested commit. Attach the exact `dist/darts-bracket-card.js` file as `darts-bracket-card.js`. The source archive is for maintainers. Do not attach it under the plugin ZIP name.
6. Generate a [Marketplace installation link](https://my.home-assistant.io/create-link/) for the actual owner, repository and category `plugin`. Verify installation from the GitHub link and use it in the community post. The optional HA package stays a separate manual install.
7. For catalog discovery, fork [hacs/default](https://github.com/hacs/default), branch from master, and add the GitHub owner/repository string alphabetically to the `plugin` JSON list. Submit from the owner or major contributor account with the complete template and working links to the release and successful HACS check. Review can take months. People can install from the repository link in the meantime.

See the [official dashboard packaging guide](https://contributors.home-assistant.io/marketplace/guides/dashboard/) and [catalog checklist](https://contributors.home-assistant.io/marketplace/guides/catalog/).

## Suggested release notes

World Darts Championship Bracket v0.2.0 brings the 2027 tournament to Home Assistant. Follow four groups of 32 players, then switch to Finals. Seeded players appear in gold and winners advance in green. Pick a match day for red outlines. Spoiler mode hides scores and advancing players by default. The card caches the latest draw in your browser. The optional server updater keeps a shared snapshot even when no dashboards are open. Scores come from Wikipedia and may lag the official results. This version supports the 2027 draw only.

## Suggested forum post

**World Darts Championship Bracket for Home Assistant**

I built this for a kitchen tablet because the full 128-player bracket was difficult to read in one view. Each tab shows 32 players, with seeds next to the names and set scores alongside each match. There’s also a Finals tab that follows the last eight through to the champion.

The card works with a single YAML line, `type: custom:darts-bracket-card`. By default it reads the draw from Wikipedia while the dashboard is open. If you have several tablets, an optional Home Assistant updater can fetch the results twice a day and share them across screens.

I’d particularly like feedback on readability on smaller tablets and any discrepancies in the draw. This is an independent fan project for the 2027 tournament. Results may lag play.

[Installation instructions](https://github.com/lbogardi/darts-bracket-card#installation) · [Spoiler-safe preview](docs/spoilers.png) · [Feedback](https://github.com/lbogardi/darts-bracket-card/issues/new?template=feedback.md)
