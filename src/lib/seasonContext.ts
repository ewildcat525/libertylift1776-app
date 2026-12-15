'use client'
import { createContext, useContext } from 'react'
import { seasonForDisplay, type Season } from './seasons'

export const SelectedSeason = createContext<Season | null>(null)

export function useSelectedSeason() {
  return useContext(SelectedSeason) ?? seasonForDisplay()
}
