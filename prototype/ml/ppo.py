"""PPO with action masking for the Commonplace environment. python3 ml/ppo.py --iters 40 --workers 4"""
import argparse, os, time, json
from concurrent.futures import ThreadPoolExecutor
import numpy as np, torch, torch.nn as nn
from env import CommonplaceEnv, random_policy, scripted_policy, evaluate

class AC(nn.Module):
    def __init__(self, obs_dim, n_act, h=128):
        super().__init__()
        self.body = nn.Sequential(nn.Linear(obs_dim, h), nn.Tanh(), nn.Linear(h, h), nn.Tanh())
        self.pi, self.v = nn.Linear(h, n_act), nn.Linear(h, 1)
    def forward(self, x, mask):
        z = self.body(x); logits = self.pi(z).masked_fill(mask < 0.5, -1e9)
        return torch.distributions.Categorical(logits=logits), self.v(z).squeeze(-1)

def rollout(env, net, seed, rng, size=None, money=None):
    o, m, _ = env.reset(seed, size, money); T = []; 
    while True:
        with torch.no_grad():
            d, v = net(torch.as_tensor(o)[None], torch.as_tensor(m)[None]); a = d.sample(); lp = d.log_prob(a)
        o2, m2, r, done, info = env.step(int(a)); T.append((o, m, int(a), float(lp), float(v), r, done)); o, m = o2, m2
        if done: T.append(None); return T, info

def gae(T, gamma=0.995, lam=0.95):
    n = len(T) - 1; adv = np.zeros(n, np.float32); last = 0.0
    for t in reversed(range(n)):
        o, m, a, lp, v, r, done = T[t]; nv = 0.0 if done else T[t + 1][4]
        delta = r + gamma * nv - v; last = delta + gamma * lam * last * (0 if done else 1); adv[t] = last
    vals = np.array([T[t][4] for t in range(n)], np.float32); return adv, adv + vals

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--iters", type=int, default=40); ap.add_argument("--workers", type=int, default=4); ap.add_argument("--episodes", type=int, default=8)
    ap.add_argument("--days", type=int, default=30); ap.add_argument("--mix", action="store_true", help="vary town size and starting money per episode"); ap.add_argument("--init", default=None); ap.add_argument("--sizes", default="hamlet,small,small,large"); ap.add_argument("--moneys", default="250,250,2500,6000"); ap.add_argument("--ent", type=float, default=0.02); ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "out")); ap.add_argument("--seed", type=int, default=0)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); torch.manual_seed(a.seed); rng = np.random.default_rng(a.seed); torch.set_num_threads(2)
    envs = [CommonplaceEnv("small", a.days) for _ in range(a.workers)]; net = AC(envs[0].obs_dim, envs[0].n_actions)
    if a.init: net.load_state_dict(torch.load(a.init)); print('warm start from', a.init, flush=True)
    opt = torch.optim.Adam(net.parameters(), lr=3e-4)
    pool = ThreadPoolExecutor(a.workers); log = []; t0 = time.time(); ent_coef = a.ent
    for it in range(a.iters):
        seeds = [int(rng.integers(1, 5000)) for _ in range(a.episodes)]
        cfg = [((str(rng.choice(a.sizes.split(','))) if a.mix else None), (int(rng.choice([int(x) for x in a.moneys.split(',')])) if a.mix else None)) for _ in seeds]
        res = []
        for i in range(0, len(seeds), a.workers):
            fs = [pool.submit(rollout, envs[j], net, seeds[i + j], rng, *cfg[i + j]) for j in range(min(a.workers, len(seeds) - i))]; res += [f.result() for f in fs]
        O, M, A, LP, ADV, RET = [], [], [], [], [], []; rets = []; worths = []
        for T, info in res:
            adv, ret = gae(T); n = len(T) - 1; O += [T[t][0] for t in range(n)]; M += [T[t][1] for t in range(n)]; A += [T[t][2] for t in range(n)]; LP += [T[t][3] for t in range(n)]
            ADV.append(adv); RET.append(ret); rets.append(sum(T[t][5] for t in range(n))); worths.append(info["worth"])
        O, M, A, LP = torch.as_tensor(np.array(O)), torch.as_tensor(np.array(M)), torch.as_tensor(A), torch.as_tensor(LP, dtype=torch.float32)
        ADV, RET = torch.as_tensor(np.concatenate(ADV)), torch.as_tensor(np.concatenate(RET)); ADV = (ADV - ADV.mean()) / (ADV.std() + 1e-8)
        N = len(A)
        for ep in range(6):
            idx = torch.randperm(N)
            for s in range(0, N, 256):
                b = idx[s:s + 256]; d, v = net(O[b], M[b]); ratio = torch.exp(d.log_prob(A[b]) - LP[b])
                pl = -torch.min(ratio * ADV[b], torch.clamp(ratio, 0.8, 1.2) * ADV[b]).mean(); vl = 0.5 * ((v - RET[b]) ** 2).mean(); ent = d.entropy().mean()
                loss = pl + 0.5 * vl - ent_coef * ent; opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(net.parameters(), 0.5); opt.step()
        ent_coef = max(0.003, ent_coef * 0.95)
        row = dict(iter=it, ret=float(np.mean(rets)), worth=float(np.mean(worths)), shops=float(np.mean([info.get("shops", 0) for _, info in res])), steps=int(N), sec=round(time.time() - t0)); log.append(row); print(json.dumps(row), flush=True)
    torch.save(net.state_dict(), os.path.join(a.out, "policy.pt")); json.dump(log, open(os.path.join(a.out, "train_log.json"), "w"))
    for e in envs: e.close()

if __name__ == "__main__": main()
