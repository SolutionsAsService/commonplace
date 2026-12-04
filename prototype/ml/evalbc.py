"""Evaluate a (cloned or fine-tuned) policy directly, with no overrides, in the business settings. python3 ml/evalbc.py out_bc"""
import os, sys, numpy as np, torch
from env import CommonplaceEnv
from ppo import AC
HERE = os.path.dirname(os.path.abspath(__file__)); pdir = sys.argv[1]
A = CommonplaceEnv("small", 1); names = A.actions; A.close(); net = AC(50, len(names)); net.load_state_dict(torch.load(os.path.join(HERE, pdir, "policy.pt"))); net.eval()
def pol(o, m, rng):
    with torch.no_grad(): d, _ = net(torch.as_tensor(o)[None], torch.as_tensor(m)[None]); return int(d.sample())
for size, money in [("small", 250), ("large", 12000), ("city", 12000)]:
    env = CommonplaceEnv(size, 60); R, W, S = [], [], []
    for s in [40000 + i for i in range(6)]:
        o, m, _ = env.reset(s, money=money); rng = np.random.default_rng(s); tot = 0
        while True:
            o, m, r, d, info = env.step(pol(o, m, rng)); tot += r
            if d: break
        R.append(tot); W.append(info["worth"]); S.append(info["shops"])
    env.close(); print(f"{size:6s} ${money:<6d} {pdir:8s} return {np.mean(R):7.1f} ±{np.std(R):5.1f}  worth {np.mean(W):7.0f}  shops {np.mean(S):.1f}", flush=True)
