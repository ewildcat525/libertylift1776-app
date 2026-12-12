'use client'

// Mounts the right scene for a community milestone with the shared copy.
import Fireworks from '../Fireworks'
import IwoJimaFlagRaising from '../IwoJimaFlagRaising'
import MoonLanding from '../MoonLanding'
import ArtemisEarthset from '../ArtemisEarthset'
import { communityMilestoneCopy, sceneFor } from './milestoneCopy'

interface MilestoneCelebrationProps {
  threshold: number
  /** The viewer pressed the milestone rep. */
  hero: boolean
  onDone: () => void
}

export default function MilestoneCelebration({ threshold, hero, onDone }: MilestoneCelebrationProps) {
  const copy = communityMilestoneCopy(threshold, hero)
  switch (sceneFor(threshold)) {
    case 'summit':
      return <IwoJimaFlagRaising onDone={onDone} {...copy} />
    case 'moon':
      return <MoonLanding onDone={onDone} {...copy} />
    case 'artemis':
      return <ArtemisEarthset onDone={onDone} {...copy} />
    default:
      return (
        <Fireworks
          onDone={onDone}
          variant="bell"
          {...copy}
          formation={threshold % 1000 === 0 ? `${threshold / 1000}K` : undefined}
          stat={{ value: threshold, label: 'push-ups, together' }}
        />
      )
  }
}
