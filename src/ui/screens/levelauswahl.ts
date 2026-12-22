import { GAST, type LevelId } from '../../shared/types'
import { LEVEL_VORGABEN } from '../../sim/constants'
import { kartenBild, ortBild, ronja, sprite } from '../bilder'
import { h, knopf, zeichnung } from '../dom'
import type { Profil } from '../storage'
import { symbol } from '../symbole'
import { LANDSCHAFT } from '../szenen'
import { MENUE } from '../texte'
import { avatar } from './spieler'

/** Mitte der Rundbilder in Prozent des Kartenbilds (16:9), gleich wie ORTE in grafik/karte.py: Durch sie führt der Weg. */
const ORTE: readonly [number, number][] = [
  [10, 61.6],
  [26, 38.7],
  [42, 61.6],
  [58, 38.7],
  [74, 61.6],
  [90, 38.7],
]
/** Pfoten zwischen zwei Orten, als Anteil des Weges vom unteren Ort aus (oben ist das Schild im Weg). */
const SCHRITTE = [0.41, 0.52]
/** Abstand der Pfoten von der Wegmitte in Prozent der Bildbreite */
const SPURWEITE = 0.6

const weltVon = (id: LevelId) => LEVEL_VORGABEN[id]!.world

export function levelauswahl(o: {
  profil: Profil
  ton: HTMLElement
  zurueck(): void
  bestenliste(): void
  spieler(): void
  waehle(id: LevelId): void
  gesperrt(text: string): void
}): HTMLElement {
  const { profil } = o
  const name = profil.nick || MENUE.ohneNamen
  const karte = h(
    'div',
    { class: 'karte' },
    kartenBild(() => zeichnung(LANDSCHAFT)),
  )

  for (let id = 1; id < ORTE.length; id++) {
    const [x1, y1] = ORTE[id - 1]!
    const [x2, y2] = ORTE[id]!
    for (const [k, anteil] of SCHRITTE.entries()) {
      const t = y1 > y2 ? anteil : 1 - anteil
      // Wie weg_punkte in grafik/karte.py: waagrecht am Ort, dazwischen geschwungen. Gerechnet in Bildbreiten.
      const hoch = ((y2 - y1) * 9) / 16
      const steigung = Math.atan2(((hoch * Math.PI) / 2) * Math.sin(Math.PI * t), x2 - x1)
      const seite = k % 2 ? SPURWEITE : -SPURWEITE
      const x = x1 + (x2 - x1) * t - Math.sin(steigung) * seite
      const y = (y1 * 9) / 16 + (hoch * (1 - Math.cos(Math.PI * t))) / 2 + Math.cos(steigung) * seite
      const pfote = symbol('pfote', `spur ${id <= profil.unlocked ? 'an' : ''}`)
      pfote.style.cssText = `left:${x}%;top:${(y * 16) / 9}%;rotate:${steigung + Math.PI / 2}rad`
      karte.append(pfote)
    }
  }

  const liste = h('ol', { class: 'orte' })
  for (const [i, [x, y]] of ORTE.entries()) {
    const id = i as LevelId
    const welt = weltVon(id)
    const text = MENUE.orte[welt].name
    const offen = id <= profil.unlocked
    const sterne = profil.stars[id]
    const dran = offen && id === profil.unlocked && !sterne
    const anzahl = sterne?.filter(Boolean).length ?? 0
    const knoten = h(
      'button',
      {
        type: 'button',
        class: `ort ${offen ? '' : 'zu'} ${dran ? 'dran' : ''}`,
        'data-level': id,
        'aria-disabled': !offen && 'true',
        'aria-label': `${MENUE.level(id, text)}, ${offen ? MENUE.sterneVon3(anzahl) : MENUE.gesperrt}`,
      },
      h('span', { class: 'ort-bild' }, ortBild(welt), !offen && symbol('schloss', 'ort-schloss')),
      sterne && sprite(`hund_${GAST[id]}`, 'ort-gast'),
      dran && ronja('sitz', 'ort-ronja'),
      h('span', { class: 'ort-schild' }, id > 0 && h('b', {}, String(id)), text),
      h(
        'span',
        { class: 'ort-sterne' },
        ...[0, 1, 2].map((s) => symbol(sterne?.[s] ? 'stern' : 'stern_leer')),
      ),
    )
    knoten.addEventListener('click', () => {
      if (offen) return o.waehle(id)
      o.gesperrt(MENUE.zuerst(MENUE.orte[weltVon(profil.unlocked)].name))
      knoten.classList.remove('wackelt')
      void knoten.offsetWidth
      knoten.classList.add('wackelt')
    })
    liste.append(h('li', { style: `--x:${x}%;top:${y}%` }, knoten))
  }
  karte.append(liste)

  const spieler = h(
    'button',
    { type: 'button', class: 'knopf neben spieler-knopf', 'aria-label': MENUE.spielerWechseln(name) },
    avatar(profil.nick, 0),
    h('span', { class: 'nick' }, name),
  )
  spieler.addEventListener('click', o.spieler)

  return h(
    'section',
    { class: 'schirm levels', 'aria-labelledby': 'levels-titel' },
    h(
      'header',
      { class: 'kopf' },
      knopf(MENUE.zurueck, o.zurueck, { symbol: 'zurueck', rund: true }),
      h('h2', { id: 'levels-titel' }, MENUE.wohin),
      spieler,
      knopf(MENUE.bestenliste, o.bestenliste, { symbol: 'pokal', rund: true }),
      o.ton,
    ),
    karte,
  )
}
