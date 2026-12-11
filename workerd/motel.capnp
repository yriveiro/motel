using Workerd = import "/workerd/workerd.capnp";

const config :Workerd.Config = (
  services = [
    ( name = "store", disk = ( path = "dist/workerd/store", writable = true ) ),
    ( name = "main",
      worker = (
        modules = [ ( name = "worker.js", esModule = embed "../dist/workerd/worker.js" ) ],
        compatibilityDate = "2026-01-01",
        compatibilityFlags = ["nodejs_compat"],
        bindings = [
          ( name = "COLLECTOR", durableObjectNamespace = "MotelCollector" ),
          ( name = "MOTEL_OTEL_BASE_URL", text = "http://127.0.0.1:27686" ),
          ( name = "MOTEL_OTEL_DB_PATH", text = "workerd/motel-collector.sqlite" ),
          ( name = "MOTEL_OTEL_RETENTION_INTERVAL_SECONDS", text = "10" ),
          ( name = "MOTEL_OTEL_MAX_BODY_MB", text = "128" ),
        ],
        durableObjectNamespaces = [
          ( className = "MotelCollector", uniqueKey = "a177177177177177177177177177177", enableSql = true ),
        ],
        durableObjectStorage = ( localDisk = "store" ),
      )
    ),
    ( name = "web",
      assets = (
        path = "web/dist",
        userWorker = "main",
        config = "{\"run_worker_first\":[\"/api/*\",\"/v1/*\",\"/openapi.json\",\"/docs\"],\"not_found_handling\":\"single-page-application\"}",
      )
    ),
  ],
  sockets = [ ( name = "http", address = "*:27686", http = ( ), service = "web" ) ],
);
