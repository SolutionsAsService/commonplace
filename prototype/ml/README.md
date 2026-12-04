# Machine learning for Commonplace (PyTorch)

Two things, both driven by the real game rules (not a re-implementation):

1. **An agent that plays.** `env.mjs` + `server.mjs` expose the sim as an environment: 19 macro-actions (sleep, eat, work a shift,
   apply, study, freelance, socialise, relax, buy / improve / sell a shop, set prices, hire, borrow, repay) and 50 observations
   (needs, money, job, skills, shops, plus 14 town-wide numbers). Each action is played out through the game's own commands, so the
   agent walks, waits and is refused like a person. `ppo.py` trains a masked-action PPO policy.
2. **A world model that simulates the town.** `world_model.py` collects transitions from the real sim and fits an ensemble of five
   networks that predict the next state of the player and the town (needs, money, job, skills, shops, town mood and employment),
   the reward, how many minutes the action took, and which actions are allowed next. It can then run whole episodes by itself.

```
pip install -r ml/requirements.txt          # torch, numpy; node 20+ for the sim
python3 ml/test_env.py                      # the environment itself: determinism, masks, finite numbers
python3 ml/ppo.py --iters 70 --episodes 12  # ~15 minutes on 4 cores, writes ml/out/policy.pt
python3 ml/evaluate.py                      # random vs scripted vs PPO on unseen seeds
python3 ml/world_model.py                   # collect, fit, score, dream
python3 ml/play.py 42 30                    # watch the agent play 30 days
```

## Results (small town, 30 simulated days, held-out seeds)

| Player | Return (mean ± sd, 16 seeds) | Net worth change |
|---|---|---|
| Random valid actions | -91.6 ± 7.3 | -$450 |
| Scripted (needs first, then work, then gigs) | -84.5 ± 11.1 | +$291 |
| **PPO agent** | **+49.0 ± 3.3** | **+$752** |

The return mixes wealth change with wellbeing (all five needs), so the agent is rewarded for living well, not only for money. It keeps
every need between 60 and 100, socialises and relaxes, takes freelance work within the daily cap, and uses short-term borrowing.

**World model, one step ahead** (error as a fraction of "nothing changes"; lower is better): needs 0.08, money 0.10, job 0.17,
skills 0.28, town 0.18, shops 0.83. Reward correlation 0.90, duration correlation 0.97, allowed-action accuracy 98%.

**Open loop** (the model replays the real action sequence, error in standard deviations, model vs "nothing changes"): at 5 steps
needs 0.14 vs 0.63, money 0.10 vs 0.26; at 20 steps needs 0.24 vs 0.79, money 0.19 vs 0.57; **at 60 steps the model is worse than
assuming nothing changes** (needs 1.95 vs 0.76): errors compound and it drifts.

**Dreaming** (a policy plays 30 days inside the model; mean return, real vs dreamed): random -85 vs -57, scripted -90 vs -53,
PPO +50 vs -11. The model puts the policies in the right order, but its absolute numbers are wrong, and wrong in opposite directions:
too kind to bad play, too harsh on good play.

## What the agent found in the game (fixed)

* A player below zero money could not cook at home (the check was `money < cost` with cost 0).
* Freelance gigs were unlimited and paid about $46 for two hours, more than any job in town: the first agent did 175 a month and
  made $8,000. Gigs are now capped at three a day with falling pay.
* No action restored the *fun* need, so the agent left it at zero; a relax action was added to the action set.

## Honest limits

* The agent never takes a job or buys a shop within 30 days: at the start money is $250 and rent is $850, and the economy rewards
  staying fed and rested more than saving. It plays the **life**, not yet the **business**; longer episodes and curriculum are untried.
* One town size, one theme, 30 days, one training run (no seeds study, no hyperparameter search), and the reward weights were
  adjusted by hand after seeing behaviour. Returns are only comparable within one reward definition.
* The world model sees an observation vector, not the town: it does not know who people are. It is a surrogate for the player's
  view of the town, not a replacement for the simulator, and it is unreliable beyond about 20 decisions or for shop economics.
* Macro-actions hide the walking; the agent does not play the isometric game by pixels.
* Not run: other sizes (the city and metropolis), the dynasty (death and heirs), imitation of a human player.

## Running a business (behaviour cloning)

PPO alone never buys a shop. `hybrid.py` is a hand-written demonstrator on top of PPO (buy, hire and improve when cash allows; no borrowing; no selling or price fiddling). `bc.py` clones it into a plain network and `python3 ml/evalbc.py out_bc` evaluates it with no overrides, 6 seeds, 60 days:

| setting | return | worth | shops |
|---|---|---|---|
| small $250 | 100.5 ± 2.4 | 2829 | 0.0 |
| large $12000 | 133.1 ± 29.8 | 13009 | 2.2 |
| city $12000 | 143.3 ± 82.3 | 13415 | 0.5 |

Caveats: shops are valued at the game's `bizPrice`, so part of the gain is paper value; the city result is highly variable; the demonstrator itself scores 145 and 207, so the clone is not yet as good as its teacher.
