import json
from datetime import datetime
from pathlib import Path
import tempfile
import unittest
from examples import darts_results as darts


def article():
    lines = []
    for group in range(9):
        lines.append('====Section %s====' % group if group else '===Finals===')
        for rd in range(1, 5 if group else 4):
            for i in range(1, ((16 if group else 8) >> (rd-1))+1):
                key = '| RD%d-' % rd
                if group and rd == 1:
                    lines.append(key+'team%02d = {{PDCFlag|Player %d-%d|avg=}}' % (i, group, i))
                    seed = (group-1)*4 + (i-1)//4 + 1 if i % 4 == 1 else 'Q'
                    lines.append(key+'seed%02d = %s' % (i, seed))
                lines.append(key+'score%02d = ' % i)
    return '\n'.join(lines)+'\n'


def result():
    return article().replace('score01 = \n| RD1-team02', 'score01 = 3\n| RD1-team02', 1).replace(
        'score02 = \n| RD1-team03', 'score02 = 0\n| RD1-team03', 1)


class DartsTest(unittest.TestCase):
    def test_rounds_and_names(self):
        draw = darts.parse(result())
        self.assertEqual(list(map(len, draw['rounds'])), [64, 32, 16, 8, 4, 2, 1])
        self.assertEqual(draw['rounds'][0][:2], [[3, 0], None])
        self.assertEqual(draw['players'][16], 'Player 2-1 (5)')
        self.assertEqual(darts.player('{{flagicon|IRL}} [[Example]]'), 'Example')
        self.assertEqual(darts.player('{{PDCFlag|txt=Other|flag=POL}}'), 'Other')
        self.assertEqual(darts.player('{{#invoke:DartsRankings|PDCFlag|One|avg=}}'), 'One')

    def test_numbered_seeds_only(self):
        source = article().replace('Player 1-1|', 'Luke Littler|').replace('seed02 = Q', 'seed02 = &nbsp;')
        names = darts.parse(source)['players']
        self.assertEqual(names[:3], ['Luke Littler (1)', 'Player 1-2', 'Player 1-3'])
        self.assertEqual(names[-4], 'Player 8-13 (32)')
        with self.assertRaisesRegex(ValueError, 'seeds'):
            darts.parse(source.replace('seed01 = 1\n', 'seed01 = 2\n'))

    def test_walkover_and_partial(self):
        self.assertEqual(darts.parse(result().replace('score01 = 3\n','score01 = 2\n'))['rounds'][0][0], None)
        walk = result().replace('score01 = 3\n','score01 = [[Walkover|w/o]]\n')
        self.assertEqual(darts.parse(walk)['rounds'][0][0], ['W/O', None])

    def test_fixture_order(self):
        names = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot']
        source = '''{{hidden begin|title=Sunday, 20 December 2026}}
| 65 || [[Echo]] || ||
| 66 || || ||'''
        self.assertEqual(darts.schedule(source, names), {'1:1': '2026-12-20'})

    def test_slots_and_cache_safety(self):
        with tempfile.TemporaryDirectory() as folder:
            cache = Path(folder)/'draw.json'
            d = datetime(2026, 12, 12, 18, 30)
            darts.refresh(cache, d, result)
            before = cache.read_bytes()
            darts.refresh(cache, datetime(2026, 12, 13, 1, 29), lambda: self.fail('duplicate'))
            for source in [article(), 'error', article().replace('Player 1-2','Player 1-1')]:
                with self.assertRaises((KeyError, ValueError)):
                    darts.refresh(cache, datetime(2026, 12, 13, 1, 30), lambda: source)
                self.assertEqual(cache.read_bytes(), before)
            darts.refresh(cache, datetime(2026, 12, 13, 1, 30), result)
            self.assertGreater(json.loads(cache.read_bytes())['updated'],json.loads(before)['updated'])
