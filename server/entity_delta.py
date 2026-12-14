"""Per-observer interest cache adapted from SimonDev WorldNetworkClient.
https://github.com/simondevyoutube/Quick_3D_MMORPG/blob/547884332ca650abe96264f7230702d36481b9bc/server/src/world-client.mjs
Copyright (c) 2021 simondevyoutube; see THIRD_PARTY/SimonDev-MIT.txt.
Changes: acknowledged cursor instead of last-send, explicit removals, bounded history,
unchanged records omitted, observer-bound cursors. Call under the zone lock.
"""
from collections import OrderedDict
import secrets

class EntityDelta:
    def __init__(self, history_limit=32):
        if type(history_limit) is not int or not 1 <= history_limit <= 128:
            raise ValueError('history limit')
        self.limit = history_limit
        self.history = OrderedDict()
        self.epoch = secrets.token_hex(16)
        self.latest = None
        self.counter = 0

    def update(self, tick, entities, since=None):
        # Immutable tuples: callers cannot change retained baselines.
        current = {e['id']: tuple(e['values']) for e in entities}
        if self.latest is None or current != self.history[self.latest][1]:
            self.counter += 1
            self.latest = f'{self.epoch}-{self.counter}'
            self.history[self.latest] = (tick, current)
            while len(self.history) > self.limit:
                self.history.popitem(last=False)
        base = self.history.get(since)
        prior = {} if base is None else base[1]
        return {'version': 1, 'tick': tick, 'cursor': self.latest,
                'base': since if base is not None else None,
                'full': base is None,
                'upsert': [{'id': k, 'values': list(v)} for k, v in sorted(current.items())
                           if prior.get(k) != v],
                'remove': sorted(prior.keys() - current.keys())}
