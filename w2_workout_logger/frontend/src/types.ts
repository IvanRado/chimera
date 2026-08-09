export type Unit = 'LBS' | 'KG'

export interface Exercise {
  uuid: string
  name: string
  weight: string | number
  unit: Unit
  date: string
  reps: number
}

export interface WorkoutSession {
  date: string
  exercises: Exercise[]
}
