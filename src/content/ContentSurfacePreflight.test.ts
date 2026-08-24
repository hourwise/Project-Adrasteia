import { describe, expect, it } from "vitest";
import {
  AUTHENTICATED_CONTENT_PREFLIGHT_CONTRACT_VERSION,
  CONTENT_RECEIPT_CANONICALIZATION_VERSION,
  CONTENT_SURFACE_CANONICALIZATION_VERSION,
  CONTENT_PREFLIGHT_CONTRACT_VERSION,
  AuthenticatedContentPreflightReceiptSchema,
  ContentPreflightReceiptSchema,
  canonicalizeContentPreflightReceiptBody,
  canonicalizeContentSurface,
  parseContentPreflightReceipt,
} from "./ContentSurfacePreflight";

const hash = "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const observation = {
  observationId: "observation_doc_001",
  source: { canonicalPath: "docs/input.md", contentHash: hash, sizeBytes: 128 },
  scannerRuntimeId: "ananke_preflight",
  scannerVersion: "0.1.0",
  contractVersion: CONTENT_PREFLIGHT_CONTRACT_VERSION,
  ruleSetVersion: "rules-2026-08",
  detectedType: "text/markdown",
  observedAt: "2026-08-24T12:00:00.000Z",
  structuralFacts: { lineCount: 4, hasLinks: false },
  riskFlags: [],
  outcome: "PASS" as const,
};

describe("Content Surface Preflight contract", () => {
  it("binds a clean full-content receipt to its observation", () => {
    const receipt = parseContentPreflightReceipt({
      receiptId: "receipt_doc_001",
      observation,
      decision: {
        decisionId: "decision_doc_001",
        observationId: observation.observationId,
        exposureLevel: "FULL_CONTENT",
        reasonCodes: ["SAFE_TEXT"],
        requiresApproval: false,
        policyVersion: "policy-2026-08",
        decidedAt: observation.observedAt,
      },
      emittedContentHash: hash,
      emittedSurfaceHash: hash,
      truncated: false,
    });

    expect(receipt.observation.source.contentHash).toBe(hash);
  });

  it("rejects missing source or emitted surface hashes", () => {
    expect(() => ContentPreflightReceiptSchema.parse({
      receiptId: "receipt_doc_001",
      observation: { ...observation, source: { canonicalPath: "docs/input.md", contentHash: "bad", sizeBytes: 1 } },
      decision: {
        decisionId: "decision_doc_001",
        observationId: observation.observationId,
        exposureLevel: "SELECTED_CONTENT",
        reasonCodes: ["SELECTED"],
        requiresApproval: false,
        policyVersion: "policy-2026-08",
        decidedAt: observation.observedAt,
      },
      truncated: false,
    })).toThrow();
  });

  it("rejects decisions that reference another observation", () => {
    expect(() => ContentPreflightReceiptSchema.parse({
      receiptId: "receipt_doc_001",
      observation,
      decision: {
        decisionId: "decision_doc_001",
        observationId: "observation_other",
        exposureLevel: "FULL_CONTENT",
        reasonCodes: ["SAFE_TEXT"],
        requiresApproval: false,
        policyVersion: "policy-2026-08",
        decidedAt: observation.observedAt,
      },
      emittedContentHash: hash,
      emittedSurfaceHash: hash,
      truncated: false,
    })).toThrow();
  });

  it("fails closed for scanner failures, derived-only results, and clean-pass contradictions", () => {
    const failed = { ...observation, outcome: "INSPECTION_FAILED" as const, riskFlags: ["PARSER_ERROR" as const] };
    expect(() => ContentPreflightReceiptSchema.parse({
      receiptId: "receipt_failed",
      observation: failed,
      decision: {
        decisionId: "decision_failed",
        observationId: failed.observationId,
        exposureLevel: "DERIVED_ONLY",
        reasonCodes: ["FAILED"],
        requiresApproval: false,
        policyVersion: "policy-2026-08",
        decidedAt: failed.observedAt,
      },
      emittedSurfaceHash: hash,
      truncated: false,
    })).toThrow();

    const derived = { ...observation, outcome: "DERIVED_ONLY" as const };
    expect(() => ContentPreflightReceiptSchema.parse({
      receiptId: "receipt_derived",
      observation: derived,
      decision: {
        decisionId: "decision_derived",
        observationId: derived.observationId,
        exposureLevel: "SELECTED_CONTENT",
        reasonCodes: ["DERIVED"],
        requiresApproval: false,
        policyVersion: "policy-2026-08",
        decidedAt: derived.observedAt,
      },
      emittedSurfaceHash: hash,
      truncated: false,
    })).toThrow();

    expect(() => ContentPreflightReceiptSchema.parse({
      receiptId: "receipt_risky",
      observation: { ...observation, riskFlags: ["SECRET_LIKE_CONTENT" as const] },
      decision: {
        decisionId: "decision_risky",
        observationId: observation.observationId,
        exposureLevel: "NONE",
        reasonCodes: ["RISK"],
        requiresApproval: false,
        policyVersion: "policy-2026-08",
        decidedAt: observation.observedAt,
      },
      truncated: false,
    })).toThrow();
  });

  it("requires a surface binding for truncation and approval identity for gated access", () => {
    expect(() => ContentPreflightReceiptSchema.parse({
      receiptId: "receipt_truncated",
      observation,
      decision: {
        decisionId: "decision_truncated",
        observationId: observation.observationId,
        exposureLevel: "SELECTED_CONTENT",
        reasonCodes: ["TRUNCATED"],
        requiresApproval: false,
        policyVersion: "policy-2026-08",
        decidedAt: observation.observedAt,
      },
      truncated: true,
    })).toThrow();

    expect(() => ContentPreflightReceiptSchema.parse({
      receiptId: "receipt_approval",
      observation,
      decision: {
        decisionId: "decision_approval",
        observationId: observation.observationId,
        exposureLevel: "FULL_CONTENT",
        reasonCodes: ["APPROVAL_REQUIRED"],
        requiresApproval: true,
        policyVersion: "policy-2026-08",
        decidedAt: observation.observedAt,
      },
      emittedContentHash: hash,
      emittedSurfaceHash: hash,
      truncated: false,
    })).toThrow();
  });

  it("validates the additive authenticated receipt and its mandatory bindings", () => {
    const body = {
      contractVersion: AUTHENTICATED_CONTENT_PREFLIGHT_CONTRACT_VERSION,
      receiptId: "receipt_authenticated_001",
      observation,
      decision: {
        decisionId: "decision_doc_001",
        observationId: observation.observationId,
        exposureLevel: "SELECTED_CONTENT" as const,
        reasonCodes: ["SELECTED"],
        requiresApproval: false,
        policyVersion: "policy-2026-08",
        decidedAt: observation.observedAt,
      },
      emittedContentHash: hash,
      emittedSurfaceHash: hash,
      truncated: false,
      issuer: { runtime: "ananke", instanceId: "ananke-test-001" },
      audience: { runtime: "mnemosyne" },
      context: {
        projectId: "project-fates",
        tenantId: "tenant-fates",
        workspaceId: "workspace-main",
        purpose: "persistent-memory-admission",
        destination: { runtime: "mnemosyne", agentId: "memory-admission" },
        requestId: "request-001",
        correlationId: "correlation-001",
      },
      issuedAt: "2026-08-24T12:00:00.000Z",
      expiresAt: "2026-08-24T12:05:00.000Z",
      nonce: "nonce-001",
      canonicalizationVersion: CONTENT_RECEIPT_CANONICALIZATION_VERSION,
      surfaceCanonicalizationVersion: CONTENT_SURFACE_CANONICALIZATION_VERSION,
      candidateCanonicalizationVersion: "mnemosyne-exact-surface-v1",
    };

    const receipt = AuthenticatedContentPreflightReceiptSchema.parse({
      ...body,
      signature: { algorithm: "Ed25519", keyId: "ananke-test-key", value: "AA==" },
    });

    expect(receipt.context.destination.runtime).toBe("mnemosyne");
    expect(canonicalizeContentPreflightReceiptBody(body)).toBe(canonicalizeContentPreflightReceiptBody({
      ...body,
      decision: { ...body.decision },
      context: { ...body.context },
    }));
    expect(canonicalizeContentSurface({ b: 2, a: 1 })).toBe('{"a":1,"b":2}');
  });

  it("rejects an authenticated receipt with missing identity, audience, or validity window", () => {
    const invalid = {
      contractVersion: AUTHENTICATED_CONTENT_PREFLIGHT_CONTRACT_VERSION,
      receiptId: "receipt-invalid",
      observation,
      decision: {
        decisionId: "decision-invalid",
        observationId: observation.observationId,
        exposureLevel: "SELECTED_CONTENT" as const,
        reasonCodes: ["SELECTED"],
        requiresApproval: false,
        policyVersion: "policy-2026-08",
        decidedAt: observation.observedAt,
      },
      emittedSurfaceHash: hash,
      truncated: false,
      issuer: { runtime: "ananke", instanceId: "ananke-test-001" },
      audience: { runtime: "mnemosyne" },
      context: {
        projectId: "project-fates",
        purpose: "persistent-memory-admission",
        destination: { runtime: "mnemosyne" },
        requestId: "request-001",
        correlationId: "correlation-001",
      },
      issuedAt: "2026-08-24T12:05:00.000Z",
      expiresAt: "2026-08-24T12:00:00.000Z",
      nonce: "nonce-invalid",
      canonicalizationVersion: CONTENT_RECEIPT_CANONICALIZATION_VERSION,
      surfaceCanonicalizationVersion: CONTENT_SURFACE_CANONICALIZATION_VERSION,
      candidateCanonicalizationVersion: "mnemosyne-exact-surface-v1",
      signature: { algorithm: "Ed25519", keyId: "ananke-test-key", value: "AA==" },
    };

    expect(() => AuthenticatedContentPreflightReceiptSchema.parse(invalid)).toThrow();
    expect(() => canonicalizeContentSurface("x", "wrong-version")).toThrow();
  });
});
