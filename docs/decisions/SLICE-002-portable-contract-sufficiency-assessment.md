# Slice 02 Portable Contract Sufficiency Assessment

## Status

Owner assessment — proposed decision note, not a package or protocol change.

## Scope

This assessment evaluates the planned FATES-SLICE-002 bounded fixture inspection route against the Project Adrasteia Stage-A package at commit 124b6aee2629a3147739934ad5f1b45b32c8ba46. It does not add a type, publish a package, alter the Fates Runtime Protocol, or authorize runtime implementation.

The candidate is one local read-only action, fates.slice02.inspect-fixed-fixture.v1. Its future topology is separate local processes over loopback HTTP, with a constrained Moirae host calling Horae and Horae relaying to Ananke. Ananke remains the action authority and physical fixture reader.

## Conclusion

The existing portable contracts are sufficient for the planned design. No Project Adrasteia change is currently approved or required.

The shared protocol should continue to represent neutral structure. Ananke policy/decision details, Horae route/endpoint/freshness details, Moirae host presentation, fixture identity, request-schema digest, and test-harness receipts remain domain-local because the current evidence does not establish a reusable shape required by two or more runtimes.

## Field mapping

| Planned shared field | Existing Adrasteia representation | Assessment | Owning runtime where behaviour lives |
| --- | --- | --- | --- |
| Runtime and instance identity | RuntimeIdentitySchema and RuntimeRegistrationSchema | Adequate descriptive identity | Each runtime validates/attests its own identity |
| Authenticated and acting principals | PrincipalIdentity, DualPrincipalContext, AgentExecutionContext | Adequate structural distinction; schema is not authentication | Host and Ananke |
| Tenant/project/workspace and bounded resources | ExecutionContext and ResourceScope | Adequate; bounded scopes reject unagreed wildcard semantics | Host, Horae, Ananke |
| Action/capability identifier | Capability id and CorrelationContext actionId | Adequate neutral identifiers | Ananke owns exact registered action |
| Correlation and producer linkage | CorrelationContext and RuntimeCorrelationEnvelope | Adequate for request/correlation/causation/session/action and references | All producers preserve; no producer gains authority |
| Protocol compatibility | ProtocolVersion, ProtocolCompatibility, CompatibilityManifest | Adequate semantic negotiation vocabulary | Horae admission |
| Runtime readiness/health/registration | RuntimeReadiness, RuntimeHealth, RuntimeRegistration | Adequate representation; freshness threshold is local | Horae |
| Lifecycle/cancellation vocabulary | RuntimeLifecycle and existing result/error structures | Adequate for structural state; no Slice 02 workflow semantics required | Horae local handoff |
| Origin runtime reference | RuntimeIdentity, RuntimeCorrelationEnvelope, audit/state references | Adequate runtime identity reference | Horae owns route-origin receipt verification |
| Schema/version reference | protocol/version and metadata fields | No generic request-schema hash is currently needed | Horae/Ananke local evidence |
| Validity/expiry | StateHandleReference expiry and local authority policy/approval expiry | Local authority evidence is sufficient | Ananke |
| Decision/audit reference | approvalReference and AuditReference | Adequate opaque references; no generic decision payload is needed | Ananke |
| Typed result | Result<T> and RuntimeError | Adequate generic envelope | Ananke produces; Horae relays; Moirae renders |

## Why local receipts remain local

A Slice 02 origin receipt combines a fixed test topology, particular loopback endpoints, locked checkpoint expectations, a local request schema digest, a one-fixture identifier, and a test-harness freshness bound. Those are not portable protocol semantics merely because several runtimes observe them.

Likewise, an Ananke decision record contains policy version, canonical action binding, approval/pre-authorisation state, audit identity, actual fixture digest, and read-attempt evidence. It is authority-owned evidence, not a neutral multi-runtime decision engine.

Horae route identifiers, endpoint identity drift checks, 1,000 ms readiness threshold, transport timeout, and relay result taxonomy are orchestration-local. Moirae result presentation and bypass limitations are host-local. Keeping them local prevents a fixture-specific or behavioural contract from entering the shared package.

## Reopening criteria

A Runtime Contracts proposal may be reopened only when all of the following evidence exists:

1. at least two independently owned runtimes require the same neutral structural field;
2. retaining local shapes would create incompatible duplicate representations;
3. the field can be described without policy, credential, transport, workflow, fixture, or implementation behaviour;
4. a versioning, compatibility, migration, and downstream-adoption analysis is supplied;
5. owner review confirms it is not solely a Slice 02 convenience field;
6. a proposed test proves structural validation without claiming authority or execution.

Examples that do not meet the threshold by themselves are a fixture path, fixture digest, local endpoint, local timeout, direct route token, policy decision body, or a generic action-dispatch API.

## Decision and checkpoint implication

No package or protocol version change is approved. The existing Stage-A package remains the portable baseline. A future consumer checkpoint should cite this assessment, identify its own local request/route/decision schemas, and record their digest/version as owner evidence. It must not report those local schemas as new Project Adrasteia protocol fields.

## Non-implementation confirmation

This assessment is documentation only. It leaves all exports, schemas, tests, package metadata, release artifacts, and protocol versions unchanged.
