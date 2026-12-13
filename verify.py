"""Regression checks for the six examples, general models and hard limits."""
from engine import solve, calc
from pathlib import Path
import json
cases=json.loads(Path(__file__).with_name('cases.json').read_text(encoding='utf8'))
for i,c in enumerate(cases[1:],1):
    r=solve(c)
    print(c['title'],r['solution']['x'],r['solution']['metrics'],r['steady'],r['seconds'])
    assert r['feasible']
    if i==1:
        assert r['solution']['x']['k']==2 and r['steady']['k']==3
        assert abs(r['solution']['exact']['window']['metrics']['availability']-.8107966436)<1e-7
    if i==2:
        assert r['solution']['x']['panels']==2
        assert not r['certified'] and r['solution']['threshold_supported']
    if i==3:
        assert r['solution']['x']['capacity']==4 and r['steady']['capacity']==5
    if i==4:assert abs(r['solution']['metrics']['uptime']-.8)<.04
    if i==5:
        assert abs(r['solution']['x']['x']-200/3)<.05
        assert not r['certified'] and abs(r['solution']['objective']-20000/3)<.01
    if i==6:
        assert not r['certified'] and 'exact' not in r['solution']
        assert .75<r['solution']['metrics']['availability']<.88
assert not solve({**cases[1],'constraints':['availability-1']})['feasible']
try:calc('__import__("sys")',{})
except Exception:pass
else:raise AssertionError
def rejected(c):
    try:
        solve(c)
    except ValueError:
        return
    raise AssertionError('Invalid input was accepted')

# An optional second objective is enforced as a mandatory lower or upper limit.
base={**cases[0], 'variables':{'x':[0,4,'int']}, 'objective':'x',
      'metrics':{'benefit':'0.25*x'}, 'objective2':'benefit','sense2':'max','threshold':.5}
assert solve(base)['solution']['x']['x']==2
assert solve({**base,'threshold':.50000001})['solution']['x']['x']==3
assert solve({**base,'sense':'max','sense2':'min'})['solution']['x']['x']==2
impossible=solve({**base,'threshold':1.1})
assert not impossible['feasible'] and not impossible['certified']
rejected({**base,'threshold':None})
rejected({**base,'threshold':float('nan')})

# Check both forms of constraints and a known continuous LP optimum.
lp={**cases[5], 'objective':'x+2*y', 'constraints':['x+y==100','x<=50']}
r=solve(lp)
assert r['feasible'] and r['certified'] and abs(r['solution']['objective']-150)<1e-7
assert solve({**base,'objective2':'','constraints':['x>=3']})['solution']['x']['x']==3
assert solve({**base,'objective2':'','constraints':['x-3']})['solution']['x']['x']==3
rejected({**base,'constraints':['0 < x < 3']})
rejected({**cases[4],'matrix':[[.5,.6],[.4,.6]]})
rejected({**cases[1],'states':{'down':[4,3]}})
rejected({**cases[6],'events':[{**cases[6]['events'][0],'shape':0}]})

# A second clock survives an unrelated event. In six hours the first
# event fires at t=2 and the second one still fires at t=5.
clock={**cases[0],'duration':6,'runs':30,'states':{'a':[0,1],'b':[0,1]},
       'events':[dict(name='first',clock='fixed',value='2',enabled='1-a',set={'a':'1'}),
                 dict(name='second',clock='fixed',value='5',enabled='1-b',set={'b':'1'})],
       'metrics':{'both':'a*b'},'objective':'both'}
result=solve(clock)['solution']
assert [row['time'] for row in result['trace']]==[2,5,6]
assert abs(result['objective']-1/6)<1e-12
assert abs(solve({**clock,'warmup':5})['solution']['objective']-1)<1e-12
print('PASS: six examples, mandatory limits, optimization, clocks and validation')

