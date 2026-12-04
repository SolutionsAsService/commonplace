"""Checks on the environment itself (not the learning): python3 ml/test_env.py"""
import numpy as np
from env import CommonplaceEnv, random_policy
fails = 0
def ok(c, m):
    global fails; print(("PASS " if c else "FAIL ") + m); fails += (not c)
def episode(seed, picks, days=6):
    env = CommonplaceEnv("small", days); o, m, _ = env.reset(seed); trace = []; refused = 0; n = 0; finite = True; rng = np.random.default_rng(picks)
    while True:
        a = int(rng.choice(np.flatnonzero(m))); o, m, r, d, info = env.step(a); trace.append((a, round(r, 6), info["minutes"])); n += 1; refused += (not info["ok"]); finite &= bool(np.isfinite(o).all() and np.isfinite(r))
        if d: break
    env.close(); return trace, refused / n, finite, n
t1, ref, fin, n = episode(17, 3); t2, _, _, _ = episode(17, 3); t3, _, _, _ = episode(18, 3)
ok(t1 == t2, f"the same seed and the same choices give the same episode ({n} steps)"); ok(t1 != t3, "a different seed gives a different episode")
ok(fin, "observations and rewards are always finite"); ok(ref < 0.35, f"actions the mask allows are mostly accepted by the game (refused {ref:.0%})")
env = CommonplaceEnv("small", 3); o, m, _ = env.reset(5); ok(o.shape == (env.obs_dim,) and m.shape == (env.n_actions,) and m[0] == 1, f"{env.obs_dim} observations, {env.n_actions} actions, 'wait' always allowed")
bad = 0
for _ in range(40):
    a = int(np.random.default_rng(1).choice(np.flatnonzero(1 - m))) if (m == 0).any() else 0; o, m, r, d, info = env.step(a); bad += info["ok"]
    if d: break
ok(bad == 0, "an action the mask forbids is never carried out"); env.close()
raise SystemExit(1 if fails else 0)
