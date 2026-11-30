// Beaver Bridge: where everything sits on the logical stage (pure, so it can be checked headlessly).
// Landscape is a 1000 × 625 (16:10) scene; a phone held upright gets a taller 640 × 1000 scene.

export interface Frame {
  w: number
  h: number
  /** Top of the banks: logs lie here and animals walk on it. */
  deckY: number
  /** Bottom of the river band; the log tray (a wooden dock) starts below it. */
  riverBottom: number
  trayTop: number
  maxRows: number
  /** Narrowest a bank may be (room for the animal and the home). */
  minBank: number
}

export const LANDSCAPE: Frame = { w: 1000, h: 625, deckY: 205, riverBottom: 365, trayTop: 380, maxRows: 2, minBank: 120 }
export const PORTRAIT: Frame = { w: 640, h: 1000, deckY: 250, riverBottom: 410, trayTop: 430, maxRows: 5, minBank: 80 }

export function frameFor(stageW: number, stageH: number): Frame {
  return stageW > 0 && stageH > 0 && stageW / stageH < 0.95 ? PORTRAIT : LANDSCAPE
}

export const MAX_UNIT = 64
/** Log height in the river and in the tray. */
export const LOG_H = 56
export const TRAY_LOG_H = 62
/** Tray hit boxes: at least 64 px everywhere. */
export const ROW_H = 84
export const HIT_MIN = 72
const HIT_PAD = 16
const GAP_X = 14
const SIDE = 20

export interface GapBox { left: number; right: number; unit: number }

/** The river gap for a gap of `gap` units, centred. */
export function gapBox(frame: Frame, gap: number): GapBox {
  const unit = Math.min(MAX_UNIT, Math.floor((frame.w - 2 * frame.minBank) / gap))
  const width = unit * gap
  const left = Math.round((frame.w - width) / 2)
  return { left, right: left + width, unit }
}

export interface TraySpot { id: string; len: number; x: number; y: number; hit: number; vis: number; row: number }
export interface TrayLayout { spots: TraySpot[]; unit: number; rows: number }

const hitOf = (len: number, tu: number) => Math.max(HIT_MIN, Math.round(len * tu) + HIT_PAD)

/** Lay the tray logs out in reading order (left to right, then the next row), as big as they can be. */
export function layoutTray(frame: Frame, tray: readonly { id: string; len: number }[], riverUnit: number): TrayLayout {
  const avail = frame.w - 2 * SIDE
  let tu = Math.min(riverUnit, 56)
  let rows: (typeof tray[number])[][] = []
  for (let i = 0; i < 80; i++) {
    rows = []
    let row: (typeof tray[number])[] = []
    let width = 0
    for (const t of tray) {
      const w = hitOf(t.len, tu)
      if (row.length && width + GAP_X + w > avail) { rows.push(row); row = []; width = 0 }
      width += (row.length ? GAP_X : 0) + w
      row.push(t)
    }
    if (row.length) rows.push(row)
    if (rows.length <= frame.maxRows || tu <= 12) break
    tu -= 1
  }
  const zoneH = frame.h - frame.trayTop - 12
  const top = frame.trayTop + Math.max(0, (zoneH - rows.length * ROW_H) / 2)
  const spots: TraySpot[] = []
  rows.forEach((row, r) => {
    const width = row.reduce((s, t, i) => s + hitOf(t.len, tu) + (i ? GAP_X : 0), 0)
    let x = (frame.w - width) / 2
    for (const t of row) {
      const hit = hitOf(t.len, tu)
      spots.push({ id: t.id, len: t.len, x, y: top + r * ROW_H, hit, vis: Math.round(t.len * tu), row: r })
      x += hit + GAP_X
    }
  })
  return { spots, unit: tu, rows: rows.length }
}
