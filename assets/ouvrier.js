const e=String.raw`
import ast, base64, builtins, contextlib, io, json, os, shutil, sys, traceback, warnings
os.environ["MPLBACKEND"] = "AGG"
LIMITE = 20000
class Tampon(io.StringIO):
    def write(self, t):
        if self.tell() > LIMITE: raise RuntimeError("SORTIE TROP LONGUE")
        return super().write(t)
def _clavier(*a):
    raise RuntimeError("PAS DE CLAVIER")
def _table(v):
    pd = sys.modules.get("pandas")
    if pd is None: return None
    if isinstance(v, pd.Series): v = v.to_frame(v.name if v.name is not None else "valeur")
    if not isinstance(v, pd.DataFrame): return None
    nl, nc = v.shape
    if nc > 14: return None
    t = v if nl <= 12 else pd.concat([v.head(6), v.tail(6)])
    def c(x):
        if x is None or x is pd.NaT or (isinstance(x, float) and x != x): return "NaN" if not (x is pd.NaT) else "NaT"
        if isinstance(x, float): return format(x, ".6g") if abs(x) < 1e6 else format(x, ".2f")
        if isinstance(x, pd.Timestamp): return str(x.date()) if x == x.normalize() else str(x)
        return str(x)
    def nom(x): return " / ".join(str(y) for y in x) if isinstance(x, tuple) else str(x)
    lignes = [[nom(c(i)) if not isinstance(i, tuple) else nom(i)] + [c(x) for x in l] for i, l in zip(t.index, t.itertuples(index=False, name=None))]
    if nl > 12: lignes.insert(6, ["…"] * (nc + 1))
    return {"tete": [nom(v.index.name if v.index.nlevels == 1 else tuple(v.index.names)) if any(n is not None for n in v.index.names) else ""] + [nom(x) for x in v.columns], "lignes": lignes, "total": nl}
def _regler():
    pd = sys.modules.get("pandas")
    if pd is not None:
        for k, v in (("display.width", 76), ("display.max_columns", 14), ("display.max_rows", 14), ("display.precision", 2), ("display.min_rows", 10)): pd.set_option(k, v)
        pd.set_option("display.float_format", None)
    plt = sys.modules.get("matplotlib.pyplot")
    if plt is not None:
        plt.close("all"); plt.rcdefaults(); plt.show = lambda *a, **k: None
        plt.rcParams.update({"figure.figsize": (6.4, 3.8), "figure.dpi": 120, "figure.autolayout": True, "axes.spines.top": False, "axes.spines.right": False, "axes.prop_cycle": plt.cycler(color=["#0b6fa6", "#e8141c", "#0f8f6f", "#8a5a00", "#6b4fa0"])})
def _faire(code, ns, montrer):
    a = ast.parse(code, "votre code"); fin = None
    if montrer and a.body and isinstance(a.body[-1], ast.Expr): fin = ast.Expression(a.body.pop().value)
    exec(compile(a, "votre code", "exec"), ns)
    if fin is None: return None
    v = eval(compile(fin, "votre code", "eval"), ns)
    if v is None or type(v).__module__.startswith("matplotlib") or (isinstance(v, (list, tuple)) and v and type(v[0]).__module__.startswith("matplotlib")): return None
    if type(v).__name__ == "ndarray" and v.dtype == object: return None
    t = _table(v); r = repr(v); print(r)
    if t: t["texte"] = r
    return t
def _ligne(e):
    if isinstance(e, SyntaxError) and e.filename == "votre code": return e.lineno
    n = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == "votre code"]
    return n[-1] if n else None
def lancer_carnet(texte):
    d = json.loads(texte); os.chdir("/"); shutil.rmtree("/travail", ignore_errors=True); os.makedirs("/travail"); os.chdir("/travail")
    for f in d["fichiers"]:
        with open(f["nom"], "w", encoding="utf-8") as x: x.write(f["texte"])
    for n in [n for n, m in sys.modules.items() if (getattr(m, "__file__", None) or "").startswith("/travail")]: del sys.modules[n]
    if "/travail" not in sys.path: sys.path.insert(0, "/travail")
    import importlib; importlib.invalidate_caches()
    warnings.resetwarnings(); warnings.simplefilter("ignore")
    r = {"sortie": "", "images": [], "avis": []}; ns = {"__name__": "__main__", "input": _clavier}
    _regler(); s = Tampon()
    try:
        if d["prepare"]: exec(compile(d["prepare"], "preparation", "exec"), {"__name__": "preparation"})
        if d["avant"]:
            with contextlib.redirect_stdout(io.StringIO()): exec(compile(d["avant"], "avant", "exec"), ns)
            if "matplotlib.pyplot" in sys.modules: sys.modules["matplotlib.pyplot"].close("all")
        if "pandas" in sys.modules: warnings.simplefilter("always", sys.modules["pandas"].errors.ChainedAssignmentError)
        warnings.showwarning = lambda m, c, f, l, *a: r["avis"].append({"type": c.__name__, "ligne": l if f == "votre code" else None})
        with contextlib.redirect_stdout(s), contextlib.redirect_stderr(s):
            r["table"] = _faire(d["code"], ns, True)
        plt = sys.modules.get("matplotlib.pyplot")
        if plt is not None:
            for n in plt.get_fignums()[:4]:
                b = io.BytesIO(); plt.figure(n).savefig(b, format="png"); r["images"].append(base64.b64encode(b.getvalue()).decode())
    except BaseException as e:
        l = _ligne(e); src = d["code"].split("\n"); r["erreur"] = {"type": type(e).__name__, "message": (e.msg if isinstance(e, SyntaxError) else str(e)), "ligne": l, "texte": src[l - 1].strip() if l and l <= len(src) else ""}
    x = s.getvalue().rstrip(); r["sortie"] = x if len(x) <= LIMITE or "erreur" not in r else "\n".join(l[:200] for l in x.split("\n")[:12]) + "\n…"; return json.dumps(r)
`,t=e=>{let t=[e.prepare,e.avant,e.code].join(`
`),n=[];return/\bnumpy\b/.test(t)&&n.push(`numpy`),/\bpandas\b/.test(t)&&n.push(`pandas`),/\bmatplotlib\b/.test(t)&&n.push(`matplotlib`),/\bsklearn\b/.test(t)&&n.push(`scikit-learn`),/utc=True|tz_|ZoneInfo/.test(t)&&n.push(`tzdata`),n},n=/* @__PURE__ */ new WeakSet,r={matplotlib:`matplotlib.pyplot`,"scikit-learn":`sklearn`};async function i(i,a){let o=t(a);o.length&&(await i.loadPackage(o,{messageCallback:()=>{}}),i.runPython(o.map(e=>`import `+(r[e]??e)).join(`
`))),n.has(i)||(i.runPython(e),n.add(i))}const a=(e,t)=>{let n=JSON.parse(e.globals.get(`lancer_carnet`)(JSON.stringify(t)));return n.table||delete n.table,n.avis?.length||delete n.avis,n};let o=null;const s=e=>self.postMessage(e);self.onmessage=async e=>{let{id:t,racine:n,d:r}=e.data;try{let e=await(o??=import(
/* @vite-ignore */
n+`pyodide.mjs`).then(e=>e.loadPyodide({indexURL:n})));await i(e,r),s({id:t,lance:!0}),s({id:t,r:a(e,r)})}catch(e){o=null,s({id:t,panne:String(e?.message??e)})}};