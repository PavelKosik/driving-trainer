import { describe, it, expect } from 'vitest'
import { nextStatus, pickWeighted, allCommandCards, progress } from './drills'
import type { ExamArea, ExaminerCommand, Junction } from '../types/model'

const j = (id: string, status: Junction['status'], commands: ExaminerCommand[] = []): Junction => ({
  id,
  name: id,
  lat: 0,
  lng: 0,
  priority: 'neznama',
  signs: [],
  lanes: [],
  hazards: [],
  commands,
  mistakeFlag: false,
  status,
  verified: false,
})

function mkArea(junctions: Junction[]): ExamArea {
  return {
    name: 'T',
    school: { name: 'S', lat: 0, lng: 0 },
    center: { lat: 0, lng: 0 },
    zoom: 14,
    junctions,
    routes: [],
    destinations: [],
  }
}

describe('nextStatus', () => {
  it('promotes new -> review -> learned on correct', () => {
    expect(nextStatus('new', true)).toBe('review')
    expect(nextStatus('review', true)).toBe('learned')
    expect(nextStatus('learned', true)).toBe('learned')
  })
  it('drops back to review on a wrong answer', () => {
    expect(nextStatus('new', false)).toBe('review')
    expect(nextStatus('learned', false)).toBe('review')
  })
})

describe('pickWeighted', () => {
  it('returns null for an empty list', () => {
    expect(pickWeighted([], 0)).toBeNull()
  })
  it('rand=0 picks the first junction', () => {
    expect(pickWeighted([j('a', 'new'), j('b', 'new')], 0)!.id).toBe('a')
  })
  it('biases toward un-learned junctions', () => {
    const list = [j('new1', 'new'), j('old1', 'learned')] // weights 3 and 1, total 4
    expect(pickWeighted(list, 0.7)!.id).toBe('new1') // r=2.8 -> first
    expect(pickWeighted(list, 0.8)!.id).toBe('old1') // r=3.2 -> second
  })
})

describe('allCommandCards', () => {
  it('flattens every examiner command into a card', () => {
    const area = mkArea([
      j('a', 'new', [
        { command: 'c1', correctAction: 'x' },
        { command: 'c2', correctAction: 'y' },
      ]),
      j('b', 'new', [{ command: 'c3', correctAction: 'z' }]),
    ])
    const cards = allCommandCards(area)
    expect(cards).toHaveLength(3)
    expect(cards[0].junctionName).toBe('a')
    expect(cards[0].command.command).toBe('c1')
  })
})

describe('progress', () => {
  it('counts statuses and percentage learned', () => {
    const p = progress(mkArea([j('a', 'learned'), j('b', 'review'), j('c', 'new'), j('d', 'learned')]))
    expect(p.total).toBe(4)
    expect(p.learned).toBe(2)
    expect(p.review).toBe(1)
    expect(p.fresh).toBe(1)
    expect(p.pct).toBe(50)
  })
})
