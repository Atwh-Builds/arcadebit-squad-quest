// ============================================================
//  SQUAD QUEST - your character, kept in flash
// ============================================================

namespace prof {
    const KEY = "sq_save"
    const VERSION = 1

    export const COLOURS = [art.RED, art.ORANGE, art.YELLOW, art.GREEN, art.CYAN, art.BLUE, art.PURPLE, art.PINK]
    export const BODY_NAMES = ["KID", "ROBOT", "CAT", "BLOB"]
    export const HAT_NAMES = ["NONE", "CAP", "CROWN", "FLOWER"]

    export let id = 0            // random number that tells this unit apart
    export let name = "PLAYER"
    export let body = 0
    export let colour = 5        // index into COLOURS
    export let hat = 0
    export let musicOn = 1
    export let games = 0         // team games finished
    export let bestStars = 0     // most team stars in an all-rounds game
    export let firstRun = true

    export function colourValue(): number {
        return COLOURS[colour]
    }

    export function save() {
        const v = [VERSION, id, body, colour, hat, musicOn, games, bestStars]
        settings.writeString(KEY, v.join(",") + "," + name)
        firstRun = false
    }

    export function load() {
        id = Math.randomRange(1, 65534)
        name = "P" + (id % 1000)
        body = Math.randomRange(0, 3)
        colour = Math.randomRange(0, 7)
        hat = 0
        musicOn = 1
        games = 0
        bestStars = 0
        firstRun = true
        if (!settings.exists(KEY)) return
        const parts = settings.readString(KEY).split(",")
        if (parts.length < 9 || parseInt(parts[0]) != VERSION) return
        id = parseInt(parts[1])
        body = Math.clamp(0, 3, parseInt(parts[2]))
        colour = Math.clamp(0, 7, parseInt(parts[3]))
        hat = Math.clamp(0, 3, parseInt(parts[4]))
        musicOn = parseInt(parts[5])
        games = parseInt(parts[6])
        bestStars = parseInt(parts[7])
        name = parts[8]
        firstRun = false
    }

    export function wipe() {
        settings.remove(KEY)
        load()
    }
}
