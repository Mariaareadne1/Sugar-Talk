import { Color } from 'three'

export const DYES = ['#e3192f', '#f23d8c', '#ff7a14', '#ffc61a', '#1fa352', '#1b6fe0', '#7a3bc4', '#fff4e6'].map((c) => new Color(c))
/** How often each color comes out of the jar. */
export const MIX = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7]

export type Look = { name: string; frosting: Color; table: Color; piping: Color; ink: string }
const look = (name: string, frosting: string, piping: string, table: string, ink: string): Look =>
  ({ name, frosting: new Color(frosting), piping: new Color(piping), table: new Color(table), ink })

export const LOOKS: Look[] = [
  look('Strawberry', '#f8b3c7', '#fbc6d5', '#b3d0ea', '#3a1220'),
  look('Vanilla', '#fdf0d8', '#fff6e6', '#f08fae', '#4a1428'),
  look('Blueberry', '#a5c0f2', '#bdd1f7', '#f4d68c', '#33240a'),
  look('Chocolate', '#4b2a1c', '#5b3525', '#e79ab2', '#3d1523'),
]

const lum = (c: Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
/** 0 when a dye reads well on this frosting, up to 1 when it would disappear. */
export function fade(dye: Color, frosting: Color): number {
  const l = Math.abs(Math.sqrt(lum(dye)) - Math.sqrt(lum(frosting)))
  const hue = Math.hypot(dye.r - frosting.r, dye.g - frosting.g, dye.b - frosting.b)
  return Math.max(0, 1 - (l * 2.6 + hue * 0.25))
}
