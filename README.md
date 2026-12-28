# Vault Technologies' Disaster Defense Simulation (DDS)

**Play it: https://brandonjgeo.github.io/vtdds/**

My CISP360 final project (December 2018), a C++ console text adventure, rebuilt as a
browser game. The vault has been breached and creatures are flooding in. Find your way
out, fight what you run into, and escape with as many supplies as you can.

The original C++ source is in my [CompSci repo](https://github.com/brandonjgeo/CompSci/tree/master/Text%20Adventure%20(Final%20Project)).

## How to play

- **Move:** N, S, E, W (buttons, letter keys, arrow keys, or type `north`)
- **Look:** L · **Exits:** X · **Map:** M · **Help:** H
- Click a neighbouring room on the map to walk there
- Progress saves in your browser, so you can close the tab and continue later

### Fights

Fights are turn-based. Each round you get 6 action points (AP), then the enemy takes its turn.

| Key | Action | AP | What it does |
| --- | --- | --- | --- |
| 1 | Attack | 3 | Shoot. Closer range and aiming raise the hit chance |
| 2 | Aim | 1 | +15% on your next shot (stacks twice) |
| 3 | Close in | 1 | Move one pace closer |
| 4 | Back off | 1 | Move one pace away. Most enemies only hurt you up close |
| 5 | Brace | 2 | Halve the damage you take this round |
| 6 | Patch up | 2 | Spend 10 supplies to heal 8 HP |
| 7 | Flee | 3 | Try to retreat to the room you came from. Easier from far away |
| 0 | End turn | 0 | Let the enemy act |

You have 30 HP for the whole run. Lose it all and the simulation ends.

## What carried over from the C++ version

- The six rooms, their descriptions and how they connect (pick **Original** layout)
- The welcome, the name prompt and the escape story
- Turn-by-turn play: one command per turn
- Two in three rooms hold an enemy; an empty room gives 15 supplies every visit
- Five enemy tiers, and loot of 10 × the enemy's tier for a win
- Full room description on the first visit, name only after that

## What's new

- **Turn-based tactical combat** with action points, range, aiming, bracing, healing and fleeing,
  in place of the original guess-the-die rounds
- **Generated vaults:** each run grows a new layout from a random seed, with the exit
  off the room farthest from the start. The 2018 layout is still one click away.
- Generated details: room conditions, what you scavenge, how enemies appear
- A green phosphor terminal look, live map, HP, turn and supplies counters, best run on this device
- Works on phones and desktops; optional sound and instant text in the menu

## Fixes to the original

- Moving toward a wall used to drop you straight at the exit. Now it says you can't go that way.
- Tougher enemies could never be beaten, because of a mistake in the win check.
- The original ASCII map didn't match the room connections, so the map is now drawn from
  the actual exits.

No build step: plain HTML, CSS and JavaScript served by GitHub Pages.
