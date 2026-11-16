// Values match the backend enums in internal/modules/user/service.go.
export const ROLES = [
  { value: 'batter', label: 'Batter' },
  { value: 'bowler', label: 'Bowler' },
  { value: 'allrounder', label: 'All-rounder' },
  { value: 'keeper', label: 'Keeper' },
]
export const HANDS = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
]
export const ORDERS = [
  { value: 'top', label: 'Top' },
  { value: 'middle', label: 'Middle' },
  { value: 'lower', label: 'Lower' },
]
export const BOWLING = [
  { value: 'pace', label: 'Pace' },
  { value: 'medium', label: 'Medium' },
  { value: 'off-spin', label: 'Off-spin' },
  { value: 'leg-spin', label: 'Leg-spin' },
  { value: 'left-arm-spin', label: 'Left-arm spin' },
  { value: 'none', label: "Doesn't bowl" },
]

export const labelOf = (list, v) => list.find((o) => o.value === v)?.label || ''
