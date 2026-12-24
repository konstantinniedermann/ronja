import { audio } from '../../audio/audio'
import { punkteTeile, stars, type PunkteArt } from '../../shared/score'
import { GAST, LETZTES_LEVEL, type LevelDef, type RunResult } from '../../shared/types'
import { ortBild, ronja, sprite, wenigBewegung } from '../bilder'
import { h, knopf, spaeter, zahl } from '../dom'
import { symbol, type SymbolName } from '../symbole'
import { MENUE } from '../texte'

export interface ResultatDaten {
  lauf: RunResult
  level: LevelDef
  score: number
  neuerBestwert: boolean
  bestwert: number | undefined
  /** Kissen dieses Levels aus allen Läufen */
  kissen: readonly number[]
}

const ZEILEN: Record<PunkteArt, SymbolName> = {
  knochen: 'knochen',
  kissen: 'kissen',
  ko: 'geraet',
  serie: 'serie',
  herzen: 'herz',
  fehlerfrei: 'schild',
  zeit: 'uhr',
}
const STERN_AB = 500
const STERN_TAKT = 480
const ZEILE_TAKT = 260

export function resultat(o: {
  daten: ResultatDaten
  /** Schon gezeigt: ohne Feier gleich den Endstand. */
  ruhig: boolean
  weiter(): void
  nochmal(): void
  teilen(): void
  bestenliste(): void
  levels(): void
}): HTMLElement {
  const { lauf, level, score, neuerBestwert, bestwert, kissen } = o.daten
  const gewertet = lauf.level > 0
  const erreicht = stars(lauf, kissen)
  const alle = erreicht.fehlerfrei && erreicht.kissen
  const { im } = MENUE.orte[level.world]
  const gast = GAST[lauf.level]

  const sterne = (['ziel', 'fehlerfrei', 'kissen'] as const).map((art) => {
    const an = erreicht[art]
    return {
      an,
      el: h(
        'li',
        { class: `ergebnis-stern ${an ? 'geholt' : ''}` },
        h('span', { class: 'stern-platz' }, symbol('stern_leer'), an && symbol('stern', 'stern-voll')),
        art === 'kissen' && !an
          ? h('span', { class: 'kissen-stand' }, MENUE.kissenGefunden(kissen.length))
          : h('span', {}, MENUE.stern[art]),
      ),
    }
  })

  const teile = punkteTeile(lauf, level)
  const zeilen = (Object.keys(ZEILEN) as PunkteArt[])
    .filter((art) => teile[art] > 0)
    .map((art) => ({
      punkte: teile[art],
      el: h(
        'li',
        { title: MENUE.teile[art] },
        symbol(ZEILEN[art]),
        h('span', { class: 'nur-vorlesen' }, MENUE.teile[art]),
        h('b', {}, `+${zahl(teile[art])}`),
      ),
    }))
  const summe = h('b', { class: 'summe-zahl' }, '0')
  const stempel = neuerBestwert && h('p', { class: 'stempel' }, MENUE.neuerBestwert)

  const el = h(
    'section',
    { class: 'schirm resultat', 'data-welt': level.world, 'aria-labelledby': 'resultat-titel' },
    h('div', { class: 'strahlen' }),
    h(
      'div',
      { class: 'resultat-figur' },
      h('div', { class: 'medaillon' }, ortBild(level.world)),
      sprite(`hund_${gast}`, 'gast'),
      ronja('schmusen'),
      h('p', { class: 'band' }, MENUE.gastFreut(gast[0]!.toUpperCase() + gast.slice(1))),
    ),
    h(
      'div',
      { class: 'decke resultat-tafel' },
      stempel,
      h(
        'h2',
        { id: 'resultat-titel', class: 'schleife' },
        symbol('pfote'),
        h('span', {}, lauf.level === LETZTES_LEVEL ? MENUE.finale : alle ? MENUE.perfekt : MENUE.geschafft),
        symbol('pfote'),
      ),
      h('ul', { class: 'ergebnis-sterne' }, ...sterne.map((s) => s.el)),
      gewertet
        ? h(
            'div',
            { class: 'punkte' },
            h(
              'p',
              { class: 'summe' },
              summe,
              h(
                'span',
                { class: 'summe-text' },
                h('span', {}, MENUE.punkte),
                !neuerBestwert &&
                  bestwert !== undefined &&
                  h('span', { class: 'bestwert' }, MENUE.bestwert(zahl(bestwert))),
              ),
            ),
            h(
              'ul',
              // Mehr als vier teilen sich gleichmässig auf zwei Reihen auf.
              {
                class: 'zeilen',
                style: `--je: ${zeilen.length > 4 ? Math.ceil(zeilen.length / 2) : zeilen.length}`,
              },
              ...zeilen.map((z) => z.el),
            ),
          )
        : h('p', { class: 'tutorial-fertig' }, MENUE.tutorialFertig),
    ),
    h(
      'div',
      { class: 'fussleiste' },
      knopf(MENUE.levelauswahl, o.levels, { symbol: 'karte', rund: true }),
      gewertet && knopf(MENUE.bestenliste, o.bestenliste, { symbol: 'pokal', rund: true }),
      gewertet && knopf(MENUE.teilen, o.teilen, { symbol: 'teilen', rund: true }),
      knopf(MENUE.nochmalSpielen, o.nochmal, { symbol: 'nochmal', art: 'still' }),
      knopf(MENUE.weiter, o.weiter, { symbol: 'weiter', art: 'haupt' }),
    ),
    h('p', { class: 'nur-vorlesen', role: 'status' }, gewertet && `${zahl(score)} ${MENUE.punkte} ${im}`),
  )

  let fertig = false
  const beenden = () => {
    fertig = true
    el.classList.add('fertig')
    for (const s of sterne) if (s.an) s.el.classList.add('an')
    for (const z of zeilen) z.el.classList.add('an')
    summe.textContent = zahl(score)
  }
  if (o.ruhig || wenigBewegung()) {
    beenden()
    return el
  }

  const dann = (ms: number, tun: () => void) => setTimeout(() => !fertig && el.isConnected && tun(), ms)
  let t = STERN_AB
  for (const s of sterne) {
    if (s.an)
      dann(t, () => {
        s.el.classList.add('an')
        audio.play('kissen')
      })
    t += s.an ? STERN_TAKT : 120
  }
  let stand = 0
  for (const z of zeilen) {
    const von = stand
    stand += z.punkte
    dann(t, () => {
      z.el.classList.add('an')
      audio.play('knochen')
      const beginn = performance.now()
      const zaehle = (jetzt: number) => {
        if (fertig || !el.isConnected) return
        const anteil = Math.min(1, Math.max(0, (jetzt - beginn) / (ZEILE_TAKT * 0.9)))
        summe.textContent = zahl(Math.round(von + z.punkte * anteil))
        if (anteil < 1) requestAnimationFrame(zaehle)
      }
      requestAnimationFrame(zaehle)
    })
    t += ZEILE_TAKT
  }
  dann(t + 150, () => {
    beenden()
    if (neuerBestwert) audio.play('ziel')
  })
  // Wer nicht warten mag, tippt irgendwohin. Der letzte Sprungtipp zählt noch nicht dazu.
  spaeter(document.body, STERN_AB, () => el.addEventListener('pointerdown', () => !fertig && beenden()))
  return el
}
