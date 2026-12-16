# Squad Quest

A team-building party game for 1 to 4 ARCADE:BIT consoles (micro:bit V2), linked by the micro:bit radio. No cables and no Wi-Fi are needed.

One player **hosts a room** and the others **join** it. Everyone walks around the same arena and sees every other player move live, with their name over their head. The team plays three short rounds together, and a scoreboard at the end hands out awards.

## Put it on the consoles

Every console needs the same game.

1. Plug a micro:bit into the PC. It shows up as a drive called **MICROBIT**.
2. Copy **SquadQuest-ARCADEBIT.hex** onto that drive.
3. Repeat for all 4 micro:bits.

Flashing replaces the game that's on the micro:bit, along with its saves. Back up first with ArcadeBit Save Keeper if you want to keep them.

## Getting started

1. **Make your character** (the first time you play, the game opens this screen for you):

   | Setting | Choices |
   |---|---|
   | Name | Up to 6 letters or numbers. Press A to type it |
   | Body | Kid, Robot, Cat or Blob |
   | Colour | 8 colours |
   | Hat | None, Cap, Crown or Flower |

2. **One player** chooses **HOST A ROOM**. The room takes the host's name, for example "ROOM OF KIARA".
3. **Everyone else** chooses **JOIN A ROOM**, picks the host's room from the list and presses A.
4. In the room, everyone can walk around and wave hello. When the team is ready, the **host** presses **A** and picks:
   - **ALL 3 ROUNDS**: the full game
   - One single round: **GEM RUSH**, **PAD PARTY** or **CHEST PUSH**

The micro:bit's LED screen shows your player number (1 to 4), so everyone knows which console is which.

## Controls

| Button | In the room | In a round |
|---|---|---|
| D-pad | Walk | Walk |
| A | Host: start the game | |
| B | Leave the room (host: close it) | Hold to see the scores |
| MENU | Leave the room | Leave the room |

## The rounds

Each round lasts 60 seconds. The bar at the top right is the **team goal**. Fill it and the round ends early with 3 stars.

| Round | How to play | Team goal |
|---|---|---|
| **1. GEM RUSH** | Walk over blue gems to collect them (+1). **Gold gems** (with a yellow ring) only count when **two friends stand on them at the same time** (+3 each). | 18 points per player |
| **2. PAD PARTY** | Yellow pads light up, one per player. The team scores when **every lit pad has someone standing on it**. Then new pads appear somewhere else. Talk to each other! (+2 each) | 8 |
| **3. CHEST PUSH** | The chest only moves when **two friends push it together**. Walk into the chest from the side away from the green flag zone and push it there. Pushers get +3; everyone else on the team gets +1. | 4 (3 when playing alone) |

### Stars

At the end of each round the team gets up to 3 stars:

| Stars | Team bar reached |
|---|---|
| 3 | Team goal reached |
| 2 | Two thirds of the goal |
| 1 | One third of the goal |

The most stars in a full game is 9.

## The scoreboard

After the last round, everyone sees the ranking with each player's character and score, plus the team's stars. These awards take turns at the bottom of the screen:

| Award | Goes to |
|---|---|
| **MVP** | Highest score |
| **GEM HUNTER** | Most gems collected |
| **TEAM PLAYER** | Most pad successes |
| **STRONG ARMS** | Most chests delivered |

The host presses A to take everyone back to the room for another game.

## Good to know

- **Range:** keep the consoles within a few metres of each other, in the same room.
- **Someone's console switched off or walked away:** their character blinks with "zz" over it, and the game carries on without them. In Pad Party, fewer pads light up. If they come back and join the same room again, they rejoin the game.
- **New players** can join while the room is in the lobby, but not in the middle of a game.
- **If the host is switched off,** the other players see "Lost the host's signal" after about 6 seconds and go back to the menu.
- **Radio check:** on the JOIN A ROOM screen, the small "radio" number at the bottom counts Squad Quest messages heard. If it stays at 0 while another console is hosting, that console is out of range or isn't running Squad Quest.
- **Several rooms at once:** each host makes its own room, so two groups can play at the same time.
- **Saved on each console:** your character, the music setting, games played and the best team stars.

## How the radio works (for the curious)

- All consoles use radio group 83.
- Each message is at most 19 bytes and is tagged with the room number.
- Every console sends its own position 10 times a second.
- The host is the referee. It decides the gems, the pads, the chest, the clock and all the scores, and sends them to everyone several times a second.
- Each console smooths out the other players' movement between messages, so everyone glides instead of jumping.

## Building from source

This project uses MakeCode Arcade (pxt-arcade 4.2.1), the `radio` package, and the custom `hw/arcadebit` package for the ARCADE:BIT screen, buttons and the micro:bit LEDs.

```
npm run setup     # first time only
npm run build     # makes SquadQuest-ARCADEBIT.hex
```

| File | What's in it |
|---|---|
| `art.ts` | Characters, hats, gems, chest, stars |
| `save.ts` | Your character and settings |
| `net.ts` | Radio messages, the room, the roster and live positions |
| `game.ts` | Walking, the three rounds (run by the host), drawing, the scoreboard |
| `main.ts` | Title, menu, character maker, room list and pop-ups |
| `sfx.ts`, `leds.ts`, `ui.ts` | Sound and music, micro:bit LEDs, drawing helpers |
