import csv
import datetime
import tempfile
import unittest
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
import github

class CollectorTests(unittest.TestCase):
    def setUp(self):
        source=(ROOT/'scripts/collector.py.in').read_text().replace('__START__','2025-01-27').replace('__PROJECTS__','["example/project"]')
        self.c={'__file__':'Radar-X.py','__name__':'collector'}
        exec(compile(source,'Radar-X.py','exec'),self.c)

    def test_x_plan_and_resume(self):
        c=self.c
        with tempfile.TemporaryDirectory() as td:
            c['PRIVATE']=c['ROOT']=Path(td)
            self.assertEqual(len(c['plan']()),4)
            for r,d in c['plan']():
                self.assertIn('api.x.com/2/tweets/counts/all?',c['url'](r,d))
                self.assertIsNone(c['cached'](r,d))
                c['save'](r,d,[1]*28)
                self.assertEqual(c['cached'](r,d),[1]*28)
            c['export']()
            with next(Path(td).glob('*.csv')).open() as stream:
                records=list(csv.DictReader(stream))
            self.assertEqual(len(records),112)
            self.assertEqual(records[-1]['date'],'2025-05-18')

    def test_x_missing_days_and_total(self):
        c=self.c
        self.assertEqual(c['parse']({'meta':{'total_tweet_count':0}},c['START']),[0]*28)
        with self.assertRaises(c['Stop']):c['parse']({'meta':{}},c['START'])
        with self.assertRaises(c['Stop']):c['parse']({'meta':{'next_token':'n'}},c['START'])
        with tempfile.TemporaryFile('a+') as f:
            c['BUDGET']=1
            c['reserve'](f,*c['plan']()[0])
            with self.assertRaises(c['Stop']):c['reserve'](f,*c['plan']()[1])

    def test_github_live_equivalent(self):
        def fixture(path,star=False):
            if not star:
                return {'items':[{'full_name':'example/project','stargazers_count':3}]}
            return [{'starred_at':v+'T01:00:00Z','user':{'id':i}} for i,v in enumerate(['2025-01-27','2025-05-18','2025-05-19'])]
        result=github.search('AI agents',datetime.date(2025,5,19),fixture)
        self.assertEqual(result['start'],'2025-01-27')
        self.assertEqual(result['rows'][0]['gh'],[1]+[0]*110+[1])
        with self.assertRaises(ValueError):github.search('x stars:500',datetime.date.today(),fixture)

if __name__=='__main__':
    unittest.main()
