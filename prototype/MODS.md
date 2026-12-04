# Writing a mod

A mod is one script in a small Lisp-style language. Open **Studio → Mods**, pick an example, edit it, press *Save mod*, then *Restart world with mods*.
It is **not** JavaScript or Lua. A mod can read a fixed list of facts and call a fixed list of actions, under a step budget (3,000 steps per run), so a shared mod cannot reach the page, the network or your saves, and cannot hang the game. A mod that errors three times is switched off. Mods run inside the simulation using its own random numbers, so saves and share codes replay them exactly.

```
(mod "Lantern Night"
  (on hourly
    (when (and (= (weekday) 5) (= (hour) 18))
      (news "Lanterns go up along the streets tonight.")
      (each p (people) (add-mood p 6)))))
```

**Events** (`on ...`): `daily`, `hourly`, `birth` (`child`, `mother`, `father`), `death` (`person`), `wedding` (`a`, `b`), `breakup` (`a`, `b`).

**Forms:** `if`, `when`, `and`, `or`, `do`, `let` (`(let x 5)`), `each` (`(each p list body...)`), `where` (`(where p list test)`, returns a list).

**Numbers and text:** `+ - * / % = != < > <= >= not min max abs round floor`, `str`, `format` (`"{0} and {1}"`), `count`, `nth`.

**Town facts:** `day hour weekday month population town-mood`, `chance` (`(chance 0.1)`), `random`, `people`, `player`, `random-person`.

**People:** `name first-name age mood money stage job is-player`.

**Actions:** `add-money` (up to 500 per call), `add-mood` (up to 30), `add-need` (`"hunger" "energy" "social" "fun" "hygiene"`), `news` (shown in the journal; four per run), `log` (quiet), `alert` (a dialog).

Mods are stored in this browser (Studio → Mods) and travel inside saves and share codes (Studio → Share).

# The world editor

Studio → Editor edits the town behind the panel. Paint ground (grass, sand, park, plaza), plant and clear trees, rename and recolour any building, change a house or shop's floors or use, and set the population and the founding year. Every edit is checked: doors stay clear, roads and water stay put, civic buildings keep their use, and a change that would leave the town unable to house or reach people is refused with a reason. The edit list rides with the seed, so it saves, replays and shares.
