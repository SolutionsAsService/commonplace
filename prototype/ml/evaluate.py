"""Held-out comparison: random vs scripted vs trained PPO, on seeds never used in training. python3 ml/evaluate.py"""
import json, os, numpy as np, torch
from env import CommonplaceEnv, random_policy, scripted_policy, evaluate
from ppo import AC
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out"); A = CommonplaceEnv("small", 1); names = A.actions; od, na = A.obs_dim, A.n_actions; A.close()
net = AC(od, na); net.load_state_dict(torch.load(os.path.join(OUT, "policy.pt"))); net.eval()
def ppo(o, m, rng):
    with torch.no_grad(): d, _ = net(torch.as_tensor(o)[None], torch.as_tensor(m)[None]); return int(d.sample())
seeds = [40000 + i for i in range(16)]; res = {}
for name, pol in [("random", random_policy), ("scripted", lambda o, m, r: scripted_policy(o, m, r, names)), ("ppo", ppo)]:
    r = evaluate(pol, seeds, 30); res[name] = {"return": float(r[:, 0].mean()), "return_std": float(r[:, 0].std()), "net_worth_change": float(r[:, 1].mean())}
    print(f"{name:9s} return {r[:,0].mean():6.1f} ± {r[:,0].std():4.1f}   net worth {r[:,1].mean():7.0f}", flush=True)
json.dump(res, open(os.path.join(OUT, "evaluation.json"), "w"), indent=1)
