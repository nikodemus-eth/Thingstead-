"use strict";

const Module = require("module");

if (!globalThis.__thingsteadDisableFseventsInstalled) {
  globalThis.__thingsteadDisableFseventsInstalled = true;
  const originalLoad = Module._load;

  Module._load = function loadWithPollingFallback(request, parent, isMain) {
    if (request === "fsevents") {
      const error = new Error(
        "Optional fsevents disabled for deterministic Thingstead+ verification."
      );
      error.code = "MODULE_NOT_FOUND";
      throw error;
    }

    return originalLoad.call(this, request, parent, isMain);
  };
}

process.env.CHOKIDAR_USEPOLLING = process.env.CHOKIDAR_USEPOLLING || "1";
