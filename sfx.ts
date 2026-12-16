// ============================================================
//  SQUAD QUEST - sounds and music (all original)
// ============================================================

namespace sfx {
    function fx(wave: WaveShape, f0: number, f1: number, vol0: number, vol1: number, ms: number): music.SoundEffect {
        return music.createSoundEffect(wave, f0, f1, vol0, vol1, ms, SoundExpressionEffect.None, InterpolationCurve.Linear)
    }
    function bg(s: music.SoundEffect) {
        music.play(s, music.PlaybackMode.InBackground)
    }

    // ---------- note queue for multi-note effects ----------
    let queue: number[] = []
    let queueRunning = false

    function runQueue() {
        while (queue.length >= 5) {
            const w = queue.removeAt(0)
            const f0 = queue.removeAt(0)
            const f1 = queue.removeAt(0)
            const v = queue.removeAt(0)
            const ms = queue.removeAt(0)
            if (f0 <= 0) pause(ms)
            else music.play(fx(w, f0, f1, v, 0, ms), music.PlaybackMode.UntilDone)
        }
        queueRunning = false
    }
    function note(w: number, f0: number, f1: number, v: number, ms: number) {
        queue.push(w)
        queue.push(f0)
        queue.push(f1)
        queue.push(v)
        queue.push(ms)
    }
    function go() {
        if (!queueRunning) {
            queueRunning = true
            control.runInParallel(runQueue)
        }
    }
    function start() {
        queue = []
    }

    const TRI = WaveShape.Triangle
    const SQR = WaveShape.Square
    const SIN = WaveShape.Sine
    const NOI = WaveShape.Noise

    // ---------- interface ----------
    export function move() { bg(fx(TRI, 1400, 1500, 120, 0, 35)) }
    export function select() {
        start()
        note(SQR, 988, 988, 110, 45)
        note(SQR, 1480, 1480, 110, 70)
        go()
    }
    export function back() { bg(fx(TRI, 900, 600, 140, 0, 90)) }
    export function denied() { bg(fx(SQR, 300, 250, 120, 0, 160)) }
    export function joined() {
        start()
        note(SQR, 784, 784, 120, 70)
        note(SQR, 1047, 1047, 120, 70)
        note(SQR, 1568, 1568, 120, 120)
        go()
    }
    export function left() {
        start()
        note(SQR, 1047, 1047, 110, 70)
        note(SQR, 659, 659, 110, 120)
        go()
    }

    // ---------- playing ----------
    export function gem() {
        start()
        note(SQR, 1568, 1568, 100, 40)
        note(SQR, 2349, 2349, 100, 70)
        go()
    }
    export function bigGem() {
        start()
        note(SIN, 1047, 1047, 200, 60)
        note(SIN, 1568, 1568, 200, 60)
        note(SIN, 2093, 2093, 200, 60)
        note(SIN, 3136, 3136, 180, 160)
        go()
    }
    export function pad() { bg(fx(SIN, 600, 900, 120, 0, 80)) }
    export function teamWin() {
        start()
        note(SQR, 1047, 1047, 150, 90)
        note(SQR, 1319, 1319, 150, 90)
        note(SQR, 1568, 1568, 170, 200)
        go()
    }
    export function push() { bg(fx(NOI, 220, 160, 50, 0, 60)) }
    export function tick() { bg(fx(SQR, 1800, 1800, 90, 0, 30)) }
    export function go321(last: boolean) {
        if (last) bg(fx(SQR, 1568, 1568, 170, 0, 300))
        else bg(fx(SQR, 784, 784, 150, 0, 120))
    }
    export function whistle() {
        start()
        note(SIN, 2600, 2600, 200, 150)
        note(SIN, 2000, 2000, 200, 300)
        go()
    }
    export function star() {
        start()
        note(SIN, 1568, 1568, 220, 80)
        note(SIN, 2093, 2093, 220, 80)
        note(SIN, 2637, 2637, 200, 200)
        go()
    }
    export function fanfare() {
        start()
        note(SQR, 1047, 1047, 150, 110)
        note(SQR, 1319, 1319, 150, 110)
        note(SQR, 1568, 1568, 150, 110)
        note(SQR, 2093, 2093, 170, 400)
        go()
    }

    // ---------- music ----------
    const C5 = 523, D5 = 587, E5 = 659, F5 = 698, G5 = 784, A5 = 880, B5 = 988
    const C6 = 1047, D6 = 1175, E6 = 1319, G4 = 392, A4 = 440, B4 = 494, F4 = 349

    // 1: menu / lobby - friendly march
    const LOBBY = [
        C5, 240, G4, 240, C5, 240, E5, 240, D5, 480, G4, 480,
        D5, 240, B4, 240, D5, 240, F5, 240, E5, 480, C5, 480,
        A4, 240, C5, 240, F5, 240, A5, 240, G5, 240, E5, 240, C5, 240, E5, 240,
        D5, 240, G4, 240, B4, 240, D5, 240, C5, 720, 0, 240
    ]
    // 2: playing - quick and busy
    const PLAY = [
        E5, 130, G5, 130, C6, 130, G5, 130, E5, 130, G5, 130, C6, 260,
        F5, 130, A5, 130, C6, 130, A5, 130, F5, 130, A5, 130, D6, 260,
        G5, 130, B5, 130, D6, 130, B5, 130, G5, 130, B5, 130, E6, 260,
        C6, 130, G5, 130, E5, 130, G5, 130, C6, 390, 0, 130
    ]
    // 3: scoreboard - proud
    const PODIUM = [
        C5, 300, E5, 300, G5, 300, C6, 600, B5, 300, A5, 300, G5, 600,
        F5, 300, A5, 300, C6, 300, D6, 600, C6, 300, B5, 300, C6, 900, 0, 300
    ]
    const SONGS: number[][] = [[], LOBBY, PLAY, PODIUM]
    export const SONG_LOBBY = 1
    export const SONG_PLAY = 2
    export const SONG_PODIUM = 3

    let current = 0
    let wanted = 0

    export function play(song: number) {
        wanted = song
    }

    function musicLoop() {
        let i = 0
        while (true) {
            if (wanted != current) {
                current = wanted
                i = 0
            }
            const s = SONGS[current]
            if (current == 0 || prof.musicOn == 0 || s.length == 0) {
                pause(100)
                continue
            }
            const f = s[i]
            const ms = s[i + 1]
            if (f > 0) bg(fx(TRI, f, f, 150, 50, ms))
            pause(ms)
            i += 2
            if (i >= s.length) i = 0
        }
    }

    export function init() {
        control.runInParallel(musicLoop)
    }
}
