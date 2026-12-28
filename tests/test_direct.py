from pathlib import Path
import datetime
import hashlib
import json
import re
import pytest
from gltest.direct import VMContext, deploy_contract

ROOT = Path(__file__).resolve().parents[1]
P, R, X = ['0x' + ch * 40 for ch in '123']
BASE = 1798000000
BEFORE, AFTER = [(ROOT/'examples'/f'{s}.py').read_text() for s in ('before','after')]
PREFIX = 'https://raw.githubusercontent.com/klopp78/patchwitness-genlayer/' + 'a'*40 + '/'
U, V = PREFIX+'examples/before.py', PREFIX+'examples/after.py'

def canonical(v):
    return json.dumps(v,sort_keys=True,separators=(',',':'),ensure_ascii=True)

def digest(v):
    return hashlib.sha256(canonical(v).encode()).hexdigest()

def sender(vm, a):
    from genlayer import Address
    vm.sender = Address(a)

def warp(vm, n):
    import genlayer as gl
    t=datetime.datetime.fromtimestamp(BASE+n,datetime.timezone.utc).isoformat()
    vm.warp(t)
    gl.message.datetime=t

def manifest(**kw):
    d=dict(channel='integer-count',parent='-',reviewer=R,before_url=U,after_url=V,
           before=BEFORE,after=AFTER,window_seconds=86400,
           criteria=[dict(condition='Negative inputs raise a ValueError instead of becoming zero.',
                          anchor='raise ValueError("count must be nonnegative")'),
                     dict(condition='Nonnegative inputs produce count= followed by the input.',
                          anchor='return f"count={n}"')])
    d.update(kw)
    return canonical(d)

@pytest.fixture
def env():
    vm=VMContext()
    with vm.activate():
        c=deploy_contract(ROOT/'contracts/patch_witness.py',vm)
        sender(vm,P)
        warp(vm,0)
        rid=c.propose(manifest(),'first-review')
        yield vm,c,rid

def assess(env, result=None, before=BEFORE, after=AFTER, status=200):
    vm,c,rid=env
    sender(vm,R)
    vm.clear_mocks()
    vm.mock_web(re.escape(U),dict(status=status,body=before))
    vm.mock_web(re.escape(V),dict(status=200,body=after))
    if result is None:
        result={'checks':['met','met']}
    vm.mock_llm('PATCHWITNESS_V1',json.dumps(json.dumps(result)))
    c.assess(rid)
    return json.loads(c.get_record(rid))

def test_full_lifecycle(env):
    vm,c,rid=env
    assert rid==c.preview_id(P,'first-review')
    d=assess(env)
    assert vm.run_validator()
    assert d['config_hash']==digest(d['config'])
    assert d['assessment']['result']['verdict']=='eligible'
    assert not c.effective(rid)
    assert c.seal(rid)==digest(json.loads(c.get_record(rid)))
    assert c.effective(rid)
    assert json.loads(c.recent(0,20))==[rid]
    assert json.loads(c.recent(1,20))==[]
    with pytest.raises(Exception):
        c.seal(rid)
    sender(vm,P)
    c.withdraw(rid)
    assert not c.effective(rid)

@pytest.mark.parametrize('field,value',[
    ('config_hash','0'*64),('checks',['met','unmet']),('reason','forged'),
    ('verdict','blocked'),('extra',True)])
def test_validator_binds_consequential_fields(env,field,value):
    vm,c,rid=env
    d=assess(env)['assessment']['result']
    d[field]=value
    assert not vm.run_validator(leader_result=canonical(d))

@pytest.mark.parametrize('key',['observed','expected','url','status','state'])
def test_validator_binds_every_snapshot_field(env,key):
    vm,c,rid=env
    d=assess(env)['assessment']['result']
    d['sources'][0][key]='tampered'
    assert not vm.run_validator(leader_result=canonical(d))

@pytest.mark.parametrize('result',[{},[],{'checks':[]},{'checks':['met']},
    {'checks':['yes','met']},{'checks':['met',True]},
    {'checks':['met','met'],'extra':True},{'checks':['unknown','met']}])
def test_malformed_or_unknown_cannot_seal(env,result):
    vm,c,rid=env
    assert assess(env,result)['assessment']['result']['verdict']=='inconclusive'
    with pytest.raises(Exception):
        c.seal(rid)

def test_unmet_cannot_seal(env):
    vm,c,rid=env
    assert assess(env,{'checks':['unmet','met']})['assessment']['result']['verdict']=='blocked'
    with pytest.raises(Exception):
        c.seal(rid)

@pytest.mark.parametrize('body,status',[(BEFORE+'# changed\n',200),('',200),('x'*8001,200),(BEFORE,403)])
def test_incomplete_changed_unavailable_source(env,body,status):
    vm,c,rid=env
    assert assess(env,before=body,status=status)['assessment']['result']['verdict']=='inconclusive'
    assert vm.run_validator()
    with pytest.raises(Exception):
        c.seal(rid)

def test_roles_and_replay(env):
    vm,c,rid=env
    for a in [P,X]:
        sender(vm,a)
        with pytest.raises(Exception):
            c.assess(rid)
    assess(env)
    for a in [P,X]:
        sender(vm,a)
        with pytest.raises(Exception):
            c.seal(rid)
    sender(vm,R)
    with pytest.raises(Exception):
        c.withdraw(rid)
    with pytest.raises(Exception):
        c.assess(rid)
    sender(vm,P)
    with pytest.raises(Exception):
        c.propose(manifest(parent=rid),'first-review')

def test_replacement_no_inherited_approval(env):
    vm,c,rid=env
    assess(env)
    c.seal(rid)
    old=c.get_record(rid)
    sender(vm,P)
    new=c.propose(manifest(parent=rid),'second-review')
    assert c.get_record(rid)==old
    assert not c.effective(rid) and not c.effective(new)
    sender(vm,R)
    with pytest.raises(Exception):
        c.seal(rid)
    with pytest.raises(Exception):
        c.seal(new)
    sender(vm,P)
    with pytest.raises(Exception):
        c.propose(manifest(parent=rid),'stale-third')
    assert c.head(P,'integer-count')==new

def test_expiry_and_recovery(env):
    vm,c,rid=env
    assess(env)
    warp(vm,86400)
    with pytest.raises(Exception):
        c.seal(rid)
    sender(vm,P)
    c.withdraw(rid)
    new=c.propose(manifest(parent=rid),'recovery')
    assert c.head(P,'integer-count')==new

@pytest.mark.parametrize('changes',[
    {'reviewer':P},{'window_seconds':True},{'window_seconds':299},
    {'before':BEFORE*1000},{'after':BEFORE},{'criteria':[]},
    {'criteria':[{'condition':'A sufficiently long criterion','anchor':'absent anchor'}]},
    {'before_url':U.replace('https:','http:')},
    {'before_url':U.replace('raw.github','user@raw.github')},
    {'before_url':U.replace('a'*40,'main')},
    {'before_url':U+'?x=1'},{'before_url':U.replace('klopp78','other')},
    {'after_url':V.replace('examples/','../')},
])
def test_invalid_proposals(env,changes):
    vm,c,rid=env
    with pytest.raises(Exception):
        c.propose(manifest(parent=rid,**changes),'invalid')
    assert c.head(P,'integer-count')==rid

def test_unavailable_network_time(env):
    vm,c,rid=env
    import genlayer as gl
    gl.message.datetime=None
    with pytest.raises(Exception):
        c.withdraw(rid)

def test_duplicate_json_fields(env):
    vm,c,rid=env
    raw=manifest(parent=rid)
    with pytest.raises(Exception):
        c.propose(raw[:-1]+',"parent":"-"}','duplicate')
