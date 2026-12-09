# SenseyFlow Development Guide

## Architectural Overview

SenseyFlow is built as a self-contained, offline **Adobe CEP (Common Extensibility Platform)** extension for **Adobe After Effects 2024+ (v24.0+)** on Windows 10 and Windows 11.

```
┌─────────────────────────────────────────────────────────┐
│              SenseyFlow Panel (CEF / HTML5)             │
│                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │  UI Manager  │  │ State Store  │  │ Feature View  │  │
│  └──────┬───────┘  └──────┬───────┘  └───────┬───────┘  │
│         └─────────────────┼──────────────────┘          │
│                           ▼                             │
│                  SenseyFlow.Bridge                      │
│                  (Promise wrapper)                      │
│                           │                             │
│                           ▼                             │
│                      CSInterface                        │
└───────────────────────────┼─────────────────────────────┘
                            │  evalScript (JSON-safe IPC)
┌───────────────────────────▼─────────────────────────────┐
│          After Effects ExtendScript Host (ES3)          │
│                                                         │
│                   SenseyFlowHost.jsx                    │
│                 (Global Safe Router)                    │
│                           │                             │
│         ┌─────────────────┴─────────────────┐           │
│         ▼                                   ▼           │
│  SenseyFlowHost.Core             SenseyFlowHost.Features│
│  (Helpers, Validation,           (Anchor, Align,        │
│   Layers, Keyframes, etc.)        Precomp, Graph, etc.) │
└─────────────────────────────────────────────────────────┘
```

---

## Key Design Principles

### 1. Separation of Concerns
- **UI Code** (`client/`): Renders the interface, handles user interactions, and observes panel state. Never directly accesses After Effects DOM objects.
- **IPC Bridge** (`client/js/bridge.js`): Translates frontend user actions into structured ExtendScript calls via `CSInterface.prototype.evalScript`. Handles JSON serialization, timeouts, and error containment.
- **Host ExtendScript** (`host/host.jsx`): Manages execution in the After Effects C++ scripting engine. Contains all AE API manipulations (compositions, layers, keyframes, properties).

### 2. Standardized Communication Envelope
All host operations return a uniform JSON string conforming to the following contracts:

**On Success:**
```json
{
  "success": true,
  "message": "Human-readable summary of operation",
  "data": {
    /* structured result payload */
  }
}
```

**On Failure:**
```json
{
  "success": false,
  "message": "Human-readable explanation of failure",
  "error": "ERROR_CODE_OR_STACK"
}
```

Raw unhandled ExtendScript exceptions are caught by the top-level error boundary in `host.jsx`, ensuring the panel never hangs or crashes unexpectedly.

### 3. Modular Feature Routing
Features register themselves on both ends:
- **Frontend**: Registered on `window.SenseyFlow.Modules.<Name>`.
- **ExtendScript**: Registered via `SenseyFlowHost.registerFeature('<name>', handler)`.

Invoking a host operation from the frontend:
```javascript
SenseyFlow.Bridge.callHost('anchor', 'setPoint', { position: 'center' })
    .then(function(result) {
        if (result.success) {
            SenseyFlow.Notifications.success(result.message);
        } else {
            SenseyFlow.Notifications.error(result.message);
        }
    });
```

### 4. Shared Core Library
Operations reused across multiple features belong in `host/core/`:
- `helpers.jsx`: Undo groupings (`withUndo`) and active item getters.
- `validation.jsx`: Precondition guards for active project, composition, and layer selections.
- `transforms.jsx`: Bounding box measurements and spatial calculations.
- `properties.jsx`: Property tree traversal and type inspections.
- `layers.jsx`: Layer type classification (`shape`, `text`, `null`, `solid`, etc.).
- `keyframes.jsx`: Keyframe detection, interpolation, and timing helpers.
- `expressions.jsx`: Safe expression injection with rollback capability.
- `project.jsx`: Project panel folder navigation and item management.
- `precomp.jsx`: Layer indices extraction and timing adjustments.
- `camera.jsx`: Active camera resolution and 3D rig geometry.

### 5. Local-First & Zero Telemetry
The extension contains:
- NO remote API endpoints.
- NO external CDN references.
- NO database servers.
- NO user tracking or analytics.
- 100% offline self-contained operation.
