// Everything Galaxy Command says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
// The game only speaks at breaks in the action: the mission intro, the boss arriving, the recharge bubble
// and the zone-clear celebration. Sums on the boss are spoken with number-word clips plus the words below.
export const LINES = {
  pitch: 'Fly your ship and blast the space rocks!',
  howTo: 'Move to fly. Your ship shoots by itself!',
  // One intro per mission (zone), spoken over the mission map.
  zone1: 'Blast off, Captain! Fly to Earth orbit!',
  zone2: 'Next stop, the Moon! Watch for space jellies!',
  zone3: 'Off to Mars, the red planet!',
  zone4: 'The asteroid belt! Rocks everywhere!',
  zone5: 'Jupiter, the giant planet! Here we go!',
  zone6: 'Deep space! The last mission!',
  bossTime: 'Boss time! Shields up! Shoot the right answer!',
  shoot: 'Shoot the right answer!',
  recharge: 'Recharging! Keep going!',
  zoneClear: 'Zone clear! Great flying!',
  newBlaster: 'Zone clear! New blaster unlocked!',
  galaxySaved: 'You saved the whole galaxy!',
  greatFlying: 'Great flying, Captain!',
  /** Said between two number words for a times-table sum (plus and minus are already allowlisted words). */
  times: 'times',
} as const

/** Extra lines built from data (still a fixed, finite list). */
export const EXTRA: string[] = []
