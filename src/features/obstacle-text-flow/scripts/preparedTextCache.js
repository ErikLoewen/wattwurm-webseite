export function initPreparedTextCache({
  pretextAdapter
} = {}) {
  const entriesBySignature = new Map();
  const signaturesByContainerId = new Map();
  const revisionsByContainerId = new Map();
  let preparationCount = 0;
  let preparationInvalidationReason = null;

  return {
    prepare,
    invalidate,
    getSnapshot,
    clear
  };

  function prepare({
    containerId,
    contentSnapshot,
    typographySnapshot,
    reason = "refresh"
  } = {}) {
    const signature = createPreparationSignature({
      contentSnapshot,
      typographySnapshot
    });
    const previousSignature = signaturesByContainerId.get(containerId) || "";
    const cachedEntry = entriesBySignature.get(signature);

    if (cachedEntry) {
      updateContainerSignature({
        containerId,
        previousSignature,
        nextSignature: signature
      });
      return {
        ...createPublicEntry(cachedEntry),
        preparationRevision: revisionsByContainerId.get(containerId) || 0,
        cacheHit: true
      };
    }

    const prepared = pretextAdapter.prepareWithSegments(
      contentSnapshot.text,
      typographySnapshot.font,
      typographySnapshot.pretextOptions
    );
    const entry = {
      prepared,
      signature,
      sourceSignature: contentSnapshot.signature,
      typographySignature: typographySnapshot.signature
    };

    entriesBySignature.set(signature, entry);
    updateContainerSignature({
      containerId,
      previousSignature,
      nextSignature: signature
    });
    preparationCount += 1;
    preparationInvalidationReason = getInvalidationReason({
      previousSignature,
      nextSignature: signature,
      reason
    });

    return {
      ...createPublicEntry(entry),
      preparationRevision: revisionsByContainerId.get(containerId) || 0,
      cacheHit: false
    };
  }

  function getSnapshot() {
    return {
      preparationCount,
      preparationInvalidationReason,
      preparedSignatureCount: entriesBySignature.size,
      signaturesByContainerId: Object.fromEntries(signaturesByContainerId.entries()),
      revisionsByContainerId: Object.fromEntries(revisionsByContainerId.entries())
    };
  }

  function invalidate() {
    entriesBySignature.clear();
    signaturesByContainerId.clear();
    revisionsByContainerId.clear();
  }

  function clear() {
    entriesBySignature.clear();
    signaturesByContainerId.clear();
    revisionsByContainerId.clear();
    preparationCount = 0;
    preparationInvalidationReason = null;
  }

  function updateContainerSignature({
    containerId,
    previousSignature,
    nextSignature
  }) {
    signaturesByContainerId.set(containerId, nextSignature);

    if (previousSignature === nextSignature) {
      return;
    }

    revisionsByContainerId.set(
      containerId,
      (revisionsByContainerId.get(containerId) || 0) + 1
    );
  }
}

function createPreparationSignature({
  contentSnapshot,
  typographySnapshot
}) {
  return JSON.stringify({
    source: contentSnapshot.signature,
    typography: typographySnapshot.preparationSignature || typographySnapshot.signature
  });
}

function createPublicEntry(entry) {
  return {
    prepared: entry.prepared,
    signature: entry.signature,
    sourceSignature: entry.sourceSignature,
    typographySignature: entry.typographySignature,
    preparationSignature: entry.signature
  };
}

function getInvalidationReason({
  previousSignature,
  nextSignature,
  reason
}) {
  if (!previousSignature) {
    return "initial";
  }

  if (previousSignature === nextSignature) {
    return "cache-hit";
  }

  return reason || "signature-change";
}
