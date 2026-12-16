// ============================================================
//  SQUAD QUEST - screens and buttons
//
//  A team-building party game for up to 4 ARCADE:BITs, linked
//  by the micro:bit radio. One unit HOSTS a room, the others
//  JOIN it. Everybody sees everybody move, live.
// ============================================================

namespace sq {
    const M_TITLE = 0
    const M_MENU = 1
    const M_CHAR = 2
    const M_SCAN = 3
    const M_JOINING = 4
    const M_ROOM = 5
    const M_MSG = 6

    let mode = M_TITLE
    let sel = 0
    let ms = 0
    let lastTime = 0
    let busy = false
    let popup = 0                 // in a room: 1 = host start menu, 2 = leave?
    let popSel = 0
    let msgText = ""
    let wasRole = 0
    let joinName = ""

    let logo1: Image
    let logo2: Image
    let logoS1: Image
    let logoS2: Image
    let demo: Image[][] = []
    let myLook: Image[] = null
    let myBig: Image[] = null

    const PLAYLISTS = ["ALL 3 ROUNDS", "GEM RUSH", "PAD PARTY", "CHEST PUSH"]

    function setMode(m: number) {
        mode = m
        sel = 0
        popup = 0
        play.frozen = false
        if (m == M_ROOM) leds.show(leds.DIGITS[Math.clamp(0, 5, net.mySlot + 1)])
        else if (m == M_SCAN || m == M_JOINING) leds.show(leds.RADIO)
        else leds.show(leds.SMILE)
        if (m != M_ROOM) sfx.play(sfx.SONG_LOBBY)
    }

    function refreshLook() {
        myLook = art.player(prof.body, prof.colourValue(), prof.hat)
        myBig = [art.scale(myLook[0], 3), art.scale(myLook[1], 3)]
    }

    // ---------------- title ----------------
    function renderTitle(t: Image) {
        ui.confetti(t, ms)
        const bob = (Math.idiv(ms | 0, 400) & 1)
        t.drawTransparentImage(logoS1, 80 - (logo1.width >> 1) + 2, 10 + bob + 2)
        t.drawTransparentImage(logo1, 80 - (logo1.width >> 1), 10 + bob)
        t.drawTransparentImage(logoS2, 80 - (logo2.width >> 1) + 2, 38 - bob + 2)
        t.drawTransparentImage(logo2, 80 - (logo2.width >> 1), 38 - bob)
        // four friends walking across
        for (let i = 0; i < 4; i++) {
            const x = (Math.idiv(ms | 0, 30) + i * 40) % 200 - 20
            const f = Math.idiv(ms | 0, 150) & 1
            t.drawTransparentImage(demo[i][f], x, 71)
        }
        t.fillRect(0, 88, 160, 2, art.DKGREEN)
        if ((Math.idiv(ms | 0, 500) & 1) == 0) ui.shadowCenter(t, "Press A", 96, art.WHITE)
        ui.small(t, "Team fun for 1-4 players", 8, 111, art.LTGREY)
    }

    // ---------------- main menu ----------------
    function menuItems(): string[] {
        return ["HOST A ROOM", "JOIN A ROOM", "MY CHARACTER", "MUSIC: " + (prof.musicOn ? "ON" : "OFF")]
    }

    function renderMenu(t: Image) {
        ui.confetti(t, ms)
        ui.header(t, "SQUAD QUEST")
        const items = menuItems()
        for (let i = 0; i < items.length; i++) {
            const y = 22 + i * 18
            t.fillRect(20, y, 120, 15, i == sel ? art.YELLOW : art.BLACK)
            t.drawRect(20, y, 120, 15, art.WHITE)
            ui.center(t, items[i], y + 4, i == sel ? art.BLACK : art.WHITE)
        }
        // me, bottom right
        if (myLook) {
            t.drawTransparentImage(myLook[Math.idiv(ms | 0, 300) & 1], 4, 92)
            ui.small(t, prof.name, 16, 102, art.WHITE)
        }
        ui.hint(t, "UP/DOWN pick   A: ok")
    }

    function keyMenu(k: number) {
        const n = menuItems().length
        if (k == ui.K_UP) { sel = (sel + n - 1) % n; sfx.move() }
        else if (k == ui.K_DOWN) { sel = (sel + 1) % n; sfx.move() }
        else if (k == ui.K_A) {
            if (sel == 0) {
                sfx.select()
                net.hostRoom()
                play.enterRoom()
                setMode(M_ROOM)
            } else if (sel == 1) {
                sfx.select()
                net.startScan()
                setMode(M_SCAN)
            } else if (sel == 2) {
                sfx.select()
                setMode(M_CHAR)
            } else {
                prof.musicOn = prof.musicOn ? 0 : 1
                prof.save()
                sfx.select()
            }
        } else if (k == ui.K_B) {
            sfx.back()
            setMode(M_TITLE)
        }
    }

    // ---------------- character maker ----------------
    const CHAR_ROWS = ["NAME", "BODY", "COLOUR", "HAT", "DONE"]

    function renderChar(t: Image) {
        t.fill(art.BLUE)
        ui.header(t, "MY CHARACTER")
        // preview on a little stage
        t.fillRect(8, 22, 44, 70, art.BLACK)
        t.fillRect(8, 82, 44, 10, art.DKGREEN)
        t.drawTransparentImage(myBig[Math.idiv(ms | 0, 300) & 1], 15, 36)
        ui.small(t, prof.name, 30 - prof.name.length * 3, 26, art.YELLOW)
        for (let i = 0; i < CHAR_ROWS.length; i++) {
            const y = 20 + i * 18
            const on = i == sel
            t.fillRect(58, y, 98, 15, on ? art.YELLOW : art.BLACK)
            t.drawRect(58, y, 98, 15, art.WHITE)
            const fg = on ? art.BLACK : art.WHITE
            let v = ""
            if (i == 0) v = prof.name
            else if (i == 1) v = prof.BODY_NAMES[prof.body]
            else if (i == 2) v = ""
            else if (i == 3) v = prof.HAT_NAMES[prof.hat]
            if (i == 4) {
                t.print("DONE", 107 - 12, y + 4, fg, image.font8)
                continue
            }
            ui.small(t, CHAR_ROWS[i], 61, y + 5, fg)
            if (i == 2) {
                t.fillRect(104, y + 3, 30, 9, prof.colourValue())
                t.drawRect(104, y + 3, 30, 9, fg)
            } else t.print(v, 119 - v.length * 3, y + 4, fg, image.font8)
            if (on && i > 0) {
                t.print("<", 96, y + 4, fg, image.font8)
                t.print(">", 148, y + 4, fg, image.font8)
            }
        }
        ui.hint(t, sel == 0 ? "A: type your name" : "UP/DOWN pick  </>: change")
    }

    function keyChar(k: number) {
        if (k == ui.K_UP) { sel = (sel + 4) % 5; sfx.move() }
        else if (k == ui.K_DOWN) { sel = (sel + 1) % 5; sfx.move() }
        else if (k == ui.K_LEFT || k == ui.K_RIGHT) {
            const d = k == ui.K_LEFT ? -1 : 1
            if (sel == 1) prof.body = (prof.body + 4 + d) % 4
            else if (sel == 2) prof.colour = (prof.colour + 8 + d) % 8
            else if (sel == 3) prof.hat = (prof.hat + 4 + d) % 4
            else return
            sfx.move()
            refreshLook()
            prof.save()
        } else if (k == ui.K_A) {
            if (sel == 0) askName()
            else if (sel == 4) {
                prof.save()
                sfx.select()
                setMode(M_MENU)
            }
        } else if (k == ui.K_B) {
            prof.save()
            sfx.back()
            setMode(M_MENU)
        }
    }

    // names travel by radio as 6 plain letters/digits
    export function cleanName(s: string): string {
        let out = ""
        if (!s) return out
        const up = s.toUpperCase()
        for (let i = 0; i < up.length && out.length < 6; i++) {
            const c = up.charAt(i)
            if ((c >= "A" && c <= "Z") || (c >= "0" && c <= "9")) out += c
            else if (c == " " && out.length > 0) out += " "
        }
        while (out.length > 0 && out.charAt(out.length - 1) == " ") out = out.substr(0, out.length - 1)
        return out
    }

    function askName() {
        busy = true
        const s = game.askForString("Your name (max 6)", 6)
        busy = false
        const n = cleanName(s)
        if (n.length > 0) {
            prof.name = n
            prof.save()
            sfx.select()
        } else sfx.denied()
    }

    // ---------------- looking for rooms ----------------
    function renderScan(t: Image) {
        ui.confetti(t, ms)
        ui.header(t, "JOIN A ROOM")
        const rooms = net.freshRooms()
        if (sel >= rooms.length) sel = Math.max(0, rooms.length - 1)
        if (rooms.length == 0) {
            ui.panel(t, 10, 30, 140, 60)
            const dots = Math.idiv(ms | 0, 400) % 4
            let d = ""
            for (let i = 0; i < dots; i++) d += "."
            ui.center(t, "Looking for rooms" + d, 40, art.WHITE)
            ui.center(t, "Ask one friend to pick", 58, art.LTGREY)
            ui.center(t, "HOST A ROOM.", 70, art.YELLOW)
        } else {
            for (let k = 0; k < rooms.length && k < 5; k++) {
                const r = rooms[k]
                const y = 20 + k * 18
                const on = k == sel
                t.fillRect(8, y, 144, 15, on ? art.YELLOW : art.BLACK)
                t.drawRect(8, y, 144, 15, art.WHITE)
                const fg = on ? art.BLACK : art.WHITE
                t.print(net.roomNames[r], 12, y + 4, fg, image.font8)
                const info = net.roomPhase[r] ? "PLAYING" : net.roomCount[r] + "/4"
                t.print(info, 148 - info.length * 6, y + 4, net.roomPhase[r] ? art.RED : fg, image.font8)
            }
        }
        ui.hint(t, "A: join   B: back")
        // radio check: goes up whenever any Squad Quest unit is heard
        ui.small(t, "radio " + (net.heard % 1000), 100, 102, art.LTGREY)
    }

    function keyScan(k: number) {
        const rooms = net.freshRooms()
        if (k == ui.K_UP && rooms.length) { sel = (sel + rooms.length - 1) % rooms.length; sfx.move() }
        else if (k == ui.K_DOWN && rooms.length) { sel = (sel + 1) % rooms.length; sfx.move() }
        else if (k == ui.K_A) {
            if (!rooms.length) return
            const r = rooms[Math.min(sel, rooms.length - 1)]
            if (net.roomCount[r] >= 4 || net.roomPhase[r]) {
                sfx.denied()
                // a player who is already in that room may still re-join
                if (net.roomCount[r] >= 4 && !net.roomPhase[r]) return
            }
            joinName = net.roomNames[r]
            sfx.select()
            net.joinRoom(net.roomIds[r])
            setMode(M_JOINING)
        } else if (k == ui.K_B) {
            sfx.back()
            setMode(M_MENU)
        }
    }

    function renderJoining(t: Image) {
        ui.confetti(t, ms)
        ui.panel(t, 10, 36, 140, 44)
        ui.center(t, "Joining " + joinName, 44, art.YELLOW)
        const dots = Math.idiv(ms | 0, 300) % 4
        let d = ""
        for (let i = 0; i < dots; i++) d += "."
        ui.center(t, "Saying hello" + d, 60, art.WHITE)
        ui.hint(t, "B: cancel")
    }

    // ---------------- message ----------------
    function renderMsg(t: Image) {
        ui.confetti(t, ms)
        ui.panel(t, 6, 40, 148, 36)
        ui.center(t, msgText, 50, art.WHITE)
        ui.hint(t, "A: ok")
    }

    function showMsg(s: string) {
        msgText = s
        setMode(M_MSG)
        sfx.denied()
        leds.show(leds.SAD)
    }

    // ---------------- in a room ----------------
    function renderRoom(t: Image) {
        if (net.phase == net.P_FINAL) {
            play.drawFinal(t)
            return
        }
        play.render(t)
        if (net.phase == net.P_LOBBY && popup == 0) {
            t.fillRect(0, 109, 160, 11, art.BLACK)
            const n = net.slotCount()
            let s: string
            if (net.role == net.HOST) s = n < 2 ? "Need friends!  A: start" : "A: start   B: close room"
            else s = "Host starts.  B: leave"
            t.print(s, 80 - s.length * 3, 112, art.WHITE, image.font5)
        }
        if (controller.B.isPressed() && net.phase != net.P_LOBBY && popup == 0) {
            ui.panel(t, 6, 16, 148, 18 * net.slotCount() + 16)
            ui.center(t, "SCORES", 19, art.YELLOW)
            play.drawScores(t, 29)
        }
        if (popup == 1) {
            ui.panel(t, 20, 22, 120, 84)
            ui.center(t, "START GAME", 26, art.YELLOW)
            for (let i = 0; i < PLAYLISTS.length; i++) {
                const y = 40 + i * 13
                if (i == popSel) t.fillRect(24, y - 2, 112, 11, art.PURPLE)
                ui.center(t, PLAYLISTS[i], y, art.WHITE)
            }
            ui.small(t, "A: go   B: back", 36, 96, art.LTGREY)
        } else if (popup == 2) {
            ui.panel(t, 14, 34, 132, 50)
            ui.center(t, net.role == net.HOST ? "Close the room?" : "Leave the room?", 40, art.YELLOW)
            if (net.role == net.HOST) ui.center(t, "(ends it for everyone)", 52, art.LTGREY)
            ui.center(t, "A: yes    B: no", 68, art.WHITE)
        }
    }

    function keyRoom(k: number) {
        if (popup == 1) {
            if (k == ui.K_UP) { popSel = (popSel + 3) % 4; sfx.move() }
            else if (k == ui.K_DOWN) { popSel = (popSel + 1) % 4; sfx.move() }
            else if (k == ui.K_A) {
                popup = 0
                play.frozen = false
                play.hostStart(popSel)
            } else if (k == ui.K_B) {
                popup = 0
                play.frozen = false
                sfx.back()
            }
            return
        }
        if (popup == 2) {
            if (k == ui.K_A) {
                net.leave()
                sfx.left()
                setMode(M_MENU)
            } else if (k == ui.K_B) {
                popup = 0
                play.frozen = false
                sfx.back()
            }
            return
        }
        if (net.phase == net.P_LOBBY) {
            if (k == ui.K_A && net.role == net.HOST) {
                popup = 1
                popSel = 0
                play.frozen = true
                sfx.select()
            } else if (k == ui.K_B) {
                popup = 2
                play.frozen = true
                sfx.move()
            }
        } else if (net.phase == net.P_FINAL) {
            if (k == ui.K_A && net.role == net.HOST) {
                sfx.select()
                play.hostToLobby()
            }
        }
    }

    function onMenu() {
        if (busy || mode != M_ROOM || popup != 0) return
        popup = 2
        play.frozen = true
        sfx.move()
    }

    // ---------------- main loop ----------------
    function update() {
        const now = game.runtime()
        let dt = (now - lastTime) / 1000
        lastTime = now
        if (dt > 0.1) dt = 0.1
        ms += dt * 1000
        if (mode == M_ROOM || mode == M_JOINING) {
            if (net.role == net.NONE) {
                showMsg(net.kicked || "Disconnected")
                return
            }
            if (mode == M_JOINING) {
                net.update()
                if (net.role == net.CLIENT) {
                    play.enterRoom()
                    setMode(M_ROOM)
                }
                return
            }
            play.update(dt)
            if (net.role == net.NONE) showMsg(net.kicked || "Disconnected")
        }
    }

    function render(t: Image) {
        switch (mode) {
            case M_TITLE: renderTitle(t); break
            case M_MENU: renderMenu(t); break
            case M_CHAR: renderChar(t); break
            case M_SCAN: renderScan(t); break
            case M_JOINING: renderJoining(t); break
            case M_ROOM: renderRoom(t); break
            case M_MSG: renderMsg(t); break
        }
    }

    export function key(k: number) {
        if (busy) return
        switch (mode) {
            case M_TITLE:
                if (k == ui.K_A) {
                    sfx.select()
                    if (prof.firstRun) {
                        prof.save()
                        setMode(M_CHAR)
                    } else setMode(M_MENU)
                }
                break
            case M_MENU: keyMenu(k); break
            case M_CHAR: keyChar(k); break
            case M_SCAN: keyScan(k); break
            case M_JOINING:
                if (k == ui.K_B) {
                    net.leave()
                    sfx.back()
                    setMode(M_SCAN)
                    net.startScan()
                }
                break
            case M_ROOM: keyRoom(k); break
            case M_MSG:
                if (k == ui.K_A || k == ui.K_B) {
                    sfx.select()
                    setMode(M_MENU)
                }
                break
        }
    }

    function onUp() { key(ui.K_UP) }
    function onDown() { key(ui.K_DOWN) }
    function onLeft() { key(ui.K_LEFT) }
    function onRight() { key(ui.K_RIGHT) }
    function onA() { key(ui.K_A) }
    function onB() { key(ui.K_B) }

    export function start() {
        art.init()
        prof.load()
        refreshLook()
        logo1 = ui.bigText("SQUAD", art.YELLOW, 3)
        logo2 = ui.bigText("QUEST", art.PINK, 3)
        logoS1 = ui.bigText("SQUAD", art.BLACK, 3)
        logoS2 = ui.bigText("QUEST", art.BLACK, 3)
        const dc = [art.RED, art.GREEN, art.ORANGE, art.CYAN]
        for (let i = 0; i < 4; i++) demo.push(art.player(i, dc[i], i))
        lastTime = game.runtime()
        scene.createRenderable(0, function (t: Image, cam: scene.Camera) {
            render(t)
        })
        game.onUpdate(update)
        controller.A.onEvent(ControllerButtonEvent.Pressed, onA)
        controller.B.onEvent(ControllerButtonEvent.Pressed, onB)
        controller.up.onEvent(ControllerButtonEvent.Pressed, onUp)
        controller.down.onEvent(ControllerButtonEvent.Pressed, onDown)
        controller.left.onEvent(ControllerButtonEvent.Pressed, onLeft)
        controller.right.onEvent(ControllerButtonEvent.Pressed, onRight)
        controller.menu.onEvent(ControllerButtonEvent.Pressed, onMenu)
        sfx.init()
        leds.init()
        net.init()
        setMode(M_TITLE)
    }
}

sq.start()
