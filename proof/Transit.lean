import Init.Data.Rat.Lemmas

namespace Transit

-- Exact rational kilometres, kilometres per second and elapsed seconds.
theorem positive {a b : Rat} (h : 0 < a) (hab : a ≤ b) : 0 < b :=
  Rat.not_le.mp fun bad => Rat.not_le.mpr h (Rat.le_trans hab bad)

theorem corner {a b x y : Rat} (ha : 0 < a) (hab : a ≤ b)
    (hx : 0 < x) (hxy : x ≤ y) : a / y ≤ b / x := by
  rw [← Rat.not_lt, Rat.div_lt_iff hx, Rat.mul_comm (a / y),
    Rat.div_def, ← Rat.mul_assoc, ← Rat.div_def, Rat.lt_div_iff' (positive hx hxy)]
  exact Rat.not_lt.mpr (Rat.le_trans (Rat.mul_le_mul_of_nonneg_right hxy (Rat.le_of_lt ha))
    (Rat.mul_le_mul_of_nonneg_left hab (Rat.le_of_lt (positive hx hxy))))

theorem bounded {l d u m v M : Rat} (hl : 0 < l) (hld : l ≤ d) (hdu : d ≤ u)
    (hm : 0 < m) (hmv : m ≤ v) (hvM : v ≤ M) :
    l / M ≤ d / v ∧ d / v ≤ u / m :=
  ⟨corner hl hld (positive hm hmv) hvM, corner (positive hl hld) hdu hm hmv⟩

theorem fixed {d m v M : Rat} (hd : 0 < d) (hm : 0 < m) (hmv : m ≤ v) (hvM : v ≤ M) :
    d / M ≤ d / v ∧ d / v ≤ d / m :=
  bounded hd Rat.le_refl Rat.le_refl hm hmv hvM

-- The corner witnesses also apply when l = u or m = M.
theorem attained {l u m M : Rat} (hd : l ≤ u) (hv : m ≤ M) :
    ∀ t : Rat, t = l / M ∨ t = u / m →
      ∃ d v : Rat, l ≤ d ∧ d ≤ u ∧ m ≤ v ∧ v ≤ M ∧ t = d / v := by
  intro t ht
  cases ht with
  | inl h => exact ⟨l, M, Rat.le_refl, hd, hv, Rat.le_refl, h⟩
  | inr h => exact ⟨u, m, hd, Rat.le_refl, Rat.le_refl, hv, h⟩

#print axioms bounded
#print axioms fixed
#print axioms attained
end Transit
