// ============================================================
//  SQUAD QUEST - the arena: moving, rounds, drawing
//
//  Three team rounds (60 seconds each):
//   GEM RUSH   - collect gems. GOLD gems only count when two
//                friends stand on them together.
//   PAD PARTY  - glowing pads appear, one per player. The team
//                scores when EVERY glowing pad has someone on it.
//   CHEST PUSH - the chest only moves when two friends push it.
//                Push it onto the flag!
// ============================================================

namespace play {
    export const TOP = 12
    export const ROUND_NAMES = ["GEM RUSH", "PAD PARTY", "CHEST PUSH"]
    export const ROUND_TIME = 60
    const INTRO_MS = 6000
    const RESULT_MS = 6000
    const SPEED = 52                  // pixels per second
    const X0 = 6
    const X1 = 154
    const Y0 = TOP + 24
    const Y1 = 118

    const HELP = [
        ["Grab the blue gems!", "GOLD gems need 2 friends", "standing on them at once."],
        ["Yellow pads light up.", "The team scores when ALL", "lit pads have someone!"],
        ["Push the chest onto the", "flag. It only moves when", "2 friends push together!"]
    ]

    // ---------------- local player ----------------
    let fx = 80
    let fy = 80
    let walkT = 0
    export let frozen = false        // a pop-up is open

    // ---------------- host bookkeeping ----------------
    let phaseT = 0
    let secAcc = 0
    let doneT = 0
    let cx = 80
    let cy = 70

    // ---------------- feedback (all units) ----------------
    let seenScore = 0
    let seenProgress = 0
    let seenPhase = -1
    let seenRound = -1
    let seenTime = 0
    let popText = ""
    let popT = 0
    let animMs = 0

    // ============================================================
    //  backgrounds (made once per round, then just copied)
    // ============================================================
    let bg: Image = null
    let bgKind = -1

    function background(kind: number): Image {
        if (bg && bgKind == kind) return bg
        bgKind = kind
        const im = image.create(160, 120)
        const ground = kind == 2 ? art.LTGREY : kind == 3 ? art.YELLOW : art.GREEN
        const dark = kind == 2 ? art.GREY : kind == 3 ? art.ORANGE : art.DKGREEN
        im.fill(ground)
        if (kind == 2) {
            // stone tiles
            for (let y = TOP; y < 120; y += 12) im.drawLine(0, y, 159, y, dark)
            for (let y = TOP; y < 120; y += 12)
                for (let x = ((y / 12) & 1) * 8; x < 160; x += 16) im.drawLine(x, y, x, y + 11, dark)
        } else {
            for (let i = 0; i < 70; i++) {
                const x = Math.randomRange(0, 157)
                const y = Math.randomRange(TOP + 4, 117)
                im.setPixel(x, y, dark)
                im.setPixel(x + 2, y, dark)
                im.setPixel(x + 1, y - 1, dark)
            }
            if (kind != 3)
                for (let i = 0; i < 10; i++)
                    im.drawTransparentImage(art.flower, Math.randomRange(2, 154), Math.randomRange(TOP + 6, 114))
        }
        // hedge along the top
        im.fillRect(0, TOP, 160, 6, art.DKGREEN)
        for (let x = 0; x < 160; x += 6) im.fillCircle(x + 3, TOP + 5, 3, art.DKGREEN)
        bg = im
        return im
    }

    // ============================================================
    //  local movement (every unit moves only itself)
    // ============================================================
    export function placeMe() {
        net.placeMe()
        fx = net.myX
        fy = net.myY
    }

    function moveMe(dt: number) {
        let mx = 0
        let my = 0
        if (!frozen && net.phase != net.P_FINAL) {
            if (controller.left.isPressed()) mx--
            if (controller.right.isPressed()) mx++
            if (controller.up.isPressed()) my--
            if (controller.down.isPressed()) my++
        }
        let sp = SPEED * dt
        if (mx != 0 && my != 0) sp *= 0.72
        fx = Math.clamp(X0, X1, fx + mx * sp)
        fy = Math.clamp(Y0, net.phase == net.P_LOBBY ? Y1 - 10 : Y1, fy + my * sp)
        if (mx < 0) net.myFace = 1
        else if (mx > 0) net.myFace = 0
        const moving = mx != 0 || my != 0
        net.myWalk = moving ? 1 : 0
        if (moving) walkT += dt
        net.myX = Math.round(fx)
        net.myY = Math.round(fy)
    }

    // ============================================================
    //  HOST: running the game
    // ============================================================
    export function hostStart(pl: number) {
        net.playlist = pl
        net.resetStats()
        net.round = pl == 0 ? 0 : pl - 1
        beginIntro()
    }

    function beginIntro() {
        net.phase = net.P_INTRO
        phaseT = 0
        doneT = 0
        net.progress = 0
        net.timeLeft = ROUND_TIME
        const n = Math.max(1, net.activeCount())
        if (net.round == 0) {
            net.target = 18 * n
            for (let g = 0; g < 4; g++) newGem(g, n)
        } else if (net.round == 1) {
            net.target = 8
            newPads()
        } else {
            net.target = n >= 2 ? 4 : 3
            newChest()
        }
        net.stateChanged()
        net.objChanged()
    }

    function px(i: number): number { return net.tx[i] }
    function py(i: number): number { return net.ty[i] }

    // ---------- gem rush ----------
    function newGem(g: number, n: number) {
        let gold = false
        if (n >= 2 && Math.percentChance(22)) {
            gold = true
            for (let k = 0; k < 4; k++) if (k != g && net.gk[k] == 2) gold = false
        }
        net.gx[g] = Math.randomRange(14, 146)
        net.gy[g] = Math.randomRange(TOP + 14, 110)
        net.gk[g] = gold ? 2 : 1
    }

    function hostGems() {
        const n = net.activeCount()
        for (let g = 0; g < 4; g++) {
            const k = net.gk[g]
            if (k == 0) continue
            const r = k == 2 ? 11 : 8
            let count = 0
            let mask = 0
            for (let i = 0; i < net.MAX; i++) {
                if (!net.isActive(i)) continue
                if (Math.abs(px(i) - net.gx[g]) <= r && Math.abs(py(i) - 6 - net.gy[g]) <= r) {
                    count++
                    mask |= 1 << i
                }
            }
            if (count == 0) continue
            if (k == 1) {
                // first one in the list wins the plain gem
                for (let i = 0; i < net.MAX; i++)
                    if (mask & (1 << i)) {
                        net.score[i]++
                        net.gems[i]++
                        break
                    }
                net.progress++
            } else {
                if (count < Math.min(2, n)) continue
                for (let i = 0; i < net.MAX; i++)
                    if (mask & (1 << i)) {
                        net.score[i] += 3
                        net.gems[i]++
                    }
                net.progress += 3
            }
            newGem(g, n)
            net.objChanged()
            net.stateChanged()
        }
    }

    // ---------- pad party ----------
    let padCool = 0
    function newPads() {
        const qx = [40, 120, 40, 120]
        const qy = [TOP + 30, TOP + 30, TOP + 78, TOP + 78]
        // shuffle the quarters so the glowing ones move around
        const order = [0, 1, 2, 3]
        for (let i = 3; i > 0; i--) {
            const j = Math.randomRange(0, i)
            const tmp = order[i]
            order[i] = order[j]
            order[j] = tmp
        }
        for (let p = 0; p < 4; p++) {
            net.padX[p] = qx[order[p]] + Math.randomRange(-18, 18)
            net.padY[p] = qy[order[p]] + Math.randomRange(-8, 10)
        }
        const n = Math.clamp(1, 4, net.activeCount())
        net.litMask = (1 << n) - 1
        net.padFlash = 0
        net.objChanged()
    }

    function onPad(i: number, p: number): boolean {
        return Math.abs(px(i) - net.padX[p]) <= 11 && Math.abs(py(i) - 2 - net.padY[p]) <= 8
    }

    function hostPads(dtMs: number) {
        if (padCool > 0) {
            padCool -= dtMs
            if (padCool <= 0) newPads()
            return
        }
        // re-light if somebody wandered off (or came back)
        const n = Math.clamp(1, 4, net.activeCount())
        if (net.litMask != (1 << n) - 1) {
            net.litMask = (1 << n) - 1
            net.objChanged()
        }
        for (let p = 0; p < 4; p++) {
            if (!(net.litMask & (1 << p))) continue
            let someone = false
            for (let i = 0; i < net.MAX; i++) if (net.isActive(i) && onPad(i, p)) someone = true
            if (!someone) return
        }
        // everybody made it!
        for (let i = 0; i < net.MAX; i++) {
            if (!net.isActive(i)) continue
            for (let p = 0; p < 4; p++)
                if ((net.litMask & (1 << p)) && onPad(i, p)) {
                    net.score[i] += 2
                    net.pads[i]++
                    break
                }
        }
        net.progress++
        net.padFlash = 1
        padCool = 900
        net.objChanged()
        net.stateChanged()
    }

    // ---------- chest push ----------
    function newChest() {
        const left = Math.percentChance(50)
        net.goalX = left ? 22 : 138
        net.goalY = Math.randomRange(TOP + 26, 100)
        cx = left ? Math.randomRange(96, 120) : Math.randomRange(40, 64)
        cy = Math.randomRange(TOP + 28, 100)
        net.chestX = Math.round(cx)
        net.chestY = Math.round(cy)
        net.pushMask = 0
        net.objChanged()
    }

    function hostChest(dt: number) {
        const n = Math.max(1, net.activeCount())
        let count = 0
        let mask = 0
        let vx = 0
        let vy = 0
        for (let i = 0; i < net.MAX; i++) {
            if (!net.isActive(i)) continue
            const ddx = cx - px(i)
            const ddy = cy - (py(i) - 4)
            if (Math.abs(ddx) <= 13 && Math.abs(ddy) <= 12) {
                count++
                mask |= 1 << i
                const d = Math.max(1, Math.sqrt(ddx * ddx + ddy * ddy))
                vx += ddx / d
                vy += ddy / d
            }
        }
        if (mask != net.pushMask) {
            net.pushMask = mask
            net.objChanged()
        }
        if (count >= Math.min(2, n)) {
            const d = Math.sqrt(vx * vx + vy * vy)
            if (d > 0.3) {
                cx = Math.clamp(12, 148, cx + vx / d * 24 * dt)
                cy = Math.clamp(TOP + 20, 112, cy + vy / d * 24 * dt)
                net.chestX = Math.round(cx)
                net.chestY = Math.round(cy)
            }
        }
        if (Math.abs(cx - net.goalX) <= 7 && Math.abs(cy - net.goalY) <= 6) {
            for (let i = 0; i < net.MAX; i++) {
                if (!net.used[i]) continue
                if (mask & (1 << i)) {
                    net.score[i] += 3
                    net.pushes[i]++
                } else if (net.isActive(i)) net.score[i] += 1
            }
            net.progress++
            newChest()
            net.stateChanged()
        }
    }

    function starsFor(): number {
        const p = net.progress
        const t = Math.max(1, net.target)
        if (p >= t) return 3
        if (p * 3 >= t * 2) return 2
        if (p * 3 >= t) return 1
        return 0
    }

    export function roundStars(r: number): number {
        return (net.stars >> (r * 2)) & 3
    }

    export function totalStars(): number {
        return roundStars(0) + roundStars(1) + roundStars(2)
    }

    function hostUpdate(dt: number) {
        const dtMs = dt * 1000
        phaseT += dtMs
        switch (net.phase) {
            case net.P_INTRO:
                if (phaseT >= INTRO_MS) {
                    net.phase = net.P_PLAY
                    phaseT = 0
                    secAcc = 0
                    net.stateChanged()
                }
                break
            case net.P_PLAY:
                secAcc += dtMs
                while (secAcc >= 1000) {
                    secAcc -= 1000
                    if (net.timeLeft > 0) net.timeLeft--
                    net.stateChanged()
                }
                if (net.round == 0) hostGems()
                else if (net.round == 1) hostPads(dtMs)
                else hostChest(dt)
                if (net.progress >= net.target) doneT += dtMs
                if (net.timeLeft <= 0 || doneT > 1500) {
                    net.stars |= starsFor() << (net.round * 2)
                    net.phase = net.P_RESULT
                    phaseT = 0
                    net.stateChanged()
                }
                break
            case net.P_RESULT:
                if (phaseT >= RESULT_MS) {
                    if (net.playlist == 0 && net.round < 2) {
                        net.round++
                        beginIntro()
                    } else {
                        net.phase = net.P_FINAL
                        phaseT = 0
                        net.stateChanged()
                    }
                }
                break
        }
    }

    // host: back to the lobby after the scoreboard
    export function hostToLobby() {
        net.phase = net.P_LOBBY
        net.resetStats()
        net.stateChanged()
    }

    // ============================================================
    //  every unit, every frame
    // ============================================================
    export function update(dt: number) {
        animMs += dt * 1000
        moveMe(dt)
        net.update()
        if (net.role == net.HOST) hostUpdate(dt)
        feedback(dt)
    }

    // sounds, LEDs and pop-up words from what changed
    function feedback(dt: number) {
        if (popT > 0) popT -= dt * 1000
        if (net.phase != seenPhase || net.round != seenRound) {
            seenPhase = net.phase
            seenRound = net.round
            seenProgress = net.progress
            seenScore = me(net.score)
            seenTime = net.timeLeft
            switch (net.phase) {
                case net.P_LOBBY: sfx.play(sfx.SONG_LOBBY); break
                case net.P_INTRO: sfx.play(0); sfx.select(); break
                case net.P_PLAY: sfx.play(sfx.SONG_PLAY); sfx.whistle(); break
                case net.P_RESULT:
                    sfx.play(0)
                    if (roundStars(net.round) > 0) sfx.star()
                    else sfx.denied()
                    leds.flash(leds.STAR, 1500)
                    break
                case net.P_FINAL:
                    sfx.play(sfx.SONG_PODIUM)
                    sfx.fanfare()
                    if (net.playlist == 0 && totalStars() > prof.bestStars) prof.bestStars = totalStars()
                    prof.games++
                    prof.save()
                    break
            }
        }
        const myScore = me(net.score)
        if (myScore > seenScore) {
            if (myScore - seenScore >= 3) sfx.bigGem()
            else if (net.round == 1) sfx.pad()
            else sfx.gem()
            pop("+" + (myScore - seenScore))
            leds.flash(leds.HEART, 400)
        }
        seenScore = myScore
        if (net.progress > seenProgress && net.round != 0) sfx.teamWin()
        if (net.progress >= net.target && seenProgress < net.target && net.phase == net.P_PLAY) {
            pop("TEAM GOAL!")
            leds.flash(leds.STAR, 1200)
        }
        seenProgress = net.progress
        if (net.phase == net.P_PLAY && net.timeLeft != seenTime) {
            if (net.timeLeft <= 5 && net.timeLeft > 0) sfx.tick()
            seenTime = net.timeLeft
        }
        if (net.round == 2 && net.phase == net.P_PLAY && (net.pushMask & (1 << net.mySlot)) && (animMs % 300) < dt * 1000)
            sfx.push()
    }

    function me(arr: number[]): number {
        return net.mySlot >= 0 ? arr[net.mySlot] : 0
    }

    function pop(s: string) {
        popText = s
        popT = 900
    }

    // ============================================================
    //  drawing
    // ============================================================
    let hudImg: Image = null
    let hudKey = ""

    function hud(t: Image) {
        let key: string
        if (net.phase == net.P_LOBBY) key = "L" + net.slotCount() + net.names[0]
        else key = net.phase + "," + net.round + "," + net.timeLeft + "," + net.progress + "," + net.target
        if (key != hudKey || !hudImg) {
            hudKey = key
            const h = image.create(160, TOP)
            h.fill(art.BLACK)
            if (net.phase == net.P_LOBBY) {
                h.print("ROOM OF " + net.names[0], 3, 2, art.YELLOW, image.font8)
                const s = net.slotCount() + "/4"
                h.print(s, 157 - s.length * 6, 2, art.WHITE, image.font8)
            } else {
                h.print(ROUND_NAMES[net.round], 3, 3, art.CYAN, image.font5)
                const m = net.timeLeft
                const ts = Math.idiv(m, 60) + ":" + (m % 60 < 10 ? "0" : "") + (m % 60)
                h.print(ts, 66, 2, m <= 10 && net.phase == net.P_PLAY ? art.RED : art.WHITE, image.font8)
                // team bar
                h.fillRect(100, 3, 34, 6, art.GREY)
                const w = Math.min(34, Math.idiv(34 * net.progress, Math.max(1, net.target)))
                h.fillRect(100, 3, w, 6, net.progress >= net.target ? art.YELLOW : art.GREEN)
                const ps = "" + Math.min(99, net.progress)
                h.print(ps, 137, 3, art.WHITE, image.font5)
            }
            hudImg = h
        }
        t.drawImage(hudImg, 0, 0)
    }

    // order players (and the chest, = 4) by depth
    const drawOrder: number[] = [0, 1, 2, 3, 4]
    const drawY: number[] = [0, 0, 0, 0, 0]

    export function render(t: Image) {
        const kind = net.phase == net.P_LOBBY ? 0 : net.round + 1
        t.drawImage(background(kind), 0, 0)
        const flick = (Math.idiv(animMs | 0, 120) & 1) == 1
        const inRound = net.phase != net.P_LOBBY

        // ---- floor things ----
        if (inRound && net.round == 1) {
            for (let p = 0; p < 4; p++) {
                const lit = (net.litMask & (1 << p)) != 0
                const c = net.padFlash ? art.GREEN : lit ? (flick ? art.YELLOW : art.ORANGE) : art.GREY
                t.fillRect(net.padX[p] - 11, net.padY[p] - 6, 22, 13, c)
                t.drawRect(net.padX[p] - 11, net.padY[p] - 6, 22, 13, lit ? art.WHITE : art.BLACK)
            }
        }
        if (inRound && net.round == 2) {
            t.fillRect(net.goalX - 13, net.goalY - 10, 26, 21, art.GREEN)
            t.drawRect(net.goalX - 13, net.goalY - 10, 26, 21, flick ? art.WHITE : art.DKGREEN)
            // flag
            t.fillRect(net.goalX + 8, net.goalY - 18, 1, 12, art.BROWN)
            t.fillRect(net.goalX + 9, net.goalY - 18, 6, 4, art.RED)
        }
        if (inRound && net.round == 0) {
            for (let g = 0; g < 4; g++) {
                if (net.gk[g] == 0) continue
                const bob = ((Math.idiv(animMs | 0, 150) + g) & 3) == 0 ? 1 : 0
                if (net.gk[g] == 2) {
                    t.drawCircle(net.gx[g], net.gy[g], flick ? 10 : 9, art.YELLOW)
                    t.drawTransparentImage(art.goldGem, net.gx[g] - 3, net.gy[g] - 3 - bob)
                } else t.drawTransparentImage(art.gem, net.gx[g] - 3, net.gy[g] - 3 - bob)
            }
        }

        // ---- depth sort ----
        for (let i = 0; i < 4; i++) drawY[i] = net.used[i] ? net.dys[i] : -999
        drawY[4] = inRound && net.round == 2 ? net.chestDY + 6 : -999
        for (let i = 0; i < 5; i++) drawOrder[i] = i
        for (let a = 1; a < 5; a++) {
            const v = drawOrder[a]
            let b = a - 1
            while (b >= 0 && drawY[drawOrder[b]] > drawY[v]) {
                drawOrder[b + 1] = drawOrder[b]
                b--
            }
            drawOrder[b + 1] = v
        }
        for (let k = 0; k < 5; k++) {
            const i = drawOrder[k]
            if (drawY[i] < -900) continue
            if (i == 4) {
                const c = net.chestDX
                const d = net.chestDY
                t.drawTransparentImage(art.chest, c - 7, d - 6)
                if (net.pushMask) t.drawRect(c - 8, d - 7, 16, 14, flick ? art.WHITE : art.YELLOW)
                continue
            }
            drawPlayer(t, i, flick)
        }

        // ---- words that pop up ----
        if (popT > 0 && net.mySlot >= 0) {
            const y = net.myY - 26 - Math.idiv(900 - popT | 0, 60)
            ui.shadow(t, popText, net.myX - popText.length * 3, y, art.YELLOW)
        }

        hud(t)
        if (net.phase == net.P_INTRO) drawIntro(t)
        else if (net.phase == net.P_RESULT) drawResult(t)
        else if (net.phase == net.P_PLAY && net.round == 1 && net.activeCount() < 2 && flick)
            ui.small(t, "Tip: play with friends!", 12, 112, art.WHITE)
    }

    function drawPlayer(t: Image, i: number, flick: boolean) {
        const lk = net.looks[i]
        if (!lk) return
        const x = net.dxs[i]
        const y = net.dys[i]
        const walk = net.walking[i] && (Math.idiv(animMs | 0, 140) & 1) ? 1 : 0
        const im = lk[net.face[i] * 2 + walk]
        const away = !net.isActive(i)
        // shadow
        t.fillRect(x - 4, y - 1, 9, 2, art.DKGREEN)
        if (away && flick) {
            // blink while we cannot hear them
        } else t.drawTransparentImage(im, x - 6, y - 17)
        const tg = net.tags[i]
        if (tg) t.drawTransparentImage(tg, Math.clamp(0, 160 - tg.width, x - (tg.width >> 1)), y - 24)
        if (away) ui.small(t, "zz", x + 4, y - 22, art.LTGREY)
        if (i == net.mySlot) {
            // little arrow over my own head
            const ay = y - 28 - (flick ? 1 : 0)
            t.drawLine(x - 2, ay, x + 2, ay, art.YELLOW)
            t.drawLine(x - 1, ay + 1, x + 1, ay + 1, art.YELLOW)
            t.setPixel(x, ay + 2, art.YELLOW)
        }
    }

    function drawIntro(t: Image) {
        ui.panel(t, 4, 30, 152, 62)
        const r = net.round
        const nm = (net.playlist == 0 ? "ROUND " + (r + 1) + ": " : "") + ROUND_NAMES[r]
        ui.center(t, nm, 35, art.YELLOW)
        const h = HELP[r]
        for (let k = 0; k < 3; k++) ui.center(t, h[k], 49 + k * 10, art.WHITE)
        ui.center(t, "Team goal: " + net.target, 81, art.GREEN)
    }

    function drawResult(t: Image) {
        ui.panel(t, 20, 34, 120, 52)
        ui.center(t, ROUND_NAMES[net.round] + " DONE!", 39, art.YELLOW)
        ui.stars(t, 67, 52, roundStars(net.round))
        ui.center(t, "Team: " + net.progress + " / " + net.target, 64, art.WHITE)
        const nextS = net.playlist == 0 && net.round < 2 ? "Next: " + ROUND_NAMES[net.round + 1] : "Scoreboard next!"
        ui.center(t, nextS, 75, art.CYAN)
    }

    // ---------- the scoreboard (B in a round, and the final screen) ----------
    export function ranking(): number[] {
        const out: number[] = []
        for (let i = 0; i < net.MAX; i++) if (net.used[i]) out.push(i)
        for (let a = 1; a < out.length; a++) {
            const v = out[a]
            let b = a - 1
            while (b >= 0 && net.score[out[b]] < net.score[v]) {
                out[b + 1] = out[b]
                b--
            }
            out[b + 1] = v
        }
        return out
    }

    export function drawScores(t: Image, y0: number) {
        const order = ranking()
        let place = 0
        let prev = -1
        for (let k = 0; k < order.length; k++) {
            const i = order[k]
            if (net.score[i] != prev) place = k + 1
            prev = net.score[i]
            const y = y0 + k * 18
            t.fillRect(10, y, 140, 17, i == net.mySlot ? art.PURPLE : art.BLACK)
            t.drawRect(10, y, 140, 17, place == 1 ? art.YELLOW : art.GREY)
            t.print("" + place, 14, y + 5, place == 1 ? art.YELLOW : art.WHITE, image.font8)
            if (net.looks[i]) t.drawTransparentImage(net.looks[i][0], 23, y - 1)
            t.print(net.names[i], 38, y + 5, art.WHITE, image.font8)
            if (place == 1 && net.score[i] > 0) t.drawTransparentImage(art.crown, 82, y + 6)
            const s = "" + net.score[i]
            t.print(s, 146 - s.length * 6, y + 5, art.YELLOW, image.font8)
        }
    }

    export function drawFinal(t: Image) {
        t.fill(art.BLUE)
        ui.header(t, "SCOREBOARD")
        // team stars
        const ns = net.playlist == 0 ? 3 : 1
        if (ns == 3) {
            const total = totalStars()
            ui.small(t, "TEAM", 100, 4, art.WHITE)
            const s = total + "/9"
            t.drawTransparentImage(art.star, 124, 3)
            t.print(s, 133, 3, art.YELLOW, image.font8)
        } else ui.stars(t, 124, 4, roundStars(net.round))
        drawScores(t, 17)
        // awards cycle every 2.5 seconds
        const award = Math.idiv(animMs | 0, 2500) % 4
        const line = awardText(award)
        t.fillRect(0, 99, 160, 12, art.BLACK)
        ui.center(t, line, 101, award == 0 ? art.YELLOW : art.CYAN)
        ui.hint(t, net.role == net.HOST ? "A: back to the room" : "Waiting for the host...")
    }

    function bestOf(arr: number[]): number {
        let best = -1
        let bi = -1
        for (let i = 0; i < net.MAX; i++)
            if (net.used[i] && arr[i] > best) {
                best = arr[i]
                bi = i
            }
        return best > 0 ? bi : -1
    }

    function awardText(a: number): string {
        if (a == 0) {
            const i = bestOf(net.score)
            return i < 0 ? "Great teamwork!" : "MVP: " + net.names[i]
        }
        if (a == 1) {
            const i = bestOf(net.gems)
            return i < 0 ? "Team spirit!" : "GEM HUNTER: " + net.names[i]
        }
        if (a == 2) {
            const i = bestOf(net.pads)
            return i < 0 ? "Good game, everyone!" : "TEAM PLAYER: " + net.names[i]
        }
        const i = bestOf(net.pushes)
        return i < 0 ? "High fives all round!" : "STRONG ARMS: " + net.names[i]
    }

    export function enterRoom() {
        placeMe()
        seenPhase = -1
        hudKey = ""
    }
}
