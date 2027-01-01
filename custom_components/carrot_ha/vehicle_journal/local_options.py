"""Options for one vehicle, kept on this Home Assistant beside the journal databases.

`/config/carrot_ha/vehicle_journal/vehicle-options.json` is outside the integration folder, so an update never
replaces it. Without the file nothing changes: no maintenance items are offered.

{"<journal file name without .sqlite3>": {
    "maintenance_items": [{"id": "engine_oil", "label": "Engine oil"}],
    "ledger_trip_sources": ["<quality source of automatic trips to list in the ledger>"]}}
"""
import json
import logging
from pathlib import Path

FILE='vehicle-options.json'
_LOGGER=logging.getLogger(__name__)


def _text(value,limit):return isinstance(value,str) and 0<len(value.strip())<=limit


def load(journal_path):
    path=Path(journal_path);empty={'maintenance_items':[],'ledger_trip_sources':[]}
    try:
        found=json.loads(path.with_name(FILE).read_text(encoding='utf-8-sig')).get(path.stem) or {}
        items=found.get('maintenance_items') or [];sources=found.get('ledger_trip_sources') or []
        if len(items)>20 or any(not _text(i.get('id'),60) or not _text(i.get('label'),60) for i in items):raise ValueError('maintenance_items')
        if not isinstance(sources,list) or len(sources)>10 or any(not _text(s,60) for s in sources):raise ValueError('ledger_trip_sources')
        return {'maintenance_items':[{'id':i['id'].strip(),'label':i['label'].strip()} for i in items],'ledger_trip_sources':[s.strip() for s in sources]}
    except FileNotFoundError:return empty
    except (OSError,ValueError,AttributeError,TypeError) as error:
        _LOGGER.warning('Carrot HA: %s was ignored (%s)',FILE,error)
        return empty
