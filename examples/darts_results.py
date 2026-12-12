"""Build the 2027 PDC draw from the public tournament article. No HA secrets."""
import html
import unicodedata
import json
import logging
import os
from datetime import datetime, timedelta
from pathlib import Path
import re
import tempfile
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

URL = 'https://en.wikipedia.org/w/index.php?title=2027_PDC_World_Darts_Championship&action=raw'
CACHE = Path('/config/www/darts-2027.json')
TARGET = (3, 3, 4, 4, 5, 6, 7)


def player(value):
    flag = re.search(r'\{\{(?:#invoke:DartsRankings\|)?PDCFlag\s*\|([^}]+)', value, re.I)
    if flag:
        fields = [part.strip() for part in flag[1].split('|')]
        value = next((x[4:] for x in fields if x.startswith('txt=')), fields[0])
    else:
        value = re.sub(r'\{\{flagicon[^}]*}}', '', value, flags=re.I)
    value = html.unescape(value).replace("''", '').strip(' []')
    if not value or len(value) > 60 or any(c in value for c in '{}<>|=\n'):
        raise ValueError('invalid player name')
    return value


def schedule(source, players):
    """Match published session rows to opening draw positions, never playing order."""
    def normal(text):
        value = unicodedata.normalize('NFKD', text.lower()).replace('ł', 'l')
        return re.sub('[^a-z]', '', value)

    names = [normal(name) for name in players]
    fixtures = {}
    day = None
    for line in source.splitlines():
        header = re.search(r'title\s*=\s*\w+,\s*(\d+) (December 2026|January 2027)', line, re.I)
        if header:
            month = '2026-12' if header[2].lower().startswith('dec') else '2027-01'
            day = f'{month}-{int(header[1]):02d}'
        match = re.match(r"^\|\s*'*(\d+)'*\s*\|\|", line)
        if not day or not match:
            continue
        rd = next((r for r, end in enumerate((64, 96, 112, 120)) if int(match[1]) <= end), None)
        if rd is None:
            continue
        row = normal(line)
        slots = {i >> (rd+1) for i, name in enumerate(names) if name and name in row}
        if len(slots) == 1:
            fixtures[f'{rd}:{slots.pop()}'] = day
    return fixtures



def parse(source):
    # Finals appear before the eight 16-player sections in the article.
    players = []
    seeds = []
    rounds = [[] for _ in TARGET]
    for part in range(9):
        title = r'Section\s+' + str(part) if part else 'Finals'
        heading = re.search(r'(?im)^=+\s*' + title + r'\s*=+\s*$', source)
        if not heading:
            raise ValueError('missing bracket')
        text = re.split(r'(?m)^={2,}', source[heading.end():], maxsplit=1)[0]
        fields = {}
        for rd, kind, slot, value in re.findall(
                r'(?i)\|\s*RD(\d+)-(team|score|seed)(\d+)\s*=([^\n]*?)(?=\|\s*RD|\n|$)', text):
            fields[int(rd), kind.lower(), int(slot)] = value.strip()
        if part:
            for i in range(1, 17):
                players.append(player(fields[1, 'team', i]))
                seed = fields.get((1, 'seed', i), '').strip(" '")
                seeds.append(int(seed) if seed.isdecimal() else None)
        for rd in range(1, 5 if part else 4):
            index = rd - 1 if part else rd + 3
            limit = TARGET[index]
            for i in range(1, (16 if part else 8) >> (rd - 1), 2):
                pair = [fields[rd, 'score', j].strip(" '") for j in (i, i+1)]
                score = None
                walk = [bool(re.search(r'\b(?:w/o|walkover)\b', x, re.I)) and
                        not x.lower().startswith(('{{efn', '<ref')) for x in pair]
                if sum(walk) == 1:
                    score = ['W/O' if won else None for won in walk]
                elif all(x.isdigit() for x in pair):
                    nums = list(map(int, pair))
                    if max(nums) == limit and min(nums) < limit:
                        score = nums
                rounds[index].append(score)
    if len(set(players)) != 128:
        raise ValueError('incomplete or duplicate opening draw')
    if sorted(n for n in seeds if n is not None) != list(range(1, 33)):
        raise ValueError('incomplete or duplicate opening seeds')
    # The bracket advances these same labels through every round.
    players = [f'{name} ({seed})' if seed else name for name, seed in zip(players, seeds)]
    for rd, matches in enumerate(rounds):
        if len(matches) != 64 >> rd:
            raise ValueError('unexpected round size')
        for i, score in enumerate(matches):
            if rd and score and not all(rounds[rd-1][2*i:2*i+2]):
                raise ValueError('missing feeder result')
    return dict(players=players, rounds=rounds, fixtures=schedule(source, players))


def slot(now):
    today = now.replace(second=0, microsecond=0)
    evening = today.replace(hour=18, minute=30)
    night = today.replace(hour=1, minute=30)
    if now >= evening:
        return evening
    return night if now >= night else evening - timedelta(days=1)


def download():
    req = Request(URL, headers={'User-Agent': 'DartsBracketCard/0.2 (Home Assistant scheduled draw; https://www.home-assistant.io/)'})
    with urlopen(req, timeout=18) as response:
        return response.read(1500000).decode('utf-8')


def refresh(path=CACHE, now=None, fetch=download):
    now = now or datetime.now(ZoneInfo('Europe/Amsterdam'))
    try:
        old = json.loads(path.read_text(encoding='utf-8'))
    except (FileNotFoundError, json.JSONDecodeError):
        old = {}
    if 'fixtures' in old and (old['rounds'][-1][0] or old['updated'] >= slot(now).timestamp()):
        return
    draw = parse(fetch())
    if old:
        for previous, latest in zip(old['rounds'], draw['rounds']):
            if any(a and not b for a, b in zip(previous, latest)):
                raise ValueError('upstream lost a completed match')
    draw['updated'] = int(now.timestamp())
    # Readers always see one complete snapshot. A failed fetch leaves the old one.
    with tempfile.NamedTemporaryFile(mode='w', dir=path.parent, delete=False) as tmp:
        json.dump(draw, tmp, separators=(',', ':'))
    os.replace(tmp.name, path)
    logging.info('Saved %s results', sum(bool(x) for r in draw['rounds'] for x in r))


if __name__ == '__main__':
    refresh()
