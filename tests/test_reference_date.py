import datetime as dt
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import update
CAL={'validFrom':'2026-01-01','validThrough':'2026-12-31','holidays':[],'timezone':'Asia/Seoul','finalHour':18}
class ReferenceDateTests(unittest.TestCase):
 def test_closed_stock_day_survives_missing_index_close(self):
  dates=[]
  day=dt.date(2026,5,1)
  while day<=dt.date(2026,10,30):
   if day.weekday()<5:dates.append(day.isoformat())
   day+=dt.timedelta(days=1)
  cfg={**update.CONFIG['KR'],'stocks':[[f'TEST{i}.KS','Test','산업재','제조'] for i in range(6)],'minimumTracked':0}
  def chart(missing=False):return {'meta':{'currency':'KRW'},'timestamp':[int(dt.datetime.fromisoformat(d+'T00:00:00+00:00').timestamp()) for d in dates],'indicators':{'quote':[{'close':[100.]*(len(dates)-1)+[None if missing else 110.],'volume':[1000000]*len(dates)}]}}
  fetched={cfg['indices'][0][2]:chart(True),**{s[0]:chart() for s in cfg['stocks']}}
  with patch.object(update,'schedule',return_value=CAL):
   data=update.foreign_country('KR',cfg,fetched,dt.datetime(2026,10,31,tzinfo=dt.timezone.utc),None)
  self.assertEqual(data['asOf'],'2026-10-30')
  self.assertTrue(all(s['date']=='2026-10-30' for s in data['stocks']))
 def collect(self,gaps,previous=None):
  """Six stocks through Friday 2026-10-30; gaps maps a date to how many stocks lack it."""
  dates=[]
  day=dt.date(2026,5,1)
  while day<=dt.date(2026,10,30):
   if day.weekday()<5:dates.append(day.isoformat())
   day+=dt.timedelta(days=1)
  cfg={**update.CONFIG['KR'],'stocks':[[f'TEST{i}.KS','Test','산업재','제조'] for i in range(6)],'minimumTracked':0}
  def chart(i):
   missing=[gaps.get(d,0)>i for d in dates]
   return {'meta':{'currency':'KRW'},'timestamp':[int(dt.datetime.fromisoformat(d+'T00:00:00+00:00').timestamp()) for d in dates],'indicators':{'quote':[{'close':[None if m else 100. for m in missing],'volume':[None if m else 1000000 for m in missing]}]}}
  fetched={cfg['indices'][0][2]:chart(9),**{s[0]:chart(i) for i,s in enumerate(cfg['stocks'])}}
  with patch.object(update,'schedule',return_value=CAL):
   return update.foreign_country('KR',cfg,fetched,dt.datetime(2026,10,31,tzinfo=dt.timezone.utc),previous)
 def test_unpublished_newest_session_falls_back_to_previous_one(self):
  data=self.collect({'2026-10-30':6})
  self.assertEqual(data['asOf'],'2026-10-29')
  self.assertEqual(len(data['stocks']),6)
  self.assertTrue(all(s['date']==s['history'][-1]['date']=='2026-10-29' for s in data['stocks']))
 def test_session_published_for_few_stocks_is_not_used(self):
  self.assertEqual(self.collect({'2026-10-30':5})['asOf'],'2026-10-29')
 def test_long_source_outage_is_refused(self):
  with self.assertRaisesRegex(ValueError,'not yet available: 2026-10-30'):
   self.collect({d:6 for d in ('2026-10-28','2026-10-29','2026-10-30')})
 def test_fallback_never_moves_a_published_country_back(self):
  with self.assertRaisesRegex(ValueError,'regression'):
   self.collect({'2026-10-30':6},{'asOf':'2026-10-30','stocks':[]})
 def test_schedule_covers_last_december(self):
  class Calendar:sessions=[]
  fake=type(sys)('exchange_calendars');fake.get_calendar=lambda *a,**k:Calendar
  with patch.dict(sys.modules,{'exchange_calendars':fake}):
   result=update.schedule(update.CONFIG['KR'],dt.datetime(2027,1,2,tzinfo=dt.timezone.utc))
  self.assertLessEqual(result['validFrom'],'2026-12-30')
  self.assertEqual(result['validThrough'],'2027-12-31')
 def test_incomplete_day_weekend_and_holiday_excluded(self):
  with patch.object(update,'schedule',return_value={**CAL,'holidays':['2026-10-29']}):
   dates=update.completed_session_dates(update.CONFIG['KR'],dt.datetime(2026,10,30,1,tzinfo=dt.timezone.utc),'2026-10-28')
  self.assertEqual(dates,['2026-10-28'])
