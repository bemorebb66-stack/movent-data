"""Decide whether source data was collected after its trading session had closed.

The run time of this job proves nothing about the source: a run after the close
can still read a file that the source saved at midday. Always pass the time the
source data was collected. Missing or unreadable times are never accepted.
"""
import datetime as dt
from zoneinfo import ZoneInfo

US_TIMEZONE = 'America/New_York'
US_FINAL_HOUR = 17

def parse_collected_at(value):
    """Read BVT's '2026-12-16 17:29 UTC' or an ISO time that has an offset."""
    text = str(value or '').strip()
    try:
        if text.endswith(' UTC'):
            return dt.datetime.strptime(text, '%Y-%m-%d %H:%M UTC').replace(tzinfo=dt.timezone.utc)
        parsed = dt.datetime.fromisoformat(text.replace('Z', '+00:00'))
    except ValueError:
        return None
    return parsed if parsed.tzinfo else None

def collected_after_close(session, collected_at, timezone=US_TIMEZONE, final_hour=US_FINAL_HOUR, final_minute=0):
    moment = parse_collected_at(collected_at)
    if moment is None:
        return False
    local = moment.astimezone(ZoneInfo(timezone))
    day = dt.date.fromisoformat(session)
    return local.date() > day or local.date() == day and (local.hour, local.minute) >= (final_hour, final_minute)

def snapshot_is_final(payload):
    """A backfilled snapshot is built from settled daily bars after the fact."""
    session = payload['trading_date']
    source = payload.get('source_updated_at')
    return source == 'historical:' + session or collected_after_close(session, source)
