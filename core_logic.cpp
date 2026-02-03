#include <algorithm>
#include <iostream>
#include <string>
#include <vector>


// Structure to hold detection data passed from JavaScript
struct Detection {
  int id;
  std::string label;
  float confidence;
  float x;      // Bounding box center X (normalized 0-1)
  float y;      // Bounding box center Y (normalized 0-1)
  float width;  // Bounding box width (normalized 0-1)
  float height; // Bounding box height (normalized 0-1)
};

// Priority Levels
enum Priority {
  CRITICAL_STOP, // Immediate collision risk
  WARNING,       // Approaching hazard
  INFO,          // General environmental awareness
  IGNORE         // Irrelevant objects
};

struct GuidanceOutput {
  Priority priority;
  std::string message;
};

// Main Logic Class
class SightSafeEngine {
public:
  GuidanceOutput processFrame(const std::vector<Detection> &detections) {
    GuidanceOutput bestAction = {Priority::IGNORE, ""};

    for (const auto &obj : detections) {
      Priority p = Priority::IGNORE;
      std::string msg = "";

      // --- 1. Determine Object Type & Base Priority ---
      if (obj.label == "car" || obj.label == "truck" || obj.label == "bus" ||
          obj.label == "motorcycle") {
        // Vehicle Logic
        if (isClose(obj)) {
          p = Priority::CRITICAL_STOP;
          msg = "Stop! Vehicle very close.";
        } else if (isApproaching(obj)) {
          p = Priority::WARNING;
          msg = "Vehicle ahead.";
        }
      } else if (obj.label == "person") {
        // Pedestrian Logic
        if (isClose(obj) && isCentered(obj)) {
          p = Priority::WARNING;
          msg = "Person directly ahead.";
        }
      } else if (obj.label == "bicycle" || obj.label == "dog") {
        if (isClose(obj)) {
          p = Priority::WARNING;
          msg = obj.label + " nearby.";
        }
      }

      // --- 2. Compare with current best action ---
      if (p <
          bestAction
              .priority) { // Lower enum value is Higher priority (0 = CRITICAL)
        bestAction = {p, msg};
      }
    }

    return bestAction;
  }

private:
  // Helper: Is the object occupying a large portion of the frame (Close)?
  bool isClose(const Detection &obj) {
    // If height > 40% of screen or width > 40% of screen
    return (obj.height > 0.4f || obj.width > 0.4f);
  }

  // Helper: Is the object centered relevant to the user's path?
  bool isCentered(const Detection &obj) {
    // Center x is between 0.3 and 0.7
    return (obj.x > 0.3f && obj.x < 0.7f);
  }

  // Helper: Simple heuristic for "Approaching" (mostly for future state
  // tracking)
  bool isApproaching(const Detection &obj) {
    return (obj.height > 0.15f); // Moderately close
  }
};

// Extern C block for WASM export
extern "C" {
SightSafeEngine *create_engine() { return new SightSafeEngine(); }

void destroy_engine(SightSafeEngine *engine) { delete engine; }

// Simplified interface for JS: pass array of floats?
// For now, assume we'd serialize/deserialize or use Embind.
// This is a placeholder for the actual WASM export signature.
int get_priority(SightSafeEngine *engine, char *label, float height, float x) {
  // Mock mapping for simple C interface
  std::string lbl(label);
  Detection d = {0, lbl, 0.9f, x, 0.5f, 0.5f, height};
  GuidanceOutput out = engine->processFrame({d});
  return (int)out.priority;
}
}
