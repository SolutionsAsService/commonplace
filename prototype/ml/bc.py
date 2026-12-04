"""Behaviour cloning: teach the policy network the hybrid demonstrator (PPO needs + business overrides), then PPO can fine-tune it.
python3 ml/bc.py --episodes 60 --src out_v4 --out out_bc"""
import argparse, os, json, numpy as np, torch, torch.nn as nn
from concurrent.futures import ThreadPoolExecutor
from env import CommonplaceEnv
from ppo import AC
import hybrid as H
ap = argparse.ArgumentParser(); ap.add_argument("--episodes", type=int, default=60); ap.add_argument("--src", default="out_v4"); ap.add_argument("--out", default="out_bc"); ap.add_argument("--epochs", type=int, default=40); ap.add_argument("--days", type=int, default=60)
a = ap.parse_args(); HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(HERE, a.out), exist_ok=True); torch.manual_seed(0)
cfgs = [("large", 12000), ("city", 12000), ("large", 6000), ("small", 250), ("large", 20000), ("city", 6000)]
def run(i):
    size, money = cfgs[i % len(cfgs)]; env = CommonplaceEnv(size, a.days); rng = np.random.default_rng(i); o, m, _ = env.reset(60000 + i, money=money); D = []
    while True:
        act = H.hybrid(o, m, rng); D.append((o, m, act)); o, m, r, d, info = env.step(act)
        if d: break
    env.close(); return D
with ThreadPoolExecutor(4) as ex: data = [x for ep in ex.map(run, range(a.episodes)) for x in ep]
O = torch.as_tensor(np.array([d[0] for d in data])); M = torch.as_tensor(np.array([d[1] for d in data])); Y = torch.as_tensor(np.array([d[2] for d in data]))
print(f"{len(data)} demonstration steps, {int((Y == H.ix['buy_shop']).sum())} purchases", flush=True)
net = AC(O.shape[1], M.shape[1]); net.load_state_dict(torch.load(os.path.join(HERE, a.src, "policy.pt"))); opt = torch.optim.Adam(net.parameters(), 3e-4); N = len(Y)
for ep in range(a.epochs):
    idx = torch.randperm(N); tot = 0
    for s in range(0, N, 512):
        b = idx[s:s + 512]; d, _ = net(O[b], M[b]); loss = -d.log_prob(Y[b]).mean(); opt.zero_grad(); loss.backward(); opt.step(); tot += loss.item() * len(b)
    if ep % 10 == 9: print(f"epoch {ep+1} loss {tot / N:.3f}", flush=True)
torch.save(net.state_dict(), os.path.join(HERE, a.out, "policy.pt"))
