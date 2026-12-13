import ast,operator,math,itertools,time,re
import keyword
import numpy as np
from scipy import stats,optimize
from scipy.linalg import expm
from functools import lru_cache
np.seterr(over="raise",invalid="raise",divide="raise")

def require(ok,msg="Check inputs"):
    if not ok: raise ValueError(msg)

def residual_form(expr):
    """A comparison must become a signed residual, never a 0/1 feasibility flag."""
    expr=str(expr).strip()
    node=tree(expr)
    if not isinstance(node,ast.Compare):
        return [expr]
    require(len(node.ops)==1 and isinstance(node.ops[0],(ast.GtE,ast.LtE,ast.Eq)),
            "Use one <=, >= or == per constraint, or a signed residual")
    left,right=ast.unparse(node.left),ast.unparse(node.comparators[0])
    if isinstance(node.ops[0],ast.LtE):
        left,right=right,left
    delta=f"({left})-({right})"
    return [delta,f"-({delta})"] if isinstance(node.ops[0],ast.Eq) else [delta]

ops={ast.Add:operator.add,ast.Sub:operator.sub,ast.Mult:operator.mul,ast.Div:operator.truediv,ast.Pow:np.float_power,
     ast.USub:operator.neg,ast.UAdd:operator.pos,ast.Gt:operator.gt,ast.Lt:operator.lt,ast.GtE:operator.ge,ast.LtE:operator.le,ast.Eq:operator.eq}
funcs=dict(min=np.minimum,max=np.maximum,abs=np.abs,sqrt=np.sqrt,exp=np.exp,log=np.log,sin=np.sin,cos=np.cos,where=np.where)

@lru_cache(512)
def tree(s):
    require(len(s)<400,"Expression too long")
    n=ast.parse(s.strip(),mode="eval").body
    require(len(list(ast.walk(n)))<120,"Simplify expression")
    return n

def calc(s,d):
    def f(n):
        if isinstance(n,ast.Constant) and type(n.value) in (float,int):return float(n.value)
        if isinstance(n,ast.Name):
            require(n.id in d, "Unknown variable: "+n.id)
            return d[n.id]
        if isinstance(n,ast.UnaryOp):return ops[type(n.op)](f(n.operand))
        if isinstance(n,ast.BinOp):return ops[type(n.op)](f(n.left),f(n.right))
        if isinstance(n,ast.Compare) and len(n.ops)==1:return np.asarray(ops[type(n.ops[0])](f(n.left),f(n.comparators[0])),float)
        if isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and not n.keywords:
            a=[f(i) for i in n.args]
            require(len(a)==(3 if n.func.id=='where' else 2 if n.func.id in ('min','max') else 1))
            return funcs[n.func.id](*a)
        raise ValueError("Unsupported expression")
    z=f(tree(str(s)))
    require(np.all(np.isfinite(z)),"Non-finite result")
    return z

def law(spec):
    t,a,b=spec
    require(math.isfinite(a) and math.isfinite(b),'Distribution parameters must be finite')
    if t=='normal' and b>0:return stats.norm(a,b)
    if t=='uniform' and a<b:return stats.uniform(a,b-a)
    if t=='exp' and a>0:return stats.expon(scale=a)
    if t=='weibull' and min(a,b)>0:return stats.weibull_min(a,scale=b)
    raise ValueError("Distribution or parameters invalid")

def ci(x,confidence):
    n=len(x); m=float(np.mean(x))
    h=float(stats.t.ppf((1+confidence)/2,n-1)*np.std(x,ddof=1)/np.sqrt(n)) if n>1 else 0
    return [m,m-h,m+h]

def updates(e,d):
    return {s:calc(v,d) for s,v in e['set'].items()}

def exact(c,d):
    # Finite-state generator inferred from a single bounded integer state.
    if len(c['states'])!=1 or not all(e['clock']=='rate' for e in c['events']):return None
    key=next(iter(c['states'])); initial,top=c['states'][key]
    if not float(top).is_integer() or top>60:return None
    top=int(top)
    Q=np.zeros((top+1,top+1));R=[]
    for j in range(top+1):
        env={**d,key:float(j)}
        R.append([calc(v,env) for v in c['metrics'].values()])
        for e in c['events']:
            a=calc(e['value'],env) if calc(e.get('enabled','1'),env)>0 else 0
            if a<0:return None
            if a>0:
                k=updates(e,env).get(key,j)
                if int(k)!=k or not 0<=k<=top:return None
                Q[j,int(k)]+=a
        Q[j,j]-=sum(Q[j])
    R=np.array(R,float);m=len(Q)
    A=np.zeros((m+R.shape[1],)*2);A[:m,:m]=Q;A[:m,m:]=R
    T=c['duration'];w=c['warmup']
    values=expm(Q*w)[int(initial)]@expm(A*T)[:m,m:]/T
    B=Q.T.copy();B[-1]=1
    ans={'window':dict(zip(c['metrics'],values))}
    if np.linalg.matrix_rank(B)==m:
        ans['steady']=dict(zip(c['metrics'],np.linalg.solve(B,np.eye(m)[-1])@R))
    return ans

def simulate(c,d,n,rng,detail):
    T,w=c['duration'],c['warmup']; stop=T+w
    states=c['states']; rules=c['events']; names=c['metrics']
    require(T>0 and w>=0 and math.isfinite(stop) and stop>w and 0<len(rules)<=20 and states and names,
            'Define a positive run length, nonnegative warm-up, states, events and outputs')
    require(all(0<=initial<=upper and math.isfinite(upper) for initial,upper in states.values()),
            'Initial state outside bounds')
    require(len({e['name'] for e in rules})==len(rules),'Event names must be distinct')
    for e in rules:
        require(set(e['set'])<=set(states),'Unknown state')
        require(e['clock'] in ('rate','fixed','weibull'),'Unknown clock')
        if e['clock']=='weibull':
            require(0<float(e['shape'])<math.inf,'Weibull shape must be positive')
    state={k:np.full(n,float(v[0])) for k,v in states.items()}
    t=np.zeros(n); agg={k:np.zeros(n) for k in names}; trace=[]
    clocks=np.full((len(rules),n),np.inf); events=0
    def arr(v):return np.broadcast_to(v,(n,))
    def subset(env,mask):
        return {k:(v[mask] if np.ndim(v) else v) for k,v in env.items()}
    for iteration in range(5000):
        env={**d,**state}
        for j,e in enumerate(rules):
            enabled=arr(calc(e.get('enabled','1'),env))>0
            if e['clock']=='rate':
                a=np.zeros(n)
                if enabled.any():
                    a[enabled]=calc(e['value'],subset(env,enabled))
                require(np.all(a>=0),'Negative rate')
                clocks[j]=np.divide(rng.exponential(size=n),a,out=np.full(n,np.inf),where=a>0)
            else:
                clocks[j,~enabled]=np.inf
                reset=enabled & np.isinf(clocks[j])
                # Draw one innovation per path to preserve common random numbers.
                scale=rng.weibull(float(e['shape']),n)[reset] if e['clock']=='weibull' else 1
                if reset.any():
                    delay=scale*calc(e['value'],subset(env,reset))
                    require(np.all(delay>0),'Duration must be positive')
                    clocks[j,reset]=delay
        winner=np.argmin(clocks,axis=0);dt=clocks.min(axis=0)
        h=np.minimum(t+dt,stop); measure=np.maximum(0,h-np.maximum(t,w))
        for k,v in names.items():agg[k]+=measure*calc(v,env)/T
        if detail and t[0]<stop and len(trace)<80:
            trace.append(dict(time=h[0],event=rules[winner[0]]['name'] if h[0]<stop else 'end',
                  before={s:x[0] for s,x in state.items()},clocks=[float(x) if np.isfinite(x) else None for x in clocks[:,0]]))
        clocks=np.maximum(0,clocks-(h-t)); t=h
        if np.all(t>=stop):break
        events+=int(np.count_nonzero(t<stop)); new={s:z.copy() for s,z in state.items()}
        for j,e in enumerate(rules):
            mask=(winner==j)&(t<stop)
            if not mask.any():continue
            clocks[j,mask]=np.inf
            for s,z in updates(e,subset(env,mask)).items():
                new[s][mask]=z
                require(np.all((new[s]>=0)&(new[s]<=states[s][1])),'State outside bounds: '+s)
        state=new
    else:raise ValueError('Shorten the simulation horizon')
    return agg,trace,events

def markov(c,d,n,rng,detail):
    P=np.array([[calc(x,d) for x in row] for row in c['matrix']],float)
    m=len(P);steps=c['steps'];start=c['initial']
    require(type(start)==int and type(steps)==int and 1<=m<=40 and P.shape==(m,m) and np.all(P>=0) and np.allclose(P.sum(1),1,atol=1e-10,rtol=0)
            and 0<=start<m and 1<=steps<=500,'Invalid Markov matrix or horizon')
    P/=P.sum(axis=1,keepdims=True)
    p=np.eye(m)[start];x=np.full(n,start,int);cdf=P.cumsum(1);trace=[]
    for i in range(steps):
        x=np.minimum(m-1,(rng.random(n)[:,None]>=cdf[x]).sum(1)); p=p@P
        if detail:trace.append(dict(step=i+1,exact=p.tolist(),simulation=(np.bincount(x,minlength=m)/n).tolist()))
    y={k:calc(f,{**d,'state':x}) for k,f in c['metrics'].items()}
    ref={k:p@np.broadcast_to(calc(f,{**d,'state':np.arange(m)}),(m,)) for k,f in c['metrics'].items()}
    return y,trace,steps*n,{'window':ref}


def affine(s,linear):
    def degree(n):
        if isinstance(n,ast.Constant):return 0
        if isinstance(n,ast.Name):return linear.get(n.id,2)
        if isinstance(n,ast.UnaryOp):return degree(n.operand)
        if isinstance(n,ast.BinOp):
            a,b=degree(n.left),degree(n.right)
            if isinstance(n.op,(ast.Add,ast.Sub)):return max(a,b)
            if isinstance(n.op,ast.Mult):return a+b
            if isinstance(n.op,ast.Div) and b==0:return a
        return 2
    return degree(tree(str(s)))

def affine_row(expr,coeff):
    """Recover slopes and intercept without evaluating a probe outside the bounds."""
    def visit(n):
        if isinstance(n,ast.Constant) and type(n.value) in (int,float):
            return float(n.value)*coeff[None]
        if isinstance(n,ast.Name):
            require(n.id in coeff,'Unknown linear input: '+n.id)
            return coeff[n.id]
        if isinstance(n,ast.UnaryOp) and isinstance(n.op,(ast.USub,ast.UAdd)):
            return ops[type(n.op)](visit(n.operand))
        if isinstance(n,ast.BinOp):
            a,b=visit(n.left),visit(n.right)
            if isinstance(n.op,(ast.Add,ast.Sub)):
                return ops[type(n.op)](a,b)
            if isinstance(n.op,ast.Mult):
                return a[-1]*b if not np.any(a[:-1]) else a*b[-1]
            if isinstance(n.op,ast.Div):
                return a/b[-1]
        raise ValueError("Invalid affine expression")
    return visit(tree(str(expr)))

def preview(c):
    require(c['events'],'Define event rules')
    d={**c['constants'],**{k:v[0] for k,v in c['variables'].items()}}
    rng=np.random.default_rng(c['seed'])
    for k,v in c['random'].items():d[k]=law(v).rvs(random_state=rng)
    vals,tr,_=simulate(c,d,1,np.random.default_rng([c['seed'],71]),True)
    return dict(trace=tr[:10],inputs=d)

def solve(c):
    t0=time.monotonic()
    variables=c['variables']; constants={k:float(v) for k,v in c['constants'].items()}
    names=list(variables);bounds=[(float(a),float(b)) for a,b,_ in variables.values()]
    integer=[v[2]=='int' for v in variables.values()]
    require(len(names)<=12 and all(math.isfinite(a) and math.isfinite(b) and a<=b and
            (not i or (a.is_integer() and b.is_integer() and max(abs(a),abs(b))<2**53))
            for (a,b),i in zip(bounds,integer)),'Check variable bounds and integer domains')
    require(all(math.isfinite(v) for v in constants.values()),'Constants must be finite')
    require(all(v[2] in ['int','real'] for v in variables.values()))
    fields=names+list(constants)+list(c['random'])+list(c['metrics'])+list(c['states'])
    require(len(set(fields))==len(fields) and all(re.fullmatch('[A-Za-z][A-Za-z0-9_]{0,30}',k)
            and not keyword.iskeyword(k) and k!='state' for k in fields),'Use distinct variable names')
    mode='events' if c['events'] else 'markov' if c['matrix'] else 'formula'
    require(not(c['events'] and c['matrix']),'Use events or transition matrix')
    require(not c['states'] or mode=='events','Define events for the states')
    stochastic=bool(c['random']) or mode!='formula'
    n=c['runs'] if stochastic else 1; conf=c['confidence']; seed=c['seed']
    require(type(n)==int and type(seed)==int and (not stochastic or 30<=n<=30000)
            and .5<conf<1 and 0<=seed<2**32 and 0<c['precision']<math.inf,
            'Check sample count, confidence level, integer seed and precision')
    require(c['sense'] in ('min','max') and len(c['constraints'])<=20)
    c={**c,'constraints':[g for expr in c['constraints'] for g in residual_form(expr)]}
    sign=1 if c['sense']=='min' else -1
    dual=bool(c.get('objective2'))
    if dual:
        require(c.get('sense2') in ('min','max'),'Select a mandatory threshold direction')
        require(c.get('threshold') is not None and str(c['threshold']).strip(),'A mandatory second threshold is required')
        threshold=float(c['threshold'])
        require(math.isfinite(threshold),'The mandatory second threshold must be finite')
        require(not isinstance(tree(str(c['objective2'])),ast.Compare),'Enter the second output, then set its numeric threshold separately')
        bound=f"({c['objective2']})-({threshold})" if c['sense2']=='max' else f"({threshold})-({c['objective2']})"
        c={**c,'constraints':[*c['constraints'],bound]}
    plan=[mode]; cache={}; tests=[]; count=0
    if stochastic:plan+=['sampling','replications']
    def sample(seed):
        rng=np.random.default_rng(seed);data={}
        for k,spec in c['random'].items():
            rv=law(spec);u=rng.random(n);y=rv.ppf(u);data[k]=y
            if seed==c['seed']:tests.append(dict(name=k,expected=rv.mean(),mean=y.mean(),sd=y.std(ddof=1),theoretical_sd=rv.std(),KS=stats.kstest(y,rv.cdf).pvalue,lag=np.corrcoef(u[1:],u[:-1])[0,1]))
        return data
    data=sample(seed)
    if stochastic and not data:
        u=np.random.default_rng(seed).random(n)
        tests.append(dict(name='Uniform',expected=.5,mean=u.mean(),sd=u.std(ddof=1),theoretical_sd=1/math.sqrt(12),KS=stats.kstest(u,'uniform').pvalue,lag=np.corrcoef(u[1:],u[:-1])[0,1]))
    def evaluate(x,confirm=False):
        nonlocal count
        key=tuple(map(float,x))
        if not confirm and key in cache:return cache[key]
        count+=1
        d={**constants,**dict(zip(names,key))};rng=np.random.default_rng([seed+int(confirm),71])
        env={**d,**(sample(seed+1) if confirm else data)}
        ref={};trace=[];work=0
        if mode=='events':
            vals,trace,work=simulate(c,env,n,rng,confirm)
            if not data and float(next(iter(c['states'].values()))[0]).is_integer():ref=exact(c,d) or {}
        elif mode=='markov':
            require(not data,'Use fixed transition probabilities or decision-dependent entries')
            vals,trace,work,ref=markov(c,env,n,rng,confirm)
        else:vals={k:calc(v,env) for k,v in c['metrics'].items()}
        vals={k:np.broadcast_to(v,(n,)) for k,v in vals.items()}
        means={k:v.mean() for k,v in vals.items()}
        def score(metrics):
            z={**d,**metrics}
            cost=float(calc(c['objective'],z));g=[float(calc(s,z)) for s in c['constraints']]
            extra={'secondary':float(calc(c['objective2'],z))} if dual else {}
            ok=all(a>=-1e-7 for a in g)
            if dual:
                # The mandatory target cannot be relaxed by general solver tolerances.
                tol=32*np.finfo(float).eps*max(1.,abs(threshold),abs(extra['secondary']))
                ok=ok and bool(g[-1]>=-tol)
            return dict(objective=cost,residuals=g,feasible=ok,**extra)
        r=dict(x=dict(zip(names,key)),metrics=means,**score(ref.get('window',means)),events=work)
        if ref:r['exact']={k:dict(metrics=v,**score(v)) for k,v in ref.items()}
        if confirm:
            r.update(trace=trace,intervals={k:ci(v,conf) for k,v in vals.items()},sample_score=score(means))
            if stochastic:
                r['convergence']=[dict(n=int(i),values={k:ci(v[:i],conf) for k,v in vals.items()}) for i in np.unique(np.geomspace(10,n,9).astype(int))]
                r['suggested']={k:max(30,math.ceil(n*((b-a)/2/c['precision'])**2)) for k,(_,a,b) in r['intervals'].items()}
        else:cache[key]=r
        return r
    def loss(x):return sign*evaluate(x)['objective']
    def residual(x):return np.array(evaluate(x)['residuals'])
    methods=[]
    degrees={**dict.fromkeys(constants,0),**dict.fromkeys(names,1)}
    for k,v in c["metrics"].items():degrees[k]=affine(v,degrees)
    linear=not stochastic and all(affine(v,degrees)<=1 for v in [c["objective"],*c["constraints"]])
    structure=["integer" if all(integer) else "mixed" if any(integer) else "continuous" if names else "evaluation",
               "stochastic" if stochastic else "affine" if linear else "general"]
    if not names:structure[0]="evaluation"
    size=math.prod(int(b)-int(a)+1 for a,b in bounds) if all(integer) else 0
    method='single';converged=True; pool=[]
    if not names:pool=[evaluate([])]
    elif all(integer) and size<=(150 if stochastic else 15000):
        method='enumeration'
        pool=[evaluate(x) for x in itertools.product(*(range(int(a),int(b)+1) for a,b in bounds))]
    elif linear:
        method='MILP'
        base=np.array([a for a,b in bounds])
        basis=np.eye(len(names)+1)
        coeff={None:basis[-1],**dict(zip(names,basis)),**{k:v*basis[-1] for k,v in constants.items()}}
        for k,v in c['metrics'].items():
            if degrees[k]<=1:
                coeff[k]=affine_row(v,coeff)
        rows=np.array([sign*affine_row(c['objective'],coeff),*[affine_row(g,coeff) for g in c['constraints']]])
        mat,offset=rows[:,:-1],rows[:,-1]
        cons=optimize.LinearConstraint(mat[1:],-offset[1:],np.inf) if len(rows)>1 else None
        lp=optimize.milp(mat[0],integrality=np.array(integer,int),bounds=optimize.Bounds(*zip(*bounds)),constraints=cons,options={'time_limit':4})
        converged=bool(lp.success)
        x=lp.x if lp.x is not None else base
        pool=[evaluate([round(v) if i else v for v,i in zip(x,integer)])]
        methods.append(dict(method="HiGHS",objective=pool[0]['objective'],feasible=pool[0]['feasible'],success=converged))
        if not any(integer):
            other=optimize.minimize(loss,np.mean(bounds,axis=1),method='SLSQP',bounds=bounds,constraints=[dict(type='ineq',fun=residual)] if cons else [])
            alt=evaluate(other.x)
            methods.append(dict(method="SLSQP",objective=alt['objective'],feasible=alt['feasible'],success=bool(other.success)))
    else:
        method='evolution' 
        constraints=[optimize.NonlinearConstraint(residual,0,np.inf)] if c['constraints'] else []
        res=optimize.differential_evolution(loss,bounds,integrality=integer,seed=seed,
            constraints=constraints,maxiter=18 if stochastic else 100,popsize=5 if stochastic else 8,polish=False,tol=1e-6)
        converged=bool(res.success);pool=[evaluate(res.x)]
        methods.append(dict(method="DE",objective=pool[0]['objective'],feasible=pool[0]['feasible'],success=converged))
        if not any(integer) and mode=='formula':
            method='hybrid'
            for x in [res.x,np.mean(bounds,axis=1)]:
                local=optimize.minimize(loss,x,method='SLSQP',bounds=bounds,
                    constraints=[dict(type='ineq',fun=residual)] if constraints else [],options={'ftol':1e-10,'maxiter':150})
                row=evaluate(local.x);pool.append(row)
                methods.append(dict(method="SLSQP",objective=row['objective'],feasible=row['feasible'],success=bool(local.success)))
                converged=converged or (local.success and row['feasible'])
        pool+=list(cache.values())
    def rank(a):
        # A tiny round-off residual on a binding constraint should not outweigh the primary goal.
        violation=0 if a['feasible'] else sum(max(0,-g) for g in a['residuals'])
        return (not a['feasible'],violation,sign*a['objective'])
    pool=sorted(pool,key=rank)
    chosen=pool[0];final=evaluate(list(chosen['x'].values()),True)
    if 'exact' in chosen:plan+=['analytic']
    plan+=[method]
    if stochastic:plan+=['validation']
    steady=[r for r in cache.values() if r.get('exact',{}).get('steady',{}).get('feasible')]
    beststeady=min(steady,key=lambda r:sign*r['exact']['steady']['objective'])['x'] if steady else None
    feasible=chosen['feasible'] and final['feasible']
    if dual and stochastic and 'exact' not in final and c['objective2'] in final['intervals']:
        _,lo,hi=final['intervals'][c['objective2']]
        final['threshold_supported']=bool(lo>=threshold if c['sense2']=='max' else hi<=threshold)
    if not methods:methods.append(dict(method=method,objective=chosen['objective'],feasible=chosen['feasible'],success=converged))
    history=[];inc=None
    for j,row in enumerate(cache.values(),1):
        if row['feasible'] and (inc is None or sign*row['objective']<sign*inc):inc=row['objective']
        if j<=40 or j%max(1,len(cache)//30)==0 or j==len(cache):history.append(dict(index=j,best=inc))
    pilot=[]
    if mode=='events':
        pn=min(n,300)
        params={**constants,**chosen['x'],**{k:v[:pn] for k,v in data.items()}}
        for a,b in [(0,1),(.5,1),(1,1),(1,2)]:
            test={**c,'warmup':a*c['duration'],'duration':b*c['duration']}
            output,_,_=simulate(test,params,pn,np.random.default_rng([seed,77]),False)
            pilot.append(dict(warmup=test['warmup'],duration=test['duration'],runs=pn,values={k:ci(v,conf) for k,v in output.items()}))
    errors={}
    for k,interval in final['intervals'].items():
        ref=final.get('exact',{}).get('window',{}).get('metrics',{}).get(k,c.get('references',{}).get(k))
        if ref is not None:errors[k]=abs(interval[0]-float(ref))
    return dict(applied_constraints=c['constraints'],plan=plan,structure=structure,methods=methods,pilot=pilot,history=history,errors=errors,search=chosen,method=method,converged=bool(converged),feasible=feasible,
        candidates=sorted(cache.values(),key=rank)[:100],solution=final,tests=tests,steady=beststeady,
        evaluated=len(cache),seconds=time.monotonic()-t0,seed=seed+1 if stochastic else None,
        certified=feasible and (method=='enumeration' or (method=='MILP' and converged)) and
        (not stochastic or all('exact' in row for row in cache.values())))

