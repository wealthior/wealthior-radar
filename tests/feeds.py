from pathlib import Path
import datetime as dt
import json
import sys
import unittest

ROOT=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(ROOT/'scripts'),str(ROOT/'public')]
import radar_x as x
import feed

class Integration(unittest.TestCase):
    def test_local_script_matches_displayed_source(self):
        self.assertEqual((ROOT/'public/radar_x.py').read_bytes(),(ROOT/'public/radar_x.txt').read_bytes())
    def test_plan_boundaries(self):
        date=dt.date(2026,12,21)
        a=x.plan(['org/repo'],date)
        self.assertEqual(len(a),1)
        self.assertTrue(a['org/repo'].startswith('https://api.x.com/2/tweets/counts/all?'))
        self.assertIn('2026-12-14',a['org/repo'])
        for names in [[],['../a'],['org/..'],['bad/repo?a=b'],['t/a','T/A'],['t/'+str(i) for i in range(13)]]:
            with self.assertRaises(ValueError):x.plan(names,date)
        self.assertIsNone(x.NoRedirect().redirect_request(None))
    def test_complete_week(self):
        stop=dt.date(2026,12,21)
        rows=[dict(start=f'{stop-i*x.DAY}T00:00:00Z',end=f'{stop-(i-1)*x.DAY}T00:00:00Z',tweet_count=i) for i in range(1,8)]
        self.assertEqual(sum(x.counts(dict(data=rows,meta={'total_tweet_count':28}),stop).values()),28)
        self.assertEqual(sum(x.counts(dict(meta={'total_post_count':0}),stop).values()),0)
        for invalid in [dict(data=rows[:-1]),dict(data=rows+[rows[0]]),dict(data=rows,meta={'next_token':'page2'}),dict(data=rows,meta={'total_tweet_count':2}),dict(errors=[{}]),{}]:
            with self.assertRaises(ValueError):x.counts(invalid,stop)
    def test_hn(self):
        self.assertEqual(feed.story_repo('https://github.com/Example/One/pull/7?ref=x'),'example/one')
        for uri in ['https://github.com.evil.example/o/p','https://github.com@wrong.example/t/u','https://github.com/abc','file://github.com/t/x']:
            self.assertFalse(feed.story_repo(uri))
    def test_gaps_and_retention(self):
        self.assertEqual(feed.observe([[1,4,0],[40*feed.D,8,1]],41*feed.D,5,0),[[40*feed.D,8,1],[41*feed.D,5,0]])
        with self.assertRaises(ValueError):feed.observe([[100,0,0]],99,2,3)
    def test_feed(self):
        data=json.loads(feed.OUTPUT.read_text())
        self.assertTrue(70<=len(data['rows'])<=240)
        seen=set()
        for p in data['rows']:
            self.assertNotIn(p['uid'],seen)
            seen.add(p['uid'])
            self.assertTrue(p['tags'])
            self.assertEqual(data['stamp'],p['history'][-1][0])
            self.assertEqual([r[0] for r in p['history']],sorted({r[0] for r in p['history']}))
            self.assertTrue(all(type(v) is int and v>=0 for point in p['history'] for v in point))
if __name__=='__main__':unittest.main()

