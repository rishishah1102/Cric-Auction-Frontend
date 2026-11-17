// Splits a server error into per-field messages the form can show and a single
// banner (`form`) for everything else, so an unknown field key is never swallowed.
// `known` lists the field keys the form renders (prefix match, so "rules.increments"
// covers "rules.increments[0].from"). Pass `flat` to use pre-processed messages.
export function serverErrors(e, known, flat = e.fieldsFlat?.() || {}) {
  const out = {}
  const stray = []
  for (const [k, msg] of Object.entries(flat)) {
    if (known.some((n) => k === n || k.startsWith(n))) out[k] = msg
    else stray.push(msg)
  }
  if (stray.length || !Object.keys(out).length) out.form = stray.length ? stray.join(' ') : e.message
  return out
}
