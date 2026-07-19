export function initFrogAssetPreloader({
  assetUrls = [],
  ImageConstructor,
  onFailure
} = {}) {
  const uniqueUrls = [...new Set(assetUrls)];
  const records = new Map();
  let destroyed = false;
  let started = false;

  return {
    start() {
      if (destroyed || started) {
        return false;
      }

      started = true;
      uniqueUrls.forEach((url) => startAsset(url));
      return true;
    },
    getStatus() {
      return Object.freeze(Object.fromEntries(uniqueUrls.map((url) => {
        return [url, records.get(url)?.status || "pending"];
      })));
    },
    destroy() {
      if (destroyed) {
        return;
      }

      destroyed = true;
      records.forEach((record) => {
        removeListeners(record);
        record.image = null;
        record.onLoad = null;
        record.onError = null;
      });
    }
  };

  function startAsset(url) {
    if (typeof ImageConstructor !== "function" || typeof url !== "string" || !url) {
      records.set(url, { status: "failed" });
      onFailure?.(url);
      return;
    }

    let image;

    try {
      image = new ImageConstructor();
    } catch {
      records.set(url, { status: "failed" });
      onFailure?.(url);
      return;
    }
    const record = {
      image,
      status: "pending",
      onLoad() {
        settle(record, url, "loaded");
      },
      onError() {
        settle(record, url, "failed");
      }
    };

    records.set(url, record);
    image.addEventListener?.("load", record.onLoad);
    image.addEventListener?.("error", record.onError);
    try {
      image.decoding = "async";
      image.src = url;
    } catch {
      settle(record, url, "failed");
      return;
    }

    if (typeof image.decode === "function") {
      try {
        image.decode().then(() => {
          settle(record, url, "loaded");
        }).catch(() => {
          // A later load event may still succeed.
        });
      } catch {
        // A later load event may still succeed.
      }
    }
  }

  function settle(record, url, status) {
    if (destroyed || record.status !== "pending") {
      return;
    }

    record.status = status;
    removeListeners(record);

    if (status === "failed") {
      onFailure?.(url);
    }
  }
}

function removeListeners(record) {
  record.image?.removeEventListener?.("load", record.onLoad);
  record.image?.removeEventListener?.("error", record.onError);
}
