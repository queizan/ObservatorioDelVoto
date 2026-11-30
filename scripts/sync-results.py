#!/usr/bin/env python3
"""Validate the provisional 29N Congress snapshot and regenerate data/election-results.js."""
from __future__ import annotations
from pathlib import Path
import json
BASE=Path(__file__).resolve().parents[1]
src=BASE/'data/election-results.json'
dst=BASE/'data/election-results.js'
d=json.loads(src.read_text(encoding='utf-8'))
assert d['schemaVersion']==1 and d['electionDate']=='2026-11-29'
assert d['chamber']=='Congreso de los Diputados' and d['status']=='provisional'
assert d['seatsTotal']==350 and d['majoritySeats']==176
assert 0<=d['countedPercent']<=100 and 0<=d['turnoutPercent']<=100
assert d['partyVotes']+d['blankVotes']+d['nullVotes']==d['ballotsCast'], 'Invalid ballots total'
assert d['validVotes']==d['partyVotes']+d['blankVotes'], 'Invalid valid-vote total'
assert 40<=len(d['parties'])<=100
assert len(set(p['key'] for p in d['parties']))==len(d['parties'])
assert sum(p['seats'] for p in d['parties'])==d['seatsTotal'], 'Seats do not sum to 350'
assert sum(p['votes'] for p in d['parties'])==d['partyVotes'], 'Candidature votes mismatch'
for p in d['parties']:
    assert p['votes']>0 and isinstance(p['seats'],int) and 0<=p['seats']<=350 and p['label'] and p['color']
    assert abs(p['percent']-round(100*p['votes']/d['validVotes'],2))<0.0001, 'Invalid percentage: '+p['key']
    assert p['seats2023'] is None or isinstance(p['seats2023'],int)
assert any(p['key']=='FRENTE_AMPLIO' for p in d['parties'])
assert any(p['key']=='UPN_PP' for p in d['parties'])
assert len(d['sources'])>=2 and all(s['url'].startswith('https://') for s in d['sources'])
dst.write_text('/* AUTO-GENERATED from data/election-results.json; run python3 scripts/sync-results.py */\nwindow.ELECTION_RESULTS = '+json.dumps(d,ensure_ascii=False,indent=2)+';\n',encoding='utf-8')
print(f"OK: {len(d['parties'])} candidatures; {d['seatsTotal']} seats; {d['partyVotes']:,} valid candidate votes; provisional 29N snapshot")
