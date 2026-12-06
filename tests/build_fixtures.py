"""Rebuild explicitly derived replay inputs, without network or operational writes."""
import copy
import json
from pathlib import Path

ROOT = Path(__file__).parent / 'fixtures'
CAPTURE = json.loads((ROOT / 'github-capture.json').read_text())
OLD = json.loads((ROOT / 'manifest.json').read_text())
MANIFEST = [x for x in OLD if x['kind']=='capture']
# in-progress-cases.json is now a recorded file with no builder; keep its entry.
KEPT = [x for x in OLD if x['file']=='in-progress-cases.json']
CONTEXT = json.loads((ROOT / 'context-capture.json').read_text())
TIME = MANIFEST[0]['captured_at']
REPO = 'example/project'
SESSION = {'provider': 'codex', 'session_id': '00000000-0000-4000-8000-000000000001'}

SESSION_KEY = SESSION['provider'] + ':' + SESSION['session_id']

def entry(source, key, value):
    return {'source': source, 'identity': key, 'observed_at': TIME,
            'source_time': TIME, 'availability': 'complete', 'value': value}

def put(data, source, key, value):
    data.setdefault(source, {})[key] = entry(source, key, value)

base = {}
for key, raw in CAPTURE.items():
    if '#' not in key:
        continue
    milestone = raw['milestone']
    issue = {'id': key, 'title': raw['title'], 'body': raw['body'],
             'state': raw['state'], 'close_reason': raw['state_reason'],
             'url': raw['html_url'], 'labels': [x['name'] for x in raw['labels']],
             'milestone': f"{REPO}@milestone/{milestone['number']}" if milestone else None}
    put(base, 'issues', key, issue)
    put(base, 'children', key, [])
    put(base, 'parents', key, [] if key.endswith('#2') else [REPO+'#2'])
    put(base, 'blockers', key, [])
put(base, 'children', REPO+'#2', [f"{REPO}#{x['number']}" for page in CAPTURE['sub_issues'] for x in page])
for page in CAPTURE['milestones']:
    for raw in page:
        key = f"{REPO}@milestone/{raw['number']}"
        put(base, 'milestones', key, {'id': key, 'name': raw['title'], 'objective': raw['description'], 'url': raw['html_url']})
        put(base, 'members', key, [f"{REPO}#{x['number']}" for page in CAPTURE['milestone_members'] for x in page])
        put(base, 'blockers', key, [])
put(base, 'naming', SESSION_KEY, {'text': 'Build Session Status initial slices', 'kind': 'epic', 'reference': REPO+'#2', 'set_by': 'ticket', 'repository': REPO})
put(base, 'projects', REPO, {'id': CONTEXT['project']['slug'], 'name': CONTEXT['project']['display_name'], 'slug': CONTEXT['project']['slug']})
base['projects'][REPO]['source_time'] = CONTEXT['project']['updated_at']
base['projects'][REPO]['observed_at'] = MANIFEST[1]['captured_at']
put(base, 'slates', SESSION_KEY, {'id': 'derived-read-module-slate', 'revision': 1, 'approved': True, 'session': SESSION, 'tickets': [REPO+'#3', REPO+'#4']})

def diff(a, b, path=''):
    """Exact replacements/additions/removals, including full changed values."""
    if isinstance(a, dict) and isinstance(b, dict):
        out = []
        for k in sorted(a.keys() | b.keys()):
            p = path+'/'+k.replace('~','~0').replace('/','~1')
            if k not in b: out.append({'op':'remove','path':p})
            elif k not in a: out.append({'op':'add','path':p,'value':b[k]})
            else: out.extend(diff(a[k],b[k],p))
        return out
    return [] if a == b else [{'op':'replace','path':path,'value':b}]

def save(name, data, parent, parent_data, purpose):
    (ROOT / (name+'.json')).write_text(json.dumps(data, indent=2)+'\n')
    MANIFEST.append({'file':name+'.json','kind':'derived','parent':parent+'.json',
                     'captured_at':TIME,'purpose':purpose,'changes':diff(parent_data,data)})

save('baseline',base,'github-capture',CAPTURE,'Normalized API captures; canonical project normalized from context-capture.json; illustrative naming/slate adapter records added for replay, not claims of real operational state. Empty child/parent/blocker facts outside the captured epic are derived.')

MANIFEST[-1]['sources'] = ['github-capture.json','context-capture.json']

def variant(name, change, purpose):
    data = copy.deepcopy(base); change(data)
    save(name,data,'baseline',base,purpose)

def value(d, source, key): return d[source][key]['value']
def naming(d): return value(d,'naming',SESSION_KEY)
def scope(d, kind, **kw): naming(d).update(kind=kind, **kw)

def graph(d):
    # Copies retain real issue bodies; topology/identities/closure are derived.
    cross='example/other-project#3'
    issue=copy.deepcopy(value(d,'issues',REPO+'#3')); issue.update(id=cross, url=None, milestone=None)
    put(d,'issues',cross,issue); put(d,'children',cross,[]); put(d,'blockers',cross,[])
    value(d,'children',REPO+'#2')[:] = [REPO+'#3',REPO+'#4',REPO+'#5']
    value(d,'children',REPO+'#3')[:] = [cross,REPO+'#1']
    value(d,'children',REPO+'#4')[:] = [cross]
    for key,reason in [(cross,'completed'),(REPO+'#1','not_planned'),(REPO+'#5','duplicate')]:
        value(d,'issues',key).update(state='closed',close_reason=reason)
variant('recursive',graph,'Nested grouping issues, cross-repository leaf reached twice, all three close reasons.')
variant('no-scope',lambda d: d['naming'][SESSION_KEY].update(value=None),'Verified no naming scope; slate remains.')
variant('no-project',lambda d: d['projects'][REPO].update(value=None),'Verified no canonical project record.')
variant('no-sets',lambda d: (value(d,'issues',REPO+'#2').update(milestone=None),d['slates'][SESSION_KEY].update(value=None),scope(d,'stated_objective',reference=None,text='Read module',set_by='user')),'Objective with no assigned milestone/epic/slate.')
variant('empty',lambda d: (value(d,'members',REPO+'@milestone/1').clear(),value(d,'children',REPO+'#2').clear(),value(d,'slates',SESSION_KEY).update(tickets=[])),'Complete empty progress memberships.')
variant('children-partial',lambda d:d['children'][REPO+'#2'].update(availability='partial'),'Explicit partial children read.')
variant('scope-automatic',lambda d:scope(d,'stated_objective',reference=None,set_by='automatic'),'Objective set by automatic.')
variant('cross-ticket-set',lambda d:scope(d,'ticket_set',tickets=[REPO+'#3','example/other-project#3']),'Cross-repository scope ticket list; no shared project.')
variant('cycle',lambda d:value(d,'children',REPO+'#3').append(REPO+'#2'),'Corrupt cycle in sub-issue membership.')
variant('blocked',lambda d:value(d,'blockers',REPO+'#2').extend([REPO+'#3',REPO+'#1']),'Open and closed native blockers; only open blocker is shown.')
MANIFEST.extend(KEPT)
(ROOT/'manifest.json').write_text(json.dumps(MANIFEST,indent=2)+'\n')
