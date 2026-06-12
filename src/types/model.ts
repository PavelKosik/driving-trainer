// ---------------------------------------------------------------------------
// Domain model for the Prague 4 driving-exam trainer.
// Everything the app stores about the exam area lives in `ExamArea`.
// ---------------------------------------------------------------------------

/** Who has priority at a junction. */
export type Priority =
  | 'hlavni' // main road — you have priority
  | 'vedlejsi' // side road — give way
  | 'prednost-zprava' // unmarked — priority from the right
  | 'semafor' // traffic lights
  | 'stop' // stop sign — must fully stop
  | 'kruhovy-objezd' // roundabout
  | 'neznama' // not yet studied

export const PRIORITY_LABELS: Record<Priority, string> = {
  hlavni: 'Hlavní silnice (mám přednost)',
  vedlejsi: 'Vedlejší (dát přednost)',
  'prednost-zprava': 'Přednost zprava',
  semafor: 'Semafor',
  stop: 'STOP (úplně zastavit)',
  'kruhovy-objezd': 'Kruhový objezd',
  neznama: 'Zatím nevím',
}

export type SpeedZone = 20 | 30 | 50 | 70 | 80 | 90 | 130

export type Hazard =
  | 'tramvaj'
  | 'prechod'
  | 'autobus'
  | 'cykliste'
  | 'zeleznicni-prejezd'
  | 'kopec'

export const HAZARD_LABELS: Record<Hazard, string> = {
  tramvaj: 'Tramvajové koleje',
  prechod: 'Přechod pro chodce',
  autobus: 'Zastávka autobusu',
  cykliste: 'Cyklisté / cyklopruh',
  'zeleznicni-prejezd': 'Železniční přejezd',
  kopec: 'Kopec (rozjezd do kopce)',
}

/** Where the learner currently stands on a junction (spaced-repetition-lite). */
export type LearnStatus = 'new' | 'review' | 'learned'

export interface LaneRule {
  /** e.g. "levý", "pravý", "prostřední" */
  lane: string
  /** e.g. "rovně + vlevo" */
  directions: string
}

export interface ExaminerCommand {
  /** What the examiner says, e.g. "směr Vyšehrad", "na další doleva". */
  command: string
  /** What you should actually do. */
  correctAction: string
  /** Why — the reasoning, signs, lane logic. */
  why?: string
}

export interface Junction {
  id: string
  name: string
  lat: number
  lng: number
  /** Optional fixed Street View panorama id (more stable than lat/lng). */
  panoId?: string
  /** Street View facing direction in degrees (0 = north, 90 = east). */
  heading?: number
  pitch?: number
  fov?: number

  priority: Priority
  speedZone?: SpeedZone
  /** Free-text signs present at the junction. */
  signs: string[]
  lanes: LaneRule[]
  hazards: Hazard[]
  notes?: string
  commands: ExaminerCommand[]

  /** True if you made a mistake here on the real exam. */
  mistakeFlag: boolean
  mistakeNote?: string

  status: LearnStatus
  /** True once confirmed in Street View (vs. an un-checked seeded guess). */
  verified: boolean
}

export interface RouteStep {
  junctionId: string
  /** Examiner command given on the approach to this junction. */
  command?: string
}

export interface Route {
  id: string
  name: string
  isRealExamRoute: boolean
  notes?: string
  steps: RouteStep[]
}

export type CompassDir = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW'

export interface Destination {
  id: string
  /** "Vyšehrad", "centrum", "Brno / D1", "Spořilov" … */
  name: string
  lat: number
  lng: number
  /** The seeded/known compass direction from the autoškola. */
  directionFromSchool: CompassDir
  note?: string
  verified: boolean
}

export interface ExamArea {
  name: string
  school: { name: string; lat: number; lng: number }
  center: { lat: number; lng: number }
  zoom: number
  junctions: Junction[]
  routes: Route[]
  destinations: Destination[]
}
