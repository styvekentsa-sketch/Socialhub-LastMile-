/**
 * Ressort amorti (integration semi-implicite, stable a pas variable).
 * stiffness : raideur ; damping : amortissement. damping < 2 * sqrt(stiffness) : depassement elastique
 * (reassemblage « spring »), damping >= : retour sans oscillation.
 */
export function createSpring({ stiffness = 120, damping = 14, value = 0 } = {}) {
  const state = { value, velocity: 0, target: value }

  return {
    get value() { return state.value },
    setTarget(target) { state.target = target },
    /** Place immediatement la valeur sur la cible (mouvement reduit). */
    snap(target = state.target) {
      state.target = target
      state.value = target
      state.velocity = 0
    },
    step(dt) {
      // Sous-pas pour rester stable meme a faible frequence d'images
      const steps = Math.max(1, Math.ceil(dt / (1 / 120)))
      const h = dt / steps
      for (let i = 0; i < steps; i += 1) {
        const force = stiffness * (state.target - state.value) - damping * state.velocity
        state.velocity += force * h
        state.value += state.velocity * h
      }
      return state.value
    },
    isSettled(epsilon = 1e-4) {
      return Math.abs(state.target - state.value) < epsilon && Math.abs(state.velocity) < epsilon
    },
  }
}

/** Amortissement exponentiel independant de la frequence d'images (scroll scrub). */
export const damp = (current, target, lambda, dt) => current + (target - current) * (1 - Math.exp(-lambda * dt))
