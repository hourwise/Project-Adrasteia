import { z } from "zod";
import { ISO8601TimestampSchema } from "../utils/Timestamp";
import { SemanticVersionSchema } from "../protocol/ProtocolVersion";

/** The first shared Content Surface Preflight contract version. */
export const CONTENT_PREFLIGHT_CONTRACT_VERSION = "1.0.0" as const;

/** Authenticated evidence is an additive contract; the 1.0.0 parser remains unchanged. */
export const AUTHENTICATED_CONTENT_PREFLIGHT_CONTRACT_VERSION = "1.1.0" as const;
export const CONTENT_RECEIPT_CANONICALIZATION_VERSION = "fates-content-receipt-json-v1" as const;
export const CONTENT_SURFACE_CANONICALIZATION_VERSION = "fates-content-surface-json-v1" as const;

const Sha256HashSchema = z.string().regex(/^sha256:[a-fA-F0-9]{64}$/, "Expected a sha256:<64 hex characters> hash");
const NonEmptyStringSchema = z.string().trim().min(1);
const SurfaceFactSchema = z.union([z.boolean(), z.number().finite(), z.string()]);

/** The maximum content surface an authority may expose to a caller. */
export const ContentExposureLevelSchema = z.enum([
  "NONE",
  "DERIVED_ONLY",
  "SANITIZED_METADATA",
  "SELECTED_CONTENT",
  "FULL_CONTENT",
]);
export type ContentExposureLevel = z.infer<typeof ContentExposureLevelSchema>;

/** The bounded result of observing a source. Unknown or failed results are not clean passes. */
export const ContentPreflightOutcomeSchema = z.enum([
  "PASS",
  "PASS_WITH_FLAGS",
  "DERIVED_ONLY",
  "QUARANTINED",
  "UNSUPPORTED",
  "RESOURCE_LIMIT_EXCEEDED",
  "INSPECTION_FAILED",
]);
export type ContentPreflightOutcome = z.infer<typeof ContentPreflightOutcomeSchema>;

/** Stable cross-runtime reason codes; scanner-specific details remain out of the contract. */
export const ContentRiskFlagSchema = z.enum([
  "INSTRUCTION_LIKE_CONTENT",
  "SECRET_LIKE_CONTENT",
  "TYPE_MISMATCH",
  "EMBEDDED_SCRIPT",
  "EMBEDDED_EXECUTABLE",
  "MACRO_PRESENT",
  "EXTERNAL_REFERENCE",
  "ENCRYPTED_CONTENT",
  "PASSWORD_PROTECTED",
  "ARCHIVE_NESTING",
  "DECOMPRESSION_RISK",
  "PATH_TRAVERSAL",
  "SYMLINK_ESCAPE",
  "ZERO_WIDTH_OR_HIDDEN_TEXT",
  "EXCESSIVE_SIZE",
  "EXCESSIVE_EXTRACTED_TEXT",
  "PARSER_ERROR",
  "UNKNOWN_FORMAT",
]);
export type ContentRiskFlag = z.infer<typeof ContentRiskFlagSchema>;

/** Stable identity of the bytes and source location being inspected. */
export const ContentSourceIdentitySchema = z.object({
  canonicalPath: NonEmptyStringSchema.optional(),
  sourceUri: NonEmptyStringSchema.optional(),
  contentHash: Sha256HashSchema,
  sizeBytes: z.number().int().nonnegative(),
}).superRefine((source, context) => {
  if (!source.canonicalPath && !source.sourceUri) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["canonicalPath"],
      message: "A canonicalPath or sourceUri is required",
    });
  }
});
export type ContentSourceIdentity = z.infer<typeof ContentSourceIdentitySchema>;

/** Version and policy provenance for a scanner result. */
export const ContentPreflightVersionSchema = z.object({
  contractVersion: SemanticVersionSchema,
  implementationVersion: SemanticVersionSchema.optional(),
  ruleSetVersion: NonEmptyStringSchema,
  policyProfileId: NonEmptyStringSchema.optional(),
});
export type ContentPreflightVersion = z.infer<typeof ContentPreflightVersionSchema>;

/** Facts observed by a scanner. Values are intentionally bounded and portable. */
export const ContentSurfaceObservationSchema = z.object({
  observationId: NonEmptyStringSchema,
  source: ContentSourceIdentitySchema,
  scannerRuntimeId: NonEmptyStringSchema,
  scannerVersion: NonEmptyStringSchema,
  scannerPolicyId: NonEmptyStringSchema.optional(),
  contractVersion: SemanticVersionSchema,
  implementationVersion: SemanticVersionSchema.optional(),
  ruleSetVersion: NonEmptyStringSchema,
  policyProfileId: NonEmptyStringSchema.optional(),
  detectedType: NonEmptyStringSchema,
  observedAt: ISO8601TimestampSchema,
  structuralFacts: z.record(SurfaceFactSchema),
  riskFlags: z.array(ContentRiskFlagSchema),
  outcome: ContentPreflightOutcomeSchema,
});
export type ContentSurfaceObservation = z.infer<typeof ContentSurfaceObservationSchema>;

/** Authority decision over the observation, kept separate from scanner facts. */
export const ContentAccessDecisionSchema = z.object({
  decisionId: NonEmptyStringSchema,
  observationId: NonEmptyStringSchema,
  exposureLevel: ContentExposureLevelSchema,
  permittedFields: z.array(NonEmptyStringSchema).optional(),
  omittedFields: z.array(NonEmptyStringSchema).optional(),
  reasonCodes: z.array(NonEmptyStringSchema).min(1),
  requiresApproval: z.boolean(),
  approvalId: NonEmptyStringSchema.optional(),
  policyVersion: NonEmptyStringSchema,
  decidedAt: ISO8601TimestampSchema,
}).superRefine((decision, context) => {
  if (decision.requiresApproval && !decision.approvalId) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["approvalId"],
      message: "An approvalId is required when requiresApproval is true",
    });
  }
});
export type ContentAccessDecision = z.infer<typeof ContentAccessDecisionSchema>;

/**
 * A receipt binds the scanner observation, authority decision, source bytes,
 * and the exact surface emitted to a downstream runtime.
 */
export const ContentPreflightReceiptSchema = z.object({
  receiptId: NonEmptyStringSchema,
  observation: ContentSurfaceObservationSchema,
  decision: ContentAccessDecisionSchema,
  emittedContentHash: Sha256HashSchema.optional(),
  emittedSurfaceHash: Sha256HashSchema.optional(),
  truncated: z.boolean(),
  previousReceiptHash: Sha256HashSchema.optional(),
  signature: NonEmptyStringSchema.optional(),
}).superRefine((receipt, context) => {
  const { observation, decision } = receipt;
  if (decision.observationId !== observation.observationId) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["decision", "observationId"],
      message: "Decision must reference the embedded observation",
    });
  }

  if (decision.exposureLevel === "NONE") {
    if (receipt.emittedContentHash || receipt.emittedSurfaceHash || receipt.truncated) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["decision", "exposureLevel"],
        message: "NONE exposure cannot emit content, a surface hash, or a truncated surface",
      });
    }
  } else if (!receipt.emittedSurfaceHash) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["emittedSurfaceHash"],
      message: "Every non-NONE exposure must bind an emitted surface hash",
    });
  }

  if (receipt.truncated && !receipt.emittedSurfaceHash) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["emittedSurfaceHash"],
      message: "A truncated surface must bind an emitted surface hash",
    });
  }

  if (observation.outcome === "DERIVED_ONLY" && !["NONE", "DERIVED_ONLY"].includes(decision.exposureLevel)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["decision", "exposureLevel"],
      message: "DERIVED_ONLY observations cannot expose content surfaces",
    });
  }

  if (["QUARANTINED", "UNSUPPORTED", "RESOURCE_LIMIT_EXCEEDED", "INSPECTION_FAILED"].includes(observation.outcome)
      && decision.exposureLevel !== "NONE") {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["decision", "exposureLevel"],
      message: "Failed or quarantined observations fail closed to NONE exposure",
    });
  }

  if (observation.outcome === "PASS" && observation.riskFlags.length > 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["observation", "outcome"],
      message: "An observation with risk flags must not report a clean PASS",
    });
  }
});
export type ContentPreflightReceipt = z.infer<typeof ContentPreflightReceiptSchema>;

export const ContentReceiptIssuerSchema = z.object({
  runtime: NonEmptyStringSchema,
  instanceId: NonEmptyStringSchema,
});
export type ContentReceiptIssuer = z.infer<typeof ContentReceiptIssuerSchema>;

export const ContentReceiptAudienceSchema = z.object({
  runtime: NonEmptyStringSchema,
});
export type ContentReceiptAudience = z.infer<typeof ContentReceiptAudienceSchema>;

export const ContentReceiptDestinationSchema = z.object({
  runtime: NonEmptyStringSchema,
  agentId: NonEmptyStringSchema.optional(),
});
export type ContentReceiptDestination = z.infer<typeof ContentReceiptDestinationSchema>;

export const ContentReceiptContextBindingSchema = z.object({
  projectId: NonEmptyStringSchema,
  tenantId: NonEmptyStringSchema.optional(),
  workspaceId: NonEmptyStringSchema.optional(),
  vaultId: NonEmptyStringSchema.optional(),
  purpose: NonEmptyStringSchema,
  destination: ContentReceiptDestinationSchema,
  requestId: NonEmptyStringSchema,
  correlationId: NonEmptyStringSchema,
});
export type ContentReceiptContextBinding = z.infer<typeof ContentReceiptContextBindingSchema>;

export const ContentReceiptSignatureSchema = z.object({
  algorithm: z.literal("Ed25519"),
  keyId: NonEmptyStringSchema,
  value: z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/, "Expected a base64 signature"),
});
export type ContentReceiptSignature = z.infer<typeof ContentReceiptSignatureSchema>;

/**
 * The signed body for authenticated receipts. `signature` is deliberately
 * outside this schema so it cannot be included in the signed bytes.
 */
export const AuthenticatedContentPreflightReceiptBodySchema = z.object({
  contractVersion: z.literal(AUTHENTICATED_CONTENT_PREFLIGHT_CONTRACT_VERSION),
  receiptId: NonEmptyStringSchema,
  observation: ContentSurfaceObservationSchema,
  decision: ContentAccessDecisionSchema,
  emittedContentHash: Sha256HashSchema.optional(),
  emittedSurfaceHash: Sha256HashSchema.optional(),
  truncated: z.boolean(),
  issuer: ContentReceiptIssuerSchema,
  audience: ContentReceiptAudienceSchema,
  context: ContentReceiptContextBindingSchema,
  issuedAt: ISO8601TimestampSchema,
  expiresAt: ISO8601TimestampSchema,
  nonce: NonEmptyStringSchema,
  canonicalizationVersion: z.literal(CONTENT_RECEIPT_CANONICALIZATION_VERSION),
  surfaceCanonicalizationVersion: z.literal(CONTENT_SURFACE_CANONICALIZATION_VERSION),
  candidateCanonicalizationVersion: NonEmptyStringSchema,
}).superRefine((receipt, context) => {
  if (receipt.decision.observationId !== receipt.observation.observationId) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["decision", "observationId"],
      message: "Decision must reference the embedded observation",
    });
  }
  if (receipt.decision.exposureLevel === "NONE") {
    if (receipt.emittedContentHash || receipt.emittedSurfaceHash || receipt.truncated) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["decision", "exposureLevel"],
        message: "NONE exposure cannot emit content, a surface hash, or a truncated surface",
      });
    }
  } else if (!receipt.emittedSurfaceHash) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["emittedSurfaceHash"],
      message: "Every non-NONE exposure must bind an emitted surface hash",
    });
  }
  if (receipt.truncated && !receipt.emittedSurfaceHash) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["emittedSurfaceHash"],
      message: "A truncated surface must bind an emitted surface hash",
    });
  }
  if (receipt.observation.outcome === "DERIVED_ONLY" && !["NONE", "DERIVED_ONLY"].includes(receipt.decision.exposureLevel)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["decision", "exposureLevel"],
      message: "DERIVED_ONLY observations cannot expose content surfaces",
    });
  }
  if (["QUARANTINED", "UNSUPPORTED", "RESOURCE_LIMIT_EXCEEDED", "INSPECTION_FAILED"].includes(receipt.observation.outcome)
      && receipt.decision.exposureLevel !== "NONE") {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["decision", "exposureLevel"],
      message: "Failed or quarantined observations fail closed to NONE exposure",
    });
  }
  if (receipt.observation.outcome === "PASS" && receipt.observation.riskFlags.length > 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["observation", "outcome"],
      message: "An observation with risk flags must not report a clean PASS",
    });
  }
  const issuedAt = Date.parse(receipt.issuedAt);
  const expiresAt = Date.parse(receipt.expiresAt);
  if (!Number.isFinite(issuedAt) || !Number.isFinite(expiresAt) || issuedAt >= expiresAt) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["expiresAt"],
      message: "expiresAt must be later than issuedAt",
    });
  }
});
export type AuthenticatedContentPreflightReceiptBody = z.infer<typeof AuthenticatedContentPreflightReceiptBodySchema>;

export const AuthenticatedContentPreflightReceiptSchema = z.intersection(
  AuthenticatedContentPreflightReceiptBodySchema,
  z.object({ signature: ContentReceiptSignatureSchema }),
);
export type AuthenticatedContentPreflightReceipt = z.infer<typeof AuthenticatedContentPreflightReceiptSchema>;

/** Explicit, deterministic JSON canonicalization used by the receipt protocol. */
export function canonicalizeContentPreflightReceiptBody(value: unknown): string {
  return canonicalJson(AuthenticatedContentPreflightReceiptBodySchema.parse(value));
}

/** Canonical bytes used when hashing the exact released surface. */
export function canonicalizeContentSurface(value: unknown, version: string = CONTENT_SURFACE_CANONICALIZATION_VERSION): string {
  if (version !== CONTENT_SURFACE_CANONICALIZATION_VERSION) {
    throw new Error(`Unsupported content surface canonicalization version: ${version}`);
  }
  return canonicalJson(value);
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Canonical JSON does not support non-finite numbers");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(",")}}`;
  }
  throw new TypeError("Canonical JSON does not support this value");
}

/** References used when a host records the preflight in its audit stream. */
export const ContentPreflightAuditLinkSchema = z.object({
  observationId: NonEmptyStringSchema,
  decisionId: NonEmptyStringSchema,
  receiptId: NonEmptyStringSchema,
  sourceContentHash: Sha256HashSchema,
  emittedSurfaceHash: Sha256HashSchema.optional(),
  scannerRuntimeId: NonEmptyStringSchema,
  scannerVersion: NonEmptyStringSchema,
  ruleSetVersion: NonEmptyStringSchema,
  policyProfileId: NonEmptyStringSchema.optional(),
  occurredAt: ISO8601TimestampSchema,
});
export type ContentPreflightAuditLink = z.infer<typeof ContentPreflightAuditLinkSchema>;

/** Fail-closed parser used by consumers instead of accepting structural lookalikes. */
export function parseContentPreflightReceipt(value: unknown): ContentPreflightReceipt {
  return ContentPreflightReceiptSchema.parse(value);
}
