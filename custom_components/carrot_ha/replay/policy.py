"""The saved transfer switch: off until it is turned on, and a damaged file is an error, not a permission."""
import json
import math


def load(path):
    if not path.exists():
        return {'enabled': False, 'generation': 'disabled', 'since': None}
    data = json.loads(path.read_text(encoding='utf-8'))
    if (not isinstance(data, dict) or type(data.get('enabled')) is not bool or not isinstance(data.get('generation'), str)
            or (data['enabled'] and (not data['generation'] or type(data.get('since')) not in (int, float)
                                     or not math.isfinite(data['since']) or data['since'] <= 0))):
        raise ValueError('Invalid transfer policy')
    return data


def save(path, policy):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix('.tmp')
    temporary.write_text(json.dumps(policy), encoding='utf-8')
    temporary.replace(path)
