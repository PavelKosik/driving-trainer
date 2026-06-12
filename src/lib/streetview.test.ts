import { describe, it, expect } from 'vitest'
import { streetViewEmbedUrl, streetViewExternalUrl } from './streetview'

const base = { lat: 50.06, lng: 14.43, heading: 120, pitch: 0, fov: 90 }

describe('streetViewEmbedUrl', () => {
  it('includes the key, location and heading', () => {
    const url = streetViewEmbedUrl(base, 'KEY123')
    expect(url).toContain('/maps/embed/v1/streetview')
    expect(url).toContain('key=KEY123')
    expect(url).toContain('location=50.06%2C14.43')
    expect(url).toContain('heading=120')
  })
  it('prefers a panoId over coordinates when present', () => {
    const url = streetViewEmbedUrl({ ...base, panoId: 'ABC' }, 'K')
    expect(url).toContain('pano=ABC')
    expect(url).not.toContain('location=')
  })
  it('defaults fov to 90 when omitted', () => {
    const url = streetViewEmbedUrl({ lat: 1, lng: 2 }, 'K')
    expect(url).toContain('fov=90')
  })
})

describe('streetViewExternalUrl', () => {
  it('builds a keyless pano-action Maps url', () => {
    const url = streetViewExternalUrl(base)
    expect(url).toContain('map_action=pano')
    expect(url).toContain('viewpoint=50.06%2C14.43')
    expect(url).toContain('heading=120')
  })
})
