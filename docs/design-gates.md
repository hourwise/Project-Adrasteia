# Design gates and unresolved decisions

Project Adrasteia owns the portable contract surface and structural validation. These gates do
not transfer runtime authority from Ananke or any other semantic owner.

The following items remain deliberately open. They must be decided by the named owner
before a future change turns them into normative protocol behaviour.

- **Package scope and publication:** current package name is `project-runtime-contracts`;
  scoped publication ownership is not assigned.
- **Horae session context:** `ExecutionContext` is a portable shape, not a decision that
  Horae creates or owns every session across runtimes.
- **Wildcard scopes:** no wildcard language or safety semantics are accepted.
- **Action outcomes:** Ananke owns domain outcome meaning; this package keeps `Result<T>`
  generic.
- **Negotiation sequencing:** the helpers are symmetric, but deployment ownership of
  host-led negotiation and its ordering relative to discovery is open.
- **Unknown union variants and new enum members:** receiving behaviour is not silently
  defined by this package; each owner must decide whether to reject, preserve, or ignore.
- **Correlation generation and canonicalization:** producers own generation; no shared
  uniqueness, canonical ordering, or serialization-order rule is defined.
- **Idempotency vocabulary:** `none`, `single_use`, and `bounded_replay` are portable
  declaration values for this working tree; Ananke must confirm their final safety and
  replay semantics before treating them as an enforcement contract.

## Closed gate: release classification

Strict semantic versions, identity-range consistency, agent-only delegation, required
delegation correlation, scope invariants, and manifest consistency are accepted as pre-release
corrections within unreleased protocol `1.4.0`. No public tag, npm publication, prior immutable
artifact, or established downstream package dependency was found. See
[ADR-0005](./decisions/ADR-0005-adoption-baseline-release-classification.md).

## Content-preflight review decision

The accepted contract standardizes source identity, observation facts, risk vocabulary, access
decisions, emitted-surface binding, and audit links. It does not standardize scanner internals,
policy reasons, admission states, provenance semantics, expiry, or transport.

- Ananke continues to own scan-evidence interpretation, policy decisions, approval binding,
  exposure reason codes, and enforcement.
- Mnemosyne continues to own provenance, reliability, memory admission, and context-pack
  semantics.
- Horae may later own routing/order policy, but its reviewed content-preflight ADR is proposed.
- Moirae Code owns presentation and approval UX, not the portable decision meaning.

Downstream adoption must validate the shared receipt structurally and apply local authority
rules. A valid receipt is evidence, not an approval or admission grant. Unknown or failed scan
results fail closed at each receiving boundary.
