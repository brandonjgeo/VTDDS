# Vault Technologies' Disaster Defense Simulation (DDS)

**Play it: https://brandonjgeo.github.io/VTDDS/**

My CISP360 final project (December 2018), a C++ console text adventure, rebuilt as a
browser game. The vault has been breached and creatures are flooding in. Find your way
out, fight what you run into, and escape with as many supplies as you can.

The original C++ source is in my [CompSci repo](https://github.com/brandonjgeo/CompSci/tree/master/Text%20Adventure%20(Final%20Project)).

## How to play

Every run simulates one vault disaster, picked at random:

| Disaster | What it does |
| --- | --- |
| Vault door breach | The 2018 scenario: creatures in two of every three rooms |
| Electrical fire | Fire spreads room to room and burns you every turn you stand in it |
| Burst water main | Flooding spreads; flooded rooms hurt and take two turns to wade out of |
| Reactor failure | Total darkness and a sealed exit until you restart the reactor in the power-room |
| Air system failure | Oxygen drops every turn; find air or start suffocating |
| Contamination leak | Toxic rooms raise your dose, and every 25 dose costs max HP |
| Structural collapse | Rubble blocks corridors and aftershocks hit without warning |

Each vault has a **disaster-control terminal** that fights the disaster (sprinklers, pumps,
reactor restart and so on) and a **supply cache**. Crack a terminal by picking its
four-letter access code from eight words in four tries; each try shows which letters are
in the right place, in the wrong place, or not in the code.

- **Move:** N, S, E, W (buttons, letter keys, arrow keys, or type `north`)
- **Look:** L · **Exits:** X · **Map:** M · **Terminal:** U · **Switch weapon:** G · **Help:** H
- Click a neighbouring room on the map to walk there
- Between rooms you may run into events (a jammed door, a wounded survivor, a gas valve)
  with a choice and a risk
- Progress saves in your browser, so you can close the tab and continue later

### Fights

Fights are turn-based. Each round you get 6 action points (AP), then the enemy takes its turn,
and the disaster keeps moving while you fight.

| Key | Action | AP | What it does |
| --- | --- | --- | --- |
| 1 | Attack | weapon | Closer range and aiming raise the hit chance |
| 2 | Aim | 1 | Better odds on your next shot (stacks twice) |
| 3 | Close in | 1 | Move one pace closer |
| 4 | Back off | 1 | Move one pace away. Most enemies only hurt you up close |
| 5 | Brace | 2 | Halve the damage you take this round |
| 6 | Patch up | 2 | Spend 15 supplies to heal 8 HP |
| 7 | Flee | 3 | Try to retreat to the room you came from. Easier from far away |
| 8 | Switch weapon | 1 | When you carry more than one |
| 0 | End turn | 0 | Let the enemy act |

**Weapons:** service pistol (all-rounder), combat knife (cheap, point-blank only), nail gun
(cheap, light hits), scattergun (brutal up close), hunting rifle (accurate at range).
Find more in empty rooms, lockers, caches and from survivors.

**Perks:** after every fight you win, pick one of three, like an extra AP each round,
stronger aiming or hazard training.

You have 30 HP for the whole run. Lose it all and the simulation ends.

### Modes

- **Generated:** a new vault layout and disaster every run
- **Daily vault:** everyone gets the same vault and disaster each day, scored as
  supplies + 10 × HP left − 2 × turns. Copy your result to share it.
- **Original:** the 2018 layout and the vault door breach

Add `?scenario=fire` (or `breach`, `flood`, `power`, `air`, `contam`, `collapse`) to the
address to pick the disaster for a generated run.

## What carried over from the C++ version

- The six rooms, their descriptions and how they connect (pick **Original** layout)
- The welcome, the name prompt and the escape story
- Turn-by-turn play: one command per turn
- Two in three rooms hold an enemy; an empty room gives 15 supplies every visit
- Five enemy tiers, and loot of 10 × the enemy's tier for a win
- Full room description on the first visit, name only after that

## What's new

- **Seven vault disasters**, each changing rooms, hazards, events and goals
- **Turn-based tactical combat** with action points, range, aiming, bracing, healing and fleeing,
  in place of the original guess-the-die rounds
- **Perks, weapons, random events, terminal codes and a daily vault**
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
