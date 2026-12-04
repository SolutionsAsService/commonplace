"""Client for the Commonplace macro-action environment (ml/server.mjs). Stdlib + numpy only."""
import json, os, subprocess
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))


class CommonplaceEnv:
    def __init__(self, size="small", days=30, theme="river"):
        self.size, self.days, self.theme = size, days, theme
        self.p = subprocess.Popen(["node", os.path.join(HERE, "server.mjs")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
        info = self._call({"cmd": "info"})
        self.actions, self.obs_dim, self.n_actions = info["actions"], info["obs_dim"], len(info["actions"])

    def _call(self, q):
        self.p.stdin.write(json.dumps(q) + "\n"); self.p.stdin.flush()
        r = json.loads(self.p.stdout.readline())
        if "error" in r: raise RuntimeError(r["error"])
        return r

    @staticmethod
    def _pack(r):
        return np.asarray(r["obs"], np.float32), np.asarray(r["mask"], np.float32), r

    def reset(self, seed, size=None, money=None):
        return self._pack(self._call({"cmd": "reset", "seed": int(seed), "size": size or self.size, "days": self.days, "theme": self.theme, "money": 250 if money is None else money}))

    def step(self, a):
        o, m, r = self._pack(self._call({"cmd": "step", "a": int(a)}))
        return o, m, float(r["reward"]), bool(r["done"]), r

    def close(self):
        try: self.p.stdin.close(); self.p.wait(timeout=3)
        except Exception: self.p.kill()


# ---- baseline policies (obs, mask, rng) -> action ----
def random_policy(obs, mask, rng):
    return int(rng.choice(np.flatnonzero(mask)))


def scripted_policy(obs, mask, rng, A=None):
    """A reasonable person: look after needs, work when employed, get a job, otherwise earn a little and study."""
    A = A or ["wait", "sleep", "eat", "shower", "work", "apply", "study_home", "study_school", "gig", "socialise", "buy_shop", "price_up", "price_down", "hire", "improve", "borrow", "repay", "sell_shop", "relax"]
    ix = {n: i for i, n in enumerate(A)}
    energy, hunger, hygiene, social = obs[3] * 100, obs[4] * 100, obs[5] * 100, obs[6] * 100
    def ok(n): return mask[ix[n]] > 0
    if energy < 30 and ok("sleep"): return ix["sleep"]
    if obs[7] * 100 < 30 and ok("relax"): return ix["relax"]
    if hunger < 35 and ok("eat"): return ix["eat"]
    if hygiene < 30 and ok("shower"): return ix["shower"]
    if ok("work") and energy > 40 and hunger > 25: return ix["work"]
    if ok("apply"): return ix["apply"]
    if social < 25 and ok("socialise"): return ix["socialise"]
    if ok("gig") and energy > 45 and hunger > 25: return ix["gig"]
    if ok("sleep") and energy < 60: return ix["sleep"]
    if ok("eat") and hunger < 60: return ix["eat"]
    return ix["wait"]


def evaluate(policy, seeds, days=30, size="small", rng=None, money=None):
    rng = rng or np.random.default_rng(0); env = CommonplaceEnv(size, days); out = []
    for s in seeds:
        o, m, _ = env.reset(s, money=money); R = 0.0; info = {}
        while True:
            a = policy(o, m, rng); o, m, r, d, info = env.step(a); R += r
            if d: break
        out.append((R, info["worth"], o[8]))
    env.close(); return np.array(out)


def business_policy(A):
    """Scripted businessperson: look after yourself like `scripted_policy`, but spend spare cash on the most profitable shop, then keep it
    staffed and improved, and borrow only to afford a profitable purchase."""
    ix = {n: i for i, n in enumerate(A)}
    def pol(obs, mask, rng):
        def ok(n): return mask[ix[n]] > 0
        energy, hunger, hygiene, social, fun = obs[3] * 100, obs[4] * 100, obs[5] * 100, obs[6] * 100, obs[7] * 100
        hour = (np.arctan2(obs[0], obs[1]) / (2 * np.pi) * 24) % 24; day = 8 <= hour < 20
        if energy < 40 and ok("sleep"): return ix["sleep"]
        if hunger < 45 and ok("eat"): return ix["eat"]
        if hygiene < 40 and ok("shower"): return ix["shower"]
        if ok("buy_shop"): return ix["buy_shop"]
        if ok("hire"): return ix["hire"]
        if ok("improve"): return ix["improve"]
        if social < 55 and day and ok("socialise"): return ix["socialise"]
        if fun < 55 and ok("relax"): return ix["relax"]
        if ok("gig") and energy > 45 and hunger > 40: return ix["gig"]
        if ok("sleep") and energy < 70: return ix["sleep"]
        if day and ok("socialise") and social < 75: return ix["socialise"]
        if ok("relax") and fun < 75: return ix["relax"]
        if ok("eat") and hunger < 70: return ix["eat"]
        return ix["wait"]
    return pol
