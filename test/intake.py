import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from intake import draft,summary,SHEETS

class Intake(unittest.TestCase):
    project={'A':'K','B':'Project','H':'2026-08-12'}
    request={'A':'K','D':' Exact wording. ','B':'2026-04-22','E':'file:note','F':'Yes','G':'Private use'}

    def test_provenance_and_unknown_budget(self):
        mapped=draft(self.project,self.request)
        self.assertIsNone(mapped['historical']['priceMinor'])
        self.assertEqual(mapped['historical']['request'], self.request)
        self.assertEqual(mapped['historical']['project']['H'],'2026-08-12')
        self.assertEqual(mapped['analyze'],{'source':' Exact wording. ','useAI':False})
        self.assertFalse({'approve','approvals','activeVersion','createdAt'} & mapped.keys())

    def test_zero_and_minor_units(self):
        for value,expected in [('0',0),('10.01',1001)]:
            self.assertEqual(draft(dict(self.project,I=value,J='USD'),self.request)['historical']['priceMinor'],expected)
        for extra in [dict(I='0.005',J='USD'),dict(I='50'),dict(H='2026-02-30')]:
            with self.assertRaises(ValueError):
                draft(dict(self.project,**extra),self.request)

    def test_missing_permission_or_mismatched_key(self):
        for extra in [dict(F='No'),dict(G=''),dict(E=''),dict(A='other'),dict(D='')]:
            with self.assertRaises(ValueError):
                draft(self.project,dict(self.request,**extra))

    def test_duplicates_and_history_never_imported(self):
        data={sheet:[] for sheet in SHEETS}
        data.update({'Brand and Website':[],'Projects':[self.project]*2,'Original Requests':[self.request],'Agreement Terms':[{'O':'approved'}]})
        self.assertEqual(summary(data)['manual_review_candidates'],0)
        self.assertEqual(summary(data)['records_written'],0)

if __name__=='__main__':
    unittest.main()
