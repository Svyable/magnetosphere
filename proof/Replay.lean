import Lean.Replay
import Lean
open Lean
def main : IO Unit := do
  initSearchPath (← findSysroot)
  let (data, _) ← readModuleData "Transit.olean"
  let env ← importModules data.imports {}
  let mut defs := {}
  for c in data.constants do
    if c.isUnsafe || c.isPartial || c.isAxiom then throw (IO.userError "unexpected declaration")
    defs := Std.HashMap.insert defs c.name c
  let checked ← Lean.Environment.replay defs env
  for name in [`Transit.fixed, `Transit.bounded, `Transit.attained] do
    unless checked.contains name do throw (IO.userError "missing theorem")
  IO.println s!"Replayed {defs.size} declarations"
