import type { ExamArea, ExaminerCommand, Junction, LearnStatus } from '../types/model'

/**
 * Spaced-repetition-lite transition.
 * Correct answer promotes new -> review -> learned.
 * Wrong answer always drops back to "review" so it resurfaces.
 */
export function nextStatus(current: LearnStatus, correct: boolean): LearnStatus {
  if (!correct) return 'review'
  if (current === 'new') return 'review'
  return 'learned'
}

const WEIGHT: Record<LearnStatus, number> = { new: 3, review: 2, learned: 1 }

/**
 * Pick a junction to drill, biased toward un-learned ones.
 * `rand` is a number in [0, 1) (injected so the picker is testable).
 */
export function pickWeighted(junctions: Junction[], rand: number): Junction | null {
  if (junctions.length === 0) return null
  const total = junctions.reduce((sum, j) => sum + WEIGHT[j.status], 0)
  let r = rand * total
  for (const j of junctions) {
    r -= WEIGHT[j.status]
    if (r < 0) return j
  }
  return junctions[junctions.length - 1]
}

export interface CommandCard {
  junctionId: string
  junctionName: string
  command: ExaminerCommand
}

/** Flatten every examiner command across the area into drillable cards. */
export function allCommandCards(area: ExamArea): CommandCard[] {
  const cards: CommandCard[] = []
  for (const j of area.junctions) {
    for (const command of j.commands) {
      cards.push({ junctionId: j.id, junctionName: j.name, command })
    }
  }
  return cards
}

export interface AreaProgress {
  total: number
  learned: number
  review: number
  fresh: number
  pct: number
}

export function progress(area: ExamArea): AreaProgress {
  const total = area.junctions.length
  const learned = area.junctions.filter((j) => j.status === 'learned').length
  const review = area.junctions.filter((j) => j.status === 'review').length
  const fresh = area.junctions.filter((j) => j.status === 'new').length
  return { total, learned, review, fresh, pct: total ? Math.round((100 * learned) / total) : 0 }
}
