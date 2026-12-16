// ============================================================
//  SQUAD QUEST - radio networking
//
//  Every packet is a radio buffer of at most 19 bytes:
//     [0] MAGIC   [1] type   [2] room   [3...] data
//
//  The HOST owns the room: the roster (who is in which slot),
//  the round, the clock, gems / pads / chest and all scores.
//  Every unit (host included) owns only its own position and
//  broadcasts it 10 times a second, so all screens show
//  everybody moving live.
// ============================================================

namespace net {
    export const MAGIC = 0xA7
    export const GROUP = 83

    const T_ANN = 1      // host: "my room is open"            1 per second
    const T_JOIN = 2     // player -> host: "let me in"         until accepted
    const T_ROSTER = 3   // host: one slot of the roster         4 per second
    const T_LEAVE = 4    // player -> host: "I'm leaving"
    const T_POS = 5      // everybody: my position              10 per second
    const T_STATE = 6    // host: phase, clock, scores           ~7 per second
    const T_OBJ = 7      // host: gems / pads / chest            5-10 per second
    const T_STATS = 8    // host: one player's statistics        ~3 per second
    const T_CLOSE = 9    // host: "room closed"

    export const NONE = 0
    export const HOST = 1
    export const CLIENT = 2
    export const JOINING = 3

    export const P_LOBBY = 0
    export const P_INTRO = 1
    export const P_PLAY = 2
    export const P_RESULT = 3
    export const P_FINAL = 4

    export const MAX = 4
    export const AWAY_MS = 4000      // silent this long = "away"
    export const DROP_MS = 9000      // silent this long in the lobby = removed
    export const LOST_HOST_MS = 6000 // client gives up after this

    export let role = NONE
    export let room = 0
    export let mySlot = -1
    export let hostLast = 0
    export let kicked = ""           // reason we were thrown back to the menu
    export let heard = 0             // Squad Quest packets received (radio check)

    // ---------------- the roster (4 slots) ----------------
    export let used: boolean[] = [false, false, false, false]
    export let ids: number[] = [0, 0, 0, 0]
    export let names: string[] = ["", "", "", ""]
    export let bodies: number[] = [0, 0, 0, 0]
    export let cols: number[] = [0, 0, 0, 0]
    export let hats: number[] = [0, 0, 0, 0]
    export let last: number[] = [0, 0, 0, 0]
    export let looks: Image[][] = [null, null, null, null]
    export let tags: Image[] = [null, null, null, null]
    export let rosterVer = 0

    // positions: t = last reported, d = drawn (smoothed)
    export let tx: number[] = [0, 0, 0, 0]
    export let ty: number[] = [0, 0, 0, 0]
    export let dxs: number[] = [0, 0, 0, 0]
    export let dys: number[] = [0, 0, 0, 0]
    export let face: number[] = [0, 0, 0, 0]     // 0 right, 1 left
    export let walking: number[] = [0, 0, 0, 0]
    export let fresh: boolean[] = [false, false, false, false]

    // statistics
    export let score: number[] = [0, 0, 0, 0]
    export let gems: number[] = [0, 0, 0, 0]
    export let pads: number[] = [0, 0, 0, 0]
    export let pushes: number[] = [0, 0, 0, 0]

    // ---------------- shared game state ----------------
    export let phase = P_LOBBY
    export let round = 0             // 0 gem rush, 1 pad party, 2 chest push
    export let playlist = 0          // 0 = all three rounds, 1..3 = one round
    export let timeLeft = 0
    export let progress = 0
    export let target = 0
    export let stars = 0             // 2 bits per round
    export let stateVer = 0

    export let gx: number[] = [0, 0, 0, 0]
    export let gy: number[] = [0, 0, 0, 0]
    export let gk: number[] = [0, 0, 0, 0]       // 0 none, 1 gem, 2 gold gem
    export let padX: number[] = [0, 0, 0, 0]
    export let padY: number[] = [0, 0, 0, 0]
    export let litMask = 0
    export let padFlash = 0          // >0 while the pads glow after a success
    export let chestX = 0
    export let chestY = 0
    export let goalX = 0
    export let goalY = 0
    export let pushMask = 0
    export let chestDX = 0           // drawn chest position (smoothed)
    export let chestDY = 0

    // ---------------- rooms heard while scanning ----------------
    export let roomIds: number[] = []
    export let roomNames: string[] = []
    export let roomCount: number[] = []
    export let roomPhase: number[] = []
    export let roomSeen: number[] = []

    // ---------------- my own position ----------------
    export let myX = 80
    export let myY = 70
    export let myFace = 0
    export let myWalk = 0

    let sendState = false
    let sendObj = false
    let tickN = 0
    let rosterCursor = 0
    let statsCursor = 0
    let joinStart = 0

    // ============================================================
    //  helpers
    // ============================================================
    function pkt(type: number): Buffer {
        const b = control.createBuffer(19)
        b[0] = MAGIC
        b[1] = type
        b[2] = room
        return b
    }
    function putName(b: Buffer, off: number, s: string) {
        for (let i = 0; i < 6; i++) b[off + i] = i < s.length ? s.charCodeAt(i) : 0
    }
    function getName(b: Buffer, off: number): string {
        let s = ""
        for (let i = 0; i < 6; i++) {
            const c = b[off + i]
            if (c >= 32 && c < 127) s += String.fromCharCode(c)
        }
        return s
    }
    function cap(v: number): number {
        return v > 255 ? 255 : v < 0 ? 0 : v
    }

    export function slotCount(): number {
        let n = 0
        for (let i = 0; i < MAX; i++) if (used[i]) n++
        return n
    }

    export function isActive(i: number): boolean {
        if (!used[i]) return false
        if (i == mySlot) return true
        return game.runtime() - last[i] < AWAY_MS
    }

    export function activeCount(): number {
        let n = 0
        for (let i = 0; i < MAX; i++) if (isActive(i)) n++
        return n
    }

    // rebuild a slot's pictures after its look changed
    function makeLook(i: number) {
        looks[i] = art.player(bodies[i], prof.COLOURS[cols[i]], hats[i])
        const w = names[i].length * 6 + 1
        const tg = image.create(Math.max(w, 2), 7)
        tg.print(names[i], 1, 1, art.BLACK, image.font5)
        tg.print(names[i], 0, 0, i == mySlot ? art.YELLOW : art.WHITE, image.font5)
        tags[i] = tg
        rosterVer++
    }

    function setSlot(i: number, id: number, nm: string, bd: number, cl: number, ht: number) {
        const changed = !used[i] || ids[i] != id || names[i] != nm || bodies[i] != bd || cols[i] != cl || hats[i] != ht
        const isNew = !used[i] || ids[i] != id
        used[i] = true
        ids[i] = id
        names[i] = nm
        bodies[i] = Math.clamp(0, 3, bd)
        cols[i] = Math.clamp(0, 7, cl)
        hats[i] = Math.clamp(0, 3, ht)
        if (isNew) {
            const sx = startX(i)
            tx[i] = sx
            ty[i] = 80
            dxs[i] = sx
            dys[i] = 80
            fresh[i] = false
            last[i] = game.runtime()
        }
        if (changed) makeLook(i)
    }

    export function startX(i: number): number {
        return 26 + i * 36
    }

    function clearSlot(i: number) {
        if (!used[i]) return
        used[i] = false
        ids[i] = 0
        looks[i] = null
        tags[i] = null
        rosterVer++
    }

    export function resetStats() {
        for (let i = 0; i < MAX; i++) {
            score[i] = 0
            gems[i] = 0
            pads[i] = 0
            pushes[i] = 0
        }
        stars = 0
    }

    function resetRoom() {
        for (let i = 0; i < MAX; i++) {
            used[i] = false
            ids[i] = 0
            looks[i] = null
            tags[i] = null
        }
        resetStats()
        mySlot = -1
        phase = P_LOBBY
        progress = 0
        target = 0
        timeLeft = 0
        for (let i = 0; i < 4; i++) gk[i] = 0
        litMask = 0
        pushMask = 0
        rosterVer++
        stateVer++
    }

    export function placeMe() {
        myX = startX(mySlot < 0 ? 0 : mySlot)
        myY = 80
        myFace = 0
    }

    // ============================================================
    //  starting / joining / leaving
    // ============================================================
    export function hostRoom() {
        resetRoom()
        role = HOST
        room = (prof.id & 0xFF) | 1
        mySlot = 0
        setSlot(0, prof.id, prof.name, prof.body, prof.colour, prof.hat)
        makeLook(0)
        placeMe()
        sendState = true
    }

    export function startScan() {
        role = NONE
        room = 0
        roomIds = []
        roomNames = []
        roomCount = []
        roomPhase = []
        roomSeen = []
    }

    // rooms heard in the last 3 seconds
    export function freshRooms(): number[] {
        const now = game.runtime()
        const out: number[] = []
        for (let i = 0; i < roomIds.length; i++) if (now - roomSeen[i] < 3000) out.push(i)
        return out
    }

    export function joinRoom(r: number) {
        resetRoom()
        room = r
        role = JOINING
        joinStart = game.runtime()
        hostLast = game.runtime()
    }

    export function joinWaitMs(): number {
        return game.runtime() - joinStart
    }

    export function leave() {
        if (role == HOST) {
            for (let k = 0; k < 3; k++) radio.sendBuffer(pkt(T_CLOSE))
        } else if (role == CLIENT || role == JOINING) {
            const b = pkt(T_LEAVE)
            b[3] = prof.id & 0xFF
            b[4] = prof.id >> 8
            for (let k = 0; k < 3; k++) radio.sendBuffer(b)
        }
        role = NONE
        resetRoom()
    }

    // host: anything changed that everybody must see right away
    export function stateChanged() {
        sendState = true
        stateVer++
    }
    export function objChanged() {
        sendObj = true
    }

    // ============================================================
    //  receiving
    // ============================================================
    function onPacket(b: Buffer) {
        if (b.length < 3 || b[0] != MAGIC) return
        heard++
        const t = b[1]
        const now = game.runtime()

        if (t == T_ANN) {
            const hid = b[3] | (b[4] << 8)
            if (hid == prof.id) return
            if (role == NONE) {
                let k = roomIds.indexOf(b[2])
                if (k < 0) {
                    roomIds.push(b[2])
                    roomNames.push("")
                    roomCount.push(0)
                    roomPhase.push(0)
                    roomSeen.push(0)
                    k = roomIds.length - 1
                }
                roomNames[k] = getName(b, 7)
                roomCount[k] = b[5]
                roomPhase[k] = b[6]
                roomSeen[k] = now
            }
            if ((role == CLIENT || role == JOINING) && b[2] == room) hostLast = now
            return
        }

        if (role == NONE || b[2] != room) return

        if (role == HOST) {
            if (t == T_JOIN) hostOnJoin(b, now)
            else if (t == T_POS) {
                const s = b[3]
                if (s > 0 && s < MAX && used[s] && ids[s] == (b[7] | (b[8] << 8))) readPos(s, b, now)
            } else if (t == T_LEAVE) {
                const id = b[3] | (b[4] << 8)
                for (let i = 1; i < MAX; i++)
                    if (used[i] && ids[i] == id) {
                        if (phase == P_LOBBY) clearSlot(i)
                        else last[i] = 0
                        sfx.left()
                    }
            }
            return
        }

        // ---- client / joining ----
        if ((t != T_POS && t != T_JOIN && t != T_LEAVE) || (t == T_POS && b[3] == 0)) hostLast = now
        switch (t) {
            case T_ROSTER: {
                const s = b[3]
                if (s >= MAX) return
                const id = b[4] | (b[5] << 8)
                if (b[9] & 1) {
                    if (id == prof.id && mySlot != s) {
                        // we are in!
                        mySlot = s
                        role = CLIENT
                        placeMe()
                        sfx.joined()
                    }
                    if (s == mySlot && id != prof.id) {
                        kicked = "Your place was taken"
                        role = NONE
                        resetRoom()
                        return
                    }
                    setSlot(s, id, getName(b, 10), b[6], b[7], b[8])
                } else {
                    if (s == mySlot && role == CLIENT) {
                        kicked = "Removed from the room"
                        role = NONE
                        resetRoom()
                        return
                    }
                    clearSlot(s)
                }
                break
            }
            case T_POS: {
                const s = b[3]
                if (s < MAX && s != mySlot && used[s] && ids[s] == (b[7] | (b[8] << 8))) readPos(s, b, now)
                break
            }
            case T_STATE: {
                if (role != CLIENT) return
                const oldPhase = phase
                const oldRound = round
                phase = b[3]
                round = b[4]
                playlist = b[5]
                timeLeft = b[6]
                progress = b[7]
                target = b[8]
                for (let i = 0; i < MAX; i++) score[i] = b[9 + i]
                stars = b[13]
                if (phase != oldPhase || round != oldRound) stateVer++
                break
            }
            case T_OBJ: {
                if (role != CLIENT) return
                const k = b[3]
                if (k == 0) {
                    for (let i = 0; i < 4; i++) {
                        gx[i] = b[4 + i * 3]
                        gy[i] = b[5 + i * 3]
                        gk[i] = b[6 + i * 3]
                    }
                } else if (k == 1) {
                    for (let i = 0; i < 4; i++) {
                        padX[i] = b[4 + i * 2]
                        padY[i] = b[5 + i * 2]
                    }
                    litMask = b[12]
                    padFlash = b[13]
                } else if (k == 2) {
                    const jump = Math.abs(chestX - b[4]) + Math.abs(chestY - b[5]) > 30
                    chestX = b[4]
                    chestY = b[5]
                    goalX = b[6]
                    goalY = b[7]
                    pushMask = b[8]
                    if (jump) {
                        chestDX = chestX
                        chestDY = chestY
                    }
                }
                break
            }
            case T_STATS: {
                const s = b[3]
                if (s < MAX) {
                    gems[s] = b[4]
                    pads[s] = b[5]
                    pushes[s] = b[6]
                }
                break
            }
            case T_CLOSE:
                kicked = "Host closed the room"
                role = NONE
                resetRoom()
                break
        }
    }

    function readPos(s: number, b: Buffer, now: number) {
        tx[s] = b[4]
        ty[s] = b[5]
        face[s] = b[6] & 1
        walking[s] = (b[6] >> 1) & 1
        last[s] = now
        if (!fresh[s]) {
            // first report: jump straight there
            dxs[s] = tx[s]
            dys[s] = ty[s]
            fresh[s] = true
        }
    }

    function hostOnJoin(b: Buffer, now: number) {
        const id = b[3] | (b[4] << 8)
        const nm = getName(b, 8)
        // already in the room? (re-join after a hiccup)
        for (let i = 1; i < MAX; i++)
            if (used[i] && ids[i] == id) {
                setSlot(i, id, nm, b[5], b[6], b[7])
                last[i] = now
                sendRoster(i)
                return
            }
        if (phase != P_LOBBY) return          // no new players mid-game
        for (let i = 1; i < MAX; i++)
            if (!used[i]) {
                setSlot(i, id, nm, b[5], b[6], b[7])
                last[i] = now
                sendRoster(i)
                sfx.joined()
                return
            }
    }

    // ============================================================
    //  sending
    // ============================================================
    function sendRoster(i: number) {
        const b = pkt(T_ROSTER)
        b[3] = i
        b[4] = ids[i] & 0xFF
        b[5] = ids[i] >> 8
        b[6] = bodies[i]
        b[7] = cols[i]
        b[8] = hats[i]
        b[9] = used[i] ? 1 : 0
        putName(b, 10, names[i])
        radio.sendBuffer(b)
    }

    function sendPos() {
        const b = pkt(T_POS)
        b[3] = mySlot
        b[4] = cap(myX)
        b[5] = cap(myY)
        b[6] = myFace | (myWalk << 1)
        b[7] = prof.id & 0xFF
        b[8] = prof.id >> 8
        radio.sendBuffer(b)
    }

    function sendStateNow() {
        const b = pkt(T_STATE)
        b[3] = phase
        b[4] = round
        b[5] = playlist
        b[6] = cap(timeLeft)
        b[7] = cap(progress)
        b[8] = cap(target)
        for (let i = 0; i < MAX; i++) b[9 + i] = cap(score[i])
        b[13] = stars
        radio.sendBuffer(b)
    }

    function sendObjNow() {
        const b = pkt(T_OBJ)
        if (round == 0) {
            b[3] = 0
            for (let i = 0; i < 4; i++) {
                b[4 + i * 3] = gx[i]
                b[5 + i * 3] = gy[i]
                b[6 + i * 3] = gk[i]
            }
        } else if (round == 1) {
            b[3] = 1
            for (let i = 0; i < 4; i++) {
                b[4 + i * 2] = padX[i]
                b[5 + i * 2] = padY[i]
            }
            b[12] = litMask
            b[13] = padFlash > 0 ? 1 : 0
        } else {
            b[3] = 2
            b[4] = cap(chestX)
            b[5] = cap(chestY)
            b[6] = goalX
            b[7] = goalY
            b[8] = pushMask
        }
        radio.sendBuffer(b)
    }

    function sendStats(i: number) {
        const b = pkt(T_STATS)
        b[3] = i
        b[4] = cap(gems[i])
        b[5] = cap(pads[i])
        b[6] = cap(pushes[i])
        radio.sendBuffer(b)
    }

    function sendAnn() {
        const b = pkt(T_ANN)
        b[3] = prof.id & 0xFF
        b[4] = prof.id >> 8
        b[5] = slotCount()
        b[6] = phase == P_LOBBY ? 0 : 1
        putName(b, 7, prof.name)
        radio.sendBuffer(b)
    }

    function sendJoin() {
        const b = pkt(T_JOIN)
        b[3] = prof.id & 0xFF
        b[4] = prof.id >> 8
        b[5] = prof.body
        b[6] = prof.colour
        b[7] = prof.hat
        putName(b, 8, prof.name)
        radio.sendBuffer(b)
    }

    // runs in its own fiber, every 50 ms
    function netLoop() {
        while (true) {
            pause(50)
            tickN++
            const t = tickN
            if (role == HOST) {
                if (t % 2 == 0) sendPos()
                if (sendState || t % 3 == 1) {
                    sendState = false
                    sendStateNow()
                }
                const objEvery = phase == P_LOBBY ? 0 : round == 2 ? 2 : 4
                if (objEvery > 0 && (sendObj || t % objEvery == 3 % objEvery)) {
                    sendObj = false
                    sendObjNow()
                }
                if (t % 5 == 2) {
                    rosterCursor = (rosterCursor + 1) % MAX
                    sendRoster(rosterCursor)
                }
                if (t % 7 == 4) {
                    statsCursor = (statsCursor + 1) % MAX
                    if (used[statsCursor]) sendStats(statsCursor)
                }
                if (t % 20 == 9) sendAnn()
            } else if (role == CLIENT) {
                if (t % 2 == 0) sendPos()
                // keep telling the host who we are, now and then, in case
                // our roster entry was lost (cheap and self-healing)
                if (t % 40 == 13) sendJoin()
            } else if (role == JOINING) {
                if (t % 8 == 0) sendJoin()
            }
        }
    }

    // ============================================================
    //  per-frame housekeeping (called from the game loop)
    // ============================================================
    export function update() {
        const now = game.runtime()
        // smooth everybody else's drawn position towards the reported one
        for (let i = 0; i < MAX; i++) {
            if (!used[i]) continue
            if (i == mySlot) {
                dxs[i] = myX
                dys[i] = myY
                tx[i] = myX
                ty[i] = myY
                face[i] = myFace
                walking[i] = myWalk
                continue
            }
            dxs[i] = approach(dxs[i], tx[i])
            dys[i] = approach(dys[i], ty[i])
        }
        if (role == CLIENT) {
            chestDX = approach(chestDX, chestX)
            chestDY = approach(chestDY, chestY)
            if (now - hostLast > LOST_HOST_MS) {
                kicked = "Lost the host's signal"
                role = NONE
                resetRoom()
            }
        } else if (role == HOST) {
            chestDX = chestX
            chestDY = chestY
            if (phase == P_LOBBY)
                for (let i = 1; i < MAX; i++)
                    if (used[i] && now - last[i] > DROP_MS) {
                        clearSlot(i)
                        sfx.left()
                    }
        } else if (role == JOINING) {
            if (now - joinStart > 6000) {
                kicked = "No answer from room"
                role = NONE
                resetRoom()
            }
        }
    }

    function approach(d: number, t: number): number {
        const diff = t - d
        if (diff > -2 && diff < 2) return t
        if (diff > 40 || diff < -40) return t
        let step = Math.idiv(diff * 3, 8)
        if (step == 0) step = diff > 0 ? 1 : -1
        return d + step
    }

    export function init() {
        radio.setGroup(GROUP)
        radio.setTransmitPower(7)
        radio.onReceivedBuffer(onPacket)
        control.runInParallel(netLoop)
    }
}
