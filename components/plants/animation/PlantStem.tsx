"use client"

import { type SVGProps } from "react"

type PlantStemProps = SVGProps<SVGPathElement>

/**
 * Stem / vine stroke. Length comes only from path geometry (`d`) as progress
 * moves — no dash draw-on (that fights live `d` updates and looks like beating).
 */
export function PlantStem({ className, opacity = 1, ...rest }: PlantStemProps) {
  return (
    <path
      {...rest}
      className={className ? `plant-stem ${className}` : "plant-stem"}
      fill={rest.fill ?? "none"}
      opacity={opacity}
    />
  )
}
