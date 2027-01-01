import Transit

-- Elaborate the bounds against the actual theorem before exporting numeric controls.
def main : IO Unit := do
  for (l,u,m,M) in ([(1500000,1500000,500,500),(1400000,1600000,400,700),
      (1500000,1500000,400,600)] : List (Rat × Rat × Rat × Rat)) do
    if hl : 0 < l then
      if hu : l ≤ u then
        if hm : 0 < m then
          if hM : m ≤ M then
            have _ := Transit.bounded hl Rat.le_refl hu hm Rat.le_refl hM
            IO.println s!"{l},{u},{m},{M},{l/M},{u/m}"
