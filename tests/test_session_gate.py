import datetime as dt
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
import update
from session_gate import collected_after_close, snapshot_is_final

class SessionGateTests(unittest.TestCase):
    def test_real_midday_collections_are_rejected(self):
        # Source times of files that were once published as final US sessions.
        for session,collected in (('2026-11-04','2026-11-04 14:48 UTC'),('2026-12-08','2026-12-08 18:57 UTC'),('2026-12-16','2026-12-16 17:29 UTC')):
            self.assertFalse(collected_after_close(session,collected),session)
    def test_collections_after_the_close_are_accepted(self):
        self.assertTrue(collected_after_close('2026-12-16','2026-12-17 03:29 UTC'))
        self.assertTrue(collected_after_close('2026-12-16','2026-12-16T22:00:00+00:00'))
    def test_cutoff_follows_new_york_daylight_saving(self):
        self.assertTrue(collected_after_close('2026-07-20','2026-07-20 21:00 UTC'))
        self.assertFalse(collected_after_close('2026-12-16','2026-12-16 21:59 UTC'))
    def test_unknown_or_ambiguous_time_is_rejected(self):
        for value in (None,'','yesterday','2026-12-17T03:29:00'):
            self.assertFalse(collected_after_close('2026-12-16',value),value)
    def test_backfilled_snapshot_must_name_its_own_session(self):
        self.assertTrue(snapshot_is_final({'trading_date':'2026-12-17','source_updated_at':'historical:2026-12-17'}))
        self.assertFalse(snapshot_is_final({'trading_date':'2026-12-17','source_updated_at':'historical:2026-12-16'}))
        self.assertFalse(snapshot_is_final({'trading_date':'2026-12-17'}))

class UsCountryGateTests(unittest.TestCase):
    def test_late_run_still_refuses_midday_source(self):
        with tempfile.TemporaryDirectory() as tmp:
            source=Path(tmp)/'work'/'bvt';source.mkdir(parents=True)
            (source/'data.json').write_text(json.dumps({'market_date':'2026-12-16','updated':'2026-12-16 17:29 UTC','stocks':[]}))
            late=dt.datetime(2026,12,17,2,1,tzinfo=dt.timezone.utc)
            with patch.object(update,'ROOT',Path(tmp)),self.assertRaisesRegex(ValueError,'before the session closed'):
                update.us_country(update.CONFIG['US'],{},late,None)

class NormalizeGateTests(unittest.TestCase):
    def normalize(self,collected):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);(root/'snapshots').mkdir()
            (root/'data.json').write_text(json.dumps({'stocks':[{'t':'JPM','n':'JPMorgan'}]}))
            (root/'history.json').write_text(json.dumps({'dates':['2026-08-28'],'stocks':{'JPM':[1399]}}))
            (root/'snapshots/2026-08-28.json').write_text(json.dumps({'trading_date':'2026-08-28','source_updated_at':collected,'tickers':{'JPM':{'dollar_volume':718000000,'close_price':356.71}}}))
            subprocess.run([sys.executable,str(ROOT/'scripts/normalize_bvt_snapshots.py'),'--latest-data',str(root/'data.json'),'--history',str(root/'history.json'),'--snapshots',str(root/'snapshots'),'--out',str(root/'out')],check=True,capture_output=True)
            return json.loads((root/'out/2026-08-28.json').read_text())['tickers']['JPM']
    def test_unfinished_snapshot_uses_closed_session_history(self):
        row=self.normalize('2026-08-28 18:55 UTC')
        self.assertEqual(row['dollar_volume'],1399500000)
        self.assertEqual(row['observation_grade'],'BVT_COMPACT_HISTORY_INTERVAL_MIDPOINT')
    def test_finished_snapshot_stays_authoritative(self):
        self.assertEqual(self.normalize('2026-08-29 03:00 UTC')['dollar_volume'],718000000)

if __name__=='__main__':unittest.main()
