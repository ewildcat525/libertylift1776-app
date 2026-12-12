// Overlay copy for the community milestones, shared by the live celebration
// (CommunityMilestoneBanner) and the finale's replay buttons so the two
// never drift apart. Thresholds match the community_milestones migrations.

export const SUMMIT_THRESHOLD = 177600
export const MOON_THRESHOLD = 239000
export const ARTEMIS_THRESHOLD = 252757

export type MilestoneScene = 'fireworks' | 'summit' | 'moon' | 'artemis'

export function sceneFor(threshold: number): MilestoneScene {
  if (threshold === SUMMIT_THRESHOLD) return 'summit'
  if (threshold === MOON_THRESHOLD) return 'moon'
  if (threshold === ARTEMIS_THRESHOLD) return 'artemis'
  return 'fireworks'
}

export interface MilestoneCopy {
  kicker: string
  title: string
  subtitle: string
}

/** `hero` is the patriot who pressed the milestone rep. */
export function communityMilestoneCopy(threshold: number, hero: boolean): MilestoneCopy {
  const n = threshold.toLocaleString()
  const scene = sceneFor(threshold)

  if (hero) {
    return {
      kicker: `America's ${n}th push-up`,
      title:
        scene === 'artemis'
          ? 'You Broke The Record'
          : scene === 'moon'
            ? 'You Planted The Flag'
            : scene === 'summit'
              ? 'You Raised The Flag'
              : 'You Rang The Bell',
      subtitle: 'That rep was yours. History remembers.',
    }
  }

  switch (scene) {
    case 'artemis':
      return { kicker: 'Farther than Artemis II', title: 'New Human Record', subtitle: 'Farther than anyone has ever traveled. Together.' }
    case 'moon':
      return { kicker: 'One push-up per mile', title: 'The Eagle Has Landed', subtitle: 'We pushed all the way to the moon.' }
    case 'summit':
      return { kicker: '1,776 × 100', title: 'The Flag Is Up', subtitle: 'Raised together, rep by rep.' }
    default:
      return { kicker: 'One nation, one count', title: 'Let Freedom Ring', subtitle: `${n} push-ups. Every rep counted. Keep pushing.` }
  }
}
