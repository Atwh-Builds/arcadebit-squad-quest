// ============================================================
//  SQUAD QUEST - pixel art
//  Letters:  W white  R red     O orange  Y yellow  G green
//            g dark green  c cyan  B blue  P purple  p pink
//            K skin   N brown   L light grey  D grey  X black
//            Q = the player's chosen colour   . = see-through
// ============================================================

namespace art {
    export const WHITE = 1
    export const RED = 2
    export const ORANGE = 3
    export const YELLOW = 4
    export const GREEN = 5
    export const DKGREEN = 6
    export const CYAN = 7
    export const BLUE = 8
    export const PURPLE = 9
    export const PINK = 10
    export const SKIN = 11
    export const BROWN = 12
    export const LTGREY = 13
    export const GREY = 14
    export const BLACK = 15

    const KEYS = ".WROYGgcBPpKNLDX"

    export function pic(rows: string[], custom: number): Image {
        const h = rows.length
        const w = rows[0].length
        const im = image.create(w, h)
        for (let y = 0; y < h; y++) {
            const r = rows[y]
            for (let x = 0; x < w; x++) {
                const ch = r.charAt(x)
                if (ch == "Q") im.setPixel(x, y, custom)
                else {
                    const c = KEYS.indexOf(ch)
                    if (c > 0) im.setPixel(x, y, c)
                }
            }
        }
        return im
    }

    export function scale(src: Image, k: number): Image {
        const out = image.create(src.width * k, src.height * k)
        for (let y = 0; y < src.height; y++)
            for (let x = 0; x < src.width; x++) {
                const c = src.getPixel(x, y)
                if (c) out.fillRect(x * k, y * k, k, k, c)
            }
        return out
    }

    // ---------------- characters (10 x 12, two walking frames) ----------------
    const KID = [[
        "...NNNN...",
        "..NNNNNN..",
        "..NKKKKN..",
        "..KXKKXK..",
        "..KKKKKK..",
        "...KppK...",
        "..QQQQQQ..",
        ".KQQQQQQK.",
        ".KQQQQQQK.",
        "..BBBBBB..",
        "..BB..BB..",
        "..XX..XX.."
    ], [
        "...NNNN...",
        "..NNNNNN..",
        "..NKKKKN..",
        "..KXKKXK..",
        "..KKKKKK..",
        "...KppK...",
        "..QQQQQQ..",
        ".KQQQQQQK.",
        ".KQQQQQQK.",
        "..BBBBBB..",
        "...BB.BB..",
        "...XX.XX.."
    ]]
    const ROBOT = [[
        "....Q.....",
        "....D.....",
        "..LLLLLL..",
        "..LcLLcL..",
        "..LLLLLL..",
        "..LDDDDL..",
        ".DQQQQQQD.",
        ".DQLQQLQD.",
        ".DQQQQQQD.",
        "..DDDDDD..",
        "..DD..DD..",
        "..XX..XX.."
    ], [
        ".....Q....",
        "....D.....",
        "..LLLLLL..",
        "..LcLLcL..",
        "..LLLLLL..",
        "..LDDDDL..",
        ".DQQQQQQD.",
        ".DQLQQLQD.",
        ".DQQQQQQD.",
        "..DDDDDD..",
        "...DD.DD..",
        "...XX.XX.."
    ]]
    const CAT = [[
        "..Q....Q..",
        "..QQ..QQ..",
        "..QQQQQQ..",
        ".QQXQQXQQ.",
        ".QQQpQQQQ.",
        "..QWWWWQ..",
        "...QQQQ...",
        "..QQQQQQ..",
        ".QQQWWQQQQ",
        ".QQQWWQQ.Q",
        "..QQ..QQ..",
        "..QQ..QQ.."
    ], [
        "..Q....Q..",
        "..QQ..QQ..",
        "..QQQQQQ..",
        ".QQXQQXQQ.",
        ".QQQpQQQQ.",
        "..QWWWWQ..",
        "...QQQQ...",
        "..QQQQQQ.Q",
        ".QQQWWQQQQ",
        ".QQQWWQQ..",
        "...QQ.QQ..",
        "...QQ.QQ.."
    ]]
    const BLOB = [[
        "..........",
        "..........",
        "...QQQQ...",
        "..QQQQQQ..",
        ".QQWXQWXQ.",
        ".QQWXQWXQ.",
        "QQQQQQQQQQ",
        "QQQQXXQQQQ",
        "QQQQQQQQQQ",
        "QQQQQQQQQQ",
        ".QQQQQQQQ.",
        "..Q.QQ.Q.."
    ], [
        "..........",
        "..........",
        "..........",
        "...QQQQ...",
        "..QQQQQQ..",
        ".QQWXQWXQ.",
        "QQQWXQWXQQ",
        "QQQQXXQQQQ",
        "QQQQQQQQQQ",
        "QQQQQQQQQQ",
        "QQQQQQQQQQ",
        ".Q.QQQQ.Q."
    ]]
    const CHARS = [KID, ROBOT, CAT, BLOB]
    // top row of each character's head, so hats sit on it
    const HEAD_TOP = [0, 2, 1, 2]

    const HATS = [
        null,
        ["..RRRR..",
            ".RRRRRR.",
            ".RWRRRR.",
            "RRRRRRRR"],
        ["Y..YY..Y",
            "YY.YY.YY",
            "YYYYYYYY",
            "YRYYBYRY"],
        ["...pp...",
            "..pYYp..",
            "...pp...",
            "...GG..."]
    ]

    // dark edge all round, so every colour shows on every floor
    function outline(src: Image): Image {
        const out = image.create(src.width + 2, src.height + 2)
        for (let y = 0; y < src.height; y++)
            for (let x = 0; x < src.width; x++)
                if (src.getPixel(x, y)) out.fillRect(x, y, 3, 3, BLACK)
        out.drawTransparentImage(src, 1, 1)
        return out
    }

    // [right a, right b, left a, left b], each 12 x 18 (outline + hat space)
    export function player(ch: number, col: number, hat: number): Image[] {
        const out: Image[] = []
        for (let f = 0; f < 2; f++) {
            const body = pic(CHARS[ch][f], col)
            const im = image.create(10, 16)
            im.drawTransparentImage(body, 0, 4)
            if (hat > 0) {
                const h = pic(HATS[hat], col)
                // hats bob with the walking frame of the blob
                im.drawTransparentImage(h, 1, 4 + HEAD_TOP[ch] - 3 + (ch == 3 ? f : 0))
            }
            out.push(outline(im))
        }
        const l0 = out[0].clone()
        l0.flipX()
        const l1 = out[1].clone()
        l1.flipX()
        out.push(l0)
        out.push(l1)
        return out
    }

    // ---------------- objects ----------------
    export let gem: Image
    export let goldGem: Image
    export let chest: Image
    export let star: Image
    export let starOff: Image
    export let flower: Image
    export let crown: Image

    export function init() {
        gem = pic([
            "..cc..",
            ".cWcc.",
            "cWcccB",
            "ccccBB",
            ".ccBB.",
            "..BB.."
        ], 0)
        goldGem = gem.clone()
        goldGem.replace(CYAN, YELLOW)
        goldGem.replace(BLUE, ORANGE)
        chest = pic([
            ".NNNNNNNNNNNN.",
            "NYYYYYYYYYYYYN",
            "NNNNNNNNNNNNNN",
            "NOOOOOYYOOOOON",
            "NOOOOOYYOOOOON",
            "NNNNNNNNNNNNNN",
            "NOOOOOOOOOOOON",
            "NOOOOOOOOOOOON",
            "NOOOOOOOOOOOON",
            "NOOOOOOOOOOOON",
            "NNNNNNNNNNNNNN",
            ".XXXXXXXXXXXX."
        ], 0)
        star = pic([
            "...Y...",
            "..YYY..",
            "YYYYYYY",
            ".YYYYY.",
            ".YY.YY.",
            "Y.....Y"
        ], 0)
        starOff = star.clone()
        starOff.replace(YELLOW, GREY)
        flower = pic([
            ".p.",
            "pYp",
            ".p."
        ], 0)
        crown = pic([
            "Y.Y.Y",
            "YYYYY",
            "YRYBY"
        ], 0)
    }
}
